// יציאת גיבוי (לוח נתב"ג): GET /api/tlv?dir=A (נחיתות) או dir=D (המראות) בנתב"ג
import { tlvBoard } from "../lib/tlv.mjs";
import { allow, clientIp } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export async function GET(request) {
  if (!allow("tlv:" + clientIp(request), 60)) return json(request, { error: "too many requests" }, 429, { "Retry-After": "60" });
  const dir = new URL(request.url).searchParams.get("dir") === "D" ? "D" : "A";
  try {
    // המקור מתעדכן כל 15 דקות: המטמון שומר 5 דקות, כדי לא להציף את data.gov.il
    return json(request, await tlvBoard(dir), 200, { "Cache-Control": "public, max-age=120", "CDN-Cache-Control": "max-age=300" });
  } catch {
    return json(request, { error: "board unavailable" }, 502);
  }
}
