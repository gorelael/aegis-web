// Owner-only question review: mark each CHP question's wording, answer and reference as checked,
// read and resolve learner problem reports, and edit topic concept notes.
import { admin, json, userFrom, isAdminEmail } from "./_shared.mjs";

async function all(db, table, cols, filter) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(cols);
    if (filter) q = filter(q);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
const BANKS = { chp: { q: "questions", r: "question_reports" }, nmt: { q: "nm_questions", r: "nm_question_reports" } };
const missing = (e) => /does not exist|relation|schema cache/i.test(String(e && e.message || e));

export default async (req) => {
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  if (!isAdminEmail(user.email)) return json({ error: "This account is not an administrator." }, 403);
  const db = admin();
  const url = new URL(req.url);
  try {
    if (req.method === "GET") {
      if (url.searchParams.get("reports")) {
        // Every problem report from both banks, newest first, with the question it is about.
        const out = [];
        for (const [bank, t] of Object.entries(BANKS)) {
          const reps = await all(db, t.r, "id,question_id,message,resolved,created_at", (q) => q.order("id"));
          const ids = [...new Set(reps.map((r) => r.question_id))], qm = new Map();
          for (let i = 0; i < ids.length; i += 100) {
            const { data, error } = await db.from(t.q).select("id,exam,seq,q,o,a,ex").in("id", ids.slice(i, i + 100));
            if (error) throw error;
            data.forEach((q) => qm.set(q.id, q));
          }
          reps.forEach((r) => out.push({ bank, ...r, q: qm.get(r.question_id) || null }));
        }
        return json({ reports: out.sort((a, b) => b.created_at.localeCompare(a.created_at)) });
      }
      if (url.searchParams.get("notes")) {
        const qs = await all(db, "questions", "code");
        const topics = new Map();
        qs.forEach((q) => { const t = topics.get(q.code) || { topic: q.code, code: q.code, n: 0 }; t.n++; topics.set(q.code, t); });
        let notes = [];
        try { notes = await all(db, "topic_notes", "topic,body,refs,updated_at"); } catch (e) { if (!missing(e)) throw e; }
        return json({ topics: [...topics.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })), notes });
      }
      const id = url.searchParams.get("id");
      if (id) {
        const { data: q, error } = await db.from("questions").select("*").eq("id", id).maybeSingle();
        if (error) throw error;
        if (!q) return json({ error: "No such question." }, 404);
        const { data: v } = await db.from("question_vetting").select("*").eq("question_id", id).maybeSingle();
        let reports = [];
        const r = await db.from("question_reports").select("id,message,resolved,created_at").eq("question_id", id).order("created_at", { ascending: false });
        if (!r.error) reports = r.data;
        return json({ q, v: v || null, reports });
      }
      const [qs, vs] = await Promise.all([all(db, "questions", "id,exam,seq,code,topic,diff"), all(db, "question_vetting", "question_id,q_ok,a_ok,ref_ok,note,updated_at")]);
      let reps = [];
      try { reps = await all(db, "question_reports", "question_id", (q) => q.eq("resolved", false)); } catch (e) { if (!missing(e)) throw e; }
      const rc = new Map();
      reps.forEach((r) => rc.set(r.question_id, (rc.get(r.question_id) || 0) + 1));
      const vm = new Map(vs.map((v) => [v.question_id, v]));
      qs.sort((a, b) => a.exam - b.exam || a.seq - b.seq);
      return json({ items: qs.map((q) => ({ ...q, ...(vm.get(q.id) || { q_ok: false, a_ok: false, ref_ok: false, note: null, updated_at: null }), reports: rc.get(q.id) || 0 })) });
    }
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (b.action === "resolve") {
        const t = b.bank === undefined ? BANKS.chp : Object.hasOwn(BANKS, String(b.bank)) ? BANKS[b.bank] : null;
        if (!t) return json({ error: "Unknown question bank." }, 400);
        const ids = (Array.isArray(b.report_ids) ? b.report_ids : [b.report_id]).map(Number).filter(Number.isInteger).slice(0, 200);
        if (!ids.length) return json({ error: "Missing report." }, 400);
        const { error } = await db.from(t.r).update({ resolved: !!b.resolved }).in("id", ids);
        if (error) throw error;
        return json({ ok: true });
      }
      if (b.action === "note") {
        if (!b.topic) return json({ error: "Missing topic." }, 400);
        if (!b.body || !String(b.body).trim()) {
          const { error } = await db.from("topic_notes").delete().eq("topic", String(b.topic));
          if (error) throw error;
          return json({ ok: true, deleted: true });
        }
        const refs = Array.isArray(b.refs) ? b.refs.map(String).filter(Boolean).slice(0, 20) : [];
        const { error } = await db.from("topic_notes").upsert({ topic: String(b.topic), body: String(b.body).slice(0, 8000), refs, updated_at: new Date().toISOString() }, { onConflict: "topic" });
        if (error) throw error;
        return json({ ok: true });
      }
      if (!b.id) return json({ error: "Missing question id." }, 400);
      const row = { question_id: String(b.id), q_ok: !!b.q_ok, a_ok: !!b.a_ok, ref_ok: !!b.ref_ok, note: b.note ? String(b.note).slice(0, 4000) : null, updated_at: new Date().toISOString(), updated_by: user.email };
      const { error } = await db.from("question_vetting").upsert(row, { onConflict: "question_id" });
      if (error) throw error;
      return json({ ok: true, v: row });
    }
    return json({ error: "GET or POST only" }, 405);
  } catch (e) {
    const m = String(e.message || e);
    if (missing(e)) {
      if (/question_vetting/.test(m)) return json({ error: "The review table isn't set up yet. Run supabase/chp-bank-update.sql in Supabase first." }, 500);
      if (/question_reports|topic_notes/.test(m)) return json({ error: "Reports and concept notes aren't set up yet. Run supabase/chp-bank-update-2.sql in Supabase first." }, 500);
    }
    return json({ error: m }, 500);
  }
};
export const config = { path: "/api/vet" };
