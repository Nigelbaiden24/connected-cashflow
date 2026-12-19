// One streamed chat request. Each message is sent to the AI once, with the signed-in person's own session.
import { supabase } from "@/integrations/supabase/client";

export interface ChatMessage { role: "user" | "assistant"; content: string }
const KEEP = 24, KEEP_CHARS = 60_000;

/** The latest part of a long conversation. The newest message always goes in whole. */
export function recentMessages(all: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  let size = 0;
  for (let i = all.length - 1; i >= 0 && out.length < KEEP; i--) {
    size += (all[i].content ?? "").length;
    if (out.length && size > KEEP_CHARS) break;
    out.unshift(all[i]);
  }
  return out;
}

export async function streamChatOnce(fn: string, messages: ChatMessage[], onDelta: (chunk: string) => void): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Please sign in to use the assistant.");
  const base = import.meta.env.VITE_SUPABASE_URL || "https://wlsmdcdfyudtvbnbqfmn.supabase.co";
  const resp = await fetch(`${base}/functions/v1/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ messages: recentMessages(messages), stream: true }),
  });
  if (!resp.ok) {
    const detail = await resp.text();
    console.error("Stream error:", resp.status, detail);
    if (resp.status === 401) throw new Error("Please sign in again to use the assistant.");
    if (resp.status === 429) throw new Error("Rate limit exceeded. Please try again later.");
    if (resp.status === 402) throw new Error("AI credits depleted. Please contact support.");
    throw new Error(`The assistant could not reply (${resp.status}).`);
  }
  if (!(resp.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const content = (await resp.json())?.choices?.[0]?.message?.content;
    if (content) onDelta(content);
    return;
  }
  if (!resp.body) throw new Error("No response body");
  const reader = resp.body.getReader(), decoder = new TextDecoder();
  let buffer = "";
  const take = (line: string): boolean => {
    if (!line.startsWith("data: ")) return false;
    const data = line.slice(6).trim();
    if (data === "[DONE]") return true;
    try {
      const content = JSON.parse(data).choices?.[0]?.delta?.content;
      if (content) onDelta(content);
    } catch { /* a keep-alive or partial line */ }
    return false;
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (take(line)) { void reader.cancel(); return; }
  }
  take(buffer);
}
