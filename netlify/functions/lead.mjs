// Saves an email sign-up from a free sample page (CHP or NMT) with the visitor's consent.
import { admin, json } from "./_shared.mjs";

const CONSENT = "Email me study tips and offers from Aegis Health Physics. I can unsubscribe at any time.";
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const b = await req.json().catch(() => ({}));
  if (b.website) return json({ ok: true }); // hidden field: only bots fill it in
  const email = String(b.email || "").trim().toLowerCase();
  if (!EMAIL.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (!["chp", "nmt"].includes(b.bank)) return json({ error: "Bad request." }, 400);
  if (b.consent !== true) return json({ error: "Please tick the box to agree to receive email." }, 400);
  const num = (v) => (Number.isInteger(v) && v >= 0 && v <= 1000 ? v : null);
  const { error } = await admin().from("sample_leads").upsert(
    { email, bank: b.bank, answered: num(b.answered), correct: num(b.correct), consent_text: CONSENT,
      updated_at: new Date().toISOString(), unsubscribed_at: null },
    { onConflict: "email,bank" });
  if (error) { console.log("lead: save failed:", error.message); return json({ error: "Sorry, that didn't save. Please try again later." }, 500); }
  return json({ ok: true });
};
export const config = { path: "/api/lead" };
