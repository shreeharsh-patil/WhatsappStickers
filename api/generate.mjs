import {createHash,timingSafeEqual} from 'node:crypto';
const MAX=1_450_000, MODEL='gemini-nano-banana-2.1';
const types=new Set(['image/png','image/jpeg','image/webp']);
function authorized(s,k){if(typeof s!=='string'||s.length>256)return false;const h=v=>createHash('sha256').update(v).digest();return timingSafeEqual(h(s),h(k));}
function validRef(s){
 if(typeof s!=='string'||s.length<24||s.length>680000||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return false;
 const b=Buffer.from(s,'base64');return b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217;
}
function send(res,code,error){return res.status(code).json({error});}
const limited=()=>{let n=0,reset=0;return ()=>{const t=Date.now();if(t>=reset){n=0;reset=t+60000;}return ++n<=4;};};
export function createHandler({env=process.env,upstream=fetch,allow=limited()}={}){
 return async function generate(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const key=env.GEMINI_API_KEY,code=env.STICKER_ACCESS_CODE;
  const enabled=Boolean(key&&code&&code.length>=24&&code.length<=256);
  if(req.method==='GET')return res.status(200).json({enabled});
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return send(res,405,'Use GET or POST.');}
  if(!enabled)return send(res,503,'Gemini is not configured.');
  if(!authorized(req.headers['x-studio-code'],code))return send(res,401,'The studio access code was not accepted.');
  const origin=req.headers.origin,host=req.headers.host;
  if(origin){let u;try{u=new URL(origin);}catch{return send(res,403,'Request origin not allowed.');}if(u.host!==host)return send(res,403,'Request origin not allowed.');}
  if(!String(req.headers['content-type']??'').startsWith('application/json'))return send(res,415,'Use JSON.');
  if(Number(req.headers['content-length'])>MAX)return send(res,413,'Photos are too large.');
  let body=req.body;
  try{if(body==null){let size=0;const chunks=[];for await(const c of req){const b=Buffer.from(c);if((size+=b.length)>MAX)return send(res,413,'Photos are too large.');chunks.push(b);}body=JSON.parse(Buffer.concat(chunks).toString());}else if(typeof body==='string'){if(Buffer.byteLength(body)>MAX)return send(res,413,'Photos are too large.');body=JSON.parse(body);}}catch{return send(res,400,'Invalid JSON.');}
  const {scene,images,consent}=body??{};
  if(consent!==true||typeof scene!=='string'||!scene.trim()||scene.length>400||!Array.isArray(images)||images.length<1||images.length>2||!images.every(validRef))return send(res,400,'Provide permission, one or two JPEG photos, and a scene under 400 characters.');
  if(!allow())return send(res,429,'Too many requests. Try again in a minute.');
  const instruction='Create a single square chat sticker illustration or photo cutout based on the supplied reference image(s). Preserve recognizable features. Put all people fully inside a generous margin over one perfectly flat light mint background (#d8f2e9), no shadows outside the silhouette. No captions, no speech bubbles, no letters. The app adds text itself. For two reference images, include the first person on the left and the second on the right. Keep it lighthearted and non-sexual; no graphic violence or humiliating scenarios. User scene idea: '+scene.trim();
  try{
   const reply=await upstream('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},redirect:'error',signal:AbortSignal.timeout(52000),body:JSON.stringify({model:env.GEMINI_IMAGE_MODEL||MODEL,store:false,input:[{type:'text',text:instruction},...images.map(data=>({type:'image',mime_type:'image/jpeg',data}))],response_format:{type:'image',aspect_ratio:'1:1',image_size:'1K'}})});
   if(reply.status===429)return send(res,429,'Gemini quota is busy. Try again later.');
   if(!reply.ok)return send(res,502,'Gemini could not generate an image. Check model access, quota or change the scene.');
   const payload=await reply.json();
   const parts=Array.isArray(payload.steps)?payload.steps.filter(x=>x.type==='model_output').flatMap(x=>Array.isArray(x.content)?x.content:[]):[];
   const image=parts.find(x=>x.type==='image'&&types.has(x.mime_type)&&typeof x.data==='string'&&x.data.length>0&&x.data.length<5_000_000);
   if(!image)return send(res,422,'Gemini returned no usable image. Try another scene.');
   const out=Buffer.from(image.data,'base64');if(!out.length)return send(res,422,'Gemini returned an empty image.');
   res.setHeader('Content-Type',image.mime_type);return res.status(200).send(out);
  }catch(e){return send(res,e?.name==='TimeoutError'?504:502,'Gemini did not respond. Try again later.');}
 };
}
export default createHandler();
