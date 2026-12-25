const webpush=require("web-push");
const {createClient}=require("@supabase/supabase-js");
const URL_="https://tobnwuzdoxvgnstjlkcl.supabase.co";
module.exports=async(req,res)=>{
 if(!process.env.CRON_SECRET||req.headers.authorization!=="Bearer "+process.env.CRON_SECRET)return res.status(401).end();
 const sb=createClient(URL_,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
 webpush.setVapidDetails("https://"+req.headers.host,process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);
 const local=t=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Athens",dateStyle:"short",timeStyle:"short"}).format(t);
 const now=local(Date.now()),limit=local(Date.now()+36e5);
 const docs=await sb.from("docs").select("*").in("col",["events","rsvp"]);
 const subs=await sb.from("push_subs").select("*");
 if(docs.error||subs.error)return res.status(500).json({error:(docs.error||subs.error).message});
 const rsvp=Object.fromEntries(docs.data.filter(d=>d.col==="rsvp").map(d=>[d.id,d.data]));
 const events=[];
 for(const d of docs.data.filter(d=>d.col==="events")){
  const start=d.data.date+" "+d.data.time;
  if(start<=now||start>limit)continue;
  const{error}=await sb.from("docs").insert({col:"sent",id:d.id+" "+start,data:{}});
  if(!error)events.push(d);
  else if(error.code!=="23505")return res.status(500).json({error:error.message})}
 let sent=0;
 for(const e of events)await Promise.all(subs.data.map(async s=>{
  const a=(rsvp[s.uid]||{})[e.id];
  if(a==="n")return;
  const body="În curând, la ora "+e.data.time+". "+(a==="y"?(e.data.note||"Ne vedem!"):"Nu ai răspuns încă: Vin / Nu vin?");
  try{await webpush.sendNotification(s.sub,JSON.stringify({title:e.data.title,body}));sent++}
  catch(err){if(err.statusCode===404||err.statusCode===410)await sb.from("push_subs").delete().eq("endpoint",s.endpoint)}}));
 res.json({slujbe:events.length,sent});
};
