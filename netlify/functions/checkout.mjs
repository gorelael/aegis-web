// Starts a Stripe Checkout for the one-time purchase.
import { stripe, admin, siteUrl, json, userFrom, env, isAdminEmail, isTesterEmail } from "./_shared.mjs";
import { COURSES, MAX_SEATS, unitPrice } from "./_courses.mjs";
// Shown next to the Pay button on every Stripe Checkout page.
const agree = () => ({ submit: { message: `By paying, you agree to the [Terms of Service](${siteUrl()}/terms/).` } });
export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  const s = stripe();
  const db = admin();
  const body = await req.json().catch(() => ({}));
  // While Stripe is in test mode, only owner accounts may check out, so no one unlocks anything with a test card.
  if (!String(process.env.STRIPE_SECRET_KEY || "").startsWith("sk_live") && !isAdminEmail(user.email) && !isTesterEmail(user.email))
    return json({ error: "Online purchase isn't open yet. Please email info@aegishealthphysics.com and we will get you set up." }, 503);
  if (body.course) {
    const c = COURSES[body.course];
    if (!c) return json({ error: "Unknown course." }, 400);
    if (c.sellable === false) return json({ error: (c.status || "This course is not available yet") + ". We will email you when it opens." }, 409);
    if (body.license) {
      if (!c.license) return json({ error: "A facility license is not offered for this course." }, 400);
      const facility = String(body.facility || "").replace(/\s+/g, " ").trim().slice(0, 120);
      if (facility.length < 3) return json({ error: "Enter the facility name for the license." }, 400);
      const meta = { course_id: body.course, supabase_user_id: user.id, license: "1", facility };
      const session = await s.checkout.sessions.create({
    custom_text: agree(),
        mode: "payment",
        customer_email: user.email,
        client_reference_id: user.id,
        line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: c.license.price, product_data: { name: c.name + " (facility license)", description: `Unlimited staff at ${facility} for ${Math.round(c.license.days / 30.4)} months. You will get one facility code to share.` } } }],
        metadata: meta,
        payment_intent_data: { metadata: meta },
        success_url: `${siteUrl()}${c.path}?checkout=success&seats=1`,
        cancel_url: `${siteUrl()}${c.path}?checkout=cancel`,
      });
      return json({ url: session.url });
    }
    const seats = Math.floor(Number(body.seats) || 1);
    if (c.kind === "qbank" && seats !== 1) return json({ error: "Each person needs their own access. For a class or program, email info@aegishealthphysics.com." }, 400);
    if (c.kind === "download" && seats !== 1) return json({ error: "The package is licensed per facility. Buy one copy for each facility." }, 400);
    if (seats < 1 || seats > MAX_SEATS) return json({ error: `Choose 1 to ${MAX_SEATS} seats. For 11 or more, email info@aegishealthphysics.com for an invoice.` }, 400);
    if (seats === 1) {
      const { data: owned } = await db.from("course_purchases").select("id").eq("user_id", user.id).eq("course_id", body.course).eq("status", "active").gt("access_until", new Date().toISOString()).limit(1);
      if (owned && owned.length) return json({ error: c.kind === "qbank" ? "You already have access. Refresh this page to start studying." : "You already have this course. To buy for others, choose 2 or more seats." }, 409);
    }
    const session = await s.checkout.sessions.create({
    custom_text: agree(),
      mode: "payment",
      customer_email: user.email,
      client_reference_id: user.id,
      line_items: [{ quantity: seats, price_data: { currency: "usd", unit_amount: unitPrice(c, seats), product_data: { name: c.name + (seats > 1 ? " (group seat)" : ""), description: c.kind === "qbank" ? "Online question bank: 1,171 questions in 5 full-length practice exams, " + Math.round(c.days / 30.4) + " months of access." : (seats > 1 ? "One seat per learner. You will get a seat code for each person. " : "") + "Self-paced online course, " + Math.round(c.days / 30.4) + " months of access, with certificate and training record." } } }],
      allow_promotion_codes: seats === 1,
      metadata: { course_id: body.course, supabase_user_id: user.id, seats: String(seats) },
      payment_intent_data: { metadata: { course_id: body.course, supabase_user_id: user.id, seats: String(seats) } },
      success_url: `${siteUrl()}${c.path}?checkout=success`,
      cancel_url: `${siteUrl()}${c.path}?checkout=cancel`,
    });
    return json({ url: session.url });
  }
  const { data: existing } = await db.from("subscriptions").select("stripe_customer_id,status,current_period_end").eq("user_id", user.id).maybeSingle();
  if (existing?.status === "active" && (!existing.current_period_end || new Date(existing.current_period_end) > new Date()))
    return json({ error: "You already have access." }, 409);
  let customer = existing?.stripe_customer_id;
  if (!customer) {
    const c = await s.customers.create({ email: user.email, metadata: { supabase_user_id: user.id } });
    customer = c.id;
    await db.from("subscriptions").upsert({ user_id: user.id, stripe_customer_id: customer, status: "none" });
  }
  const session = await s.checkout.sessions.create({
    custom_text: agree(),
    mode: "payment",
    customer,
    client_reference_id: user.id,
    line_items: [{ price: env("STRIPE_PRICE_ID"), quantity: 1 }],
    allow_promotion_codes: true,
    payment_intent_data: { metadata: { supabase_user_id: user.id } },
    success_url: `${siteUrl()}/app/?checkout=success`,
    cancel_url: `${siteUrl()}/app/?checkout=cancel`,
  });
  return json({ url: session.url });
};
export const config = { path: "/api/checkout" };
