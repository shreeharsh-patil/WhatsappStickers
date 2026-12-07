import {floodPlain,zipStore,cover} from './core.mjs';
const $=id=>document.getElementById(id), cvs=$('preview'), cx=cvs.getContext('2d');
const photos=[null,null], loading=[false,false], versions=[0,0], pack=[];
let mode='solo', generated=null, busy=null, enabled=false, nextID=1, saving=false, frame=0, valid=false;
const presets={
 solo:[['Dry reply','Joke samjha. Hansi pending.'],['Receipts','Delete kar. Screenshot le liya.'],['Five minutes','5 min bola tha. Kal ki baat hai.'],['Plot twist','Galti meri. Confidence dekho.']],
 duo:[['Notes fight','Abe, notes de!','Pehle pen wapas kar!'],['Last charger','Bhai, charger de!','Mera bhi 1% hai!'],['Group project','Kaam ho gaya?','Group ban gaya.']]
};
const say=t=>{$('status').textContent=t;};
const make=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const getBlob=(canvas,type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
async function readPhoto(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12_000_000)throw Error('Choose a PNG, JPG or WebP under 12 MB.');
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
 if(!(b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71)||file.type!=='image/png'){
  if(!(file.type==='image/jpeg'&&b[0]===255&&b[1]===216)&&!(file.type==='image/webp'&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'))throw Error('This file does not match its image format.');
 }
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth*img.naturalHeight>48e6)throw Error('Image is too large to edit. Choose a smaller photo.');const f=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));const c=make(Math.max(1,Math.round(img.naturalWidth*f)),Math.max(1,Math.round(img.naturalHeight*f)));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;}finally{URL.revokeObjectURL(url);}
}
function setMode(value){
 mode=value;generated=null;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode===mode)));
 $('drop2').hidden=$('second-label').hidden=mode!=='duo';
 $('presets').replaceChildren(...presets[mode].map(([name,a,b])=>{const e=document.createElement('button');e.type='button';e.textContent=name;e.onclick=()=>{$('caption1').value=a;$('caption2').value=b??'';render();};return e;}));render();
}
function path(g,x,y,w,h,shape){
 g.beginPath();if(shape==='circle')g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);else g.roundRect(x,y,w,h,26);
}
function drawPhoto(src,x,y,w,h,rotation){
 const shape=$('shape').value,g=cx;
 g.save();g.translate(x+w/2,y+h/2);g.rotate(rotation);g.translate(-w/2,-h/2);
 if(shape!=='edge'){
  path(g,0,0,w,h,shape);g.strokeStyle='#fffdf7';g.lineWidth=16;g.stroke();g.clip();
 }
 let im=src;
 if(shape==='edge'&&!src.example){if(!src.cut){const c=make(src.width,src.height),c2=c.getContext('2d',{willReadFrequently:true});c2.drawImage(src,0,0);const imd=c2.getImageData(0,0,c.width,c.height);src.removed=floodPlain(imd);c2.putImageData(imd,0,0);src.cut=c;}im=src.cut;g.shadowColor='#fffdf7';g.shadowBlur=8;}
 const srcRect=cover(im.width,im.height,w,h,+$('zoom').value,+$('vertical').value);g.drawImage(im,...srcRect,0,0,w,h);g.restore();
}
function caption(text,x,y,w,max=40){
 if(!text.trim())return;
 let lines,sz=max;
 for(;sz>=14;sz-=2){cx.font='900 '+sz+'px system-ui,sans-serif';lines=[''];for(const word of text.toUpperCase().trim().split(/\s+/u)){
   for(const part of (cx.measureText(word).width>w?Array.from(word):[word])){const sep=part===word?' ':'';let j=lines.length-1,t=lines[j]?lines[j]+sep+part:part;if(lines[j]&&cx.measureText(t).width>w){lines.push(part);}else{lines[j]=t;}}
  } if(lines.length<=3)break;
 }
 lines=lines.slice(0,3);cx.save();cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';cx.strokeStyle='#fffdf7';cx.lineWidth=9;cx.fillStyle=$('ink').value;lines.forEach((l,i)=>{const cy=y+(i-(lines.length-1)/2)*(sz+6);cx.strokeText(l,x,cy,w);cx.fillText(l,x,cy,w);});cx.restore();
}
function readiness(){return Boolean(photos[0]&&(mode==='solo'||photos[1]));}
function render(){
 cx.clearRect(0,0,512,512);
 valid=Boolean(generated||readiness());$('empty').hidden=valid;
 for(const id of ['png','webp','save'])$(id).disabled=!valid||saving;
 $('generate').disabled=!(enabled&&readiness()&&$('consent').checked&&!busy&&!loading.some(Boolean));
 $('cancel').hidden=!busy;$('original').hidden=!generated;
 if(!valid)return;
 if(generated)drawPhoto(generated,38,25,436,370,0);
 else if(mode==='solo')drawPhoto(photos[0],72,33,368,343,-.045);
 else{drawPhoto(photos[0],29,110,211,260,-.08);drawPhoto(photos[1],272,110,211,260,.08);}
 if(mode==='duo'){caption($('caption1').value,133,434,228,28);caption($('caption2').value,379,434,228,28);}
 else caption($('caption1').value,256,436,458,42);
}
async function assign(file,i){
 const ver=++versions[i];loading[i]=true;render();say('Reading photo…');
 try{const im=await readPhoto(file);if(ver!==versions[i])return;if(busy)busy.abort();photos[i]=im;generated=null;$('drop'+(i+1)).querySelector('strong').textContent=file.name;say(i===0&&mode==='duo'&&!photos[1]?'Now add a second photo.':'Photo ready. Edit the caption or download.');}
 catch(e){if(ver===versions[i])say(e.message||'Could not read that photo.');}
 finally{if(ver===versions[i]){loading[i]=false;render();}}
}
for(const i of [0,1]){
 const drop=$('drop'+(i+1)), field=$('photo'+(i+1));
 field.onchange=()=>{const f=field.files[0];if(f)void assign(f,i);field.value='';};
 drop.ondragover=e=>{e.preventDefault();drop.dataset.over='true';};drop.ondragleave=()=>delete drop.dataset.over;
 drop.ondrop=e=>{e.preventDefault();delete drop.dataset.over;if(e.dataTransfer.files[0])void assign(e.dataTransfer.files[0],i);};
}
function pet(color,alternate){
 const c=make(400),g=c.getContext('2d');c.example=true;g.fillStyle=alternate?'#b6d2c8':'#ffdf8a';g.fillRect(0,0,400,400);g.strokeStyle='#201d18';g.lineWidth=7;
 g.beginPath();g.moveTo(85,197);g.lineTo(73,75);g.lineTo(150,113);g.quadraticCurveTo(200,98,250,113);g.lineTo(327,74);g.lineTo(315,197);g.ellipse(200,210,122,101,0,-.25,Math.PI+.25);g.closePath();g.fillStyle=color;g.fill();g.stroke();g.beginPath();g.moveTo(112,189);g.quadraticCurveTo(140,199,168,189);g.moveTo(235,189);g.quadraticCurveTo(263,199,291,189);g.moveTo(181,233);g.lineTo(221,233);g.stroke();return c;
}
function example(){if(busy)busy.abort();versions[0]++;versions[1]++;loading.fill(false);photos[0]=pet('#ef7844',false);photos[1]=mode==='duo'?pet('#f8b6ca',true):null;generated=null;
 for(const i of [0,1])$('drop'+(i+1)).querySelector('strong').textContent=photos[i]?'Illustrated example':(i?'Choose the second photo':'Choose or drop a photo');
 $('caption1').value=presets[mode][0][1];$('caption2').value=presets[mode][0][2]??'';say('Example loaded. Make it your own.');render();
}
$('editor').onsubmit=e=>e.preventDefault();
$('example').onclick=$('empty-example').onclick=example;
document.querySelectorAll('[data-mode]').forEach(x=>x.onclick=()=>{if(busy)busy.abort();setMode(x.dataset.mode);say(mode==='duo'?'Pick two photos for a two-person meme.':'Pick one photo for a solo reaction.');});
for(const id of ['caption1','caption2','shape','ink','zoom','vertical','consent'])$(id).oninput=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(render);};
$('toggle').onclick=()=>{const dark=$('board').classList.toggle('dark');$('toggle').textContent=dark?'Light preview':'Dark preview';$('toggle').setAttribute('aria-pressed',String(dark));};
$('original').onclick=()=>{generated=null;say('Original photos restored.');render();};
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function webp(canvas){
 for(const q of [.85,.65,.45,.25,.12]){const b=await getBlob(canvas,'image/webp',q);if(b?.type==='image/webp'&&b.size<=100000)return b;}throw Error('This browser could not export a WebP under 100 KB. Try PNG instead.');
}
$('png').onclick=async()=>{const b=await getBlob(cvs,'image/png');if(b){download(b,'sticker.png');say('PNG downloaded.');}else say('Could not export PNG.');};
$('webp').onclick=async()=>{try{download(await webp(cvs),'sticker.webp');say('512 × 512 WebP downloaded.');}catch(e){say(e.message);}};
function packUI(){
 $('count').textContent=pack.length;$('zip').disabled=!pack.length;$('pack-empty').hidden=Boolean(pack.length);
 $('items').replaceChildren(...pack.map(x=>{const el=document.createElement('article'),img=new Image(),d=document.createElement('button'),r=document.createElement('button');img.src=x.url;img.alt='Saved sticker '+x.id;d.textContent='PNG';d.onclick=()=>download(x.blob,'sticker-'+x.id+'.png');r.textContent='Remove';r.setAttribute('aria-label','Remove sticker '+x.id);r.onclick=()=>{URL.revokeObjectURL(x.url);pack.splice(pack.indexOf(x),1);packUI();(document.querySelector('#items button')??$('save')).focus();};el.append(img,d,r);return el;}));
}
$('save').onclick=async()=>{if(saving||!valid)return;if(pack.length>=24){say('This pack is full (24 stickers).');return;}saving=true;render();try{const blob=await getBlob(cvs,'image/png');if(!blob)throw Error();pack.push({id:nextID++,blob,url:URL.createObjectURL(blob)});packUI();say('Sticker added to this pack.');}catch{say('Could not save the sticker.');}finally{saving=false;render();}};
$('zip').onclick=async()=>{const snapshot=[...pack];if(!snapshot.length)return;try{const files=await Promise.all(snapshot.map(async x=>({name:'sticker-'+x.id+'.png',data:new Uint8Array(await x.blob.arrayBuffer())})));download(zipStore(files),'sticker-cartel-pack.zip');}catch{say('Could not create the ZIP.');}};
$('cancel').onclick=()=>busy?.abort();
async function encode(c){
 const s=Math.min(1,768/Math.max(c.width,c.height)),d=make(Math.round(c.width*s),Math.round(c.height*s)),g=d.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,d.width,d.height);g.drawImage(c,0,0,d.width,d.height);return d.toDataURL('image/jpeg',.80).split(',')[1];
}
$('generate').onclick=async()=>{
 if(busy||!readiness()||!enabled||!$('consent').checked)return;
 const code=$('code').value.trim(),scene=$('scene').value.trim();if(!code||!scene){say('Enter the studio access code and describe a scene.');return;}
 const abort=new AbortController();busy=abort;const timeout=setTimeout(()=>abort.abort(),65000);render();say('Gemini is generating the scene…');
 try{const refs=photos.slice(0,mode==='duo'?2:1), images=await Promise.all(refs.map(encode));
 const res=await fetch('./api/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Code':code},body:JSON.stringify({scene,images,consent:true}),signal:abort.signal});
 const type=res.headers.get('content-type')??'';if(!res.ok){const err=type.includes('json')?await res.json():{};throw Error(err.error??'Gemini generation is unavailable.');}
 if(!type.startsWith('image/'))throw Error('The service did not return an image.');
 const im=await readPhoto(await res.blob());if(abort.signal.aborted)return;generated=im;$('shape').value='edge';$('zoom').value='1';$('vertical').value='0';say('Scene ready. Fine-tune the cutout and caption.');
 }catch(e){say(abort.signal.aborted?'Generation stopped. The provider may already have processed this request.':e.message||'Generation failed.');}
 finally{clearTimeout(timeout);busy=null;render();}
};
async function capability(){try{const r=await fetch('./api/generate',{cache:'no-store',signal:AbortSignal.timeout(3500)});enabled=r.ok&&(await r.json()).enabled===true;}catch{}$('availability').textContent=enabled?'Only Generate sends compressed copies to Google. Standard edits stay local.':'Gemini is not configured on this preview. The local editor is ready to use.';render();}
setMode('solo');void capability();
