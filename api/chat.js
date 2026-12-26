const webpush=require("web-push");
const {createClient}=require("@supabase/supabase-js");
const URL_="https://tobnwuzdoxvgnstjlkcl.supabase.co";
module.exports=async(req,res)=>{
 if(req.method!=="POST")return res.status(405).end();
 const sb=createClient(URL_,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
 const{data:{user}}=await sb.auth.getUser((req.headers.authorization||"").replace("Bearer ",""));
 if(!user)return res.status(401).end();
 const docs=await sb.from("docs").select("*").eq("id",user.id).in("col",["chat","members"]);
 const subs=await sb.from("push_subs").select("*").neq("uid",user.id);
 if(docs.error||subs.error)return res.status(500).end();
 const get=c=>docs.data.find(d=>d.col===c)?.data;
 const last=get("chat")?.list?.slice(-1)[0];
 if(!last||Date.now()-last.at>120000)return res.json({sent:0});
 webpush.setVapidDetails("https://"+req.headers.host,process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);
 const msg=JSON.stringify({title:"💬 "+(get("members")?.name||"Echipa Media"),body:String(last.text).slice(0,200)});
 let sent=0;
 await Promise.all(subs.data.map(async s=>{try{await webpush.sendNotification(s.sub,msg);sent++}
  catch(e){if(e.statusCode===404||e.statusCode===410)await sb.from("push_subs").delete().eq("endpoint",s.endpoint)}}));
 res.json({sent});
};
