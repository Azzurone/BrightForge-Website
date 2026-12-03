import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const $ = (id) => document.getElementById(id);
const configured = SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_SUPABASE") &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");

const setupNotice = $("accountSetupNotice");
const authShell = $("authShell");
const dashboard = $("dashboard");
const publicProfile = $("publicProfile");
const authMessage = $("authMessage");
const profileMessage = $("profileMessage");
let supabase = null;
let currentUser = null;

function message(target, text, isError = false) {
  if (!target) return;
  target.textContent = text;
  target.style.color = isError ? "#ffadad" : "#8edaff";
}
function show(element, visible) { element?.classList.toggle("account-hidden", !visible); }
function setSubscriptionPlansVisible(visible) {
  const section = $("memberships");
  if (section) section.hidden = !visible;
  const link = $("exploreMembershipsLink");
  if (link) link.hidden = !visible;
}
function safeAvatar(url, container, fallback) {
  container.replaceChildren();
  if (url && /^https:\/\//i.test(url)) {
    const img = document.createElement("img");
    img.src = url;
    img.alt = "Player avatar";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => { container.textContent = fallback; };
    container.append(img);
  } else container.textContent = fallback;
}
function setBanner(url, container) {
  container.style.backgroundImage = url && /^https:\/\//i.test(url) ? `linear-gradient(90deg,#10192366,#10192322),url("${url}")` : "";
}
function renderBuildPreview(images) {
  const target = $("buildPreview");
  if (!target) return;
  target.replaceChildren();
  images.forEach((url, index) => { const img = document.createElement("img"); img.src = url; img.alt = "Build portfolio image " + (index + 1); target.append(img); });
}
async function uploadImage(file, folder) {
  if (!file) return null;
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Each image must be 5 MB or smaller.");
  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const path = currentUser.id + "/" + folder + "-" + Date.now() + "-" + Math.random().toString(36).slice(2) + "." + ext;
  const { error } = await supabase.storage.from("brightforge-media").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("brightforge-media").getPublicUrl(path).data.publicUrl;
}
function initials(name) {
  return (name || "BF").trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() || "BF";
}
function switchTab(tab) {
  const login = tab === "login";
  $("loginTab").setAttribute("aria-selected", String(login));
  $("signupTab").setAttribute("aria-selected", String(!login));
  show($("loginForm"), login);
  show($("signupForm"), !login);
  show($("recoveryForm"), false);
  show($("loginTab"), true);
  show($("signupTab"), true);
  message(authMessage, "");
}
$("loginTab").addEventListener("click", () => switchTab("login"));
$("signupTab").addEventListener("click", () => switchTab("signup"));

function displayAuth() {
  setSubscriptionPlansVisible(true);
  show(authShell, true);
  show(dashboard, false);
  show(publicProfile, false);
}
function milestones(profile) {
  const list = [];
  if (profile.username && profile.display_name) list.push(["First Steps","Created a BrightForge builder identity"]);
  if (profile.minecraft_java || profile.minecraft_bedrock) list.push(["Connected Builder","Added a Minecraft identity"]);
  const count = (profile.build_images || []).length;
  if (count >= 1) list.push(["First Showcase","Published a build to your portfolio"]);
  if (count >= 3) list.push(["Gallery Keeper","Published three portfolio builds"]);
  if (count >= 6) list.push(["Master Archivist","Filled all six portfolio slots"]);
  return list;
}
function renderMilestones(target, profile) {
  if (!target) return;
  target.replaceChildren();
  const earned = milestones(profile);
  if (!earned.length) { target.textContent = "Your milestones will appear as you build your profile."; return; }
  earned.forEach(([name, description]) => { const item = document.createElement("div"); item.className = "achievement-chip"; const strong = document.createElement("strong"); strong.textContent = name; const small = document.createElement("small"); small.textContent = description; item.append(strong, small); target.append(item); });
}
function renderProfile(profile) {
  $("dashboardName").textContent = profile.display_name || "BrightForge Builder";
  $("dashboardUsername").textContent = "@" + profile.username;
  $("profileDisplayName").value = profile.display_name || "";
  $("profileUsername").value = profile.username || "";
  $("profileJava").value = profile.minecraft_java || "";
  $("profileBedrock").value = profile.minecraft_bedrock || "";
  $("profileAvatarUrl").value = profile.avatar_url || "";
  $("profileBannerUrl").value = profile.banner_url || "";
  window.brightForgeBuildImages = [...(profile.build_images || [])];
  renderBuildPreview(window.brightForgeBuildImages);
  setBanner(profile.banner_url, $("dashboardBanner"));
  renderMilestones($("dashboardAchievements"), profile);
  $("profileBio").value = profile.bio || "";
  safeAvatar(profile.avatar_url, $("dashboardAvatar"), initials(profile.display_name));
  const url = new URL("account.html", window.location.href);
  url.searchParams.set("user", profile.username);
  $("publicProfileLink").href = url.toString();
}

async function loadMembership() {
  const name = $("membershipPlanName"), status = $("membershipStatusText");
  if (!currentUser || !name || !status) { setSubscriptionPlansVisible(true); return; }

  const membershipCard = name.closest(".membership-account-card");
  const { data: founder, error: founderError } = await supabase
    .from("founder_memberships")
    .select("user_id")
    .eq("user_id", currentUser.id)
    .maybeSingle();
  const isFounder = !!founder && !founderError;
  membershipCard?.classList.toggle("forge-infinity-active", isFounder);
  if (founderError) console.error("Forge Infinty founder lookup failed:", founderError);

  const { data, error } = await supabase
    .from("memberships")
    .select("plan,status,expires_at")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  // Founder recognition is independent of the paid membership table.
  // Never let a memberships-table error hide an assigned founder tier.
  if (error) console.error("BrightForge membership lookup failed:", error);
  if (error && isFounder) {
    setSubscriptionPlansVisible(false);
    name.textContent = "FORGE INFINTY";
    status.textContent = "Founding member · Permanent crystal recognition · Not purchasable";
    return;
  }
  if (error) {
    setSubscriptionPlansVisible(true);
    name.textContent = "MEMBERSHIP STATUS";
    status.textContent = "Membership data could not be loaded. Please refresh and try again.";
    return;
  }
  const expiryPassed = !!data?.expires_at && new Date(data.expires_at).getTime() <= Date.now();
  const activePaidPlan = !!data && data.status === "active" && !expiryPassed && ["forge_plus", "forge_eternal"].includes(data.plan);
  setSubscriptionPlansVisible(!(isFounder || activePaidPlan));
  if (!data || data.status !== "active" || expiryPassed) {
    name.textContent = isFounder ? "FORGE INFINTY" : "FREE BUILDER";
    status.textContent = isFounder
      ? "Founding member · Permanent crystal recognition · Not purchasable"
      : "You currently have a free BrightForge account. You can support the community when memberships open.";
    return;
  }
  membershipCard?.classList.toggle("forge-x-active", data.plan === "forge_x");
  membershipCard?.classList.toggle("forge-eternal-active", data.plan === "forge_eternal");
  if (data.plan === "forge_x") {
    name.textContent = "FORGEX";
    status.textContent = "Private owner membership · Active · Reserved for Azzurone";
  } else if (data.plan === "forge_eternal") {
    name.textContent = "FORGE ETERNAL";
    status.textContent = "Lifetime supporter membership · Active";
  } else {
    name.textContent = "FORGE PLUS";
    status.textContent = "Forge Plus membership · Active" + (data.expires_at ? " · Renews/ends " + new Date(data.expires_at).toLocaleDateString() : "");
  }
  if (isFounder) status.textContent += " · Forge Infinty founding member · Permanent recognition";
}

async function loadOwnProfile() {
  if (!currentUser) return displayAuth();
  let { data, error } = await supabase.from("profiles").select("*").eq("id", currentUser.id).single();

  // Accounts created before the profiles table/trigger existed won't have a profile row.
  // Create that missing row on first successful login.
  if (error && error.code === "PGRST116") {
    const metadata = currentUser.user_metadata || {};
    const requested = String(metadata.username || "").trim().toLowerCase();
    const username = /^[a-z0-9_]{3,20}$/.test(requested)
      ? requested
      : "builder_" + currentUser.id.replace(/-/g, "").slice(0, 12);
    const displayName = String(metadata.display_name || "BrightForge Builder").trim().slice(0, 32) || "BrightForge Builder";
    const created = await supabase.from("profiles").upsert({
      id: currentUser.id,
      username,
      display_name: displayName
    }, { onConflict: "id" }).select("*").single();
    data = created.data;
    error = created.error;
  }

  if (error) {
    displayAuth();
    message(authMessage, "Profile setup failed: " + error.message + " (code: " + (error.code || "unknown") + "). Please send us this error text.", true);
    return;
  }
  show(authShell, false);
  show(publicProfile, false);
  show(dashboard, true);
  renderProfile(data);
  await loadMembership();
}
async function loadPublicProfile(username) {
  show(authShell, false);
  show(dashboard, false);
  show(publicProfile, true);
  const { data, error } = await supabase.from("profiles").select("id,username,display_name,minecraft_java,minecraft_bedrock,bio,avatar_url,banner_url,build_images").eq("username", username.toLowerCase()).single();
  if (error || !data) {
    $("publicName").textContent = "Builder not found";
    $("publicUsername").textContent = "This profile may not exist.";
    ["publicBio","publicJava","publicBedrock"].forEach(id => $(id).textContent = "—");
    return;
  }
  $("publicName").textContent = data.display_name;
  addProfileChatButton(data);
  $("publicUsername").textContent = "@" + data.username;
  const publicBadge = $("publicMembershipBadge");
  if (publicBadge) {
    const { data: publicMembership } = await supabase.from("public_membership_badges").select("plan").eq("user_id", data.id).maybeSingle();
    const isForgeX = publicMembership?.plan === "forge_x";
    publicBadge.hidden = !isForgeX;
    publicBadge.textContent = "✦ FORGEX · OWNER";
  }
  const founderBadge = $("publicFounderBadge");
  if (founderBadge) {
    const { data: founder, error: founderError } = await supabase
      .from("founder_memberships")
      .select("user_id")
      .eq("user_id", data.id)
      .maybeSingle();
    if (founderError) console.error("Public Forge Infinty badge lookup failed:", founderError);
    founderBadge.hidden = !founder || !!founderError;
  }
  $("publicBio").textContent = data.bio || "This builder hasn't added a bio yet.";
  $("publicJava").textContent = data.minecraft_java || "Not provided";
  $("publicBedrock").textContent = data.minecraft_bedrock || "Not provided";
  safeAvatar(data.avatar_url, $("publicAvatar"), initials(data.display_name));
  setBanner(data.banner_url, $("publicBanner"));
  renderMilestones($("publicAchievements"), data);
  const builds = $("publicBuilds"); builds.replaceChildren();
  (data.build_images || []).forEach((url, index) => { const img = document.createElement("img"); img.src = url; img.alt = "Build by " + data.display_name + ", image " + (index + 1); builds.append(img); });
}



function addProfileChatButton(peer) {
  document.getElementById("profileChatButton")?.remove();
  const header = $("publicAvatar")?.parentElement;
  if (!header || !peer?.id) return;
  const button = document.createElement("button");
  button.id = "profileChatButton";
  button.type = "button";
  button.className = "profile-chat-open";
  button.innerHTML = '<span aria-hidden="true">✉</span> MESSAGE';
  button.addEventListener("click", () => openProfileChat(peer));
  header.append(button);
}
let profileChatChannel = null;
async function openProfileChat(peer) {
  if (!currentUser) {
    const go = confirm("Please log in to your BrightForge account to message this builder. Open the login page?");
    if (go) location.href = "account.html#authShell";
    return;
  }
  if (peer.id === currentUser.id) return;
  let modal = $("profileChatModal");
  if (!modal) {
    modal = document.createElement("section");
    modal.id = "profileChatModal";
    modal.className = "profile-chat-modal";
    modal.innerHTML = '<div class="profile-chat-window" role="dialog" aria-modal="true" aria-labelledby="profileChatTitle"><header><div><small>BRIGHTFORGE DIRECT MESSAGE</small><h3 id="profileChatTitle">Builder</h3></div><button type="button" id="profileChatClose" aria-label="Close chat">×</button></header><div id="profileChatMessages" class="profile-chat-messages" aria-live="polite"></div><form id="profileChatForm"><textarea id="profileChatInput" maxlength="1000" rows="1" placeholder="Write a message…" required></textarea><button type="submit">SEND ↗</button></form><p id="profileChatStatus">Private conversation · Only you and this builder can read it.</p></div>';
    document.body.append(modal);
    $("profileChatClose").addEventListener("click", closeProfileChat);
    modal.addEventListener("click", event => { if (event.target === modal) closeProfileChat(); });
    $("profileChatForm").addEventListener("submit", async event => {
      event.preventDefault();
      const body = $("profileChatInput").value.trim();
      if (!body || !window.bfProfileChatPeer) return;
      const send = event.currentTarget.querySelector("button");
      send.disabled = true;
      const { error } = await supabase.from("bf_chat_messages").insert({
        room_type: "dm", sender_id: currentUser.id,
        recipient_id: window.bfProfileChatPeer.id, body
      });
      send.disabled = false;
      if (error) { $("profileChatStatus").textContent = "Couldn't send: " + error.message; return; }
      $("profileChatInput").value = "";
      await loadProfileChatMessages(window.bfProfileChatPeer);
    });
  }
  window.bfProfileChatPeer = peer;
  $("profileChatTitle").textContent = peer.display_name || peer.username;
  modal.classList.add("is-open");
  $("profileChatInput").focus();
  await loadProfileChatMessages(peer);
  if (profileChatChannel) await supabase.removeChannel(profileChatChannel);
  profileChatChannel = supabase.channel("profile-dm-" + currentUser.id + "-" + peer.id)
    .on("postgres_changes", {event:"INSERT",schema:"public",table:"bf_chat_messages"}, payload => {
      const row = payload.new;
      if (row.room_type === "dm" &&
        ((row.sender_id === currentUser.id && row.recipient_id === peer.id) ||
         (row.sender_id === peer.id && row.recipient_id === currentUser.id))) {
        void loadProfileChatMessages(peer);
      }
    }).subscribe();
}
async function loadProfileChatMessages(peer) {
  const { data, error } = await supabase.from("bf_chat_messages")
    .select("id,sender_id,body,created_at")
    .eq("room_type","dm")
    .or("and(sender_id.eq." + currentUser.id + ",recipient_id.eq." + peer.id + "),and(sender_id.eq." + peer.id + ",recipient_id.eq." + currentUser.id + ")")
    .order("created_at",{ascending:true}).limit(100);
  const target = $("profileChatMessages");
  if (!target) return;
  target.replaceChildren();
  if (error) { $("profileChatStatus").textContent = "Chat database setup may be required: " + error.message; return; }
  if (!data?.length) { const empty=document.createElement("p"); empty.className="profile-chat-empty"; empty.textContent="This is the beginning of your conversation."; target.append(empty); }
  (data||[]).forEach(row => {
    const bubble=document.createElement("div");
    bubble.className="profile-chat-bubble" + (row.sender_id===currentUser.id ? " mine" : "");
    const body=document.createElement("p"); body.textContent=row.body;
    const time=document.createElement("small"); time.textContent=new Date(row.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
    bubble.append(body,time); target.append(bubble);
  });
  target.scrollTop=target.scrollHeight;
}
async function closeProfileChat() {
  $("profileChatModal")?.classList.remove("is-open");
  if (profileChatChannel) { await supabase.removeChannel(profileChatChannel); profileChatChannel=null; }
}

async function searchBuilders() {
  const input = $("builderSearch");
  const status = $("builderSearchStatus");
  const results = $("builderSearchResults");
  const term = input.value.trim().replace(/[,%()]/g, "");
  results.replaceChildren();
  if (term.length < 2) { status.textContent = "Enter at least 2 characters."; return; }
  status.textContent = "Searching builders…";
  const { data, error } = await supabase.from("profiles").select("username,display_name,avatar_url,bio,minecraft_java,minecraft_bedrock").or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%").order("display_name").limit(20);
  if (error) { status.textContent = "Search failed: " + error.message; return; }
  status.textContent = data.length ? data.length + " builder profile(s) found." : "No builders found. Try another name.";
  data.forEach(profile => {
    const card = document.createElement("a"); card.className = "builder-result";
    card.href = "account.html?user=" + encodeURIComponent(profile.username);
    const avatar = document.createElement("div"); avatar.className = "result-avatar";
    if (profile.avatar_url && /^https:\/\//i.test(profile.avatar_url)) { const img = document.createElement("img"); img.src = profile.avatar_url; img.alt = ""; avatar.append(img); } else avatar.textContent = (profile.display_name || "BF").slice(0,2).toUpperCase();
    const info = document.createElement("div"); const name = document.createElement("strong"); name.textContent = profile.display_name; const handle = document.createElement("small"); handle.textContent = "@"+profile.username; const bio = document.createElement("p"); bio.textContent = profile.bio || "BrightForge builder"; info.append(name,handle,bio); card.append(avatar,info); results.append(card);
  });
}


const topProfileButton = $("topProfileButton");
const topProfileMenu = $("topProfileMenu");
topProfileButton?.addEventListener("click", () => {
  const opening = topProfileMenu.hidden;
  topProfileMenu.hidden = !opening;
  topProfileButton.setAttribute("aria-expanded", String(opening));
});
document.addEventListener("click", event => {
  if (topProfileMenu && !event.target.closest(".top-profile-wrap")) {
    topProfileMenu.hidden = true;
    topProfileButton?.setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && topProfileMenu) {
    topProfileMenu.hidden = true;
    topProfileButton?.setAttribute("aria-expanded", "false");
  }
});
$("topMyProfile")?.addEventListener("click", () => {
  topProfileMenu.hidden = true;
  topProfileButton?.setAttribute("aria-expanded", "false");
  if (dashboard?.classList.contains("account-hidden")) {
    $("topAccountAccess")?.click();
    $("authShell")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else $("dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("topAccountAccess")?.addEventListener("click", () => {
  topProfileMenu.hidden = true;
  topProfileButton?.setAttribute("aria-expanded", "false");
  if (!authShell?.classList.contains("account-hidden")) $("authShell")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("topSearchButton")?.addEventListener("click", () => {
  $("builderSearch")?.focus({ preventScroll: true });
  $("builderSearch")?.scrollIntoView({ behavior: "smooth", block: "center" });
});

if (!configured) {
  show(setupNotice, true);
  setupNotice.innerHTML = '<div class="tool-kicker">ONE-TIME BACKEND SETUP REQUIRED</div><h2 style="font-family:Oxanium">Almost ready.</h2><p class="account-muted">The account interface is installed, but it needs BrightForge’s Supabase project URL and public anon/publishable key. The setup instructions are in <b>supabase-schema.sql</b> and <b>supabase-config.js</b> in the website repository. Do not put a service_role key here.</p>';
  displayAuth();
  [...document.querySelectorAll("#authShell input, #authShell button")].forEach(control => control.disabled = true);
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  $("builderSearchButton").addEventListener("click", searchBuilders);
  $("builderSearch").addEventListener("keydown", event => { if (event.key === "Enter") searchBuilders(); });
  const requestedUser = new URLSearchParams(location.search).get("user");
  const hashParams = new URLSearchParams(location.hash.slice(1));
  if (requestedUser) await loadPublicProfile(requestedUser);
  const { data: { session } } = await supabase.auth.getSession();
  currentUser = session?.user || null;
  if (!requestedUser) {
    if (currentUser && hashParams.get("type") !== "recovery") await loadOwnProfile();
    else displayAuth();
  }
  if (hashParams.get("type") === "recovery") {
    show(authShell, true);
    show($("loginForm"), false);
    show($("signupForm"), false);
    show($("loginTab"), false);
    show($("signupTab"), false);
    show($("recoveryForm"), true);
    message(authMessage, "Choose a new password for your BrightForge account.");
  }
  $("recoveryForm").addEventListener("submit", async event => {
    event.preventDefault();
    const password = $("recoveryPassword").value;
    if (password.length < 8) return message(authMessage, "Use at least 8 characters.", true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return message(authMessage, error.message, true);
    history.replaceState(null, "", location.pathname);
    hashParams.delete("type");
    switchTab("login");
    message(authMessage, "Your password has been updated. You can now log in.");
  });

  supabase.auth.onAuthStateChange((_event, sessionNow) => {
    currentUser = sessionNow?.user || null;
    if (!new URLSearchParams(location.search).has("user") && hashParams.get("type") !== "recovery") {
      if (currentUser) loadOwnProfile();
      else displayAuth();
    }
  });

  $("signupForm").addEventListener("submit", async event => {
    event.preventDefault();
    const username = $("signupUsername").value.trim().toLowerCase();
    const displayName = $("signupDisplayName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return message(authMessage, "Username must be 3–20 characters: letters, numbers or underscores.", true);
    message(authMessage, "Creating your account…");
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { username, display_name: displayName }, emailRedirectTo: new URL("account.html", location.href).toString() }
    });
    if (error) return message(authMessage, error.message, true);
    if (data.session) {
      currentUser = data.user;
      await loadOwnProfile();
    } else {
      switchTab("login");
      message(authMessage, "Account created. Check your inbox for the confirmation email, then come back here to log in.");
    }
  });

  $("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    message(authMessage, "Logging in…");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });
    if (error) return message(authMessage, error.message, true);
    currentUser = data.user;
    await loadOwnProfile();
  });

  $("forgotPassword").addEventListener("click", async () => {
    const email = $("loginEmail").value.trim();
    if (!email) return message(authMessage, "Enter your email address first.", true);
    const redirectTo = new URL("account.html", location.href).toString();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    message(authMessage, error ? error.message : "If an account exists for that email, a password reset link has been sent.", !!error);
  });

  $("avatarUpload").addEventListener("change", async event => {
    try { const url = await uploadImage(event.target.files[0], "avatar"); if (url) $("profileAvatarUrl").value = url; message(profileMessage, "Avatar uploaded. Save your profile to publish it."); }
    catch (error) { message(profileMessage, error.message, true); }
    event.target.value = "";
  });
  $("bannerUpload").addEventListener("change", async event => {
    try { const url = await uploadImage(event.target.files[0], "banner"); if (url) $("profileBannerUrl").value = url; message(profileMessage, "Banner uploaded. Save your profile to publish it."); }
    catch (error) { message(profileMessage, error.message, true); }
    event.target.value = "";
  });
  $("buildUploads").addEventListener("change", async event => {
    const files = [...event.target.files];
    if (window.brightForgeBuildImages.length + files.length > 6) { message(profileMessage, "Your portfolio can contain up to 6 images.", true); event.target.value = ""; return; }
    try { for (const file of files) window.brightForgeBuildImages.push(await uploadImage(file, "build")); renderBuildPreview(window.brightForgeBuildImages); message(profileMessage, "Build images uploaded. Save your profile to publish them."); }
    catch (error) { message(profileMessage, error.message, true); }
    event.target.value = "";
  });

  $("profileForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return displayAuth();
    const username = $("profileUsername").value.trim().toLowerCase();
    const avatar = $("profileAvatarUrl").value.trim();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return message(profileMessage, "Username must be 3–20 characters: letters, numbers or underscores.", true);
    if (avatar && !/^https:\/\//i.test(avatar)) return message(profileMessage, "Avatar URL must start with https://", true);
    message(profileMessage, "Saving your profile…");
    const updates = {
      id: currentUser.id, username,
      display_name: $("profileDisplayName").value.trim(),
      minecraft_java: $("profileJava").value.trim(),
      minecraft_bedrock: $("profileBedrock").value.trim(),
      avatar_url: avatar,
      banner_url: $("profileBannerUrl").value.trim(),
      build_images: window.brightForgeBuildImages || [],
      bio: $("profileBio").value.trim()
    };
    const { data, error } = await supabase.from("profiles").upsert(updates).select().single();
    if (error) return message(profileMessage, error.message.includes("profiles_username_key") ? "That profile username is already taken." : error.message, true);
    renderProfile(data);
    message(profileMessage, "Profile saved successfully.");
  });

  $("signOut").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) message(profileMessage, error.message, true);
    else { currentUser = null; displayAuth(); }
  });
}
