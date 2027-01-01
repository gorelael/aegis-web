// Records a course completion for a signed-in learner, then emails them a copy of the certificate.
// Checks: the learner can open the course (admin, tester or an active purchase or seat), the reported score
// is a pass (80%, the pass mark on every course), and a certificate ID can't be taken over from another learner.
import { admin, json, userFrom, isAdminEmail, isTesterEmail } from "./_shared.mjs";
import { COURSES, grantedBy } from "./_courses.mjs";
import { sendCertificateEmail } from "./_email.mjs";
const s = (v, n) => String(v == null ? "" : v).slice(0, n);
// Certificate course IDs (AEGIS-DOT-RAM, AEGIS-XR-GA-MED) map to catalog IDs (dot-ram, xr-ga-med).
// Georgia requires at least six hours of operator instruction (Ga. Comp. R. & Regs. 111-8-90-.04(2)(a)2).
// The course logs active time per module in course_progress; the exam (10) and certificate (11) don't count.
const SIX_HOURS = new Set(["xr-ga-med", "xr-ga-dent", "xr-ga-vet"]);
const loggedSeconds = (data) => Object.entries(data?.secs || {}).reduce((a, [k, v]) => a + (k === "10" || k === "11" ? 0 : Math.max(0, +v || 0)), 0);
const keyOf = (certCourse) => String(certCourse || "").replace(/^AEGIS-/, "").toLowerCase();

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  const b = await req.json().catch(() => ({}));
  if (!b.certificate_id || !b.full_name || !b.course_id) return json({ error: "Missing details." }, 400);
  const key = keyOf(b.course_id), c = COURSES[key];
  if (!c || c.kind) return json({ error: "Unknown course." }, 400);
  if (!/^[A-Za-z0-9-]{6,40}$/.test(String(b.certificate_id))) return json({ error: "Bad certificate ID." }, 400);
  const score = +b.score, total = +b.total;
  if (!Number.isFinite(score) || !Number.isFinite(total) || total < 10 || score > total || score / total < 0.8)
    return json({ error: "A passing exam score is needed first." }, 400);

  const db = admin();
  if (!isAdminEmail(user.email) && !isTesterEmail(user.email)) {
    const { data, error } = await db.from("course_purchases").select("id")
      .eq("user_id", user.id).in("course_id", grantedBy(key)).eq("status", "active").gt("access_until", new Date().toISOString()).limit(1);
    if (error) return json({ error: "Could not check your enrollment. Please try again." }, 500);
    if (!data || !data.length) return json({ error: "This account is not enrolled in that course." }, 403);
  }
  if (SIX_HOURS.has(key) && !isAdminEmail(user.email) && !isTesterEmail(user.email)) {
    const { data: p, error: pErr } = await db.from("course_progress").select("data").eq("user_id", user.id).eq("course_id", key).maybeSingle();
    if (pErr) return json({ error: "Could not check your logged time. Please try again." }, 500);
    const secs = loggedSeconds(p?.data);
    if (secs < 6 * 3600) return json({ error: `Your account shows ${Math.floor(secs / 3600)} h ${Math.floor((secs % 3600) / 60)} min of instruction. Georgia requires six hours. If you just finished, wait a minute and try again.` }, 422);
  }
  const { data: had, error: hadErr } = await db.from("course_completions").select("user_id").eq("certificate_id", b.certificate_id).maybeSingle();
  if (hadErr) return json({ error: hadErr.message }, 500);
  if (had && had.user_id !== user.id) return json({ error: "That certificate ID belongs to another learner." }, 409);

  const row = {
    user_id: user.id, course_id: s(b.course_id, 60), version: s(b.version, 20), certificate_id: s(b.certificate_id, 40),
    full_name: s(b.full_name, 120), email: s(b.email || user.email, 200), employer: s(b.employer, 200),
    hazmat_function: s(b.hazmat_function, 200), track: s(b.track, 120), score, total,
  };
  const { error } = await db.from("course_completions").upsert(row, { onConflict: "certificate_id" });
  if (error) return json({ error: error.message }, 500);
  // Email a copy once, when the certificate is first recorded. Goes to the account's own address.
  if (!had) await sendCertificateEmail({ to: user.email, course: c.name, version: row.version, certId: row.certificate_id, name: row.full_name,
    score, total, track: row.track, dot: key === "dot-ram", employer: row.employer, fn: row.hazmat_function, materials: s(b.materials, 600), path: c.path });
  return json({ ok: true });
};
export const config = { path: "/api/complete" };
