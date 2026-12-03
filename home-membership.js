import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const section = document.querySelector(".membership-home");
if (section) {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const applyForUser = async (user) => {
      if (!user) {
        section.hidden = false;
        return;
      }
      const { data, error } = await supabase
        .from("founder_memberships")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      // Fail open: only hide the plans when founder status is positively confirmed.
      if (error) {
        console.error("BrightForge founder membership lookup failed:", error);
        section.hidden = false;
        return;
      }
      section.hidden = !!data;
    };

    const { data: { session } } = await supabase.auth.getSession();
    await applyForUser(session?.user || null);

    supabase.auth.onAuthStateChange((_event, sessionNow) => {
      void applyForUser(sessionNow?.user || null);
    });
  } catch (error) {
    console.error("Could not check homepage membership visibility:", error);
    section.hidden = false;
  }
}
