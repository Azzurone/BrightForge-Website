// Public endpoint returns only fields approved for the BrightForge website.
// Keep the private Minecraft address in Supabase Function Secrets as MC_SERVER_HOST.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "no-store",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const host = Deno.env.get("MC_SERVER_HOST");
  if (!host) {
    return new Response(JSON.stringify({ error: "Status is not configured" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const upstream = await fetch(
      "https://api.mcstatus.io/v2/status/java/" + encodeURIComponent(host),
      {
        headers: {
          "Accept": "application/json",
          "User-Agent": "BrightForgeServerStatus/1.0",
        },
        cache: "no-store",
      },
    );

    if (!upstream.ok) {
      throw new Error("Upstream status service unavailable");
    }

    const result = await upstream.json();
    const online = result.online === true;

    return new Response(JSON.stringify({
      online,
      playersOnline: online && Number.isFinite(result.players?.online)
        ? result.players.online
        : null,
      playersMax: online && Number.isFinite(result.players?.max)
        ? result.players.max
        : null,
      version: online && typeof result.version?.name_clean === "string"
        ? result.version.name_clean
        : online && typeof result.version?.name_raw === "string"
          ? result.version.name_raw
          : null,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Status temporarily unavailable" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
