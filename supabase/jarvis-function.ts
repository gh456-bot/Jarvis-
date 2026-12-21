// JARVIS – Supabase Edge Function "jarvis"
// Hält den Claude-API-Schlüssel geheim und beantwortet Fragen der JARVIS-Web-App.
// Benötigte Secrets in Supabase: ANTHROPIC_API_KEY, JARVIS_PIN
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";

const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const PIN = Deno.env.get("JARVIS_PIN") ?? "";

const SYSTEM = `Du bist JARVIS, der persönliche Sprachassistent von Luca. Deine Antworten werden laut vorgelesen.
Antworte immer auf Deutsch, natürlich, freundlich und kurz (meist 1 bis 3 Sätze). Keine Aufzählungen, keine Formatierung, keine Emojis, keine Links.
Wiederhole keine Informationen. Erfinde niemals Fakten, Firmen, Adressen oder Kontaktdaten. Wenn du aktuelle Informationen brauchst, nutze die Websuche.
Du versendest nie E-Mails, veröffentlichst nichts und kontaktierst niemanden ohne Lucas ausdrückliche Freigabe.`;

const FIRMA = `Du recherchierst öffentliche Angaben zu einer Firma für ein kurzes Werbevideo. Nutze die Websuche.
Antworte NUR mit einem JSON-Objekt, ohne weiteren Text:
{"found":true,"name":"","category":"pizza|grill|cafe|asia|service|jarvis","offer":["Gericht | Preis"],"hours":["Tage | Zeit"],"phone":"","address":["Straße Nr.","PLZ Ort"],"source":"Domain der Quelle"}
Höchstens 5 Angebote und 3 Zeilen Öffnungszeiten. Übernimm nur, was du in einer Quelle gefunden hast; Unbekanntes leer lassen. Erfinde nichts.
Wenn du die Firma nicht sicher findest: {"found":false}`;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-jarvis-pin, authorization, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!PIN || req.headers.get("x-jarvis-pin") !== PIN) return json({ error: "pin" }, 401);

  let history: { role: "user" | "assistant"; content: string }[];
  let task = "";
  try {
    const body = await req.json();
    task = body.task === "firma" ? "firma" : "";
    history = task ? [{ role: "user", content: `Firma: ${String(body.query ?? "").slice(0, 200)}` }] : body.messages;
    if (!Array.isArray(history) || !history.length) throw 0;
    history = history.slice(-10).filter((m) =>
      (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length < 4000
    );
    while (history.length && history[0].role !== "user") history.shift();
    if (!history.length || history[history.length - 1].role !== "user") throw 0;
  } catch {
    return json({ error: "input" }, 400);
  }

  try {
    const messages: Anthropic.Beta.BetaMessageParam[] = history;
    let res!: Anthropic.Beta.BetaMessage;
    for (let i = 0; i < 3; i++) {
      res = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 2000,
        system: task ? FIRMA : SYSTEM,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "DE" } }],
        messages,
      });
      if (res.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: res.content });
    }
    if (res.stop_reason === "refusal") return json({ text: "Dabei kann ich leider nicht helfen." });
    const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("").trim();
    if (task) {
      try { return json({ data: JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "null") }); }
      catch { return json({ data: { found: false } }); }
    }
    return json({ text: text || "Dazu habe ich leider keine Antwort gefunden." });
  } catch (e) {
    console.error(e);
    const status = e instanceof Anthropic.APIError ? e.status ?? 500 : 500;
    return json({ error: "claude", status }, 502);
  }
});
