/* BrightForge optical glass: per-surface WebGL Fresnel and specular renderer.
   The browser's backdrop-filter samples the live page behind each surface;
   this shader adds a separate animated optical highlight layer. */
(() => {
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine=matchMedia("(hover:hover) and (pointer:fine)").matches;
  const selectors=".topbar,.hero-image,.tool-card,.intro-grid>div,.private-note,.steps,.button,.nav-cta,.application-panel,.account-panel,.account-card,.profile-card,.membership-card,.build-submit-panel,.community-build-card,.gallery-item,.faq-item,.application-stat";
  const targets=[...document.querySelectorAll(selectors)].slice(0,12);
  const vs="attribute vec2 p; varying vec2 v; void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  const fs="precision highp float; varying vec2 v; uniform vec2 resolution; uniform vec2 pointer; uniform float time; uniform float hover; float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} void main(){vec2 uv=v;float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));float rim=1.-smoothstep(0.,.038,edge);float fres=pow(1.-clamp(edge*15.,0.,1.),2.2);vec2 lp=mix(vec2(.16,.92),pointer,hover);float d=length((uv-lp)*vec2(1.,.78));float broad=exp(-d*d*9.);float streak=exp(-pow((uv.y-(.82-uv.x*.48+sin(time*.22)*.025))/.035,2.));float sweep=exp(-pow((uv.x-(.08+mod(time*.035,1.2)))/.018,2.))*smoothstep(.15,.7,uv.y);float grain=hash(floor(gl_FragCoord.xy*.5)+floor(time*3.))-.5;float a=clamp(rim*.43+fres*.18+broad*.14*hover+streak*.075+sweep*.055+grain*.008,0.,.62);vec3 col=mix(vec3(.67,.84,1.),vec3(1.,.83,.91),smoothstep(.15,.95,uv.x));col+=vec3(.22,.38,.56)*broad*.55+vec3(.42,.20,.34)*sweep*.35+vec3(.18,.42,.58)*fres*.35;gl_FragColor=vec4(col,a);}";
  const makeShader=(gl,type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const items=[];
  for(const el of targets){
    if(el.dataset.bfOptical==="1")continue;
    const c=document.createElement("canvas");c.className="bf-optical-canvas";c.setAttribute("aria-hidden","true");el.prepend(c);el.classList.add("bf-optical-surface");el.dataset.bfOptical="1";
    const gl=c.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:false});
    if(!gl){c.remove();continue;}
    try{
      const program=gl.createProgram();gl.attachShader(program,makeShader(gl,gl.VERTEX_SHADER,vs));gl.attachShader(program,makeShader(gl,gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const p=gl.getAttribLocation(program,"p");gl.useProgram(program);gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      const item={el,c,gl,program,buffer,p,res:gl.getUniformLocation(program,"resolution"),ptr:gl.getUniformLocation(program,"pointer"),time:gl.getUniformLocation(program,"time"),hoverLoc:gl.getUniformLocation(program,"hover"),x:.5,y:.9,hover:0};
      if(fine){el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();item.x=(e.clientX-r.left)/r.width;item.y=1-(e.clientY-r.top)/r.height;item.hover=1;},{passive:true});el.addEventListener("pointerleave",()=>item.hover=0,{passive:true});}
      items.push(item);
    }catch(err){console.warn("BrightForge WebGL glass fallback",err);c.remove();}
  }
  if(!items.length)return;
  const start=performance.now();let raf=0;
  const draw=now=>{
    for(const it of items){
      const r=it.el.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight)continue;
      const dpr=Math.min(devicePixelRatio||1,1.5),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
      if(it.c.width!==w||it.c.height!==h){it.c.width=w;it.c.height=h;}
      const gl=it.gl;gl.viewport(0,0,w,h);gl.useProgram(it.program);gl.bindBuffer(gl.ARRAY_BUFFER,it.buffer);gl.enableVertexAttribArray(it.p);gl.vertexAttribPointer(it.p,2,gl.FLOAT,false,0,0);
      gl.uniform2f(it.res,w,h);gl.uniform2f(it.ptr,it.x,it.y);gl.uniform1f(it.time,(now-start)/1000);gl.uniform1f(it.hoverLoc,it.hover);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    if(!reduce)raf=requestAnimationFrame(draw);
  };
  draw(performance.now());if(!reduce)raf=requestAnimationFrame(draw);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!reduce)raf=requestAnimationFrame(draw);});
  window.addEventListener("resize",()=>{items.forEach(i=>{i.c.width=0;i.c.height=0;});},{passive:true});
})();