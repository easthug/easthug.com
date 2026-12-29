// 서버 함수 "site": 대표만 부를 수 있다. 공개(GitHub에 올리기), 되돌리기, 팀원 추가와 빼기.
// 비밀 값: GITHUB_TOKEN (easthug/easthug.com 저장소의 Contents 읽기·쓰기 권한만 있는 토큰)
import { createClient } from "npm:@supabase/supabase-js@2";

const REPO = "easthug/easthug.com", BRANCH = "main", BUCKET = "site-images";
const PAGES = ["index.html", "menu.html", "nav.html", "about.html", "works.html", "research.html", "ksana.html", "contact.html"];
const ORIGINS = ["https://easthug.com", "https://www.easthug.com", "https://easthug.github.io"];
class Stop extends Error { constructor(m: string, public status = 400) { super(m); } }

const secret = () => { try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default; if (k) return k; } catch (_) { /* 옛 키를 쓴다 */ } return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!; };
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret(), { auth: { persistSession: false, autoRefreshToken: false } });
const need = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };

async function gh(path: string, method = "GET", body?: unknown) {
  const token = Deno.env.get("GITHUB_TOKEN"); if (!token) throw new Stop("GITHUB_TOKEN이 아직 등록되지 않았습니다.", 500);
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method, headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "easthug-site" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { console.error(method, path, r.status, await r.text()); throw new Stop(r.status === 401 ? "GitHub 토큰이 만료되었거나 잘못되었습니다." : r.status === 403 || r.status === 404 ? "GitHub 토큰에 저장소 권한이 없습니다." : r.status === 422 || r.status === 409 ? "저장소가 그 사이 바뀌었습니다. 다시 눌러 주세요." : `GitHub 오류 ${r.status}`, 502); }
  return await r.json();
}
const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
type Item = { path: string; mode: "100644"; type: "blob"; sha?: string; content?: string };
const headTree = async () => { const ref = await gh(`git/ref/heads/${BRANCH}`), c = await gh(`git/commits/${ref.object.sha}`); return { sha: ref.object.sha as string, tree: c.tree.sha as string }; };
async function commit(head: { sha: string; tree: string }, tree: Item[], message: string) {
  const t = await gh("git/trees", "POST", { base_tree: head.tree, tree }), c = await gh("git/commits", "POST", { message, tree: t.sha, parents: [head.sha] });
  await gh(`git/refs/heads/${BRANCH}`, "PATCH", { sha: c.sha, force: false }); return c.sha as string;
}
async function record(by: string, note: string, sha: string) { const at = new Date().toISOString(); need(await db.from("site_docs").insert({ col: "releases", id: at.replace(/\D/g, ""), data: { at, by, note, sha } })); }

async function publish(me: string, b: { pages?: Record<string, string>; assets?: string[]; note?: string }) {
  const pages = b.pages || {}, assets = b.assets || [];
  if (Object.keys(pages).sort().join() !== [...PAGES].sort().join()) throw new Stop("페이지가 모두 오지 않았습니다.");
  for (const h of Object.values(pages)) if (typeof h !== "string" || !h.startsWith("<!doctype html>") || !h.includes("</html>") || h.length > 3e6) throw new Stop("페이지 내용이 올바르지 않습니다.");
  if (!Array.isArray(assets) || assets.some((a) => !/^[a-z0-9]{8,40}\.jpg$/.test(a))) throw new Stop("사진 이름이 올바르지 않습니다.");
  const head = await headTree(), all = await gh(`git/trees/${head.tree}?recursive=1`), have = new Set((all.tree as { path: string }[]).map((x) => x.path)), tree: Item[] = [];
  const fresh = assets.filter((a) => !have.has("content/img/" + a));
  for (let i = 0; i < fresh.length; i += 5) await Promise.all(fresh.slice(i, i + 5).map(async (a) => { const f = need(await db.storage.from(BUCKET).download(a)) as Blob, s = await gh("git/blobs", "POST", { content: b64(new Uint8Array(await f.arrayBuffer())), encoding: "base64" }); tree.push({ path: "content/img/" + a, mode: "100644", type: "blob", sha: s.sha }); }));
  for (const p of PAGES) tree.push({ path: p, mode: "100644", type: "blob", content: pages[p] });
  const note = String(b.note || "").slice(0, 80), sha = await commit(head, tree, "홈페이지 공개" + (note ? ": " + note : "")); await record(me, note, sha); return { sha };
}
async function rollback(me: string, id: string) {
  const r = need(await db.from("site_docs").select("data").eq("col", "releases").eq("id", String(id)).single()) as { data: { sha: string; at: string; note: string } };
  const old = await gh(`git/commits/${r.data.sha}`), t = await gh(`git/trees/${old.tree.sha}`), items = (t.tree as Item[]).filter((x) => PAGES.includes(x.path)).map((x): Item => ({ path: x.path, mode: "100644", type: "blob", sha: x.sha }));
  if (items.length !== PAGES.length) throw new Stop("그때의 페이지를 모두 찾지 못했습니다."); const note = "되돌림: " + (r.data.note || r.data.at.slice(0, 10)), sha = await commit(await headTree(), items, note); await record(me, note, sha); return { sha };
}
async function add(b: { name?: string; email?: string; password?: string }) {
  const name = String(b.name || "").trim().slice(0, 40), email = String(b.email || "").trim().toLowerCase(), password = String(b.password || ""); if (!name || !email.includes("@") || password.length < 8) throw new Stop("이름과 이메일을 확인해 주세요.");
  const r = await db.auth.admin.createUser({ email, password, email_confirm: true }); if (r.error) throw new Stop(/already/i.test(r.error.message) ? "이미 있는 이메일입니다." : "계정을 만들지 못했습니다.");
  const m = await db.from("members").insert({ user_id: r.data.user.id, name, email, role: "editor" }); if (m.error) { await db.auth.admin.deleteUser(r.data.user.id); throw new Error(m.error.message); } return { ok: true };
}
async function remove(me: string, id: string) {
  if (id === me) throw new Stop("본인은 뺄 수 없습니다."); const m = need(await db.from("members").select("role").eq("user_id", String(id)).single()) as { role: string }; if (m.role === "owner") throw new Stop("대표 계정은 뺄 수 없습니다.");
  const r = await db.auth.admin.deleteUser(String(id)); if (r.error) throw new Error(r.error.message); return { ok: true };
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin") || "", H = { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-region", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin", "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  try {
    if (req.method !== "POST") throw new Stop("POST만 받습니다.", 405);
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, ""), u = await db.auth.getUser(token); if (u.error || !u.data.user) throw new Stop("다시 로그인해 주세요.", 401);
    const me = u.data.user.id, m = await db.from("members").select("role").eq("user_id", me).maybeSingle(); if (m.error) throw new Error(m.error.message); if (m.data?.role !== "owner") throw new Stop("대표 계정만 할 수 있습니다.", 403);
    const b = await req.json(), r = b.action === "publish" ? await publish(me, b) : b.action === "rollback" ? await rollback(me, b.id) : b.action === "add" ? await add(b) : b.action === "remove" ? await remove(me, b.id) : null;
    if (!r) throw new Stop("알 수 없는 요청입니다."); return new Response(JSON.stringify(r), { headers: H });
  } catch (e) { const s = e instanceof Stop; if (!s) console.error(e); return new Response(JSON.stringify({ error: s ? e.message : "서버에서 처리하지 못했습니다." }), { status: s ? e.status : 500, headers: H }); }
});
