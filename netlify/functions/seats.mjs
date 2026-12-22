// Group seats and facility licenses.
// GET lists the seat codes and facility licenses the signed-in user bought (licenses include a roster with completions).
// POST { code } redeems a seat code (AEG-...) or a facility license code (FAC-...) for the signed-in user.
import { admin, json, userFrom } from "./_shared.mjs";
import { COURSES } from "./_courses.mjs";
export default async (req) => {
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  const db = admin();
  if (req.method === "GET") {
    const course = new URL(req.url).searchParams.get("course");
    let q = db.from("course_seats").select("code,course_id,status,redeemed_email,redeemed_at,created_at").eq("buyer_id", user.id).order("created_at");
    if (course) q = q.eq("course_id", course);
    const { data, error } = await q;
    if (error) return json({ error: "Could not load your seats." }, 500);
    let lq = db.from("facility_licenses").select("code,course_id,facility_name,status,valid_until,created_at").eq("buyer_id", user.id).order("created_at");
    if (course) lq = lq.eq("course_id", course);
    const { data: lics } = await lq; // table may not exist yet: treat as none
    const licenses = [];
    for (const l of lics || []) {
      const { data: reds } = await db.from("facility_redemptions").select("user_id,email,redeemed_at").eq("code", l.code).order("redeemed_at");
      const certId = COURSES[l.course_id] && COURSES[l.course_id].cert;
      const ids = (reds || []).map((r) => r.user_id);
      let done = [];
      if (certId && ids.length) {
        const { data: comp } = await db.from("course_completions").select("user_id,certificate_id,full_name,completed_at").eq("course_id", certId).in("user_id", ids).gte("completed_at", l.created_at);
        done = comp || [];
      }
      licenses.push({ ...l, roster: (reds || []).map((r) => {
        const c = done.filter((x) => x.user_id === r.user_id).sort((a, b) => (a.completed_at < b.completed_at ? 1 : -1))[0];
        return { email: r.email, redeemed_at: r.redeemed_at, completed_at: c ? c.completed_at : null, certificate_id: c ? c.certificate_id : null, name: c ? c.full_name : null };
      }) });
    }
    return json({ seats: data || [], licenses });
  }
  if (req.method !== "POST") return json({ error: "GET or POST only" }, 405);
  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  if (/^FAC-[0-9A-F]{8}$/.test(code)) {
    const { data: lic } = await db.from("facility_licenses").select("*").eq("code", code).maybeSingle();
    if (!lic) return json({ error: "Facility code not found." }, 404);
    if (lic.status !== "active") return json({ error: "This facility license is no longer valid. Please contact your facility." }, 409);
    if (new Date(lic.valid_until) <= new Date()) return json({ error: "This facility license has expired. Please contact your facility." }, 409);
    const lc = COURSES[lic.course_id];
    if (!lc) return json({ error: "Unknown course." }, 400);
    const { error: r1 } = await db.from("facility_redemptions").upsert({ code, user_id: user.id, email: user.email }, { onConflict: "code,user_id", ignoreDuplicates: true });
    if (r1) return json({ error: "Could not redeem the code. Please try again." }, 500);
    const { error: r2 } = await db.from("course_purchases").upsert({
      user_id: user.id, course_id: lic.course_id, stripe_session_id: "fac:" + code + ":" + user.id,
      stripe_payment_intent_id: lic.stripe_payment_intent_id, amount_paid: 0, status: "active", access_until: lic.valid_until,
    }, { onConflict: "stripe_session_id" });
    if (r2) return json({ error: "Could not unlock the course. Please try again." }, 500);
    return json({ ok: true, course: lic.course_id, path: lc.path, facility: lic.facility_name });
  }
  if (!/^AEG-[0-9A-F]{8}$/.test(code)) return json({ error: "That does not look like a code. Seat codes look like AEG-1A2B3C4D; facility codes look like FAC-1A2B3C4D." }, 400);
  const { data: seat } = await db.from("course_seats").select("*").eq("code", code).maybeSingle();
  if (!seat) return json({ error: "Seat code not found." }, 404);
  if (seat.status === "refunded") return json({ error: "This seat is no longer valid. Please contact the person who gave it to you." }, 409);
  if (seat.redeemed_by && seat.redeemed_by !== user.id) return json({ error: "This seat code has already been used." }, 409);
  const c = COURSES[seat.course_id];
  if (!c) return json({ error: "Unknown course." }, 400);
  if (!seat.redeemed_by) {
    const { data: claimed, error: e1 } = await db.from("course_seats")
      .update({ redeemed_by: user.id, redeemed_email: user.email, redeemed_at: new Date().toISOString(), status: "redeemed" })
      .eq("code", code).is("redeemed_by", null).select("code");
    if (e1) return json({ error: "Could not redeem the seat. Please try again." }, 500);
    if (!claimed || !claimed.length) return json({ error: "This seat code has already been used." }, 409);
  }
  const { error: e2 } = await db.from("course_purchases").upsert({
    user_id: user.id, course_id: seat.course_id, stripe_session_id: "seat:" + code,
    stripe_payment_intent_id: seat.stripe_payment_intent_id, amount_paid: 0, status: "active",
    access_until: new Date(Date.now() + c.days * 86400000).toISOString(),
  }, { onConflict: "stripe_session_id" });
  if (e2) return json({ error: "Could not unlock the course. Please try again." }, 500);
  return json({ ok: true, course: seat.course_id, path: c.path });
};
export const config = { path: "/api/seats" };
