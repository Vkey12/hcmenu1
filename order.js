/* Ordering from a gazebo. Does nothing unless the page is opened from a gazebo QR code (?g=...). */
(()=>{
const code=new URLSearchParams(location.search).get("g");
if(!code)return;
const css=Object.assign(document.createElement("link"),{rel:"stylesheet",href:"order.css"});
css.onload=()=>dispatchEvent(new Event("menu:resize"));
document.head.append(css);
const {ITEMS}=MENU,byKey=new Map(ITEMS.map(i=>[i.key,i]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const kes=n=>"KES "+n.toLocaleString("en-KE");
const make=(tag,props)=>document.body.appendChild(Object.assign(document.createElement(tag),props));
const STATUS={new:"Received, waiting for a waiter",accepted:"Accepted",on_the_way:"On the way",delivered:"Delivered",cancelled:"Cancelled"};
const ERR={
 sold_out:"Something in your order has just sold out. Please check it and send again.",
 menu_changed:"The menu has changed since you opened it. Please reload the page.",
 too_many:"You have several orders waiting already. A waiter will be with you soon.",
 bad_code:"This gazebo link no longer works. Please scan the QR code again or ask a waiter."
};
let state=null,sending=false,error="",sold=new Set(),store={lines:[],note:"",ref:""};
const slot="hc-order-"+code;
try{store=Object.assign(store,JSON.parse(localStorage.getItem(slot)));store.lines=store.lines.filter(l=>byKey.has(l.key))}catch{}
const save=()=>{try{localStorage.setItem(slot,JSON.stringify(store))}catch{}};
// randomUUID is missing on some older phones
const uuid=()=>crypto.randomUUID?crypto.randomUUID():"10000000-1000-4000-8000-100000000000".replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
const count=()=>store.lines.reduce((s,l)=>s+l.qty,0);
const total=()=>store.lines.reduce((s,l)=>s+l.qty*byKey.get(l.key).price,0);

let toastT;
const toast=make("div",{id:"toast",hidden:true});toast.setAttribute("role","status");
function say(text,retry){
 clearTimeout(toastT);toast.textContent=text;toast.hidden=false;
 if(retry){const b=document.createElement("button");b.textContent="Try again";b.onclick=()=>{toast.hidden=true;retry()};toast.append(b)}
 else toastT=setTimeout(()=>toast.hidden=true,4000);
}

async function api(body){
 const stop=new AbortController(),t=setTimeout(()=>stop.abort(),15000);
 try{
  const r=await fetch("/api/guest"+(body?"":"?g="+encodeURIComponent(code)),{signal:stop.signal,cache:"no-store",
   ...(body&&{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,code})})});
  const j=await r.json();
  if(!r.ok)throw Object.assign(new Error(j.error),{code:j.error});
  return j;
 }finally{clearTimeout(t)}
}

/* ---------- page furniture ---------- */
const bar=make("div",{id:"obar",hidden:true});
const pick=make("dialog",{className:"sheet"}),sheet=make("dialog",{className:"sheet"});
pick.setAttribute("aria-label","Add to order");sheet.setAttribute("aria-label","Your order");
for(const d of [pick,sheet])d.addEventListener("click",e=>{if(e.target===d||e.target.closest(".x"))d.close()});
const X=`<button class="x" type="button" aria-label="Close">×</button>`;
const stepper=(n,i="")=>`<div class="step"><button type="button" data-step="-1" data-i="${i}" aria-label="One less">−</button><output>${n}</output><button type="button" data-step="1" data-i="${i}" aria-label="One more">+</button></div>`;

const rows=[];
function addButtons(){
 document.documentElement.classList.add("ordering");
 const food=ITEMS.filter(i=>!i.bar);
 document.querySelectorAll("#items .it").forEach((el,i)=>rows.push({el,items:[food[i]],spot:el.querySelector(".th")}));
 const drinks=ITEMS.filter(i=>i.bar);let d=0;
 document.querySelectorAll("#shelves li").forEach(el=>{
  el.classList.add("can");
  const n=el.querySelectorAll(".sz span").length;
  rows.push({el,items:drinks.slice(d,d+=n),spot:el});
 });
 for(const r of rows){
  r.plus=Object.assign(document.createElement("span"),{className:"plus"});r.plus.setAttribute("aria-hidden","true");r.spot.append(r.plus);
  r.btn=Object.assign(document.createElement("button"),{type:"button",className:"addbtn"});
  r.btn.setAttribute("aria-label",`Add ${r.items[0].name} ${r.items.length>1?"":r.items[0].size}`.trim());
  r.btn.onclick=()=>openPick(r);r.el.append(r.btn);
 }
}
function paint(){
 for(const r of rows){
  const keys=r.items.map(i=>i.key),n=store.lines.filter(l=>keys.includes(l.key)).reduce((s,l)=>s+l.qty,0);
  const gone=keys.every(x=>sold.has(x));
  r.plus.textContent=n||"+";r.plus.classList.toggle("has",n>0);
  r.el.classList.toggle("gone",gone);r.btn.disabled=gone;
  r.el.querySelectorAll(".sz span").forEach((s,i)=>s.classList.toggle("out",sold.has(keys[i])));
 }
 const n=count(),live=state.orders.filter(o=>o.status!=="cancelled"),last=live[live.length-1];
 const html=`<div class="in"><div class="who"><b>${esc(state.gazebo)}</b>${last?esc(STATUS[last.status]):"Tap a dish to add it"}</div>`+
  `<button type="button" class="btn${n?" main":""}" id="oview">${n?`View order (${n}) · ${kes(total())}`:"Orders and help"}</button></div>`;
 if(bar.dataset.h!==html){bar.innerHTML=html;bar.dataset.h=html;bar.querySelector("#oview").onclick=openSheet}
 bar.hidden=false;
}

/* ---------- choosing one item ---------- */
function openPick(r){
 const ok=r.items.filter(i=>!sold.has(i.key)),first=ok[0],choices=first.choices;
 const sizes=r.items.length>1;let qty=1;
 pick.innerHTML=`${X}<h2>${esc(first.name)}</h2><p>${sizes?"Choose a size.":esc([first.size,kes(first.price)].filter(Boolean).join(" · "))}</p><form>`+
  (sizes?`<fieldset class="opts">${r.items.map(i=>`<label><input type="radio" name="key" value="${i.key}" ${sold.has(i.key)?"disabled":""} ${i===first&&ok.length===1?"checked":""} required>${esc(i.size||"Regular")}${sold.has(i.key)?" (sold out)":""}<span>${kes(i.price)}</span></label>`).join("")}</fieldset>`:"")+
  (choices.length?`<fieldset class="opts"><legend>Comes with ugali. Choose your greens:</legend>${choices.map(c=>`<label><input type="radio" name="choice" value="${esc(c)}" required>${esc(c)}</label>`).join("")}</fieldset>`:"")+
  `<div class="addrow">${stepper(1)}<button class="btn main">Add to order</button></div></form>`;
 const form=pick.querySelector("form");
 form.onclick=e=>{const b=e.target.closest("[data-step]");if(b){qty=Math.min(20,Math.max(1,qty+ +b.dataset.step));form.querySelector("output").textContent=qty}};
 form.onsubmit=e=>{
  e.preventDefault();
  const f=new FormData(form),key=f.get("key")||first.key,choice=f.get("choice")||"";
  const l=store.lines.find(l=>l.key===key&&l.choice===choice);
  if(l)l.qty=Math.min(20,l.qty+qty);else store.lines.push({key,choice,qty});
  changed();pick.close();say(`${first.name} added to your order`);
 };
 pick.showModal();
}
function changed(){store.ref="";error="";save();paint()}

/* ---------- the order sheet ---------- */
function openSheet(){error="";drawSheet();sheet.showModal();refresh()}
function drawSheet(){
 const keep=sheet.scrollTop,typing=document.activeElement&&document.activeElement.id==="onote";
 if(typing)return;                                   // never redraw under someone's fingers
 const bill=state.orders.filter(o=>o.status!=="cancelled").reduce((s,o)=>s+o.total,0);
 const hasBar=store.lines.some(l=>byKey.get(l.key).bar);
 sheet.innerHTML=`${X}<h2>${esc(state.gazebo)}</h2>`+
  (store.lines.length?`<h3>Your order</h3>`+store.lines.map((l,i)=>{const it=byKey.get(l.key);
    return `<div class="line"><div>${esc(it.name)}<small>${esc([it.size,l.choice,kes(it.price*l.qty)].filter(Boolean).join(" · "))}</small>${sold.has(l.key)?`<small class="err">Sold out. Please remove it.</small>`:""}</div>${stepper(l.qty,i)}</div>`}).join("")+
   `<textarea id="onote" maxlength="300" aria-label="Note for the waiter" placeholder="Note for the waiter: which soda, no onions...">${esc(store.note)}</textarea>`+
   (hasBar?`<p>Alcohol is for 18+ only. Your waiter may ask for ID.</p>`:"")+
   (error?`<p class="err" role="alert">${esc(error)}</p>`:"")+
   `<button type="button" class="btn main wide" id="osend" ${sending?"disabled":""}>${sending?"Sending...":`Send order · ${kes(total())}`}</button><p>You pay your waiter, not here.</p>`
  :`<p>Tap any dish or drink on the menu to add it.</p>${error?`<p class="err" role="alert">${esc(error)}</p>`:""}`)+
  (state.orders.length?`<h3>Already ordered</h3>`+state.orders.map(o=>`<div class="placed"><b>Order ${o.id}<span>${kes(o.total)}</span></b>${esc(STATUS[o.status])}${o.staff&&o.status!=="cancelled"?` · ${esc(o.staff)}`:""}<br>${o.items.map(i=>esc(`${i.qty} × ${[i.name,i.size,i.choice].filter(Boolean).join(", ")}`)).join("<br>")}${o.note?`<br>“${esc(o.note)}”`:""}</div>`).join("")+
   `<div class="sum"><span>Bill so far</span><span>${kes(bill)}</span></div>`:"")+
  `<div class="two">${[["waiter","Call waiter","Waiter called"],["bill","Ask for bill","Bill requested"]].filter(c=>c[0]==="waiter"||state.orders.length).map(([kind,a,b])=>{const on=state.calls.includes(kind);return `<button type="button" class="btn" data-call="${kind}" ${on?"disabled":""}>${on?b:a}</button>`}).join("")}</div>`;
 sheet.scrollTop=keep;
}
sheet.addEventListener("input",e=>{if(e.target.id==="onote"){store.note=e.target.value;store.ref="";save()}});
sheet.addEventListener("click",e=>{
 const s=e.target.closest("[data-step]"),c=e.target.closest("[data-call]");
 if(s&&!sending){
  const l=store.lines[+s.dataset.i];l.qty=Math.min(20,l.qty+ +s.dataset.step);
  if(l.qty<1)store.lines.splice(+s.dataset.i,1);
  changed();drawSheet();
 }else if(c){
  c.disabled=true;
  api({action:"call",kind:c.dataset.call}).then(j=>{apply(j);say(c.dataset.call==="bill"?"Your waiter will bring the bill":"A waiter is on the way")},()=>{c.disabled=false;say("That did not go through. Please try again.")});
 }else if(e.target.closest("#osend"))send();
});
async function send(){
 if(sending)return;
 if(store.lines.some(l=>sold.has(l.key))){error=ERR.sold_out;drawSheet();return}
 // the same ref is reused on a retry, so a lost reply can never become a second order
 store.ref=store.ref||uuid();save();
 sending=true;error="";drawSheet();
 try{
  const j=await api({action:"order",ref:store.ref,items:store.lines,note:store.note,total:total()});
  sending=false;apply(j);say("Order sent. A waiter will confirm it.");
 }catch(e){
  sending=false;error=ERR[e.code]||"Your order may not have gone through. Check your connection and tap Send again. It will not be ordered twice.";
  await refresh();drawSheet();
 }
}

/* ---------- keeping up to date ---------- */
function apply(j){
 state=j;sold=new Set(j.soldOut);
 if(store.ref&&!sending&&j.orders.some(o=>o.ref===store.ref)){store={lines:[],note:"",ref:""};error="";save()}
 if(!rows.length){addButtons();paint();dispatchEvent(new Event("menu:resize"))}else paint();
 if(sheet.open)drawSheet();
}
async function refresh(){try{apply(await api())}catch{}}
async function start(){
 try{apply(await api())}
 catch(e){e.code==="bad_code"?say(ERR.bad_code,start):say("Ordering is not available right now. You can still read the menu.",start)}
}
start();
setInterval(()=>{if(state&&!document.hidden&&!sending)refresh()},8000);
document.addEventListener("visibilitychange",()=>{if(state&&!document.hidden&&!sending)refresh()});
})();
