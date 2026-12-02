import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const root = document.getElementById("homeUpdates");
if (root) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const node = (tag, className, value) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined) item.textContent = value;
    return item;
  };
  const dateLabel = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  };

  try {
    const { data, error } = await supabase
      .from("site_updates")
      .select("id,title,category,summary,body,created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(3);

    root.replaceChildren();
    if (error) throw error;

    if (!data?.length) {
      const empty = node("div", "dispatch-empty");
      empty.append(
        node("span", "dispatch-empty-mark", "✦"),
        node("strong", "", "The notice board is quiet."),
        node("p", "", "When the team posts an announcement or event, it will appear here. In the meantime, come say hello.")
      );
      root.append(empty);
    } else {
      data.forEach(update => {
        const card = node("article", "home-update");
        const meta = node("div", "home-update-meta", (update.category || "UPDATE").toUpperCase() + "  /  " + dateLabel(update.created_at));
        const title = node("h3", "", update.title || "BrightForge update");
        const summary = node("p", "", update.summary || "");
        card.append(meta, title, summary);
        if (update.body) {
          const details = node("details", "home-update-details");
          details.append(node("summary", "", "READ MORE"), node("p", "", update.body));
          card.append(details);
        }
        root.append(card);
      });
    }
  } catch (error) {
    root.replaceChildren();
    const fallback = node("div", "dispatch-empty");
    fallback.append(
      node("strong", "", "The notice board couldn't connect."),
      node("p", "", "You can still find official updates and talk with the team in the Community Hub.")
    );
    root.append(fallback);
  }
}
