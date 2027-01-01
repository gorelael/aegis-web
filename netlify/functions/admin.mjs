// Owner-only dashboard data: sign-ups, purchases, study activity and recent Stripe payments.
// Only emails listed in ADMIN_EMAILS (comma-separated) may read it; default is the business inbox.
import { stripe, admin, json, userFrom } from "./_shared.mjs";
import { COURSES } from "./_courses.mjs";
import { sendAccessEmail } from "./_email.mjs";

// Choices for free and reviewer access: the CHP bank (subscriptions table) plus every course and bank in COURSES.
const ACCESS_OPTIONS = [{ id: "chp", name: "ABHP CHP Part I Exam Prep (study app)" }, ...Object.entries(COURSES).map(([id, c]) => ({ id, name: c.name }))];

const admins = () =>
  (process.env.ADMIN_EMAILS || "info@aegishealthphysics.com")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export default async (req) => {
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  if (!admins().includes((user.email || "").toLowerCase()))
    return json({ error: "This account is not an administrator." }, 403);

  const db = admin();

  // Actions: give or remove free study-app access (owner comp, testers, partners).
  if (req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || user.email).trim().toLowerCase();
    let target = null;
    for (let page = 1; page <= 10 && !target; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return json({ error: error.message }, 500);
      target = data.users.find((u) => (u.email || "").toLowerCase() === email);
      if (data.users.length < 1000) break;
    }
    let created = false;
    if (!target && body.action === "grant-courses") {
      // No account yet: create one (email counts as confirmed, since you chose the address); the access email carries a set-password link.
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "That email address doesn't look right." }, 400);
      const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
      if (error) return json({ error: error.message }, 500);
      target = data.user; created = true;
    }
    if (!target) return json({ error: `No account found for ${email}. They need to create one at /app first.` }, 404);
    if (body.action === "grant") {
      const until = new Date(Date.now() + (Number(body.days) || 365) * 864e5).toISOString();
      const { error } = await db.from("subscriptions").upsert({ user_id: target.id, status: "active", current_period_end: until, amount_paid: 0, updated_at: new Date().toISOString() });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, message: `Free access given to ${email} until ${until.slice(0, 10)}.` });
    }
    if (body.action === "grant-courses") {
      const ids = [...new Set((body.courses || []).map(String))].filter((id) => id === "chp" || COURSES[id]);
      if (!ids.length) return json({ error: "Tick at least one course." }, 400);
      const days = Math.min(Math.max(Number(body.days) || 30, 1), 730);
      const until = new Date(Date.now() + days * 864e5).toISOString();
      for (const id of ids) {
        if (id === "chp") {
          const { error } = await db.from("subscriptions").upsert({ user_id: target.id, status: "active", current_period_end: until, amount_paid: 0, updated_at: new Date().toISOString() });
          if (error) return json({ error: error.message }, 500);
        } else {
          // Recorded like a $0 purchase so the normal access checks apply; the "grant-" session id marks it as a free grant.
          const { error } = await db.from("course_purchases").insert({ user_id: target.id, course_id: id, amount_paid: 0, status: "active", access_until: until, stripe_session_id: `grant-${id}-${target.id}-${Date.now()}` });
          if (error) return json({ error: error.message }, 500);
        }
      }
      let note = "";
      if (email !== (user.email || "").toLowerCase() && body.notify !== false) {
        const items = ids.map((id) => ({ name: id === "chp" ? "ABHP CHP Part I Exam Prep" : COURSES[id].name, path: id === "chp" ? "/app/" : COURSES[id].path }));
        let setUrl = null;
        if (created) {
          const site = process.env.SITE_URL || process.env.URL || "https://aegishealthphysics.com";
          const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo: site + items[0].path } });
          if (!error) setUrl = data?.properties?.action_link || null;
        }
        const sent = await sendAccessEmail({ to: email, items, until, setUrl });
        note = sent ? " An email with the links" + (created ? " and a set-password link" : "") + " is on its way." : " The email did not send; tell them to use Forgot password on the course page.";
      }
      return json({ ok: true, message: `${created ? "Account created. " : ""}${email} can open ${ids.length} item${ids.length > 1 ? "s" : ""} until ${until.slice(0, 10)}.${note}` });
    }
    if (body.action === "revoke-grant") {
      if (body.course === "chp") {
        const { error } = await db.from("subscriptions").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("user_id", target.id);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { error } = await db.from("course_purchases").update({ status: "revoked" }).eq("id", Number(body.id)).like("stripe_session_id", "grant-%");
        if (error) return json({ error: error.message }, 500);
      }
      return json({ ok: true, message: "Access removed." });
    }
    if (body.action === "revoke") {
      const { error } = await db.from("subscriptions").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("user_id", target.id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, message: `Access removed for ${email}.` });
    }
    return json({ error: "Unknown action." }, 400);
  }

  const out = { generatedAt: new Date().toISOString(), problems: [] };
  // Links to every course and tool, shown only to administrators.
  out.materials = [
    { name: "DOT Hazmat Shipper Training: Radioactive Materials", url: "/courses/dot-ram/?preview=1", note: `Paid course, $${COURSES["dot-ram"].price / 100} (you have free access)` },
    { name: "Radiopharmaceutical Therapy Safety (clinical and outpatient staff)", url: "/courses/rpt/?preview=1", note: `Paid course, $${COURSES["rpt"].price / 100} (you have free access)` },
    { name: "Radiation Safety for Hospital Ancillary Staff", url: "/courses/anc/?preview=1", note: `Paid course, $${COURSES["anc"].price / 100} (you have free access)` },
    { name: "The Medical RSO: Running a Radiation Safety Program", url: "/courses/rso/?preview=1", note: `Paid course, $${COURSES["rso"].price / 100} (you have free access)` },
    { name: "RSO Program Complete", url: "/courses/rso-complete/", note: `Bundle, $${COURSES["rso-complete"].price / 100}. Open it or test a purchase` },
    { name: "Test a purchase: ABHP CHP Part I Exam Prep", url: "/app/?test=1", note: "Owner only, while Stripe is in test mode" },
    { name: "Test a purchase: Nuclear Medicine Technologist Exam Prep", url: "/nmt/app/?test=1", note: "Owner only, while Stripe is in test mode" },
    { name: "Fluoroscopy Radiation Safety for the Technologist", url: "/courses/fluoro/?preview=1", note: `Paid course, $${COURSES["fluoro"].price / 100} (you have free access)` },
    { name: "X-ray: Georgia Medical", url: "/courses/xr-ga-med/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Georgia Dental", url: "/courses/xr-ga-dent/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Georgia Veterinary", url: "/courses/xr-ga-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Idaho", url: "/courses/xr-id/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Nevada Dental", url: "/courses/xr-nv-dent/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Nevada Veterinary", url: "/courses/xr-nv-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Alabama", url: "/courses/xr-al/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Pennsylvania Veterinary", url: "/courses/xr-pa-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Florida Veterinary", url: "/courses/xr-fl-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: California Veterinary", url: "/courses/xr-ca-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: South Carolina Veterinary", url: "/courses/xr-sc-vet/?preview=1", note: "X-ray operator course" },
    { name: "X-ray: Kentucky Dental", url: "/courses/xr-ky-dent/?preview=1", note: "Pending board confirmation" },
    { name: "X-ray: Tennessee", url: "/courses/xr-tn/?preview=1", note: "Pending board approval" },
    { name: "X-ray: Mississippi", url: "/courses/xr-ms/?preview=1", note: "Pending board approval" },
    { name: "ABHP CHP Part I Exam Prep study app", url: "/app/", note: "If locked, use Give free access below" },
    { name: "CHP free sample (10 questions)", url: "/chp/sample/", note: "Public" },
  ];

  // Accounts
  let users = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users = users.concat(data.users);
      if (data.users.length < 1000) break;
    }
  } catch (e) { out.problems.push("Accounts: " + e.message); }

  // Purchases and study activity
  const { data: subs, error: subErr } = await db.from("subscriptions").select("*");
  if (subErr) out.problems.push("Purchases: " + subErr.message);
  // All study answers, read in pages (the database returns at most 1,000 rows per request).
  const pageAll = async (table, cols, order) => {
    let rows = [];
    for (let from = 0; from < 200000; from += 1000) {
      const { data, error } = await db.from(table).select(cols).order(order, { ascending: true }).range(from, from + 999);
      if (error) throw error;
      rows = rows.concat(data);
      if (data.length < 1000) break;
    }
    return rows;
  };
  let atts = [], qs = [];
  try { atts = await pageAll("attempts", "user_id,question_id,exam,mode,correct,created_at", "id"); } catch (e) { out.problems.push("Study activity: " + e.message); }
  try { qs = await pageAll("questions", "id,topic,code", "id"); } catch (e) { out.problems.push("Questions: " + e.message); }

  const subBy = new Map((subs || []).map((s) => [s.user_id, s]));
  const actBy = new Map();
  for (const a of atts || []) {
    const r = actBy.get(a.user_id) || { answered: 0, correct: 0, last: null };
    r.answered++; if (a.correct) r.correct++;
    if (!r.last || a.created_at > r.last) r.last = a.created_at;
    actBy.set(a.user_id, r);
  }
  const now = Date.now();
  const hasAccess = (s) => s && ["active", "trialing"].includes(s.status) && (!s.current_period_end || new Date(s.current_period_end).getTime() > now);

  out.students = users.map((u) => {
    const s = subBy.get(u.id), a = actBy.get(u.id);
    return {
      email: u.email, joined: u.created_at, lastSignIn: u.last_sign_in_at || null,
      confirmed: !!u.email_confirmed_at, status: s?.status || "none", access: hasAccess(s),
      accessUntil: s?.current_period_end || null, paid: s?.amount_paid ?? null,
      answered: a?.answered || 0, correct: a?.correct || 0, lastStudied: a?.last || null,
    };
  }).sort((x, y) => (y.joined || "").localeCompare(x.joined || ""));

  // CHP Part I study metrics per learner
  const emailOf = new Map(users.map((u) => [u.id, u.email]));
  const topicOf = new Map(qs.map((q) => [q.id, q.topic]));
  const byUser = new Map();
  for (const a of atts) { if (!byUser.has(a.user_id)) byUser.set(a.user_id, []); byUser.get(a.user_id).push(a); }
  out.chp = [...byUser.entries()].map(([uid, list]) => {
    list.sort((x, y) => x.created_at.localeCompare(y.created_at));
    const pr = list.filter((a) => a.mode === "practice"), ex = list.filter((a) => a.mode === "exam");
    const pct = (arr) => (arr.length ? Math.round((100 * arr.filter((a) => a.correct).length) / arr.length) : null);
    // Each exam submission shares one timestamp: group into runs.
    const runs = {};
    for (const a of ex) { const k = a.exam + "|" + a.created_at; (runs[k] = runs[k] || { exam: a.exam, at: a.created_at, n: 0, c: 0 }); runs[k].n++; if (a.correct) runs[k].c++; }
    const exams = {};
    for (const r of Object.values(runs)) {
      const e = (exams[r.exam] = exams[r.exam] || { exam: r.exam, runs: 0, best: 0, last: null, lastAt: null });
      e.runs++; const sc = Math.round((100 * r.c) / r.n); e.best = Math.max(e.best, sc);
      if (!e.lastAt || r.at > e.lastAt) { e.lastAt = r.at; e.last = sc; }
    }
    const practiceByExam = {};
    for (const a of pr) { const e = (practiceByExam[a.exam] = practiceByExam[a.exam] || { n: 0, c: 0, seen: new Set() }); e.n++; if (a.correct) e.c++; e.seen.add(a.question_id); }
    const topics = {};
    for (const a of list) { const t = topicOf.get(a.question_id) || "Other"; const o = (topics[t] = topics[t] || { topic: t, n: 0, c: 0 }); o.n++; if (a.correct) o.c++; }
    const topicList = Object.values(topics).map((o) => ({ topic: o.topic, n: o.n, pct: Math.round((100 * o.c) / o.n) })).sort((x, y) => x.pct - y.pct);
    // Study time estimate: gaps of 15 minutes or less count as study time; each new session adds 1 minute.
    let ms = 0, sessions = 0, prev = null;
    for (const a of list) { const t = Date.parse(a.created_at); if (prev !== null && t - prev <= 15 * 60e3) ms += t - prev; else { sessions++; ms += 60e3; } prev = t; }
    const lastRuns = Object.values(exams).map((e) => e.last);
    return {
      email: emailOf.get(uid) || uid, answered: list.length, lastActive: list.length ? list[list.length - 1].created_at : null,
      practice: { n: pr.length, pct: pct(pr), unique: new Set(pr.map((a) => a.question_id)).size },
      exam: { n: ex.length, pct: pct(ex), runs: Object.keys(runs).length, avgLatest: lastRuns.length ? Math.round(lastRuns.reduce((a, b) => a + b, 0) / lastRuns.length) : null },
      exams: Object.values(exams).sort((a, b) => a.exam - b.exam),
      practiceByExam: Object.entries(practiceByExam).map(([k, v]) => ({ exam: +k, n: v.n, pct: Math.round((100 * v.c) / v.n), unique: v.seen.size })).sort((a, b) => a.exam - b.exam),
      weakest: topicList.filter((t) => t.n >= 5).slice(0, 5), topics: topicList,
      hours: Math.round(ms / 360000) / 10, sessions,
    };
  }).sort((a, b) => (b.lastActive || "").localeCompare(a.lastActive || ""));

  // Training course sales and completions
  const { data: cp, error: cpErr } = await db.from("course_purchases").select("*").order("created_at", { ascending: false }).limit(500);
  if (cpErr) out.problems.push("Course sales: " + cpErr.message);
  out.accessOptions = ACCESS_OPTIONS;
  const nameOf = new Map(ACCESS_OPTIONS.map((o) => [o.id, o.name]));
  const live = (t) => !t || new Date(t).getTime() > now;
  out.grants = [
    ...(cp || []).filter((r) => (r.stripe_session_id || "").startsWith("grant-") && r.status === "active" && live(r.access_until))
      .map((r) => ({ id: r.id, email: emailOf.get(r.user_id) || "", course: r.course_id, name: nameOf.get(r.course_id) || r.course_id, until: r.access_until, given: r.created_at })),
    ...(subs || []).filter((s) => s.amount_paid === 0 && s.status === "active" && live(s.current_period_end))
      .map((s) => ({ id: null, email: emailOf.get(s.user_id) || "", course: "chp", name: nameOf.get("chp"), until: s.current_period_end, given: s.updated_at })),
  ].sort((a, b) => (a.email + a.name).localeCompare(b.email + b.name));
  out.coursePurchases = (cp || []).filter((r) => !(r.stripe_session_id || "").startsWith("grant-")).map((r) => ({ date: r.created_at, email: emailOf.get(r.user_id) || "", course: r.course_id, amount: r.amount_paid, status: r.status, until: r.access_until }));
  const { data: cc, error: ccErr } = await db.from("course_completions").select("*").order("completed_at", { ascending: false }).limit(500);
  if (ccErr) out.problems.push("Course completions: " + ccErr.message);
  out.completions = (cc || []).map((r) => ({ date: r.completed_at, name: r.full_name, email: r.email, employer: r.employer, course: r.course_id, track: r.track, score: r.score, total: r.total, cert: r.certificate_id }));

  const { data: pg, error: pgErr } = await db.from("course_progress").select("*").order("updated_at", { ascending: false }).limit(500);
  if (pgErr) out.problems.push("Course progress: " + pgErr.message);
  out.progress = (pg || []).map((r) => ({ date: r.updated_at, email: emailOf.get(r.user_id) || "", course: r.course_id, modules: (r.data?.done || []).filter((x) => x < 10).length, score: r.data?.score ?? null, passed: (r.data?.done || []).includes(10), hours: r.data?.secs ? Math.round(Object.values(r.data.secs).reduce((a, b) => a + b, 0) / 360) / 10 : null }));

  // Stripe payments (most recent 50)
  try {
    const s = stripe();
    const list = await s.charges.list({ limit: 50 });
    out.stripeMode = list.data[0] ? (list.data[0].livemode ? "live" : "test") : ((process.env.STRIPE_SECRET_KEY || "").startsWith("sk_live") ? "live" : "test");
    out.payments = list.data.map((c) => ({
      date: new Date(c.created * 1000).toISOString(), amount: c.amount, currency: c.currency,
      email: c.billing_details?.email || c.receipt_email || null, status: c.status,
      refunded: c.amount_refunded, paid: c.paid,
    }));
  } catch (e) { out.problems.push("Stripe: " + e.message); out.payments = []; }

  const ok = out.payments.filter((p) => p.paid && p.status === "succeeded");
  const d30 = now - 30 * 864e5;
  out.totals = {
    accounts: out.students.length,
    withAccess: out.students.filter((s) => s.access).length,
    revenue: ok.reduce((t, p) => t + p.amount - p.refunded, 0),
    revenue30: ok.filter((p) => new Date(p.date).getTime() > d30).reduce((t, p) => t + p.amount - p.refunded, 0),
    refunds: ok.filter((p) => p.refunded > 0).length,
    answered: (atts || []).length,
    activeStudents30: [...actBy.values()].filter((r) => r.last && new Date(r.last).getTime() > d30).length,
  };
  return json(out);
};
export const config = { path: "/api/admin" };
