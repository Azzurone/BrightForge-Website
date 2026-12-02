import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const $ = id => document.getElementById(id);
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const authPanel = $("applicationAuth");
const formPanel = $("applicationFormPanel");
const submittedPanel = $("applicationSubmitted");
const adminPanel = $("applicationAdmin");
const form = $("builderApplicationForm");
const message = (text, error=false) => { $("applicationMessage").textContent=text; $("applicationMessage").style.color=error?"#ffadad":"#8edaff"; };
const setHidden = (el, hidden) => { if(el) el.hidden=hidden; };
let user = null;
let profile = null;

function safeText(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

async function loadAdminApplications() {
  setHidden(adminPanel,false);
  const target=$("applicationAdminList");
  const {data:apps,error}=await supabase.from("builder_applications").select("*").order("created_at",{ascending:false}).limit(100);
  if(error){target.textContent="Could not load applications: "+error.message;return;}
  if(!apps?.length){target.textContent="No applications have been submitted yet.";return;}
  const ids=[...new Set(apps.map(a=>a.user_id))];
  const {data:profiles}=await supabase.from("profiles").select("id,username,display_name").in("id",ids);
  const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));
  target.replaceChildren();
  apps.forEach(app=>{
    const p=profileMap.get(app.user_id)||{};
    const card=document.createElement("article");card.className="application-admin-card";
    const heading=document.createElement("div");heading.className="application-admin-heading";
    const h=document.createElement("h3");h.textContent=(p.display_name||p.username||"Builder")+" · "+(p.username?"@"+p.username:"");
    const status=document.createElement("span");status.className="application-status";status.textContent=app.status.toUpperCase();
    heading.append(h,status);card.append(heading);
    const details=[
      ["Submitted",new Date(app.created_at).toLocaleString()],
      ["Discord",app.discord_username],["Edition",app.minecraft_edition],
      ["Java",app.java_username||"—"],["Bedrock",app.bedrock_gamertag||"—"],
      ["Experience",app.experience],["Style",app.build_style],
      ["Portfolio",app.portfolio_url||"Not provided"],["Proud build",app.build_story],
      ["Why BrightForge",app.why_join],["Contribution",app.teamwork],
      ["Activity",app.activity]
    ];
    details.forEach(([label,value])=>{const row=document.createElement("p");row.innerHTML="<b>"+safeText(label)+":</b> "+safeText(value);card.append(row);});
    if(app.portfolio_url){const link=document.createElement("a");link.href=app.portfolio_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="OPEN PORTFOLIO ↗";link.className="text-link";card.append(link);}
    const actions=document.createElement("div");actions.className="application-admin-actions";
    const select=document.createElement("select");["pending","under_review","accepted","rejected"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v.replace("_"," ").toUpperCase();select.append(o);});select.value=app.status;
    const save=document.createElement("button");save.className="button ghost";save.type="button";save.textContent="UPDATE STATUS";
    save.addEventListener("click",async()=>{save.disabled=true;const {error}=await supabase.from("builder_applications").update({status:select.value}).eq("id",app.id);save.disabled=false;if(error){save.textContent="FAILED";return;}status.textContent=select.value.toUpperCase();save.textContent="SAVED ✓";});
    actions.append(select,save);card.append(actions);target.append(card);
  });
}

async function init() {
  const {data:{session}}=await supabase.auth.getSession();
  user=session?.user||null;
  if(!user){setHidden(authPanel,false);return;}
  const {data,error}=await supabase.from("profiles").select("id,username,display_name,minecraft_java,minecraft_bedrock").eq("id",user.id).maybeSingle();
  if(error||!data){setHidden(authPanel,false);return;}
  profile=data;
  $("appProfileName").value=data.username||"";
  $("appJava").value=data.minecraft_java||"";
  $("appBedrock").value=data.minecraft_bedrock||"";
  setHidden(authPanel,true);
  setHidden(formPanel,false);
  if((data.username||"").toLowerCase()==="azzurone") await loadAdminApplications();
  const {data:existing}=await supabase.from("builder_applications").select("id,status").eq("user_id",user.id).in("status",["pending","under_review"]).maybeSingle();
  if(existing){
    formPanel.innerHTML='<div class="eyebrow">APPLICATION ALREADY RECEIVED</div><h2>YOU’RE IN THE <span>REVIEW QUEUE.</span></h2><p class="account-muted">Your application is currently '+safeText(existing.status.replace("_"," ")) +'. You do not need to submit another one.</p>';
  }
}
form?.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!user||!profile)return;
  const portfolio=$("appPortfolio").value.trim();
  if(portfolio&&!/^https:\/\//i.test(portfolio)){message("Portfolio link must start with https://",true);return;}
  if(!$("appRules").checked||!$("appTruth").checked){message("Please confirm both statements before submitting.",true);return;}
  const payload={
    user_id:user.id,
    discord_username:$("appDiscord").value.trim(),
    minecraft_edition:$("appEdition").value,
    java_username:$("appJava").value.trim(),
    bedrock_gamertag:$("appBedrock").value.trim(),
    experience:$("appExperience").value,
    build_style:$("appStyle").value,
    portfolio_url:portfolio,
    build_story:$("appBuildStory").value.trim(),
    why_join:$("appWhy").value.trim(),
    teamwork:$("appTeamwork").value.trim(),
    activity:$("appActivity").value,
    status:"pending"
  };
  $("appSubmit").disabled=true;message("Submitting your application…");
  const {error}=await supabase.from("builder_applications").insert(payload);
  $("appSubmit").disabled=false;
  if(error){message(error.code==="23505"?"You already have an application waiting for review.":error.message,true);return;}
  setHidden(formPanel,true);setHidden(adminPanel,true);setHidden(submittedPanel,false);
});
init();
