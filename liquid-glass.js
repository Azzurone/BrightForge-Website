/* BrightForge optical glass renderer — WebGL specular/reflection layer.
   CSS backdrop-filter supplies the live backdrop blur; this shader adds a
   continuously-lit optical surface with Fresnel edges and chromatic glints. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const selector = ".topbar,.nav-cta,.button,.tool-card,.intro-grid>div,.private-note,.steps,.challenge-output,.checklist,.application-panel,.account-panel,.account-card,.profile-card,.membership-card,.build-submit-panel,.community-build-card,.hero-image,.gallery-item,.faq-item,.application-stat";
  const targets = [...document.querySelectorAll(selector)].slice(0, 22);
  if (!targets.length) return;
  const vertex = `attribute vec2 p; varying vec2 v; void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const fragment = `
    precision highp float;
    varying vec2 v;
    uniform vec2 resolution;
    uniform vec2 pointer;
    uniform float time;
    uniform float hover;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 uv=v; vec2 px=1.0/resolution;
      float edge=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
      float rim=1.0-smoothstep(0.0,0.035,edge);
      float inner=1.0-smoothstep(0.0,0.12,edge);
      vec2 lightPos=mix(vec2(.18,.94),pointer,hover);
      float d=length((uv-lightPos)*vec2(1.0,.78));
      float broad=exp(-d*d*9.0);
      float streak=exp(-pow((uv.y-(.82-uv.x*.48+sin(time*.22)*.025))/.035,2.0));
      float sweep=exp(-pow((uv.x-(.08+mod(time*.035,1.2)))/.018,2.0))*smoothstep(.15,.7,uv.y);
      float grain=hash(floor(gl_FragCoord.xy*.5)+floor(time*3.0))-.5;
      float fresnel=pow(1.0-clamp(edge*15.0,0.0,1.0),2.2);
      float a=clamp(rim*.43+fresnel*.18+broad*.12*hover+streak*.075+sweep*.055+grain*.008,0.0,.62);
      vec3 cool=vec3(.67,.84,1.0), warm=vec3(1.0,.83,.91);
      vec3 col=mix(cool,warm,smoothstep(.15,.95,uv.x));
      col+=vec3(.22,.38,.56)*broad*.55;
      col+=vec3(.42,.20,.34)*sweep*.35;
      col+=vec3(.18,.42,.58)*fresnel*.35;
      gl_FragColor=vec4(col,a);
    }`;
  let program=null, buffer=null, gl=null, raf=0, start=performance.now(), items=[];
  const first=targets.find(el=>el.getBoundingClientRect().width>0);
  if(!first)return;
  const probe=document.createElement("canvas");
  gl=probe.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:false});
  if(!gl)return;
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  try{
    program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  }catch(e){console.warn("BrightForge glass shader unavailable",e);return;}
  const pos=gl.getAttribLocation(program,"p"),res=gl.getUniformLocation(program,"resolution"),ptr=gl.getUniformLocation(program,"pointer"),tm=gl.getUniformLocation(program,"time"),hov=gl.getUniformLocation(program,"hover");
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(program);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const setup=el=>{
    if(el.dataset.bfOptical==="1")return;
    el.dataset.bfOptical="1";el.classList.add("bf-optical-surface");
    const c=document.createElement("canvas");c.className="bf-optical-canvas";c.setAttribute("aria-hidden","true");el.prepend(c);
    const item={el,c,hover:0,x:.5,y:.85,w:0,h:0,dpr:1};items.push(item);
    if(finePointer){
      el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();item.x=(e.clientX-r.left)/r.width;item.y=1-(e.clientY-r.top)/r.height;item.hover=1;});
      el.addEventListener("pointerleave",()=>{item.hover=0;});
    }
  };
  targets.forEach(setup);
  const resize=item=>{
    const r=item.el.getBoundingClientRect();if(!r.width||!r.height)return false;
    const dpr=Math.min(devicePixelRatio||1,1.5),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
    if(item.c.width!==w||item.c.height!==h){item.c.width=w;item.c.height=h;item.dpr=dpr;}
    item.w=w;item.h=h;return true;
  };
  const draw=now=>{
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    for(const it of items){
      if(!it.el.isConnected||!resize(it))continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,it.w,it.h);
      gl.uniform2f(res,it.w,it.h);gl.uniform2f(ptr,it.x,it.y);gl.uniform1f(tm,(now-start)/1000);gl.uniform1f(hov,it.hover);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    if(!reduce)raf=requestAnimationFrame(draw);
  };
  draw(performance.now());
  if(!reduce)raf=requestAnimationFrame(draw);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!reduce)raf=requestAnimationFrame(draw);});
  window.addEventListener("resize",()=>{items.forEach(resize);},{passive:true});
})();