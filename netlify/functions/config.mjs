// Public settings the browser needs (the anon key is designed to be public).
import { env, json } from "./_shared.mjs";
export default async () =>
  json({ supabaseUrl: env("SUPABASE_URL"), supabaseAnonKey: env("SUPABASE_ANON_KEY") });
export const config = { path: "/api/config" };
