import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

(async () => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const userId = session.user.id;
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("username,display_name")
      .eq("id", userId)
      .maybeSingle();
    if (error || !profile) return;

    const channel = supabase.channel("brightforge-member-presence", {
      config: { presence: { key: userId } }
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const online = Object.values(state).flat().map(item => ({
        user_id: item.user_id,
        username: item.username,
        display_name: item.display_name
      }));
      window.bfOnlineMembers = online;
      window.dispatchEvent(new CustomEvent("bf-presence-update", { detail: online }));
    });

    channel.subscribe(async status => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          user_id: userId,
          username: profile.username,
          display_name: profile.display_name,
          online_at: new Date().toISOString()
        });
      }
    });

    window.addEventListener("pagehide", () => {
      void channel.untrack();
    }, { once: true });
  } catch (error) {
    console.warn("BrightForge presence could not start:", error);
  }
})();
