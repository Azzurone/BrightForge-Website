import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user = null, projects = [], filter = "all";

function notice(id, text, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("is-error", error);
}
function safeCover(url) {
  return /^https:\/\//i.test(url || "") ? url : "";
}
function projectCard(project, editable = false) {
  const card = document.createElement("article");
  card.className = "studio-project-card";
  if (project.cover_url && safeCover(project.cover_url)) {
    const img = document.createElement("img");
    img.className = "studio-project-cover";
    img.src = safeCover(project.cover_url);
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => img.remove();
    card.append(img);
  }
  const body = document.createElement("div");
  body.className = "studio-project-body";
  const meta = document.createElement("div");
  meta.className = "studio-project-meta";
  meta.textContent = (project.category || "CREATIVE") + " · " + (project.status || "published").replace("_"," ").toUpperCase();
  const title = document.createElement("h3");
  title.textContent = project.title;
  const desc = document.createElement("p");
  desc.textContent = project.description;
  const progress = document.createElement("div");
  progress.className = "studio-progress";
  const track = document.createElement("span");
  const fill = document.createElement("i");
  fill.style.width = Math.max(0, Math.min(100, Number(project.progress) || 0)) + "%";
  track.append(fill);
  const percent = document.createElement("small");
  percent.textContent = (Number(project.progress) || 0) + "%";
  progress.append(track, percent);
  body.append(meta, title, desc, progress);
  if (editable) {
    const edit = document.createElement("button");
    edit.className = "studio-edit-button";
    edit.type = "button";
    edit.textContent = "OPEN PROJECT ↗";
    edit.addEventListener("click", () => openEditor(project));
    body.append(edit);
  } else {
    const creator = document.createElement("small");
    creator.className = "studio-creator";
    creator.textContent = "BRIGHTFORGE CREATOR";
    body.append(creator);
  }
  card.append(body);
  return card;
}
function renderProjects() {
  const term = $("projectSearch").value.trim().toLowerCase();
  const visible = projects.filter(p => (filter === "all" || p.status === filter) &&
    (!term || [p.title,p.description,p.category].join(" ").toLowerCase().includes(term)));
  const grid = $("projectGrid");
  grid.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "studio-empty";
    empty.innerHTML = "<strong>Nothing here. Yet.</strong><p>Create a project to give your next idea a place to grow.</p>";
    grid.append(empty);
  } else visible.forEach(p => grid.append(projectCard(p, true)));
  $("statAll").textContent = projects.length;
  $("statProgress").textContent = projects.filter(p => p.status === "in_progress").length;
  $("statPublished").textContent = projects.filter(p => p.status === "published").length;
}
async function loadProjects() {
  notice("studioMessage", "Loading your projects…");
  const { data, error } = await supabase.from("creative_projects").select("*").eq("owner_id", user.id).order("updated_at", {ascending:false});
  if (error) { notice("studioMessage", "Could not load projects. Apply the Studio database setup in Supabase first. " + error.message, true); return; }
  projects = data || [];
  renderProjects();
  notice("studioMessage", projects.length ? projects.length + " project" + (projects.length === 1 ? "" : "s") + " in your workspace." : "Your workspace is ready for its first idea.");
}
async function loadPublicProjects() {
  const { data, error } = await supabase.from("creative_projects").select("id,title,category,description,cover_url,progress,created_at").eq("status","published").order("updated_at",{ascending:false}).limit(24);
  const grid = $("publicProjectGrid");
  grid.replaceChildren();
  if (error) { notice("publicProjectMessage", "Published projects will appear here once the Studio database is configured.", true); return; }
  if (!data?.length) { notice("publicProjectMessage", "No public projects yet. Be the first to publish one."); return; }
  data.forEach(p => grid.append(projectCard({...p,status:"published"},false)));
  notice("publicProjectMessage", data.length + " published project" + (data.length === 1 ? "" : "s") + " from the community.");
}
function openEditor(project = null) {
  $("projectForm").reset();
  $("projectId").value = project?.id || "";
  $("projectName").value = project?.title || "";
  $("projectCategory").value = project?.category || "";
  $("projectDescription").value = project?.description || "";
  $("projectProgress").value = project?.progress ?? 0;
  $("progressOutput").value = (project?.progress ?? 0) + "%";
  $("projectStatus").value = project?.status || "draft";
  $("projectCover").value = project?.cover_url || "";
  $("editorTitle").innerHTML = project ? "REFINE YOUR <span>PROJECT.</span>" : "START SOMETHING <span>NEW.</span>";
  $("editorEyebrow").textContent = project ? "EDIT PROJECT" : "NEW PROJECT";
  $("deleteProject").hidden = !project;
  $("projectEditor").hidden = false;
  $("projectEditor").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeEditor() { $("projectEditor").hidden = true; $("projectForm").reset(); }
async function saveProject(event) {
  event.preventDefault();
  const title = $("projectName").value.trim();
  const description = $("projectDescription").value.trim();
  const cover = $("projectCover").value.trim();
  if (description.length < 20) return notice("editorMessage", "Please write at least 20 characters about your project.", true);
  if (cover && !safeCover(cover)) return notice("editorMessage", "Cover image URLs must start with https://", true);
  const payload = {
    owner_id: user.id, title, category: $("projectCategory").value, description,
    progress: Number($("projectProgress").value), status: $("projectStatus").value, cover_url: cover
  };
  const id = $("projectId").value;
  $("saveProject").disabled = true;
  notice("editorMessage", "Saving your project…");
  const result = id
    ? await supabase.from("creative_projects").update(payload).eq("id",id).eq("owner_id",user.id).select().single()
    : await supabase.from("creative_projects").insert(payload).select().single();
  $("saveProject").disabled = false;
  if (result.error) return notice("editorMessage", "Could not save project: " + result.error.message, true);
  closeEditor();
  await loadProjects();
  await loadPublicProjects();
}
async function deleteProject() {
  const id = $("projectId").value;
  if (!id || !confirm("Delete this project permanently?")) return;
  $("deleteProject").disabled = true;
  const { error } = await supabase.from("creative_projects").delete().eq("id",id).eq("owner_id",user.id);
  $("deleteProject").disabled = false;
  if (error) return notice("editorMessage", "Could not delete project: " + error.message, true);
  closeEditor();
  await loadProjects();
  await loadPublicProjects();
}
async function init() {
  const { data: { session } } = await supabase.auth.getSession();
  user = session?.user || null;
  if (!user) $("studioAuth").hidden = false;
  else {
    $("studioWorkspace").hidden = false;
    $("studioWelcome").textContent = "Signed in as " + (user.user_metadata?.display_name || user.email || "BrightForge creator") + ".";
    await loadProjects();
  }
  await loadPublicProjects();
}
$("newProjectButton").addEventListener("click", () => openEditor());
$("closeEditor").addEventListener("click", closeEditor);
$("cancelEditor").addEventListener("click", closeEditor);
$("projectForm").addEventListener("submit", saveProject);
$("deleteProject").addEventListener("click", deleteProject);
$("projectProgress").addEventListener("input", () => $("progressOutput").value = $("projectProgress").value + "%");
$("projectSearch").addEventListener("input", renderProjects);
document.querySelectorAll(".studio-tabs button").forEach(button => button.addEventListener("click", () => {
  filter = button.dataset.filter;
  document.querySelectorAll(".studio-tabs button").forEach(b => b.classList.toggle("active", b === button));
  renderProjects();
}));
init();
