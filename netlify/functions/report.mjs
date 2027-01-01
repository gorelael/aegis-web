// A learner's "Report a problem with this question" from either question bank.
// Saves the report with the learner's own sign-in (so the database still checks their access), then emails the owner.
// A failed email never loses the report: it is already saved and shows on the owner dashboard.
import { createClient } from "@supabase/supabase-js";
import { admin, env, json, userFrom } from "./_shared.mjs";
import { sendReportEmail } from "./_email.mjs";

const BANKS = {
  chp: { name: "CHP Part I", q: "questions", r: "question_reports" },
  nmt: { name: "Nuclear Medicine", q: "nm_questions", r: "nm_question_reports" },
};
const HOURLY_EMAILS = 20; // per learner, so nobody can flood the inbox; reports past this are still saved

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  const b = await req.json().catch(() => ({}));
  const bank = Object.hasOwn(BANKS, String(b.bank)) ? BANKS[b.bank] : null;
  const message = String(b.message || "").trim().slice(0, 2000);
  const id = String(b.question_id || "").slice(0, 40);
  if (!bank || !id || message.length < 3) return json({ error: "Please describe the problem." }, 400);

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") } },
  });
  const { data: saved, error } = await db.from(bank.r).insert({ question_id: id, message }).select("id").single();
  if (error) { console.error("report: save failed:", error.message); return json({ error: "The report didn't save." }, 500); }

  try {
    const sv = admin();
    const since = new Date(Date.now() - 3600e3).toISOString();
    const { count } = await sv.from(bank.r).select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((count || 0) <= HOURLY_EMAILS) {
      const { data: q } = await sv.from(bank.q).select("exam,seq,q,o,a").eq("id", id).maybeSingle();
      await sendReportEmail({ bank: bank.name, key: b.bank, reportId: saved.id, questionId: id, message, from: user.email, q });
    }
  } catch (e) { console.error("report: email step failed:", e); }
  return json({ ok: true });
};
export const config = { path: "/api/report" };
