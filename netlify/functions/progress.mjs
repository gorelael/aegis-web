// Saves and loads a learner's course progress, so it follows their account across devices.
import { admin, json, userFrom } from "./_shared.mjs";
import { COURSES } from "./_courses.mjs";
export default async (req) => {
  const user = await userFrom(req);
  if (!user) return json({ error: "Please sign in first." }, 401);
  const db = admin();
  if (req.method === "GET") {
    const id = new URL(req.url).searchParams.get("id");
    if (!COURSES[id]) return json({ error: "Unknown course." }, 404);
    const { data, error } = await db.from("course_progress").select("data,updated_at").eq("user_id", user.id).eq("course_id", id).maybeSingle();
    if (error) return json({ error: error.message }, 500);
    return json({ data: data?.data || null, updated_at: data?.updated_at || null });
  }
  if (req.method !== "POST") return json({ error: "GET or POST only" }, 405);
  const b = await req.json().catch(() => ({}));
  if (!COURSES[b.id] || typeof b.data !== "object" || !b.data) return json({ error: "Bad request." }, 400);
  const body = JSON.stringify(b.data);
  if (body.length > 20000) return json({ error: "Too large." }, 413);
  const { error } = await db.from("course_progress").upsert({ user_id: user.id, course_id: b.id, data: b.data, updated_at: new Date().toISOString() }, { onConflict: "user_id,course_id" });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
};
export const config = { path: "/api/progress" };
