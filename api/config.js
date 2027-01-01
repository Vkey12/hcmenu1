// What the staff page needs to sign in. Both values are safe to be public.
module.exports=(req,res)=>{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return res.status(503).json({error:"not_set_up"});
 res.status(200).json({url,key});
};
