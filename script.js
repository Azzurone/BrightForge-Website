const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
menuToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  menuToggle.textContent = open ? "×" : "☰";
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation");
  menuToggle.textContent = "☰";
}));

// Reveal sections gently as they enter the viewport.
const revealTargets = document.querySelectorAll(".intro > *, .section-heading, .gallery-item, .steps article, .private-note, .values > div, .final-cta > *");
revealTargets.forEach((element, index) => {
  element.classList.add("reveal");
  if (index % 4) element.classList.add("reveal-delay-" + (index % 4));
});
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, {threshold:0.12, rootMargin:"0px 0px -35px 0px"});
  revealTargets.forEach(element => observer.observe(element));
} else {
  revealTargets.forEach(element => element.classList.add("visible"));
}

// Subtle image parallax on pointer devices only.
const heroImage = document.querySelector(".hero-image");
if (heroImage && window.matchMedia("(hover:hover) and (pointer:fine)").matches && !window.matchMedia("(prefers-reduced-motion:reduce)").matches) {
  heroImage.addEventListener("pointermove", event => {
    const rect = heroImage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    heroImage.querySelector("img").style.transform = `scale(1.045) translate(${x * -8}px,${y * -8}px)`;
  });
  heroImage.addEventListener("pointerleave", () => {
    heroImage.querySelector("img").style.transform = "";
  });
}

// Make the motion system resilient if IntersectionObserver is unavailable
// and stagger content in a calm, Apple-inspired sequence.
window.addEventListener("load", () => {
  document.documentElement.classList.add("page-ready");
  if (!("IntersectionObserver" in window)) {
    document.querySelectorAll(".reveal").forEach(el => el.classList.add("visible"));
  }
});
