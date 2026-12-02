import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const $ = id => document.getElementById(id);
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const authPanel = $("applicationAuth"), formPanel = $("applicationFormPanel");
const submittedPanel = $("applicationSubmitted"), trackingPanel = $("applicationTracking");
const adminPanel = $("applicationAdmin"), form = $("builderApplicationForm");
const setHidden=(el,hidden)=>{if(el)el.hidden=hidden;};
const message=(text,error=false)=>{$("applicationMessage").textContent=text;$("applicationMessage").style.color=error?"#ffadad":"#8edaff";};
const safeText=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusLabel=s=>({pending:"Pending",under_review:"Under review",accepted:"Accepted",rejected:"Not accepted"}[s]||s);
let user=null,profile=null,adminApps=[],adminProfiles=new Map();

function renderTracking(app){
  setHidden(trackingPanel,false);
  const tone=app.status==="accepted"?"accepted":app.status==="rejected"?"rejected":"active";
  $("applicationTrackingContent").innerHTML=`
    <div class="application-tracking-status ${tone}"><span class="tracking-dot"></span><div><small>CURRENT STATUS</small><strong>${safeText(statusLabel(app.status))}</strong></div></div>
    <p class="account-muted">Submitted ${safeText(new Date(app.created_at).toLocaleString())}</p>
    <div class="application-tracking-steps">
      <div class="tracking-step complete"><b>01</b><span>Submitted</span></div>
      <div class="tracking-step ${["under_review","accepted","rejected"].includes(app.status)?"complete":""}"><b>02</b><span>Team review</span></div>
      <div class="tracking-step ${["accepted","rejected"].includes(app.status)?"complete":""}"><b>03</b><span>Decision</span></div>
    </div>
    ${app.reviewer_feedback?'<div class="application-review-feedback"><small>MESSAGE FROM THE REVIEW TEAM</small><p>'+safeText(app.reviewer_feedback)+'</p></div>':'<p class="account-muted">The review team has not left a message yet.</p>'}
    ${app.status==="rejected"?'<p class="account-muted">You may submit a new application after reviewing the feedback above.</p>':""}
    ${app.status==="accepted"?'<p class="account-muted">Congratulations! Check your Discord for the next steps and private server information.</p>':""}
    ${app.status==="rejected"?'<button class="button primary" id="newApplicationButton" type="button">START A NEW APPLICATION ↗</button>':""}
  `;
  $("newApplicationButton")?.addEventListener("click",()=>{setHidden(trackingPanel,true);setHidden(formPanel,false);});
}

function renderAdmin(){
  const stats=$("applicationAdminStats");
  const counts=["pending","under_review","accepted","rejected"].map(s=>[s,adminApps.filter(a=>a.status===s).length]);
  stats.innerHTML='<div class="application-stat"><small>TOTAL</small><strong>'+adminApps.length+'</strong></div>'+counts.map(([s,n])=>'<div class="application-stat"><small>'+safeText(statusLabel(s).toUpperCase())+'</small><strong>'+n+'</strong></div>').join("");
  const query=($("applicationAdminSearch").value||"").trim().toLowerCase();
  const filter=$("applicationAdminFilter").value;
  const filtered=adminApps.filter(a=>{
    const p=adminProfiles.get(a.user_id)||{};
    const hay=[p.username,p.display_name,a.discord_username,a.java_username,a.bedrock_gamertag].join(" ").toLowerCase();
    return (filter==="all"||a.status===filter)&&(!query||hay.includes(query));
  });
  const target=$("applicationAdminList");target.replaceChildren();
  if(!filtered.length){target.textContent="No applications match this filter.";return;}
  filtered.forEach(app=>{
    const p=adminProfiles.get(app.user_id)||{},card=document.createElement("article");card.className="application-admin-card";
    const heading=document.createElement("div");heading.className="application-admin-heading";
    const h=document.createElement("h3");h.textContent=(p.display_name||p.username||"Builder")+" · "+(p.username?"@"+p.username:"");
    const badge=document.createElement("span");badge.className="application-status";badge.textContent=statusLabel(app.status).toUpperCase();heading.append(h,badge);card.append(heading);
    const details=[["Submitted",new Date(app.created_at).toLocaleString()],["Discord",app.discord_username],["Edition",app.minecraft_edition],["Java",app.java_username||"—"],["Bedrock",app.bedrock_gamertag||"—"],["Experience",app.experience],["Style",app.build_style],["Portfolio",app.portfolio_url||"Not provided"],["Proud build",app.build_story],["Why BrightForge",app.why_join],["Contribution",app.teamwork],["Activity",app.activity]];
    details.forEach(([label,value])=>{const row=document.createElement("p");row.innerHTML="<b>"+safeText(label)+":</b> "+safeText(value);card.append(row);});
    if(app.portfolio_url){const link=document.createElement("a");link.href=app.portfolio_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="OPEN PORTFOLIO ↗";link.className="text-link";card.append(link);}
    const actions=document.createElement("div");actions.className="application-admin-actions";
    const select=document.createElement("select");["pending","under_review","accepted","rejected"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=statusLabel(v).toUpperCase();select.append(o);});select.value=app.status;
    const feedback=document.createElement("textarea");feedback.className="application-review-input";feedback.rows=3;feedback.maxLength=1000;feedback.placeholder="Optional message to the applicant (max 1,000 characters)";feedback.value=app.reviewer_feedback||"";
    const save=document.createElement("button");save.className="button primary";save.type="button";save.textContent="SAVE REVIEW";
    save.addEventListener("click",async()=>{
      save.disabled=true;save.textContent="SAVING…";
      const {data,error}=await supabase.from("builder_applications").update({status:select.value,reviewer_feedback:feedback.value.trim(),reviewed_at:new Date().toISOString()}).eq("id",app.id).select("id,status,reviewer_feedback,reviewed_at").maybeSingle();
      save.disabled=false;
      if(error||!data){save.textContent="SAVE FAILED";return;}
      Object.assign(app,data);save.textContent="SAVED ✓";renderAdmin();
    });
    actions.append(select);card.append(feedback,actions,save);target.append(card);
  });
}

async function loadAdminApplications(){
  setHidden(adminPanel,false);
  const target=$("applicationAdminList");target.textContent="Loading applications…";
  const {data:apps,error}=await supabase.from("builder_applications").select("*").order("created_at",{ascending:false}).limit(200);
  if(error){target.textContent="Could not load applications: "+error.message;return;}
  adminApps=apps||[];
  const ids=[...new Set(adminApps.map(a=>a.user_id))];
  if(ids.length){const {data:profiles}=await supabase.from("profiles").select("id,username,display_name").in("id",ids);adminProfiles=new Map((profiles||[]).map(p=>[p.id,p]));}
  renderAdmin();
  $("applicationAdminSearch").addEventListener("input",renderAdmin);
  $("applicationAdminFilter").addEventListener("change",renderAdmin);
}

async function init(){
  const {data:{session}}=await supabase.auth.getSession();user=session?.user||null;
  if(!user){setHidden(authPanel,false);return;}
  const {data,error}=await supabase.from("profiles").select("id,username,display_name,minecraft_java,minecraft_bedrock").eq("id",user.id).maybeSingle();
  if(error||!data){setHidden(authPanel,false);return;}
  profile=data;$("appProfileName").value=data.username||"";$("appJava").value=data.minecraft_java||"";$("appBedrock").value=data.minecraft_bedrock||"";
  setHidden(authPanel,true);
  const {data:existing,error:existingError}=await supabase.from("builder_applications").select("*").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(existingError){setHidden(formPanel,false);message("Could not load your application status: "+existingError.message,true);}
  else if(existing&&["pending","under_review","accepted"].includes(existing.status)){renderTracking(existing);}
  else setHidden(formPanel,false);
  if((data.username||"").toLowerCase()==="azzurone")await loadAdminApplications();
}

form?.addEventListener("submit",async event=>{
  event.preventDefault();if(!user||!profile)return;
  const portfolio=$("appPortfolio").value.trim();
  if(portfolio&&!/^https:\/\//i.test(portfolio)){message("Portfolio link must start with https://",true);return;}
  if(!$("appRules").checked||!$("appTruth").checked){message("Please confirm both statements before submitting.",true);return;}
  const payload={user_id:user.id,discord_username:$("appDiscord").value.trim(),minecraft_edition:$("appEdition").value,java_username:$("appJava").value.trim(),bedrock_gamertag:$("appBedrock").value.trim(),experience:$("appExperience").value,build_style:$("appStyle").value,portfolio_url:portfolio,build_story:$("appBuildStory").value.trim(),why_join:$("appWhy").value.trim(),teamwork:$("appTeamwork").value.trim(),activity:$("appActivity").value,status:"pending"};
  $("appSubmit").disabled=true;message("Submitting your application…");
  const {data,error}=await supabase.from("builder_applications").insert(payload).select("*").single();
  $("appSubmit").disabled=false;
  if(error){message(error.code==="23505"?"You already have an application waiting for review.":error.message,true);return;}
  setHidden(formPanel,true);renderTracking(data);setHidden(submittedPanel,false);
  if((profile.username||"").toLowerCase()==="azzurone")await loadAdminApplications();
});
init();
