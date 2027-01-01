// Lists and delivers the files of a purchased document package to a signed-in buyer (or an administrator).
// GET /api/download?id=rso-pkg          -> { files: [{ i, name }], access, open } or 402 with price
// GET /api/download?id=rso-pkg&f=<i>    -> the file itself
import { admin, json, userFrom, isAdminEmail, isTesterEmail } from "./_shared.mjs";
import { COURSES, grantedBy } from "./_courses.mjs";
import { packageList, packageFile } from "./_content.mjs";
const PKGS = new Set(["rso-pkg"]);
const TYPES = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", zip: "application/zip" };

export default async (req) => {
  const u = new URL(req.url);
  const id = u.searchParams.get("id");
  const c = COURSES[id];
  if (!c || c.kind !== "download" || !PKGS.has(id)) return json({ error: "Unknown package." }, 404);
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  // Owner and tester accounts can ask to be treated as a customer (?as=customer), to test a purchase while Stripe is in test mode.
  const trial = u.searchParams.get("as") === "customer" && (isAdminEmail(user.email) || isTesterEmail(user.email));
  let access = trial ? null : isAdminEmail(user.email) ? { admin: true } : isTesterEmail(user.email) ? { tester: true } : null;
  if (!access) {
    const { data, error } = await admin().from("course_purchases").select("access_until")
      .eq("user_id", user.id).in("course_id", grantedBy(id)).eq("status", "active").gt("access_until", new Date().toISOString())
      .order("access_until", { ascending: false }).limit(1);
    if (error) return json({ error: "Could not check your purchase. Please try again." }, 500);
    if (data && data.length) access = { until: data[0].access_until };
  }
  const open = trial || (String(process.env.STRIPE_SECRET_KEY || "").startsWith("sk_live") && c.sellable !== false);
  if (!access) return json({ error: "No access yet.", price: c.price, name: c.name, open }, 402);
  let files;
  try { files = await packageList(id); }
  catch (e) { console.error(e); return json({ error: "The files could not be loaded. Please try again in a minute." }, 503); }
  const f = u.searchParams.get("f");
  if (f === null) return json({ files: files.map((name, i) => ({ i, name })), access, open });
  const file = files[Number(f)] && { name: files[Number(f)] };
  if (!file) return json({ error: "Unknown file." }, 404);
  // Downloads are logged (Netlify function log) as the record for the refund policy.
  console.log(JSON.stringify({ event: "package_download", package: id, file: file.name, user: user.id, email: user.email, at: new Date().toISOString() }));
  const ext = file.name.split(".").pop();
  let bytes;
  try { bytes = await packageFile(id, file.name); }
  catch (e) { console.error(e); return json({ error: "The file could not be loaded. Please try again in a minute." }, 503); }
  return new Response(bytes, { headers: {
    "content-type": TYPES[ext] || "application/octet-stream",
    "content-disposition": `attachment; filename="${file.name}"`,
    "cache-control": "private, no-store",
  } });
};
export const config = { path: "/api/download" };
