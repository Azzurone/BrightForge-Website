import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
const supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
let user=null,profile=null,builds=[],liked=new Set();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const note=(id,t,bad=false)=>{const el=$(id);if(el){el.textContent=t;el.style.color=bad?"#ffadad":"#8edaff";}};
function render(){
 const term=$("buildSearch").value.trim().toLowerCase(),cat=$("buildCategory").value;
 const shown=builds.filter(b=>(cat==="all"||b.category===cat)&&(!term||[b.title,b.description,b.category,b.profiles?.username,b.profiles?.display_name].join(" ").toLowerCase().includes(term)));
 const grid=$("communityBuildGrid");grid.replaceChildren();
 if(!shown.length){$("galleryMessage").textContent=builds.length?"No builds match your search.":"No approved builds yet. Be the first to submit one!";return;}
 $("galleryMessage").textContent=shown.length+" approved build"+(shown.length===1?"":"s")+" from the community.";
 shown.forEach(b=>{
  const card=document.createElement("article");card.className="community-build-card";
  const img=document.createElement("img");img.src=b.image_url;img.alt=b.title+" by "+(b.profiles?.username||"BrightForge builder");img.loading="lazy";
  const body=document.createElement("div");body.className="community-build-body";
  const meta=document.createElement("div");meta.className="community-build-meta";meta.textContent=b.category.toUpperCase()+" · @"+(b.profiles?.username||"BUILDER");
  const title=document.createElement("h3");title.textContent=b.title;
  const desc=document.createElement("p");desc.textContent=b.description;
  const actions=document.createElement("div");actions.className="community-build-actions";
  const like=document.createElement("button");like.type="button";like.className="build-like"+(liked.has(b.id)?" liked":"");like.textContent=(liked.has(b.id)?"♥":"♡")+" "+(b.like_count||0)+" APPRECIATION";like.disabled=!user;like.title=user?"Appreciate this build":"Log in to appreciate builds";
  like.addEventListener("click",async()=>{like.disabled=true;let result;if(liked.has(b.id)){result=await supabase.from("build_likes").delete().eq("build_id",b.id).eq("user_id",user.id);if(!result.error)liked.delete(b.id);}else{result=await supabase.from("build_likes").insert({build_id:b.id,user_id:user.id});if(!result.error)liked.add(b.id);}if(result.error)note("galleryMessage","Could not update appreciation: "+result.error.message,true);else await loadBuilds();});
  actions.append(like);body.append(meta,title,desc,actions);card.append(img,body);grid.append(card);
 });
}
async function loadBuilds(){
 const {data,error}=await supabase.from("community_builds").select("id,user_id,title,category,description,image_url,created_at,profiles(username,display_name),build_likes(count)").eq("status","approved").order("created_at",{ascending:false}).limit(100);
 if(error){note("galleryMessage","Could not load gallery: "+error.message,true);return;}
 builds=(data||[]).map(b=>({...b,like_count:b.build_likes?.[0]?.count||0}));
 if(user){const {data:mine}=await supabase.from("build_likes").select("build_id").eq("user_id",user.id);liked=new Set((mine||[]).map(x=>x.build_id));}
 render();
}
async function upload(file){
 if(!file)throw new Error("Choose a screenshot first.");
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPG, PNG or WebP image.");
 if(file.size>5*1024*1024)throw new Error("Image must be 5 MB or smaller.");
 const ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1],path=user.id+"/community-"+crypto.randomUUID()+"."+ext;
 const {error}=await supabase.storage.from("brightforge-media").upload(path,file,{contentType:file.type});
 if(error)throw error;
 return supabase.storage.from("brightforge-media").getPublicUrl(path).data.publicUrl;
}
async function loadAdmin(){
 $("buildAdminPanel").hidden=false;
 const {data,error}=await supabase.from("community_builds").select("id,user_id,title,category,description,image_url,status,created_at,profiles(username,display_name)").order("created_at",{ascending:false}).limit(100);
 const list=$("buildAdminList");list.replaceChildren();
 if(error){list.textContent="Could not load submissions: "+error.message;return;}
 if(!data?.length){list.textContent="No submissions yet.";return;}
 data.forEach(b=>{
  const card=document.createElement("article");card.className="build-admin-item";
  const img=document.createElement("img");img.src=b.image_url;img.alt=b.title;
  const info=document.createElement("div");const h=document.createElement("h3");h.textContent=b.title+" · @"+(b.profiles?.username||"builder");
  const p=document.createElement("p");p.textContent=b.category+" · "+b.description+" · "+b.status.toUpperCase();
  const select=document.createElement("select");["pending","approved","rejected"].forEach(s=>{const o=document.createElement("option");o.value=s;o.textContent=s.toUpperCase();select.append(o);});select.value=b.status;
  const save=document.createElement("button");save.className="button primary";save.type="button";save.textContent="SAVE";
  save.addEventListener("click",async()=>{save.disabled=true;const {error}=await supabase.from("community_builds").update({status:select.value}).eq("id",b.id);save.disabled=false;if(error){save.textContent="FAILED";note("galleryMessage",error.message,true);}else{save.textContent="SAVED ✓";await loadAdmin();await loadBuilds();}});
  info.append(h,p,select,save);card.append(img,info);list.append(card);
 });
}
async function init(){
 const {data:{session}}=await supabase.auth.getSession();user=session?.user||null;
 if(user){
  const {data}=await supabase.from("profiles").select("id,username,display_name").eq("id",user.id).maybeSingle();profile=data;
  if(data){$("buildAuthNotice").hidden=true;$("buildSubmissionForm").hidden=false;if(data.username?.toLowerCase()==="azzurone")await loadAdmin();}
 }
 await loadBuilds();
}
$("buildSearch").addEventListener("input",render);$("buildCategory").addEventListener("change",render);
$("buildSubmissionForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!user||!profile)return;
 const btn=$("buildSubmitButton");btn.disabled=true;btn.textContent="UPLOADING…";
 try{
  const image_url=await upload($("buildImage").files[0]);
  const {error}=await supabase.from("community_builds").insert({user_id:user.id,title:$("buildTitle").value.trim(),category:$("buildSubmitCategory").value,description:$("buildDescription").value.trim(),image_url,status:"pending"});
  if(error)throw error;
  e.target.reset();note("buildSubmitMessage","Submitted! Your build is waiting for team review.");btn.textContent="SUBMITTED ✓";
 }catch(err){note("buildSubmitMessage",err.message||"Submission failed.",true);btn.textContent="SUBMIT FOR REVIEW ↗";}
 finally{btn.disabled=false;}
});
init();
