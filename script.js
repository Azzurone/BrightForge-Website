const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
const setMenuOpen = (open) => {
  nav.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  menuToggle.textContent = open ? "×" : "☰";
};
menuToggle.addEventListener("click", () => {
  setMenuOpen(!nav.classList.contains("open"));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenuOpen(false)));
document.addEventListener("keydown", event => {
  if(event.key === "Escape") setMenuOpen(false);
});
document.addEventListener("click", event => {
  if(nav.classList.contains("open") && !nav.contains(event.target) && !menuToggle.contains(event.target)) setMenuOpen(false);
});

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


// Floating block particles: tiny, slow squares inspired by Minecraft pixels.
(() => {
  const canvas = document.getElementById("blockParticles");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let width=0,height=0,particles=[],raf=0,last=0,pointerX=.5,pointerY=.5;
  const palette=["103,197,244","93,157,190","131,190,208","75,129,160"];
  const resize=()=>{
    const dpr=Math.min(window.devicePixelRatio||1,1.5);
    width=window.innerWidth;height=window.innerHeight;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.style.width=width+"px";canvas.style.height=height+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const count=Math.min(46,Math.max(18,Math.round(width*height/26000)));
    particles=Array.from({length:count},()=>({
      x:Math.random()*width,y:Math.random()*height,
      size:2+Math.random()*5,speed:.12+Math.random()*.32,
      drift:(Math.random()-.5)*.18,alpha:.08+Math.random()*.2,
      color:palette[Math.floor(Math.random()*palette.length)],
      phase:Math.random()*Math.PI*2
    }));
  };
  const draw=(time)=>{
    if(time-last<32){raf=requestAnimationFrame(draw);return}
    last=time;
    ctx.clearRect(0,0,width,height);
    for(const p of particles){
      p.y-=p.speed;p.x+=p.drift+Math.sin(time*.00035+p.phase)*.12;
      if(p.y<-12){p.y=height+12;p.x=Math.random()*width}
      if(p.x<-12)p.x=width+12;if(p.x>width+12)p.x=-12;
      const px=(pointerX-.5)*7,py=(pointerY-.5)*7;
      ctx.fillStyle="rgba("+p.color+","+(p.alpha*.78)+")";
      ctx.fillRect(p.x+px,p.y+py,p.size,p.size);
    }
    raf=requestAnimationFrame(draw);
  };
  const move=e=>{pointerX=e.clientX/Math.max(width,1);pointerY=e.clientY/Math.max(height,1)};
  window.addEventListener("resize",resize,{passive:true});
  window.addEventListener("pointermove",move,{passive:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(raf)}else{last=0;raf=requestAnimationFrame(draw)}});
  resize();raf=requestAnimationFrame(draw);
})();

// Reading progress indicator.
(() => {
  const bar=document.querySelector(".scroll-progress");
  if(!bar)return;
  let ticking=false;
  const update=()=>{
    const max=document.documentElement.scrollHeight-window.innerHeight;
    bar.style.width=(max>0?window.scrollY/max*100:0)+"%";
    ticking=false;
  };
  window.addEventListener("scroll",()=>{if(!ticking){requestAnimationFrame(update);ticking=true}},{passive:true});
  update();
})();

// Soft magnetic response for primary actions on desktop.
if(window.matchMedia("(hover:hover) and (pointer:fine)").matches && !window.matchMedia("(prefers-reduced-motion:reduce)").matches){
  document.querySelectorAll(".button.primary,.nav-cta").forEach(button=>{
    button.addEventListener("pointermove",event=>{
      const r=button.getBoundingClientRect();
      const dx=(event.clientX-r.left-r.width/2)/r.width;
      const dy=(event.clientY-r.top-r.height/2)/r.height;
      button.style.transform=`translate(${dx*5}px,${dy*4}px)`;
    });
    button.addEventListener("pointerleave",()=>{button.style.transform=""});
  });
}
