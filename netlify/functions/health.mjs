// Setup check: reports whether each key works, without revealing any key.
import { stripe, admin, env } from "./_shared.mjs";
const pre = (k) => (process.env[k] || "").slice(0, 8).replace(/[A-Za-z0-9]{4}$/, "…");
export default async () => {
  const out = {};
  for (const k of ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "STRIPE_SECRET_KEY", "STRIPE_PRICE_ID", "STRIPE_WEBHOOK_SECRET"])
    out[k] = process.env[k] ? "set (" + pre(k) + ")" : "MISSING";
  try {
    const { error, status } = await admin().from("subscriptions").select("user_id").limit(1);
    out.supabaseSecretKeyWorks = error ? `NO (HTTP ${status}): ${error.message || error.code || "no message"}${error.hint ? " | hint: " + error.hint : ""}` : "yes";
  } catch (e) { out.supabaseSecretKeyWorks = "NO: " + e.message; }
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  out.supabaseSecretKeyShape = svc.startsWith("sb_secret_") ? `new secret key, ${svc.length} characters` : svc.startsWith("eyJ") ? `legacy service_role key, ${svc.length} characters` : "NOT a secret key";
  out.supabaseSecretKeyHasSpaces = /\s/.test(svc) ? "YES: remove spaces or line breaks" : "no";
  try { const p = await stripe().prices.retrieve(env("STRIPE_PRICE_ID")); out.stripeKeyAndPriceWork = `yes (${p.unit_amount / 100} ${p.currency}, ${p.livemode ? "live" : "test"})`; } catch (e) { out.stripeKeyAndPriceWork = "NO: " + e.message; }
  out.webhookSecretLooksRight = (process.env.STRIPE_WEBHOOK_SECRET || "").startsWith("whsec_") ? "yes" : "NO";
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
};
export const config = { path: "/api/health" };
