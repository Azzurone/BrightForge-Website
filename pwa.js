// BrightForge installable web app support
(() => {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(err => console.warn("BrightForge offline support:", err));
    });
  }
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    const button = document.querySelector("[data-install-app]");
    if (button) button.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    document.querySelectorAll("[data-install-app]").forEach(button => {
      button.hidden = true;
      button.textContent = "APP INSTALLED";
    });
  });
  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-install-app]");
    if (!button) return;
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      button.hidden = true;
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    alert(isIOS
      ? 'To install BrightForge: tap Share, then "Add to Home Screen".'
      : 'To install BrightForge, open your browser menu and choose "Install app" or "Add to Home screen".');
  });
})();