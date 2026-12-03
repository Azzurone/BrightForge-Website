import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign in required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY")!;
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY")!;
  if (!supabaseUrl || !anonKey || !serviceKey || !vapidPublic || !vapidPrivate) {
    return json({ error: "Push service secrets are not configured." }, 500);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

  let input: { message_id?: string };
  try { input = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!input.message_id) return json({ error: "message_id is required" }, 400);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: message, error: messageError } = await admin
    .from("bf_chat_messages")
    .select("id,room_type,sender_id,recipient_id")
    .eq("id", input.message_id)
    .single();
  if (messageError || !message || message.sender_id !== authData.user.id || message.room_type !== "dm" || !message.recipient_id) {
    return json({ error: "Message not found or not authorized" }, 403);
  }

  const [{ data: sender }, { data: subscriptions, error: subError }] = await Promise.all([
    admin.from("profiles").select("username,display_name").eq("id", message.sender_id).single(),
    admin.from("bf_push_subscriptions").select("endpoint,subscription").eq("user_id", message.recipient_id)
  ]);
  if (subError) return json({ error: "Could not load recipient subscriptions" }, 500);
  if (!subscriptions?.length) return json({ sent: 0, reason: "Recipient has no enabled devices" });

  webpush.setVapidDetails(
    "https://azzurone.github.io/BrightForge-Website/",
    vapidPublic,
    vapidPrivate
  );
  const payload = JSON.stringify({
    title: sender?.display_name || sender?.username || "BrightForge builder",
    body: "You have a new direct message.",
    tag: "brightforge-dm-" + message.sender_id,
    url: "./chat.html?dm=" + encodeURIComponent(sender?.username || "")
  });

  let sent = 0;
  await Promise.all((subscriptions || []).map(async row => {
    try {
      await webpush.sendNotification(row.subscription, payload);
      sent++;
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("bf_push_subscriptions").delete().eq("endpoint", row.endpoint);
      } else {
        console.error("Push delivery failed:", statusCode || error);
      }
    }
  }));
  return json({ sent });
});
