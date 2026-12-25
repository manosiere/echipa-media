const webpush=require("web-push");
const {createClient}=require("@supabase/supabase-js");
const URL_="https://tobnwuzdoxvgnstjlkcl.supabase.co";
const KEY="sb_publishable_0PFCOoLTXg4rxx6sLGesiw_cMXT0fid";
module.exports=async(req,res)=>{
 if(req.method!=="POST")return res.status(405).end();
 const sb=createClient(URL_,KEY,{global:{headers:{Authorization:req.headers.authorization||""}},auth:{persistSession:false}});
 const{data:admin}=await sb.rpc("is_admin");
 if(!admin)return res.status(403).json({error:"doar adminul"});
 webpush.setVapidDetails("https://"+req.headers.host,process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);
 const{data,error}=await sb.from("push_subs").select("*");
 if(error)return res.status(500).json({error:error.message});
 const msg=JSON.stringify({title:String(req.body.title||"").slice(0,80),body:String(req.body.body||"").slice(0,200)});
 let sent=0;
 await Promise.all(data.map(async s=>{try{await webpush.sendNotification(s.sub,msg);sent++}
  catch(e){if(e.statusCode===404||e.statusCode===410)await sb.from("push_subs").delete().eq("endpoint",s.endpoint)}}));
 res.json({sent});
};
