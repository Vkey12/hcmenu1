// The only door guests have to the database. Prices always come from menu.js, never from the phone.
const {ITEMS}=require("../menu.js");
const byKey=new Map(ITEMS.map(i=>[i.key,i]));
const UUID=/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function rpc(name,args){
 const key=process.env.SUPABASE_SECRET_KEY;
 const headers={apikey:key,"Content-Type":"application/json"};
 if(key.startsWith("eyJ"))headers.Authorization=`Bearer ${key}`;   // older style keys need this too
 const r=await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/${name}`,{method:"POST",headers,body:JSON.stringify(args)});
 if(!r.ok)throw new Error(`${name}: ${r.status} ${await r.text()}`);
 return r.json();
}

function readOrder(b){
 if(!UUID.test(b.ref)||!Array.isArray(b.items)||!b.items.length||b.items.length>40)return null;
 const items=[];let total=0;
 for(const l of b.items){
  const it=l&&byKey.get(l.key),qty=l&&l.qty;
  if(!it)return {error:"menu_changed"};
  if(!Number.isInteger(qty)||qty<1||qty>20)return null;
  if(it.choices.length?!it.choices.includes(l.choice):l.choice)return null;
  items.push({key:it.key,name:it.name,size:it.size,choice:l.choice||"",price:it.price,qty,bar:it.bar});
  total+=it.price*qty;
 }
 if(total!==b.total)return {error:"menu_changed"};
 return {items,total,note:String(b.note||"").trim().slice(0,300)};
}

module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SECRET_KEY)return res.status(503).json({error:"not_set_up"});
 try{
  if(req.method==="POST"){
   const b=req.body&&typeof req.body==="object"?req.body:{},code=String(b.code||"");
   let out;
   if(b.action==="order"){
    const o=readOrder(b);
    if(!o)return res.status(400).json({error:"bad_order"});
    if(o.error)return res.status(409).json({error:o.error});
    out=await rpc("place_order",{p_code:code,p_ref:b.ref,p_items:o.items,p_note:o.note,p_total:o.total});
   }else if(b.action==="call"&&(b.kind==="waiter"||b.kind==="bill")){
    out=await rpc("call_staff",{p_code:code,p_kind:b.kind});
   }else return res.status(400).json({error:"bad_request"});
   if(out!=="ok")return res.status(out==="bad_code"?404:409).json({error:out});
   return res.status(200).json(await rpc("guest_state",{p_code:code}));
  }
  const s=await rpc("guest_state",{p_code:String(req.query.g||"")});
  return s?res.status(200).json(s):res.status(404).json({error:"bad_code"});
 }catch(e){
  console.error(e);
  return res.status(502).json({error:"server"});
 }
};
