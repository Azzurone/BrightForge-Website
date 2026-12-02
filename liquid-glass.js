/* BrightForge Liquid Glass optics: pointer-tracked reflections and SVG micro-warp. */
(() => {
  const installFilter = () => {
    if (document.getElementById("bf-glass-defs")) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "bf-glass-defs";
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    svg.innerHTML = '<filter id="bf-glass-warp" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".018 .026" numOctaves="2" seed="8" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.prepend(svg);
  };

  const selectors = [
    ".topbar", ".nav-cta", ".button", ".tool-card", ".intro-grid > div",
    ".private-note", ".steps", ".application-panel", ".account-panel",
    ".account-card", ".profile-card", ".membership-card", ".build-submit-panel",
    ".community-build-card", ".application-admin-card", ".build-admin-item",
    ".hero-image", ".gallery-item", ".application-progress",
    ".application-tracking-status", ".application-review-feedback"
  ].join(",");

  const attach = () => {
    installFilter();
    document.querySelectorAll(selectors).forEach((el) => {
      if (el.dataset.bfGlassReady) return;
      el.dataset.bfGlassReady = "1";
      el.classList.add("bf-liquid-surface");
      const move = (event) => {
        const rect = el.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty("--bf-x", x + "%");
        el.style.setProperty("--bf-y", y + "%");
        el.style.setProperty("--bf-angle", (Math.atan2(event.clientY - rect.top - rect.height / 2, event.clientX - rect.left - rect.width / 2) * 180 / Math.PI) + "deg");
        el.classList.add("bf-glass-lit");
      };
      const leave = () => {
        el.style.setProperty("--bf-x", "50%");
        el.style.setProperty("--bf-y", "0%");
        el.classList.remove("bf-glass-lit");
      };
      el.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("pointerleave", leave, { passive: true });
      el.addEventListener("focusin", () => el.classList.add("bf-glass-lit"));
      el.addEventListener("focusout", leave);
    });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach, { once: true });
  else attach();
})();