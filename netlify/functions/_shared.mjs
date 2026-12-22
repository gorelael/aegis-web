import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export const env = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing environment variable ${k}`);
  return v;
};
export const stripe = () => new Stripe(env("STRIPE_SECRET_KEY"));
export const admin = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
export const siteUrl = () => process.env.URL || "http://localhost:8888";
export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Returns the signed-in Supabase user from the Authorization header, or null.
export async function userFrom(req) {
  const h = req.headers.get("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return null;
  // Verify the user's token with the public key so sign-in checks don't depend on the secret key.
  const pub = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { auth: { persistSession: false } });
  const { data, error } = await pub.auth.getUser(token);
  if (error) console.log("userFrom: token check failed:", error.message);
  return error ? null : data.user;
}

// Copies a Stripe subscription's state into the subscriptions table.
export async function saveSubscription(sub, userId) {
  const db = admin();
  const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
  const row = {
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    status: sub.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (userId) {
    const { error } = await db.from("subscriptions").upsert({ user_id: userId, ...row });
    if (error) throw error;
  } else {
    const { error } = await db.from("subscriptions").update(row).eq("stripe_customer_id", row.stripe_customer_id);
    if (error) throw error;
  }
}

// Tester accounts (comma-separated TESTER_EMAILS): see every course and package as a customer would,
// and may use test-mode checkout, but get no owner or admin pages. Remove an email to end access.
export const isTesterEmail = (email) =>
  (process.env.TESTER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    .includes(String(email || "").toLowerCase());
// Owner accounts (comma-separated ADMIN_EMAILS; defaults to the business inbox).
export const isAdminEmail = (email) =>
  (process.env.ADMIN_EMAILS || "info@aegishealthphysics.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    .includes(String(email || "").toLowerCase());
