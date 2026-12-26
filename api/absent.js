const webpush=require("web-push");
const {createClient}=require("@supabase/supabase-js");
const URL_="https://tobnwuzdoxvgnstjlkcl.supabase.co";
module.exports=async(req,res)=>{
 if(req.method!=="POST")return res.status(405).end();
 const sb=createClient(URL_,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
 const{data:{user}}=await sb.auth.getUser((req.headers.authorization||"").replace("Bearer ",""));
 if(!user)return res.status(401).end();
 const id=String(req.query.id||"");
 const docs=await sb.from("docs").select("*").in("id",[user.id,id]);
 const admins=await sb.from("admins").select("uid");
 if(docs.error||admins.error)return res.status(500).json({error:(docs.error||admins.error).message});
 const get=c=>docs.data.find(d=>d.col===c)?.data;
 const ev=get("events");
 if(!ev||get("rsvp")?.[id]!=="n")return res.json({sent:0});
 const subs=await sb.from("push_subs").select("*").in("uid",admins.data.map(a=>a.uid)).neq("uid",user.id);
 if(subs.error)return res.status(500).json({error:subs.error.message});
 webpush.setVapidDetails("https://"+req.headers.host,process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);
 const day=new Date(ev.date+"T12:00").toLocaleDateString("ro-RO",{weekday:"long",day:"numeric",month:"long"});
 const msg=JSON.stringify({title:"✗ "+(get("members")?.name||"Un coleg")+" nu vine",body:ev.title+", "+day+", ora "+ev.time});
 let sent=0;
 await Promise.all(subs.data.map(async s=>{try{await webpush.sendNotification(s.sub,msg);sent++}
  catch(e){if(e.statusCode===404||e.statusCode===410)await sb.from("push_subs").delete().eq("endpoint",s.endpoint)}}));
 res.json({sent});
};
