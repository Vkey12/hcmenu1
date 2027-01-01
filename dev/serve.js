// Local testing only: serves the site, runs api/, and stands in for Supabase sign-in. Never deployed.
const http=require("http"),fs=require("fs"),path=require("path"),R=path.join(__dirname,"..");
const crypto=require("crypto"),SEC="local-test-secret-local-test-secret-1234";
const b6=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt=p=>{const h=b6({alg:"HS256",typ:"JWT"})+"."+b6({...p,exp:Math.floor(Date.now()/1e3)+3600});return h+"."+crypto.createHmac("sha256",SEC).update(h).digest("base64url")};
process.env.SUPABASE_URL="http://localhost:4310";process.env.SUPABASE_PUBLISHABLE_KEY="sb_publishable_test";process.env.SUPABASE_SECRET_KEY=jwt({role:"service_role"});
const IDS={"staff@example.com":"00000000-0000-4000-8000-000000000001","outsider@example.com":"00000000-0000-4000-8000-000000000002"};
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"};
http.createServer(async(q,r)=>{
 const u=new URL(q.url,"http://x");
 if(u.pathname.startsWith("/api/")){
  let b="";for await(const c of q)b+=c;
  q.query=Object.fromEntries(u.searchParams);try{q.body=JSON.parse(b)}catch{}
  r.status=c=>(r.statusCode=c,r);r.json=o=>{r.setHeader("content-type","application/json");r.end(JSON.stringify(o))};
  return require(R+"/api/"+path.basename(u.pathname)+".js")(q,r);
 }
 if(u.pathname.startsWith("/auth/v1/")||u.pathname.startsWith("/rest/v1/")){
  let b="";for await(const c of q)b+=c;
  if(u.pathname==="/auth/v1/token"){const {email,password}=JSON.parse(b),id=IDS[email];r.setHeader("content-type","application/json");
   if(!id||password!=="test-pass-1"){r.statusCode=400;return r.end('{"error":"invalid_grant"}')}
   return r.end(JSON.stringify({access_token:jwt({sub:id,role:"authenticated"}),token_type:"bearer",expires_in:3600,refresh_token:"x",user:{id,email}}))}
  if(u.pathname.startsWith("/auth/"))return r.end("{}");
  const h={...q.headers};delete h.host;delete h["content-length"];delete h.connection;delete h["transfer-encoding"];if(!/^Bearer eyJ/.test(h.authorization||""))delete h.authorization;
  const x=await fetch("http://127.0.0.1:4311"+u.pathname.slice(8)+u.search,{method:q.method,headers:h,body:b||undefined});
  r.statusCode=x.status;r.setHeader("content-type",x.headers.get("content-type")||"application/json");return r.end(await x.text());
 }
 let p=u.pathname==="/"?"/index.html":u.pathname;
 fs.readFile(path.join(R,path.normalize(p)),(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader("content-type",T[path.extname(p)]||"text/plain");r.end(d)});
}).listen(4310,"127.0.0.1");
