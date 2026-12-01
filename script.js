const SERVER_HOST = "BrightForgeSMP.aternos.me";
const JAVA_PORT = "19248";
const DISCORD_INVITE = ""; // Paste your Discord invite URL here when ready.

const toast = document.getElementById("toast");
let toastTimer;
function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}
document.querySelectorAll("[data-copy]").forEach(button => {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      notify("Copied to clipboard!");
    } catch {
      notify("Copy isn't available in this browser.");
    }
  });
});

const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
menuToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}));

const discordLink = document.getElementById("discordLink");
if (DISCORD_INVITE) {
  discordLink.href = DISCORD_INVITE;
  discordLink.target = "_blank";
  discordLink.rel = "noopener";
  document.getElementById("discordHint").textContent = "Join the BrightForge Discord community.";
} else {
  discordLink.addEventListener("click", event => {
    event.preventDefault();
    notify("Discord invite link will be added soon.");
  });
}

async function checkStatus() {
  const statusText = document.getElementById("statusText");
  const statusLight = document.getElementById("statusLight");
  const players = document.getElementById("players");
  const foot = document.getElementById("statusFoot");
  statusText.textContent = "CHECKING STATUS…";
  players.textContent = "—";
  statusLight.classList.remove("online");
  try {
    const response = await fetch(`https://api.mcsrvstat.us/3/${SERVER_HOST}:${JAVA_PORT}`, {cache:"no-store"});
    if (!response.ok) throw new Error("Status service unavailable");
    const data = await response.json();
    if (data.online) {
      statusText.textContent = "SERVER IS ONLINE";
      statusLight.classList.add("online");
      players.textContent = data.players ? `${data.players.online} / ${data.players.max}` : "ONLINE";
      foot.textContent = "The Java server is responding. Player counts may take a moment to update.";
    } else {
      statusText.textContent = "SERVER IS OFFLINE";
      players.textContent = "0";
      foot.textContent = "BrightForge is currently not reachable. Aternos servers need to be started before players can join.";
    }
  } catch {
    statusText.textContent = "STATUS UNAVAILABLE";
    players.textContent = "—";
    foot.textContent = "We couldn't reach the status service. Try refreshing, or check the server directly in Minecraft.";
  }
}
document.getElementById("refreshStatus").addEventListener("click", checkStatus);
checkStatus();