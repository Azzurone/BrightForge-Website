(() => {
  const links = [
    { label: "Home", href: "index.html", icon: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>' , match: p => p === "/" || p.endsWith("/index.html") },
    { label: "Builds", href: "gallery.html", icon: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>', match: p => p.endsWith("/gallery.html") },
    { label: "Studio", href: "studio.html", icon: '<path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>', match: p => p.endsWith("/studio.html") },
    { label: "Tools", href: "tools.html", icon: '<path d="m14.7 6.3 3 3"/><path d="M4 20 14.5 9.5"/><path d="M13 5a5 5 0 0 0 6 6l-3 3-6-6z"/><path d="m5 19 2-2"/>', match: p => /\/(tools|planner|mobs|modpacks|technical)\.html$/.test(p) },
    { label: "Members", href: "members.html", icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6M17 11h6"/>', match: p => p.endsWith("/members.html") },
    { label: "Chat", href: "chat.html", icon: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>', match: p => p.endsWith("/chat.html") },
    { label: "Community", href: "community.html", icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>', match: p => p.endsWith("/community.html") || p.endsWith("/application.html") || p.endsWith("/account.html") }
  ];
  // Keep navigation idempotent if this script is loaded more than once.
  document.querySelectorAll(".bf-bottom-nav").forEach(existing => existing.remove());
  const uniqueLinks = links.filter((item, index, all) =>
    all.findIndex(other => other.label === item.label && other.href === item.href) === index
  );
  const path = window.location.pathname;
  const nav = document.createElement("div");
  nav.className = "bf-bottom-nav";
  nav.setAttribute("role", "navigation");
  nav.setAttribute("aria-label", "Main navigation");
  uniqueLinks.forEach(item => {
    const a = document.createElement("a");
    a.className = "bf-bottom-link" + (item.match(path) ? " is-active" : "");
    a.href = item.href;
    if (item.match(path)) a.setAttribute("aria-current", "page");
    const icon = document.createElement("span");
    icon.className = "bf-bottom-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + item.icon + '</svg>';
    const label = document.createElement("span");
    label.className = "bf-bottom-label";
    label.textContent = item.label;
    a.append(icon, label);
    nav.append(a);
  });
  document.body.append(nav);

  document.body.classList.add("has-bf-bottom-nav");

  // BrightForge live Minecraft server status, shared across every app page.
  if (!document.querySelector(".bf-server-status")) {
    const status = document.createElement("section");
    status.className = "bf-server-status is-checking";
    status.setAttribute("aria-label", "BrightForge Minecraft server status");
    status.innerHTML = '<button class="bf-server-status-toggle" type="button" aria-expanded="false"><span class="bf-server-status-dot"></span><span class="bf-server-status-label">SERVER CHECKING</span><span class="bf-server-status-chevron">⌃</span></button><div class="bf-server-status-details" hidden><strong>BRIGHTFORGE SMP</strong><span class="bf-server-status-state">Checking server availability…</span><span class="bf-server-status-players"></span><span class="bf-server-status-version"></span><small>BrightForgeSMP.aternos.me:19248</small><small class="bf-server-status-checked">Waiting for first check</small></div>';
    document.body.append(status);
    const toggle = status.querySelector(".bf-server-status-toggle");
    const details = status.querySelector(".bf-server-status-details");
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      details.hidden = expanded;
      status.classList.toggle("is-expanded", !expanded);
    });

    const label = status.querySelector(".bf-server-status-label");
    const state = status.querySelector(".bf-server-status-state");
    const players = status.querySelector(".bf-server-status-players");
    const version = status.querySelector(".bf-server-status-version");
    const checked = status.querySelector(".bf-server-status-checked");
    const endpoint = "https://api.mcsrvstat.us/3/BrightForgeSMP.aternos.me:19248";

    async function refreshBrightForgeStatus() {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Status service returned " + response.status);
        const data = await response.json();
        status.classList.remove("is-checking", "is-online", "is-offline", "is-unknown");
        players.textContent = "";
        version.textContent = "";
        if (data.online === true) {
          status.classList.add("is-online");
          label.textContent = "SERVER ONLINE";
          state.textContent = "The Minecraft server is online.";
          if (data.players && Number.isFinite(data.players.online)) {
            players.textContent = "Players: " + data.players.online + (Number.isFinite(data.players.max) ? " / " + data.players.max : "");
          }
          if (data.version) version.textContent = "Version: " + data.version;
        } else if (data.online === false) {
          status.classList.add("is-offline");
          label.textContent = "SERVER OFFLINE";
          state.textContent = "The Minecraft server did not respond to the status check.";
        } else {
          throw new Error("Unexpected status response");
        }
        const time = new Date();
        checked.textContent = "Last checked: " + time.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
      } catch (error) {
        status.classList.remove("is-checking", "is-online", "is-offline");
        status.classList.add("is-unknown");
        label.textContent = "STATUS UNAVAILABLE";
        state.textContent = "Couldn't reach the status service. This doesn't confirm the server is offline.";
        players.textContent = "";
        version.textContent = "";
        checked.textContent = "Check your connection or try again shortly.";
      } finally {
        clearTimeout(timeout);
      }
    }
    refreshBrightForgeStatus();
    setInterval(refreshBrightForgeStatus, 60000);
  }
})();