/* BrightForge WebGL Liquid Glass optics.
   GLSL renders animated Fresnel rims, environment reflections and subtle spectral dispersion.
   CSS backdrop-filter supplies the live DOM backdrop; the shader supplies the optical surface. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const selectors = [
    ".topbar", ".nav-cta", ".button", ".tool-card", ".intro-grid > div",
    ".private-note", ".steps", ".application-panel", ".account-panel",
    ".account-card", ".profile-card", ".membership-card", ".build-submit-panel",
    ".community-build-card", ".application-admin-card", ".build-admin-item",
    ".hero-image", ".gallery-item", ".application-progress",
    ".application-tracking-status", ".application-review-feedback"
  ].join(",");
  const vertex = `attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const fragment = `precision highp float;
    varying vec2 uv; uniform vec2 resolution; uniform vec2 pointer; uniform float time;
    uniform float radius; uniform float intensity;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    void main(){
      vec2 q=uv; vec2 px=1./resolution;
      float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
      float rim=1.-smoothstep(.002,.075,edge);
      float top=smoothstep(.92,.995,q.y);
      vec2 delta=q-pointer;
      float spot=exp(-dot(delta*vec2(1.25,1.7),delta*vec2(1.25,1.7))*15.);
      float sweep=pow(max(0.,1.-abs(q.x-q.y*.62-.12-sin(time*.22)*.08)*5.),7.);
      float n=noise(q*vec2(18.,12.)+time*.025);
      float fresnel=pow(1.-clamp(edge*5.2,0.,1.),2.2);
      vec3 spectral=vec3(.66,.84,1.)*smoothstep(.2,.95,q.y)+vec3(.34,.62,1.)*rim;
      vec3 col=spectral*(.12+rim*.40+fresnel*.12)+vec3(1.)*(spot*.44+sweep*.12+top*.09);
      col+=vec3(.30,.52,.82)*n*.035;
      float alpha=(rim*.36+fresnel*.12+spot*.30+sweep*.10+top*.055)*intensity;
      gl_FragColor=vec4(col,alpha);
    }`;
  function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;}
  function mount(el){
    if(el.dataset.bfOptics) return;
    el.dataset.bfOptics="1";el.classList.add("bf-webgl-glass");
    const canvas=document.createElement("canvas");canvas.className="bf-optics-canvas";canvas.setAttribute("aria-hidden","true");
    el.prepend(canvas);
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:"low-power"});
    if(!gl){canvas.remove();el.classList.remove("bf-webgl-glass");return;}
    const vs=shader(gl,gl.VERTEX_SHADER,vertex),fs=shader(gl,gl.FRAGMENT_SHADER,fragment);
    if(!vs||!fs){canvas.remove();return;}
    const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){canvas.remove();return;}
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    gl.useProgram(program);const loc=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    const uniforms={resolution:gl.getUniformLocation(program,"resolution"),pointer:gl.getUniformLocation(program,"pointer"),time:gl.getUniformLocation(program,"time"),intensity:gl.getUniformLocation(program,"intensity")};
    let px=.5,py=.5,raf=0,visible=true,last=0;
    const resize=()=>{const r=el.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,coarse?1.25:1.7);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));gl.viewport(0,0,canvas.width,canvas.height);};
    const draw=t=>{if(!visible||document.hidden)return;if(reduce&&last)return;if(t-last<(coarse?50:32)){raf=requestAnimationFrame(draw);return;}last=t;
      gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);gl.uniform2f(uniforms.pointer,px,py);
      gl.uniform1f(uniforms.time,reduce?0:t*.001);gl.uniform1f(uniforms.intensity,coarse?.58:.82);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,6);
      if(!reduce)raf=requestAnimationFrame(draw);
    };
    el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();px=(e.clientX-r.left)/r.width;py=1-(e.clientY-r.top)/r.height;},{passive:true});
    el.addEventListener("pointerleave",()=>{px=.5;py=.82;},{passive:true});
    if("IntersectionObserver"in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&!reduce){last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);}else cancelAnimationFrame(raf);}).observe(el);
    new ResizeObserver(resize).observe(el);resize();raf=requestAnimationFrame(draw);
  }
  function attach(){
    const all=[...document.querySelectorAll(selectors)];
    const cap=coarse?5:9;
    all.slice(0,cap).forEach(mount);
    // Keep the existing pointer-tracked SVG micro-warp as a fallback layer.
    if(!document.getElementById("bf-glass-defs")){
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.id="bf-glass-defs";svg.setAttribute("aria-hidden","true");
      svg.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
      svg.innerHTML='<filter id="bf-glass-warp" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".018 .026" numOctaves="2" seed="8" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>';document.body.prepend(svg);
    }
    all.forEach(el=>{if(el.dataset.bfGlassPointer)return;el.dataset.bfGlassPointer="1";
      el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();el.style.setProperty("--bf-x",((e.clientX-r.left)/r.width*100)+"%");el.style.setProperty("--bf-y",((e.clientY-r.top)/r.height*100)+"%");el.classList.add("bf-glass-lit");},{passive:true});
      el.addEventListener("pointerleave",()=>el.classList.remove("bf-glass-lit"),{passive:true});
      el.addEventListener("focusin",()=>el.classList.add("bf-glass-lit"));el.addEventListener("focusout",()=>el.classList.remove("bf-glass-lit"));
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",attach,{once:true});else attach();
})();