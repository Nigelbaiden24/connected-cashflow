// Reads public data. CoinGecko allows only a few requests a minute, so those go one at a time, wait and try again when told to slow
// down, and a repeated question within a minute gets the same answer. None waits more than a minute, so one slow answer can't hold up the rest. Every crypto tool uses this, so they don't crowd each other out.
const HOST = "https://api.coingecko.com/api/v3", held = new Map<string, { at: number; by: unknown; answer: Promise<any> }>(), pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LONGEST = 60_000;
let line: Promise<unknown> = Promise.resolve();
const env = (k: string) => { try { return (globalThis as any).Deno?.env.get(k) as string | undefined; } catch { return undefined; } };
/** With a key, the plan in COINGECKO_PLAN decides the address, as in cryptoAlerts/providers.ts. */
function addressed(url: string): [string, Record<string, string>] { const key = env("COINGECKO_API_KEY"); if (!key) return [url, {}]; const pro = (env("COINGECKO_PLAN") ?? "pro") !== "demo"; return [pro ? url.replace(HOST, "https://pro-api.coingecko.com/api/v3") : url, { [pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: key }]; }
async function once(url: string, ms: number, extra: Record<string, string> = {}): Promise<{ status: number; wait: number; data: any }> {
  try { const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json", ...extra }, signal: AbortSignal.timeout(ms) }); return { status: r.status, wait: Number(r.headers?.get?.("retry-after")) || 0, data: r.ok ? await r.json() : null }; } catch { return { status: 0, wait: 0, data: null }; }
}
export async function politeGet(url: string, ms = 15_000): Promise<any> {
  if (!url.startsWith(HOST)) return (await once(url, ms)).data;
  const was = held.get(url); if (was && was.by === globalThis.fetch && Date.now() - was.at < (url.includes("/simple/price") ? 10_000 : 60_000)) return await was.answer;
  const [to, headers] = addressed(url), until = Date.now() + LONGEST, turn = line.then(async () => { while (Date.now() < until) { const r = await once(to, ms, headers); if (r.status !== 429) return r.data; const wait = Math.min(20, r.wait || 10) * 1000; if (Date.now() + wait >= until) return null; await pause(wait); } return null; });
  line = turn.catch(() => null); held.set(url, { at: Date.now(), by: globalThis.fetch, answer: turn }); if (held.size > 200) held.delete(held.keys().next().value!);
  const data = await turn; if (data === null) held.delete(url); return data;
}
