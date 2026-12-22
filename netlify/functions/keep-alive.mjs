// Runs once a day so the free Supabase project never pauses from inactivity.
import { admin } from "./_shared.mjs";
export default async () => {
  const { error } = await admin().from("questions").select("id", { count: "exact", head: true });
  if (error) console.error("keep-alive failed", error);
  return new Response("ok");
};
export const config = { schedule: "@daily" };
