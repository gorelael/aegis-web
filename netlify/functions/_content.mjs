// Paid content (course pages, package files) lives in the private Supabase storage bucket "content",
// not in this public repository. It is uploaded from the private aegis-site repository by its GitHub Action.
// Each function instance keeps what it has read for a few minutes, so an update shows within about 5 minutes.
import { admin } from "./_shared.mjs";
const BUCKET = "content", TTL = 5 * 60 * 1000;
const cache = new Map();
async function get(path, as) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  const { data, error } = await admin().storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(`content ${path}: ${error?.message || "not found"}`);
  const v = as === "text" ? await data.text() : Buffer.from(await data.arrayBuffer());
  cache.set(path, { v, at: Date.now() });
  return v;
}
export const courseHtml = (page) => get(`courses/${page}.html`, "text");
export const packageList = async (id) => JSON.parse(await get(`packages/${id}/manifest.json`, "text"));
export const packageFile = (id, name) => get(`packages/${id}/${name}`, "bytes");
