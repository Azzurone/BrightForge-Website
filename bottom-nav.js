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
})();