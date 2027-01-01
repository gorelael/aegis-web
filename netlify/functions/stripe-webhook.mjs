// Receives Stripe events: grants access after payment, removes it after a full refund.
import { stripe, env, json, admin } from "./_shared.mjs";
import { randomBytes } from "node:crypto";
import { COURSES } from "./_courses.mjs";
import { sendOrderEmail } from "./_email.mjs";
const accessDays = () => Number(process.env.ACCESS_DAYS || 365);
export default async (req) => {
  const s = stripe();
  const body = await req.text();
  let event;
  try {
    event = s.webhooks.constructEvent(body, req.headers.get("stripe-signature"), env("STRIPE_WEBHOOK_SECRET"));
  } catch (e) {
    return json({ error: `Bad signature: ${e.message}` }, 400);
  }
  const db = admin();
  let mail = null; // order confirmation, sent once per newly fulfilled order
  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const cs = event.data.object;
      const courseId = cs.metadata && cs.metadata.course_id;
      const seats = Number((cs.metadata && cs.metadata.seats) || 1);
      const base = { to: cs.customer_email || cs.customer_details?.email || null, courseId, amount: cs.amount_total, sessionId: cs.id };
      if (courseId && cs.payment_status === "paid" && cs.client_reference_id && cs.metadata.license === "1") {
        // Facility license: one shareable code (idempotent on retries via the unique session id).
        const lic = (COURSES[courseId] && COURSES[courseId].license) || { days: 365 };
        const { data: have } = await db.from("facility_licenses").select("code").eq("stripe_session_id", cs.id).maybeSingle();
        if (!have) {
          const code = "FAC-" + randomBytes(4).toString("hex").toUpperCase();
          const validUntil = new Date(Date.now() + lic.days * 86400000).toISOString();
          const { error } = await db.from("facility_licenses").insert({
            code,
            course_id: courseId,
            facility_name: String(cs.metadata.facility || "Facility").slice(0, 120),
            status: "active",
            buyer_id: cs.client_reference_id,
            buyer_email: cs.customer_email || cs.customer_details?.email || null,
            stripe_session_id: cs.id,
            stripe_payment_intent_id: typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id,
            valid_until: validUntil,
          });
          if (error) throw error;
          mail = { ...base, kind: "license", codes: [code], facility: String(cs.metadata.facility || ""), until: validUntil };
        }
      } else if (courseId && cs.payment_status === "paid" && cs.client_reference_id && seats > 1) {
        // Group order: one redeemable code per seat (idempotent on retries).
        const { data: have } = await db.from("course_seats").select("code").eq("stripe_session_id", cs.id);
        const need = seats - ((have && have.length) || 0);
        const rows = [];
        for (let i = 0; i < need; i++) rows.push({
          code: "AEG-" + randomBytes(4).toString("hex").toUpperCase(),
          course_id: courseId,
          buyer_id: cs.client_reference_id,
          buyer_email: cs.customer_email || cs.customer_details?.email || null,
          stripe_session_id: cs.id,
          stripe_payment_intent_id: typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id,
        });
        if (rows.length) {
          const { error } = await db.from("course_seats").insert(rows); if (error) throw error;
          const { data: all } = await db.from("course_seats").select("code").eq("stripe_session_id", cs.id);
          mail = { ...base, kind: "seats", quantity: seats, codes: (all || rows).map((r) => r.code) };
        }
      } else if (courseId && cs.payment_status === "paid" && cs.client_reference_id) {
        const days = (COURSES[courseId] && COURSES[courseId].days) || 365;
        // Bundle with staff seats: issue the codes first, so they are there when the purchase page opens (idempotent on retries).
        const staffCourse = COURSES[courseId] && COURSES[courseId].staffCourse;
        let codes = null;
        if (staffCourse) {
          const staff = Math.max(1, Number(cs.metadata.staff) || 1);
          const { data: have, error: hErr } = await db.from("course_seats").select("code").eq("stripe_session_id", cs.id);
          if (hErr) throw hErr;
          const rows = [];
          for (let i = (have || []).length; i < staff; i++) rows.push({
            code: "AEG-" + randomBytes(4).toString("hex").toUpperCase(),
            course_id: staffCourse,
            buyer_id: cs.client_reference_id,
            buyer_email: cs.customer_email || cs.customer_details?.email || null,
            stripe_session_id: cs.id,
            stripe_payment_intent_id: typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id,
          });
          if (rows.length) { const { error: sErr } = await db.from("course_seats").insert(rows); if (sErr) throw sErr; }
          codes = [...(have || []), ...rows].map((r) => r.code);
        }
        const { data: had } = await db.from("course_purchases").select("id").eq("stripe_session_id", cs.id).maybeSingle();
        const until = new Date(Date.now() + days * 86400000).toISOString();
        const { error } = await db.from("course_purchases").upsert({
          user_id: cs.client_reference_id,
          course_id: courseId,
          stripe_session_id: cs.id,
          stripe_payment_intent_id: typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id,
          amount_paid: cs.amount_total,
          status: "active",
          access_until: until,
        }, { onConflict: "stripe_session_id" });
        if (error) throw error;
        if (!had) mail = { ...base, kind: COURSES[courseId] && COURSES[courseId].kind === "download" ? "download" : COURSES[courseId] && COURSES[courseId].kind === "bundle" ? "bundle" : COURSES[courseId] && COURSES[courseId].kind === "qbank" ? "qbank" : "course", until, ...(codes ? { codes } : {}) };
      } else if (cs.mode === "payment" && cs.payment_status === "paid" && cs.client_reference_id) {
        const until = new Date(Date.now() + accessDays() * 86400000).toISOString();
        const { data: had } = await db.from("subscriptions").select("stripe_payment_intent_id").eq("user_id", cs.client_reference_id).maybeSingle();
        const pi = typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id;
        const { error } = await db.from("subscriptions").upsert({
          user_id: cs.client_reference_id,
          stripe_customer_id: typeof cs.customer === "string" ? cs.customer : cs.customer?.id,
          stripe_payment_intent_id: typeof cs.payment_intent === "string" ? cs.payment_intent : cs.payment_intent?.id,
          amount_paid: cs.amount_total,
          status: "active",
          current_period_end: until,
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
        if (!had || had.stripe_payment_intent_id !== pi) mail = { ...base, courseId: null, kind: "chp", until };
      }
    } else if (event.type === "charge.refunded") {
      const ch = event.data.object;
      if (ch.refunded) { // fully refunded: remove access (a partial refund does not)
        const pi = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
        const { error } = await db.from("subscriptions").update({ status: "refunded", updated_at: new Date().toISOString() }).eq("stripe_payment_intent_id", pi);
        if (error) throw error;
        const { error: e2 } = await db.from("course_purchases").update({ status: "refunded" }).eq("stripe_payment_intent_id", pi);
        if (e2) throw e2;
        const { error: e3 } = await db.from("course_seats").update({ status: "refunded" }).eq("stripe_payment_intent_id", pi);
        if (e3) throw e3;
        const { error: e4 } = await db.from("facility_licenses").update({ status: "refunded" }).eq("stripe_payment_intent_id", pi);
        if (e4) throw e4;
      }
    }
  } catch (e) {
    console.error(e);
    return json({ error: "Handler failed" }, 500); // Stripe will retry
  }
  if (mail) await sendOrderEmail(mail);
  return json({ received: true });
};
export const config = { path: "/api/stripe-webhook" };
