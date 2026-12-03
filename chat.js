import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const safeText = value => String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = value => String(value || "?").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();
const timeLabel = value => new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
const VAPID_PUBLIC_KEY = "BKIaXTZKg1O3GTkwBQJid_5G0O0HagjMj-Ga9RqjSkrUA9tjf5sYUtu6fzd3u7VuGDaVttJaiPMyNlghaLbcOEk";
let user=null, profile=null, people=[], activePeer=null, activeRoom="global", messageChannel=null, onlineIds=new Set(), refreshTimer=null;
let unreadCounts={};
function setNotice(message,error=false){$("chatNotice").textContent=message;$("chatNotice").classList.toggle("is-error",error);}
function avatarMarkup(person,cls="chat-message-avatar"){return person?.avatar_url ? '<span class="'+cls+'"><img src="'+safeText(person.avatar_url)+'" alt=""></span>' : '<span class="'+cls+'">'+safeText(initials(person?.display_name||person?.username))+'</span>';}
function readKey(id){return "bf-chat-read-"+user.id+"-"+id;}
function base64UrlToBytes(value){
 const padding="=".repeat((4-value.length%4)%4);
 const base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");
 const raw=atob(base64), output=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)output[i]=raw.charCodeAt(i);
 return output;
}
async function setupPushNotifications(){
 const button=$("enablePushButton");
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
  setNotice("This browser doesn't support phone push notifications.",true);return;
 }
 if(Notification.permission==="denied"){
  setNotice("Notifications are blocked in your browser settings. Allow them for BrightForge, then try again.",true);return;
 }
 button.disabled=true;button.textContent="SETTING UP…";
 try{
  const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
  if(permission!=="granted")throw new Error("Notification permission wasn't granted.");
  const registration=await navigator.serviceWorker.register("./sw.js");
  await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlToBytes(VAPID_PUBLIC_KEY)});
  const {error}=await supabase.from("bf_push_subscriptions").upsert({
   user_id:user.id,endpoint:subscription.endpoint,subscription:subscription.toJSON(),updated_at:new Date().toISOString()
  },{onConflict:"endpoint"});
  if(error)throw error;
  button.textContent="✓ NOTIFICATIONS ON";
  button.classList.add("push-enabled");
  setNotice("Phone notifications are enabled on this device.");
 }catch(error){
  button.disabled=false;button.textContent="ENABLE PHONE NOTIFICATIONS";
  setNotice("Couldn't enable notifications: "+error.message,true);
 }
}
async function loadUnreadCounts(){
 try{
  const {data,error}=await supabase.from("bf_chat_messages").select("sender_id,created_at").eq("room_type","dm").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(500);
  if(error)return;
  unreadCounts={};
  (data||[]).forEach(row=>{const seen=localStorage.getItem(readKey(row.sender_id))||"";if(row.created_at>seen)unreadCounts[row.sender_id]=(unreadCounts[row.sender_id]||0)+1;});
  renderPeople();
 }catch(_error){}
}
function renderPeople(){
 const term=$("chatMemberSearch").value.trim().toLowerCase();
 const target=$("chatPeople");target.replaceChildren();
 const filtered=people.filter(p=>p.id!==user?.id && ((p.display_name||"").toLowerCase().includes(term)||(p.username||"").toLowerCase().includes(term)));
 filtered.sort((a,b)=>Number(onlineIds.has(b.id))-Number(onlineIds.has(a.id))||(a.display_name||a.username).localeCompare(b.display_name||b.username));
 if(!filtered.length){const empty=document.createElement("p");empty.className="chat-muted";empty.textContent=term?"No builders match that search.":"No other members found yet.";target.append(empty);return;}
 filtered.forEach(person=>{
  const button=document.createElement("button");button.type="button";button.className="chat-person"+(activeRoom==="dm"&&activePeer?.id===person.id?" is-selected":"");
  button.append(document.createRange().createContextualFragment(avatarMarkup(person,"chat-person-avatar")));
  const info=document.createElement("span"),name=document.createElement("b"),handle=document.createElement("small");
  name.textContent=person.display_name||person.username;handle.textContent="@"+person.username;info.append(name,handle);
  const dot=document.createElement("i");dot.className="person-status"+(onlineIds.has(person.id)?" online":"");dot.title=onlineIds.has(person.id)?"Online":"Offline";
  button.append(info,dot);
  const unread=unreadCounts[person.id]||0;
  if(unread){const badge=document.createElement("span");badge.className="chat-unread";badge.textContent=unread>99?"99+":String(unread);badge.setAttribute("aria-label",unread+" unread messages");button.append(badge);}
  button.addEventListener("click",()=>openDM(person));target.append(button);
 });
}
function applyPresence(items=[]){onlineIds=new Set(items.map(x=>x.user_id).filter(Boolean));$("chatOnline").textContent=onlineIds.size+" ONLINE";renderPeople();}
function updateHeader(){
 const global=activeRoom==="global";
 $("chatTitle").textContent=global?"# Global Chat":(activePeer?.display_name||activePeer?.username||"Private message");
 $("chatSubtitle").textContent=global?"A shared space for the BrightForge community":"Private conversation · Only you and this builder can read it";
 $("globalRoom").classList.toggle("is-selected",global);renderPeople();
}
function renderMessages(rows){
 const target=$("chatMessages");target.replaceChildren();
 if(!rows.length){const empty=document.createElement("div");empty.className="chat-empty";empty.textContent=activeRoom==="global"?"It's quiet in here. Start the conversation.":"This is the beginning of your private conversation.";target.append(empty);return;}
 rows.forEach(row=>{
  const own=row.sender_id===user.id;
  const sender=own?profile:people.find(p=>p.id===row.sender_id)||{display_name:"BrightForge Builder"};
  const article=document.createElement("article");article.className="chat-message"+(own?" is-own":"");
  article.append(document.createRange().createContextualFragment(avatarMarkup(sender)));
  const content=document.createElement("div");content.className="chat-message-content";
  const meta=document.createElement("div");meta.className="chat-message-meta";
  const name=document.createElement("b");name.textContent=own?"You":(sender.display_name||sender.username||"Builder");
  const time=document.createElement("time");time.dateTime=row.created_at;time.textContent=timeLabel(row.created_at);meta.append(name,time);
  const bubble=document.createElement("div");bubble.className="chat-bubble";bubble.textContent=row.body;
  content.append(meta,bubble);article.append(content);target.append(article);
 });
 target.scrollTop=target.scrollHeight;
}
async function loadMessages(){
 if(!user)return;
 let query=supabase.from("bf_chat_messages").select("id,room_type,sender_id,recipient_id,body,created_at").order("created_at",{ascending:true}).limit(100);
 if(activeRoom==="global") query=query.eq("room_type","global");
 else query=query.eq("room_type","dm").or("and(sender_id.eq."+user.id+",recipient_id.eq."+activePeer.id+"),and(sender_id.eq."+activePeer.id+",recipient_id.eq."+user.id+")");
 const {data,error}=await query;
 if(error){setNotice("Couldn't load chat messages. Make sure the Chat database setup has been run in Supabase.",true);return;}
 renderMessages(data||[]);setNotice("Messages update live. Please keep conversations respectful.");
}
function subscribeMessages(){
 if(messageChannel)void supabase.removeChannel(messageChannel);
 messageChannel=supabase.channel("brightforge-chat-"+user.id+"-"+(activeRoom==="global"?"global":activePeer.id))
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"bf_chat_messages"},payload=>{
   const row=payload.new;
   const relevant=activeRoom==="global"?row.room_type==="global":row.room_type==="dm"&&((row.sender_id===user.id&&row.recipient_id===activePeer.id)||(row.sender_id===activePeer.id&&row.recipient_id===user.id));
   if(relevant){if(activeRoom==="dm"&&row.sender_id===activePeer.id){try{localStorage.setItem(readKey(activePeer.id),new Date().toISOString());}catch(_error){}}void loadMessages();}
   else if(row.room_type==="dm"&&row.recipient_id===user.id)void loadUnreadCounts();
  }).subscribe(status=>{$("chatConnection").textContent=status==="SUBSCRIBED"?"LIVE":status.toUpperCase();$("chatConnection").classList.toggle("is-live",status==="SUBSCRIBED");});
}
async function openDM(person){activeRoom="dm";activePeer=person;try{localStorage.setItem(readKey(person.id),new Date().toISOString());}catch(_error){}unreadCounts[person.id]=0;updateHeader();await loadMessages();subscribeMessages();}
async function openGlobal(){activeRoom="global";activePeer=null;updateHeader();await loadMessages();subscribeMessages();}
async function sendMessage(event){
 event.preventDefault();if(!user)return;
 const body=$("chatInput").value.trim();if(!body)return;
 const button=$("chatSend");button.disabled=true;
 const payload={room_type:activeRoom,sender_id:user.id,recipient_id:activeRoom==="dm"?activePeer.id:null,body};
 const {data:sentMessage,error}=await supabase.from("bf_chat_messages").insert(payload).select("id").single();
 button.disabled=false;
 if(error){setNotice("Message wasn't sent: "+error.message,true);return;}
 $("chatInput").value="";$("chatInput").focus();await loadMessages();
 if(activeRoom==="dm"&&sentMessage?.id){
  const {error:pushError}=await supabase.functions.invoke("send-dm-push",{body:{message_id:sentMessage.id}});
  if(pushError)console.warn("BrightForge push notification service:",pushError.message);
 }
}
async function init(){
 const {data:{session}}=await supabase.auth.getSession();user=session?.user||null;
 if(!user){setNotice("Please log in to your BrightForge account to use chat.");$("chatInput").disabled=true;$("chatSend").disabled=true;$("enablePushButton").disabled=true;$("enablePushButton").textContent="SIGN IN TO ENABLE NOTIFICATIONS";const link=document.createElement("a");link.href="account.html";link.className="chat-login-link";link.textContent="LOG IN / CREATE ACCOUNT ↗";$("chatNotice").append(" ",link);$("chatPeople").textContent="Sign in to see builders.";return;}
 const [{data:myProfile,error:profileError},{data:directory,error:directoryError}]=await Promise.all([
  supabase.from("profiles").select("id,username,display_name,avatar_url").eq("id",user.id).maybeSingle(),
  supabase.from("profiles").select("id,username,display_name,avatar_url").order("display_name",{ascending:true})
 ]);
 if(profileError||!myProfile){setNotice("Your BrightForge profile could not be loaded. Please sign in again.",true);return;}
 if(directoryError){setNotice("Couldn't load the member list: "+directoryError.message,true);return;}
 profile=myProfile;people=directory||[];$("chatInput").disabled=false;$("chatSend").disabled=false;
 applyPresence(window.bfOnlineMembers||[]);await loadUnreadCounts();
 const requestedDM=new URLSearchParams(location.search).get("dm");
 const requestedPeer=requestedDM?people.find(p=>p.username?.toLowerCase()===requestedDM.toLowerCase()):null;
 if(requestedPeer) await openDM(requestedPeer); else await openGlobal();
 window.addEventListener("bf-presence-update",event=>applyPresence(event.detail||[]));
}
$("globalRoom").addEventListener("click",openGlobal);
$("enablePushButton").addEventListener("click",setupPushNotifications);
$("chatMemberSearch").addEventListener("input",renderPeople);
$("chatComposer").addEventListener("submit",sendMessage);
$("chatInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("chatComposer").requestSubmit();}});
window.addEventListener("pagehide",()=>{if(messageChannel)void supabase.removeChannel(messageChannel);});
init();
