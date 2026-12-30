// Publishing and comments through each platform's own official connection. Keys are read from the project's secrets, never shown, stored or logged.
import type { Channel } from "./playbook.ts";

const env = (k: string) => Deno.env.get(k)?.trim() ?? "";
export const NEEDS: Partial<Record<Channel, string[]>> = {
  linkedin: ["SOCIAL_LINKEDIN_TOKEN", "SOCIAL_LINKEDIN_ORG_ID"],
  facebook: ["SOCIAL_META_TOKEN", "SOCIAL_FACEBOOK_PAGE_ID"],
  instagram: ["SOCIAL_META_TOKEN", "SOCIAL_INSTAGRAM_ID"],
  x: ["SOCIAL_X_API_KEY", "SOCIAL_X_API_SECRET", "SOCIAL_X_ACCESS_TOKEN", "SOCIAL_X_ACCESS_SECRET"],
};
export const connected = (c: Channel) => !!NEEDS[c]?.every((k) => env(k));
export interface Outgoing { body: string; images: string[]; alt: string }
export interface Sent { id: string; url: string }
export interface Heard { external_id: string; author: string; body: string; said_at: string | null; thread: Record<string, string> }

/** "sure" means the platform refused, so nothing was published. Otherwise it may have been, and trying again could post twice. */
export class ChannelError extends Error { constructor(message: string, public sure: boolean) { super(message); } }
const NAME: Record<string, string> = { linkedin: "LinkedIn", meta: "Meta", x: "X" };
async function ask(who: string, url: string, init: RequestInit): Promise<{ data: any; headers: Headers }> {
  let r: Response; try { r = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }); } catch { throw new ChannelError(`${NAME[who]} didn't answer.`, (init.method ?? "GET") === "GET"); }
  const raw = await r.text(); let data: any = null; try { data = raw ? JSON.parse(raw) : {}; } catch { /* not JSON */ }
  if (!r.ok) {
    const said = String(data?.error?.message ?? data?.message ?? data?.detail ?? data?.errors?.[0]?.message ?? "").slice(0, 240), expired = r.status === 401 || data?.error?.code === 190;
    throw new ChannelError(expired ? `${NAME[who]} no longer accepts the key. Create a new one and save it in the project's secrets.` : `${NAME[who]} refused it (${r.status}). ${said}`.trim(), r.status < 500);
  }
  return { data, headers: r.headers };
}

// ───────── LinkedIn ─────────
const LI = "https://api.linkedin.com/rest", org = () => `urn:li:organization:${env("SOCIAL_LINKEDIN_ORG_ID")}`;
const li = (path: string, method = "GET", body?: unknown) => ask("linkedin", `${LI}${path}`, { method, headers: { Authorization: `Bearer ${env("SOCIAL_LINKEDIN_TOKEN")}`, "Linkedin-Version": "202611", "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
/** LinkedIn reads these characters as formatting unless they are escaped. Hashtags stay as they are. */
export const liText = (t: string) => t.replace(/[\\|{}@[\]()<>*_~]/g, "\\$&");
const picture = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw new ChannelError("A picture couldn't be read.", true); return new Uint8Array(await r.arrayBuffer()); };
async function liPost(p: Outgoing): Promise<Sent> {
  const ids: string[] = [];
  for (const u of p.images) {
    const { data } = await li("/images?action=initializeUpload", "POST", { initializeUploadRequest: { owner: org() } });
    const up = await fetch(data.value.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${env("SOCIAL_LINKEDIN_TOKEN")}` }, body: await picture(u) as unknown as BodyInit, signal: AbortSignal.timeout(30_000) });
    if (!up.ok) throw new ChannelError("LinkedIn didn't take a picture.", true); ids.push(data.value.image);
  }
  const altText = p.alt.slice(0, 4000), content = ids.length > 1 ? { multiImage: { images: ids.map((id) => ({ id, altText })) } } : ids.length ? { media: { id: ids[0], altText } } : undefined;
  const { headers } = await li("/posts", "POST", { author: org(), commentary: liText(p.body), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, ...(content ? { content } : {}), lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false });
  const id = headers.get("x-restli-id") ?? ""; return { id, url: id ? `https://www.linkedin.com/feed/update/${id}` : "" };
}

// ───────── Facebook and Instagram ─────────
const G = "https://graph.facebook.com/v27.0";
const meta = (path: string, body?: Record<string, unknown>) => ask("meta", `${G}/${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${env("SOCIAL_META_TOKEN")}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
async function fbPost(p: Outgoing): Promise<Sent> {
  const page = env("SOCIAL_FACEBOOK_PAGE_ID"), media: { media_fbid: string }[] = [];
  for (const url of p.images) media.push({ media_fbid: (await meta(`${page}/photos`, { url, published: false, alt_text_custom: p.alt.slice(0, 1000) })).data.id });
  const { data } = await meta(`${page}/feed`, { message: p.body, ...(media.length ? { attached_media: media } : {}) }); return { id: data.id, url: `https://www.facebook.com/${data.id}` };
}
async function igReady(id: string) {
  for (let i = 0; i < 12; i++) { const { data } = await meta(`${id}?fields=status_code`); if (data.status_code === "FINISHED") return; if (data.status_code === "ERROR" || data.status_code === "EXPIRED") break; await new Promise((r) => setTimeout(r, 2500)); }
  throw new ChannelError("Instagram couldn't prepare the pictures.", true);
}
async function igPost(p: Outgoing): Promise<Sent> {
  const me = env("SOCIAL_INSTAGRAM_ID"); if (!p.images.length) throw new ChannelError("Instagram needs a picture.", true);
  const alt_text = p.alt.slice(0, 1000), make = async (b: Record<string, unknown>) => String((await meta(`${me}/media`, b)).data.id); let id: string;
  if (p.images.length === 1) id = await make({ image_url: p.images[0], caption: p.body, alt_text });
  else { const kids: string[] = []; for (const image_url of p.images) kids.push(await make({ image_url, is_carousel_item: true, alt_text })); for (const k of kids) await igReady(k); id = await make({ media_type: "CAROUSEL", children: kids.join(","), caption: p.body }); }
  await igReady(id); const { data } = await meta(`${me}/media_publish`, { creation_id: id });
  const link = await meta(`${data.id}?fields=permalink`).catch(() => null); return { id: data.id, url: link?.data?.permalink ?? "" };
}

// ───────── X ─────────
const enc = (v: string) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
/** The signature X asks for with each request (OAuth 1.0a). Exported so that it can be tested against the published example. */
export async function xSign(method: string, url: string, params: Record<string, string>, secret: string, tokenSecret: string) {
  const all = Object.entries(params).map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => (a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : a[1]! < b[1]! ? -1 : 1)).map((x) => x.join("=")).join("&"), b = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", b.encode(`${enc(secret)}&${enc(tokenSecret)}`), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), sig = await crypto.subtle.sign("HMAC", key, b.encode(`${method}&${enc(url)}&${enc(all)}`));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
async function x(path: string, method = "GET", body?: unknown) {
  const u = new URL(`https://api.x.com/2${path}`), o: Record<string, string> = { oauth_consumer_key: env("SOCIAL_X_API_KEY"), oauth_nonce: crypto.randomUUID().replace(/-/g, ""), oauth_signature_method: "HMAC-SHA1", oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: env("SOCIAL_X_ACCESS_TOKEN"), oauth_version: "1.0" };
  o.oauth_signature = await xSign(method, u.origin + u.pathname, { ...Object.fromEntries(u.searchParams), ...o }, env("SOCIAL_X_API_SECRET"), env("SOCIAL_X_ACCESS_SECRET"));
  return await ask("x", u.toString(), { method, headers: { Authorization: `OAuth ${Object.entries(o).map(([k, v]) => `${enc(k)}="${enc(v)}"`).join(", ")}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
const b64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
async function xPost(p: Outgoing): Promise<Sent> {
  const ids: string[] = []; for (const u of p.images.slice(0, 4)) ids.push((await x("/media/upload", "POST", { media: b64(await picture(u)), media_category: "tweet_image", media_type: "image/jpeg" })).data.data.id);
  const { data } = await x("/tweets", "POST", { text: p.body, ...(ids.length ? { media: { media_ids: ids } } : {}) }); return { id: data.data.id, url: `https://x.com/i/status/${data.data.id}` };
}

export const publish = (c: Channel, p: Outgoing): Promise<Sent> => {
  const go = ({ linkedin: liPost, facebook: fbPost, instagram: igPost, x: xPost } as Partial<Record<Channel, (p: Outgoing) => Promise<Sent>>>)[c];
  if (!go || !connected(c)) return Promise.reject(new ChannelError("That channel isn't connected. Post it by hand, then mark it as posted.", true)); return go(p);
};

/** Who the keys belong to. Reads one record and changes nothing. */
export async function whoAmI(c: Channel): Promise<string> {
  if (!connected(c)) throw new ChannelError("Not connected.", true);
  if (c === "linkedin") return (await li(`/organizations/${env("SOCIAL_LINKEDIN_ORG_ID")}`)).data.localizedName ?? "Connected";
  if (c === "facebook") return (await meta(`${env("SOCIAL_FACEBOOK_PAGE_ID")}?fields=name`)).data.name; if (c === "instagram") return `@${(await meta(`${env("SOCIAL_INSTAGRAM_ID")}?fields=username`)).data.username}`;
  return `@${(await x("/users/me")).data.data.username}`;
}

/** Comments under one of our posts, without our own. */
export async function comments(c: Channel, id: string): Promise<Heard[]> {
  if (c === "linkedin") return ((await li(`/socialActions/${encodeURIComponent(id)}/comments?count=50`)).data.elements ?? []).filter((e: any) => e.actor !== org() && e.message?.text).map((e: any) => ({ external_id: e.commentUrn ?? String(e.id), author: "LinkedIn member", body: e.message.text, said_at: e.created?.time ? new Date(e.created.time).toISOString() : null, thread: { parent: e.commentUrn ?? "", object: e.object ?? id } }));
  if (c === "facebook") return ((await meta(`${id}/comments?fields=id,message,from,created_time&order=reverse_chronological&limit=50`)).data.data ?? []).filter((e: any) => e.from?.id !== env("SOCIAL_FACEBOOK_PAGE_ID") && e.message).map((e: any) => ({ external_id: e.id, author: e.from?.name ?? "Facebook user", body: e.message, said_at: new Date(e.created_time).toISOString(), thread: { parent: e.id } }));
  if (c === "instagram") return ((await meta(`${id}/comments?fields=id,text,username,timestamp&limit=50`)).data.data ?? []).filter((e: any) => e.text).map((e: any) => ({ external_id: e.id, author: e.username ? `@${e.username}` : "Instagram user", body: e.text, said_at: new Date(e.timestamp).toISOString(), thread: { parent: e.id } }));
  if (c !== "x") return [];
  const { data } = await x(`/tweets/search/recent?query=${encodeURIComponent(`conversation_id:${id} is:reply`)}&max_results=10&tweet.fields=created_at,author_id&expansions=author_id&user.fields=username`), us = env("SOCIAL_X_ACCESS_TOKEN").split("-")[0], who = new Map((data.includes?.users ?? []).map((u: any) => [u.id, u.username]));
  return (data.data ?? []).filter((e: any) => e.author_id !== us).map((e: any) => ({ external_id: e.id, author: `@${who.get(e.author_id) ?? "user"}`, body: e.text, said_at: e.created_at ?? null, thread: { parent: e.id } }));
}
export async function answer(c: Channel, thread: Record<string, string>, text: string): Promise<void> {
  if (!connected(c) || !thread?.parent) throw new ChannelError("That channel isn't connected. Copy the reply and post it by hand.", true);
  if (c === "linkedin") await li(`/socialActions/${encodeURIComponent(thread.parent)}/comments`, "POST", { actor: org(), object: thread.object, parentComment: thread.parent, message: { text } });
  else if (c === "facebook") await meta(`${thread.parent}/comments`, { message: text }); else if (c === "instagram") await meta(`${thread.parent}/replies`, { message: text });
  else await x("/tweets", "POST", { text, reply: { in_reply_to_tweet_id: thread.parent } });
}
/** How a post did, using only what the platform gives. */
export async function results(c: Channel, id: string): Promise<Record<string, number>> {
  const out: Record<string, unknown> = {};
  if (c === "linkedin") { const kind = id.includes("ugcPost") ? "ugcPosts" : "shares", { data } = await li(`/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(org())}&${kind}=List(${encodeURIComponent(id)})`), t = data.elements?.[0]?.totalShareStatistics ?? {}; Object.assign(out, { views: t.impressionCount, clicks: t.clickCount, likes: t.likeCount, comments: t.commentCount, shares: t.shareCount }); }
  if (c === "facebook") { const { data: d } = await meta(`${id}?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares`); Object.assign(out, { likes: d.reactions?.summary?.total_count, comments: d.comments?.summary?.total_count, shares: d.shares?.count }); }
  if (c === "instagram") { const { data: d } = await meta(`${id}?fields=like_count,comments_count`), i = await meta(`${id}/insights?metric=reach,saved,shares`).catch(() => null); Object.assign(out, { likes: d.like_count, comments: d.comments_count }); for (const m of i?.data?.data ?? []) out[m.name === "reach" ? "people reached" : m.name === "saved" ? "saves" : m.name] = m.values?.[0]?.value; }
  if (c === "x") { const m = (await x(`/tweets/${id}?tweet.fields=public_metrics`)).data.data?.public_metrics ?? {}; Object.assign(out, { views: m.impression_count, likes: m.like_count, comments: m.reply_count, shares: (m.retweet_count ?? 0) + (m.quote_count ?? 0), saves: m.bookmark_count }); }
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, number] => Number.isFinite(e[1])));
}
