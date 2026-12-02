import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/controls/OrbitControls.js';
const $=id=>document.getElementById(id);
const blocks=[
{name:'Stone',id:'stone',texture:'stone',color:0x858585},{name:'Stone Bricks',id:'stone_bricks',texture:'stone_bricks',color:0x777777},{name:'Cobblestone',id:'cobblestone',texture:'cobblestone',color:0x77736f},{name:'Oak Planks',id:'oak_planks',texture:'oak_planks',color:0xb18a55},{name:'Spruce',id:'spruce_planks',texture:'spruce_planks',color:0x765438},{name:'Dark Oak',id:'dark_oak_planks',texture:'dark_oak_planks',color:0x493326},{name:'Birch',id:'birch_planks',texture:'birch_planks',color:0xd8c58b},{name:'White Concrete',id:'white_concrete',texture:'white_concrete',color:0xd9d9d4},{name:'Blackstone',id:'blackstone',texture:'blackstone',color:0x29252e},{name:'Deepslate',id:'deepslate_tiles',texture:'deepslate_tiles',color:0x454b50},{name:'Moss Block',id:'moss_block',texture:'moss_block',color:0x617d3c},{name:'Glass',id:'glass',texture:'glass',color:0x9acbd1,transparent:true}];
let selected=blocks[0],mode='place',objects=[],history=[],saved=readSaved();
const scene=new THREE.Scene();scene.background=new THREE.Color(0x14212c);
const camera=new THREE.PerspectiveCamera(45,1,.1,1000);camera.position.set(19,19,23);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
$('plannerCanvas').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,0,0);controls.maxPolarAngle=Math.PI*.49;controls.minDistance=8;controls.maxDistance=65;
scene.add(new THREE.HemisphereLight(0xd9ecff,0x35404a,2));
const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(10,24,12);sun.castShadow=true;scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x253746,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.52;ground.receiveShadow=true;ground.userData.ground=true;scene.add(ground);
const grid=new THREE.GridHelper(24,24,0x6b8797,0x3d5666);grid.position.y=-.505;scene.add(grid);
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();const cubeGeo=new THREE.BoxGeometry(.98,.98,.98);const cubeMap=new Map();
const TEXTURE_BASE='https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@26.1.2/assets/minecraft/textures/block/';
const textureLoader=new THREE.TextureLoader();textureLoader.setCrossOrigin('anonymous');
const textureCache=new Map();
function loadBlockTexture(name){if(textureCache.has(name))return textureCache.get(name);const tex=textureLoader.load(TEXTURE_BASE+name+'.png',()=>{tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestMipmapNearestFilter;tex.colorSpace=THREE.SRGBColorSpace;tex.generateMipmaps=true;},undefined,()=>{status('Texture failed: '+name);});textureCache.set(name,tex);return tex;}
blocks.forEach(b=>{b.map=loadBlockTexture(b.texture);});

function key(x,y,z){return x+','+y+','+z}
function readSaved(){try{const a=JSON.parse(localStorage.getItem('bf_3d_blueprints_v1')||'[]');return Array.isArray(a)?a:[]}catch{return[]}}
function writeSaved(){localStorage.setItem('bf_3d_blueprints_v1',JSON.stringify(saved));}
function updateCount(){$('blockTotal').textContent=objects.length+' BLOCKS PLACED';}
function status(s){$('plannerStatus').textContent=s.toUpperCase();}
function renderPalette(){const root=$('plannerBlocks');root.replaceChildren();blocks.forEach(b=>{const btn=document.createElement('button');btn.type='button';btn.className='planner-block'+(b===selected?' active':'');const chip=document.createElement('span');chip.className='block-chip';chip.style.backgroundImage='url("'+TEXTURE_BASE+b.texture+'.png")';chip.style.backgroundSize='cover';const label=document.createElement('span');label.textContent=b.name;btn.append(chip,label);btn.addEventListener('click',()=>{selected=b;$('selectedBlockLabel').textContent=b.name.toUpperCase();renderPalette();$('plannerHint').textContent='SELECTED '+b.name.toUpperCase()+' · TAP GRID TO PLACE';});root.append(btn);});}
function addBlock(x,y,z,b,record=true){if(x< -12||x>11||z< -12||z>11||y<0||y>23||cubeMap.has(key(x,y,z)))return false;const faceMaterial=()=>new THREE.MeshStandardMaterial({map:b.map,color:b.color,roughness:b.transparent ? 0.18 : 0.88,metalness:0,transparent:!!b.transparent,opacity:b.transparent ? 0.78 : 1,depthWrite:!b.transparent});
const mat=Array.from({length:6},faceMaterial);const mesh=new THREE.Mesh(cubeGeo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={grid:{x,y,z},block:b.id};scene.add(mesh);objects.push(mesh);cubeMap.set(key(x,y,z),mesh);if(record)history.push({type:'add',x,y,z,block:b.id});updateCount();return true;}
function removeBlock(mesh,record=true){const p=mesh.userData.grid;scene.remove(mesh);mesh.material.forEach(m=>m.dispose());cubeMap.delete(key(p.x,p.y,p.z));objects=objects.filter(o=>o!==mesh);if(record)history.push({type:'remove',x:p.x,y:p.y,z:p.z,block:mesh.userData.block});updateCount();}
function restoreBlock(x,y,z,id){const b=blocks.find(v=>v.id===id)||blocks[0];addBlock(x,y,z,b,false);}
function pointerEvent(e){const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects([ground,...objects],false);if(!hits.length)return;const hit=hits[0];if(mode==='erase'){if(hit.object!==ground)removeBlock(hit.object);return;}let x,y,z;if(hit.object===ground){x=Math.floor(hit.point.x+.5);z=Math.floor(hit.point.z+.5);y=0;}else{const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);x=Math.round(hit.object.position.x+normal.x);y=Math.round(hit.object.position.y+normal.y);z=Math.round(hit.object.position.z+normal.z);}if(addBlock(x,y,z,selected))status('Placed '+selected.name);else status('That position is occupied or outside the build area');}
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===2){e.preventDefault();const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(objects,false)[0];if(hit)removeBlock(hit.object);return;}if(e.button===0){pointerEvent(e);}});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
function setMode(m){mode=m;document.querySelectorAll('.tool-mode').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));$('plannerHint').textContent=m==='place'?'SELECT A BLOCK · TAP THE GRID TO PLACE':'ERASER · TAP A BLOCK TO REMOVE';}
document.querySelectorAll('.tool-mode').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
$('undoBlock').addEventListener('click',()=>{const h=history.pop();if(!h){status('Nothing to undo');return;}if(h.type==='add'){const m=cubeMap.get(key(h.x,h.y,h.z));if(m)removeBlock(m,false);}else restoreBlock(h.x,h.y,h.z,h.block);status('Last action undone');});
$('clearBuild').addEventListener('click',()=>{if(!objects.length)return;if(!confirm('Remove every block from this build?'))return;[...objects].forEach(m=>removeBlock(m,false));history=[];status('Build cleared');});
$('toggleGrid').addEventListener('click',()=>{grid.visible=!grid.visible;$('toggleGrid').textContent=grid.visible?'GRID ON':'GRID OFF';$('toggleGrid').setAttribute('aria-pressed',String(grid.visible));});
$('resetCamera').addEventListener('click',()=>{camera.position.set(19,19,23);controls.target.set(0,0,0);controls.update();});
function serialise(){return objects.map(m=>({x:m.userData.grid.x,y:m.userData.grid.y,z:m.userData.grid.z,block:m.userData.block}));}
function loadBuild(data){[...objects].forEach(m=>removeBlock(m,false));history=[];(data.blocks||[]).forEach(v=>restoreBlock(v.x,v.y,v.z,v.block));$('blueprintName').value=data.name||'Untitled build';status('Loaded '+(data.name||'build'));}
$('saveBlueprint').addEventListener('click',()=>{const name=$('blueprintName').value.trim()||'Untitled build';const item={id:Date.now().toString(36),name,updated:new Date().toISOString(),blocks:serialise()};saved=saved.filter(s=>s.name!==name);saved.unshift(item);try{writeSaved();renderSaved();status('Saved '+name);}catch{status('Browser storage unavailable');}});

// Sponge Schematic v2 (gzip-compressed NBT) writer.
const utf8=new TextEncoder();
const concatBytes=(...parts)=>{const size=parts.reduce((n,p)=>n+p.length,0);const out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const be16=n=>new Uint8Array([(n>>>8)&255,n&255]);
const be32=n=>new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);
const be64=n=>{const b=new ArrayBuffer(8);new DataView(b).setBigInt64(0,BigInt(n),false);return new Uint8Array(b);};
const nbtString=s=>{const b=utf8.encode(String(s));return concatBytes(be16(b.length),b);};
const nbtTag=(type,name,payload)=>concatBytes(new Uint8Array([type]),nbtString(name),payload);
const nbtInt=(name,n)=>nbtTag(3,name,be32(n));
const nbtShort=(name,n)=>nbtTag(2,name,be16(n));
const nbtLong=(name,n)=>nbtTag(4,name,be64(n));
const nbtStringTag=(name,s)=>nbtTag(8,name,nbtString(s));
const nbtByteArray=(name,bytes)=>nbtTag(7,name,concatBytes(be32(bytes.length),bytes));
const nbtIntArray=(name,values)=>nbtTag(11,name,concatBytes(be32(values.length),...values.map(be32)));
const nbtCompound=(name,tags)=>nbtTag(10,name,concatBytes(...tags,new Uint8Array([0])));
const nbtList=(name,elementType,payloads)=>nbtTag(9,name,concatBytes(new Uint8Array([elementType]),be32(payloads.length),...payloads));
function writeVarInt(value,out){let n=value>>>0;while((n&0xffffff80)!==0){out.push((n&0x7f)|0x80);n>>>=7;}out.push(n&0x7f);}
function makeSpongeSchematicV2(name){
 if(!objects.length)throw new Error('Place at least one block before exporting.');
 const xs=objects.map(o=>o.userData.grid.x),ys=objects.map(o=>o.userData.grid.y),zs=objects.map(o=>o.userData.grid.z);
 const minX=Math.min(...xs),minY=Math.min(...ys),minZ=Math.min(...zs),maxX=Math.max(...xs),maxY=Math.max(...ys),maxZ=Math.max(...zs);
 const width=maxX-minX+1,height=maxY-minY+1,length=maxZ-minZ+1;
 const lookup=new Map(objects.map(o=>{const p=o.userData.grid;return[key(p.x,p.y,p.z),o.userData.block];}));
 const palette=new Map([['minecraft:air',0]]);
 for(const o of objects){const id='minecraft:'+o.userData.block;if(!palette.has(id))palette.set(id,palette.size);}
 const encoded=[];
 for(let y=minY;y<=maxY;y++)for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
   const block=lookup.get(key(x,y,z));const paletteIndex=block?palette.get('minecraft:'+block):0;writeVarInt(paletteIndex,encoded);
 }
 const paletteTags=[...palette.entries()].map(([id,index])=>nbtInt(id,index));
 const metadata=nbtCompound('Metadata',[
   nbtStringTag('Name',name),nbtStringTag('Author','BrightForge'),nbtLong('Date',Date.now())
 ]);
 const schematic=nbtCompound('Schematic',[
   nbtInt('Version',2),
   // 0 marks an unspecified Minecraft DataVersion; block IDs are vanilla names.
   nbtInt('DataVersion',0),
   metadata,nbtShort('Width',width),nbtShort('Height',height),nbtShort('Length',length),
   nbtIntArray('Offset',[minX,minY,minZ]),
   nbtInt('PaletteMax',palette.size),
   nbtCompound('Palette',paletteTags),
   nbtByteArray('BlockData',new Uint8Array(encoded)),
   nbtList('BlockEntities',10,[]),nbtList('Entities',10,[])
 ]);
 return concatBytes(new Uint8Array([10]),nbtString(''),schematic,new Uint8Array([0]));
}
async function exportSchematic(){
 const name=$('blueprintName').value.trim()||'Untitled build';
 try{
   if(typeof CompressionStream==='undefined')throw new Error('Gzip compression is not supported by this browser. Try an up-to-date browser.');
   const raw=makeSpongeSchematicV2(name);
   const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
   const compressed=await new Response(stream).arrayBuffer();
   const blob=new Blob([compressed],{type:'application/gzip'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'brightforge-build')+'.schem';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   status('WorldEdit schematic exported');
 }catch(error){status(error.message||'Schematic export failed');console.error(error);}
}

$('exportBlueprint').addEventListener('click',()=>{const data={format:'brightforge-voxel-blueprint',version:1,name:$('blueprintName').value.trim()||'Untitled build',size:{width:24,depth:24,height:24},blocks:serialise()};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(data.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'brightforge-build')+'.json';a.click();URL.revokeObjectURL(url);status('Blueprint JSON exported');});
$('exportSchematic').addEventListener('click',exportSchematic);

function renderSaved(){const root=$('savedBlueprints');root.replaceChildren();$('savedCount').textContent=saved.length;if(!saved.length){const p=document.createElement('p');p.textContent='No saved builds yet.';root.append(p);return;}saved.forEach(item=>{const row=document.createElement('div');row.className='saved-blueprint';const load=document.createElement('button');load.type='button';load.textContent=item.name+' · '+item.blocks.length;load.addEventListener('click',()=>loadBuild(item));const del=document.createElement('button');del.type='button';del.textContent='×';del.setAttribute('aria-label','Delete '+item.name);del.addEventListener('click',()=>{saved=saved.filter(s=>s.id!==item.id);writeSaved();renderSaved();});row.append(load,del);root.append(row);});}
function resize(){const el=$('plannerCanvas');const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe($('plannerCanvas'));resize();
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}animate();
renderPalette();renderSaved();$('plannerLoading').classList.add('hidden');status('3D workspace ready');
