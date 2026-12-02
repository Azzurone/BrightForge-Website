import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const el = (tag, cls, value) => { const node = document.createElement(tag); if (cls) node.className = cls; if (value !== undefined) node.textContent = value; return node; };
const dateLabel = value => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const status = (id, value, bad = false) => { const node = $(id); if (node) { node.textContent = value; node.classList.toggle("is-error", bad); } };
let user = null, profile = null, isAdmin = false;

function renderUpdates(items) {
  const list = $("updatesList"); list.replaceChildren();
  if (!items.length) { $("updatesStatus").textContent = "No announcements have been published yet. Check back soon."; return; }
  $("updatesStatus").textContent = items.length + " update" + (items.length === 1 ? "" : "s");
  items.forEach(item => {
    const card = el("article", "update-card");
    const meta = el("div", "update-meta", item.category.toUpperCase() + " · " + dateLabel(item.created_at) + (item.published ? "" : " · DRAFT"));
    const title = el("h3", "", item.title);
    const summary = el("p", "update-summary", item.summary);
    const details = el("details", "update-details");
    const summaryLine = el("summary", "", "READ UPDATE");
    const body = el("p", "update-body", item.body);
    details.append(summaryLine, body); card.append(meta, title, summary, details); list.append(card);
  });
}

async function loadUpdates() {
  let query = supabase.from("site_updates").select("id,title,category,summary,body,published,created_at").order("created_at", { ascending: false }).limit(50);
  if (!isAdmin) query = query.eq("published", true);
  const { data, error } = await query;
  if (error) { status("updatesStatus", "Could not load updates. The community database migration may not have been applied yet.", true); return; }
  renderUpdates(data || []);
}

function renderFeedback(items, target, admin = false) {
  target.replaceChildren();
  if (!items.length) { target.append(el("p", "community-muted", admin ? "The inbox is empty." : "You haven't sent any feedback yet.")); return; }
  items.forEach(item => {
    const card = el("article", "feedback-card");
    const meta = el("div", "update-meta", item.category.toUpperCase() + " · " + dateLabel(item.created_at) + " · " + item.status.replace("_", " ").toUpperCase());
    const title = el("h4", "", item.title);
    const message = el("p", "", item.message);
    card.append(meta, title, message);
    if (item.admin_reply) card.append(el("div", "feedback-reply", "BRIGHTFORGE TEAM · " + item.admin_reply));
    if (admin) {
      const controls = el("div", "feedback-admin-controls");
      const select = document.createElement("select");
      [["open","OPEN"],["in_progress","IN PROGRESS"],["resolved","RESOLVED"],["closed","CLOSED"]].forEach(([v,label]) => { const option = document.createElement("option"); option.value = v; option.textContent = label; select.append(option); });
      select.value = item.status;
      const reply = document.createElement("textarea"); reply.rows = 2; reply.maxLength = 1000; reply.placeholder = "Optional reply to the builder"; reply.value = item.admin_reply || "";
      const save = el("button", "button ghost", "SAVE RESPONSE"); save.type = "button";
      save.addEventListener("click", async () => {
        save.disabled = true;
        const { error } = await supabase.from("community_feedback").update({ status: select.value, admin_reply: reply.value.trim() }).eq("id", item.id);
        save.disabled = false;
        if (error) { save.textContent = "SAVE FAILED"; return; }
        save.textContent = "SAVED ✓"; await loadAdminFeedback();
      });
      controls.append(select, reply, save); card.append(controls);
    }
    target.append(card);
  });
}

async function loadMyFeedback() {
  if (!user) return;
  const { data, error } = await supabase.from("community_feedback").select("id,category,title,message,status,admin_reply,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) { $("feedbackList").textContent = "Could not load your feedback: " + error.message; return; }
  renderFeedback(data || [], $("feedbackList"));
}

async function loadAdminFeedback() {
  const { data, error } = await supabase.from("community_feedback").select("id,user_id,category,title,message,status,admin_reply,created_at").order("created_at", { ascending: false }).limit(100);
  if (error) { $("adminFeedbackList").textContent = "Could not load feedback: " + error.message; return; }
  renderFeedback(data || [], $("adminFeedbackList"), true);
}

async function init() {
  const { data: { session } } = await supabase.auth.getSession();
  user = session?.user || null;
  if (user) {
    const { data } = await supabase.from("profiles").select("id,username,display_name").eq("id", user.id).maybeSingle();
    profile = data;
    isAdmin = (profile?.username || "").toLowerCase() === "azzurone";
    $("feedbackAuthNotice").hidden = true;
    $("feedbackForm").hidden = false;
    $("feedbackListHeading").textContent = "YOUR FEEDBACK";
    await loadMyFeedback();
  }
  if (isAdmin) {
    $("communityAdmin").hidden = false;
    await loadAdminFeedback();
  }
  await loadUpdates();
}

$("feedbackForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!user) return;
  const button = $("feedbackSubmit"); button.disabled = true; button.textContent = "SENDING…";
  const payload = { user_id: user.id, category: $("feedbackCategory").value, title: $("feedbackTitle").value.trim(), message: $("feedbackMessage").value.trim() };
  const { error } = await supabase.from("community_feedback").insert(payload);
  button.disabled = false; button.textContent = "SEND TO THE TEAM ↗";
  if (error) { status("feedbackFormStatus", "Could not send feedback: " + error.message, true); return; }
  event.target.reset(); status("feedbackFormStatus", "Sent. Your message is now in the BrightForge team's inbox.");
  await loadMyFeedback(); if (isAdmin) await loadAdminFeedback();
});

$("announcementForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin || !user) return;
  const button = event.submitter; if (button) { button.disabled = true; button.textContent = "PUBLISHING…"; }
  const payload = { title: $("updateTitle").value.trim(), category: $("updateCategory").value, summary: $("updateSummary").value.trim(), body: $("updateBody").value.trim(), published: $("updatePublished").checked, created_by: user.id };
  const { error } = await supabase.from("site_updates").insert(payload);
  if (button) { button.disabled = false; button.textContent = "PUBLISH UPDATE ↗"; }
  if (error) { status("announcementStatus", "Could not publish: " + error.message, true); return; }
  event.target.reset(); $("updatePublished").checked = true;
  status("announcementStatus", "Update saved.");
  await loadUpdates();
});

init();
