import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let activeChannel = null;
let activeUserId = null;

async function startPresence(user) {
  if (!user || activeUserId === user.id) return;
  if (activeChannel) {
    await supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
  activeUserId = user.id;
  try {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("username,display_name")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !profile || activeUserId !== user.id) return;

    const channel = supabase.channel("brightforge-member-presence", {
      config: { presence: { key: user.id } }
    });
    activeChannel = channel;

    channel.on("presence", { event: "sync" }, () => {
      const online = Object.values(channel.presenceState()).flat().map(item => ({
        user_id: item.user_id,
        username: item.username,
        display_name: item.display_name
      }));
      window.bfOnlineMembers = online;
      window.dispatchEvent(new CustomEvent("bf-presence-update", { detail: online }));
    });

    channel.subscribe(async status => {
      if (status === "SUBSCRIBED" && activeChannel === channel) {
        await channel.track({
          user_id: user.id,
          username: profile.username,
          display_name: profile.display_name,
          online_at: new Date().toISOString()
        });
      }
    });
  } catch (error) {
    console.warn("BrightForge presence could not start:", error);
  }
}

supabase.auth.onAuthStateChange((_event, session) => {
  const user = session?.user || null;
  if (user) {
    setTimeout(() => { void startPresence(user); }, 0);
  } else {
    activeUserId = null;
    if (activeChannel) {
      const channel = activeChannel;
      activeChannel = null;
      void supabase.removeChannel(channel);
    }
    window.bfOnlineMembers = [];
    window.dispatchEvent(new CustomEvent("bf-presence-update", { detail: [] }));
  }
});

window.addEventListener("pagehide", () => {
  if (activeChannel) void activeChannel.untrack();
}, { once: true });
