import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crc32,zipStore,cover,floodPlain} from '../dist/core.mjs';
import {createHandler} from '../api/generate.mjs';
test('plain background removal preserves contrasting subject',()=>{const data=new Uint8ClampedArray(5*5*4).fill(255);data.set([50,12,20,255],48);assert.equal(floodPlain({data,width:5,height:5}),0);const square=new Uint8ClampedArray(6*6*4).fill(255);for(const i of [14,15,20,21])square.set([50,12,20,255],i*4);assert.equal(floodPlain({data:square,width:6,height:6}),32);assert.equal(square[3],0);assert.equal(square[14*4+3],255);});
test('crop stays in frame at slider extremes',()=>{for(const y of [-100,100]){const [x,t,w,h]=cover(120,180,512,512,1.7,y);assert.ok(x>=0&&t>=0&&x+w<=120&&t+h<=180);}});
test('pack exports proper ZIP records and CRC',async()=>{const data=new TextEncoder().encode('123456789');assert.equal(crc32(data),0xcbf43926);const a=new DataView(await zipStore([{name:'sticker-1.png',data}]).arrayBuffer());assert.equal(a.getUint32(0,true),0x04034b50);assert.equal(a.getUint32(14,true),0xcbf43926);assert.equal(a.getUint32(a.byteLength-22,true),0x06054b50);assert.equal(a.getUint16(a.byteLength-12,true),1);});
const code='a'.repeat(32);
const image=Buffer.from([255,216,255,...Array(15).fill(0),255,217]).toString('base64');
const body={images:[image,image],scene:'Charger argument',consent:true};
async function call(h,{method='POST',headers={},data=body}={}){
 let code, value;const head={};const res={setHeader:(k,v)=>{head[k]=v;},status(n){code=n;return this;},json:v=>{value=v;},send:v=>{value=v;}};
 await h({method,headers:{'content-type':'application/json','x-studio-code':'a'.repeat(32),host:'example.test',...headers},body:data},res);return {code,value,head};
}
test('Gemini is disabled unless a strong access code and key are configured',async()=>{const h=createHandler({env:{GEMINI_API_KEY:'key'}});assert.equal((await call(h,{method:'GET'})).value.enabled,false);assert.equal((await call(h)).code,503);});
test('requests without authorization, consent, or valid JPEG never call Gemini',async()=>{const h=createHandler({env:{GEMINI_API_KEY:'key',STICKER_ACCESS_CODE:code},upstream:()=>assert.fail()});assert.equal((await call(h,{headers:{'x-studio-code':'wrong'}})).code,401);assert.equal((await call(h,{headers:{origin:'https://different.test'}})).code,403);assert.equal((await call(h,{data:{...body,consent:false}})).code,400);assert.equal((await call(h,{data:{...body,images:['nope']}})).code,400);});
test('Gemini sends two references with no interaction storage, returns image only',async()=>{const h=createHandler({env:{GEMINI_API_KEY:'key',STICKER_ACCESS_CODE:code},upstream:async(url,req)=>{assert.match(url,/\/v1beta\/interactions$/);const b=JSON.parse(req.body);assert.equal(b.store,false);assert.equal(req.headers['x-goog-api-key'],'key');assert.equal(b.input.filter(p=>p.type==='image').length,2);return Response.json({steps:[{type:'model_output',content:[{type:'image',mime_type:'image/jpeg',data:image}]}]});}});const out=await call(h);assert.equal(out.code,200);assert.equal(out.head['Content-Type'],'image/jpeg');assert.equal(out.value.toString('base64'),image);});
test('Gemini quota and empty output produce clear failures',async()=>{const env={GEMINI_API_KEY:'key',STICKER_ACCESS_CODE:code};for(const [response,status] of [[new Response(null,{status:429}),429],[Response.json({steps:[]}),422]])assert.equal((await call(createHandler({env,upstream:async()=>response}))).code,status);});
