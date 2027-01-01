// Delivers a paid course page to a signed-in buyer (or an administrator).
import { admin, json, userFrom, isAdminEmail, isTesterEmail } from "./_shared.mjs";
import { COURSES, grantedBy } from "./_courses.mjs";
import { courseHtml } from "./_content.mjs";
const PAGES = new Set(["dot-ram", "xray", "rpt", "anc", "rso", "fluoro"]);

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  const c = COURSES[id];
  if (!c || (c.kind !== "bundle" && !PAGES.has(c.page))) return json({ error: "Unknown course." }, 404);
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  // Owner and tester accounts can ask to be treated as a customer (?as=customer), to test a purchase while Stripe is in test mode.
  const trial = new URL(req.url).searchParams.get("as") === "customer" && (isAdminEmail(user.email) || isTesterEmail(user.email));
  let access = trial ? null : isAdminEmail(user.email) ? { admin: true } : isTesterEmail(user.email) ? { tester: true } : null;
  if (!access) {
    const { data, error } = await admin().from("course_purchases").select("access_until")
      .eq("user_id", user.id).in("course_id", grantedBy(id)).eq("status", "active").gt("access_until", new Date().toISOString())
      .order("access_until", { ascending: false }).limit(1);
    if (error) return json({ error: "Could not check your purchase. Please try again." }, 500);
    if (data && data.length) access = { until: data[0].access_until };
  }
  const open = trial || String(process.env.STRIPE_SECRET_KEY || "").startsWith("sk_live");
  if (!access) return json({ error: "No access yet.", price: c.price, name: c.name, open: trial || (open && c.sellable !== false), status: c.status || null }, 402);
  if (c.kind === "bundle") return json({ bundle: c.includes.map((k) => ({ id: k, name: COURSES[k].name, path: COURSES[k].path, kind: COURSES[k].kind || "course" })), access, open: trial || (open && c.sellable !== false) });
  let html;
  try { html = await courseHtml(c.page); }
  catch (e) { console.error(e); return json({ error: "The course could not be loaded. Please try again in a minute." }, 503); }
  html = html.replace("<head>", `<head><script>window.AEGIS_COURSE=${JSON.stringify(id)};${access.admin ? "window.AEGIS_OWNER=true;" : ""}${c.edition ? "window.AEGIS_ED=" + JSON.stringify(c.edition) + ";" : ""}</script>`);
  return json({ html, access, open: trial || (open && c.sellable !== false) });
};
export const config = { path: "/api/course" };
