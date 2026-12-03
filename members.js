import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const list = document.getElementById("membersList");
const onlineCount = document.getElementById("onlineCount");
const totalCount = document.getElementById("totalCount");
const status = document.getElementById("membersStatus");
const search = document.getElementById("memberSearch");

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let allMembers = [];
let onlineIds = new Set();

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function initials(name) {
  return (name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
}

function render() {
  const term = (search?.value || "").trim().toLowerCase();
  const filtered = allMembers.filter(member =>
    (member.display_name || "").toLowerCase().includes(term) ||
    (member.username || "").toLowerCase().includes(term)
  );
  const online = filtered.filter(member => onlineIds.has(member.id))
    .sort((a,b) => (a.display_name || a.username).localeCompare(b.display_name || b.username));
  const offline = filtered.filter(member => !onlineIds.has(member.id))
    .sort((a,b) => (a.display_name || a.username).localeCompare(b.display_name || b.username));

  onlineCount.textContent = String(onlineIds.size);
  totalCount.textContent = String(allMembers.length);

  const group = (title, members, isOnline) => {
    if (!members.length) return "";
    return `<section class="member-group">
      <div class="member-group-title">${title} — ${members.length}</div>
      <div class="member-rows">${members.map(member => {
        const name = escapeHTML(member.display_name || member.username);
        const username = escapeHTML(member.username);
        const avatar = member.avatar_url
          ? `<img src="${escapeHTML(member.avatar_url)}" alt="" loading="lazy">`
          : `<span>${escapeHTML(initials(member.display_name || member.username))}</span>`;
        return `<a class="member-row" href="account.html?user=${encodeURIComponent(member.username)}">
          <span class="member-avatar">${avatar}<i class="presence-dot ${isOnline ? "is-online" : ""}"></i></span>
          <span class="member-identity"><b>${name}</b><small>@${username}</small></span>
          <span class="member-state ${isOnline ? "is-online" : ""}">${isOnline ? "Online" : "Offline"}</span>
        </a>`;
      }).join("")}</div>
    </section>`;
  };

  list.innerHTML = group("ONLINE", online, true) + group("OFFLINE", offline, false);
  if (!filtered.length) list.innerHTML = '<div class="members-empty">No members match that search.</div>';
  if (!online.length && !offline.length) list.innerHTML = '<div class="members-empty">No members to display yet.</div>';
  status.textContent = "Member list updated live.";
}

function applyPresence(items = []) {
  onlineIds = new Set(items.map(item => item.user_id).filter(Boolean));
  render();
}

search?.addEventListener("input", render);
window.addEventListener("bf-presence-update", event => applyPresence(event.detail));

(async () => {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url")
      .order("display_name", { ascending: true });
    if (error) throw error;
    allMembers = data || [];
    applyPresence(window.bfOnlineMembers || []);
  } catch (error) {
    console.error("Could not load BrightForge members:", error);
    status.textContent = "Couldn't load members. Please refresh and try again.";
    list.innerHTML = '<div class="members-empty">The member directory is temporarily unavailable.</div>';
  }
})();
