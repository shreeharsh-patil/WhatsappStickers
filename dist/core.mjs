export function floodPlain(image, tolerance=47) {
  const {data,width:w,height:h}=image, n=w*h, q=new Uint32Array(n), seen=new Uint8Array(n);
  const colors=[0,w-1,(h-1)*w,n-1].filter(i=>data[i*4+3]>180).map(i=>[data[i*4],data[i*4+1],data[i*4+2]]);
  if(!colors.length || data.some((a,i)=>i%4===3 && a===0))return 0;
  let head=0, tail=0;
  const add=(i)=>{if(seen[i])return;seen[i]=1;const x=i*4;if(!colors.some(([r,g,b])=>(data[x]-r)**2+(data[x+1]-g)**2+(data[x+2]-b)**2<=tolerance*tolerance))return;q[tail++]=i;};
  for(let x=0;x<w;x++){add(x);add(n-w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
  while(head<tail){const i=q[head++];if(i%w)add(i-1);if(i%w<w-1)add(i+1);if(i>=w)add(i-w);if(i<n-w)add(i+w);}
  if(tail>n*.92)return 0;
  for(let k=0;k<tail;k++)data[q[k]*4+3]=0;return tail;
}
export function crc32(bytes){let c=-1;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^-1)>>>0;}
export function zipStore(files){
  const chunks=[], central=[];let offset=0,length=0;
  const header=n=>{const arr=new Uint8Array(n);return [arr,new DataView(arr.buffer)];};
  for(const {name,data} of files){
    const key=new TextEncoder().encode(name), crc=crc32(data), [l,a]=header(30),[c,b]=header(46);
    a.setUint32(0,0x04034b50,true);a.setUint16(4,20,true);a.setUint16(12,33,true);a.setUint32(14,crc,true);a.setUint32(18,data.length,true);a.setUint32(22,data.length,true);a.setUint16(26,key.length,true);
    b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true);b.setUint16(6,20,true);b.setUint16(14,33,true);b.setUint32(16,crc,true);b.setUint32(20,data.length,true);b.setUint32(24,data.length,true);b.setUint16(28,key.length,true);b.setUint32(42,offset,true);
    chunks.push(l,key,data);central.push(c,key);offset+=l.length+key.length+data.length;length+=c.length+key.length;
  }
  const [e,z]=header(22);z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,length,true);z.setUint32(16,offset,true);
  return new Blob([...chunks,...central,e],{type:'application/zip'});
}
export function cover(iw,ih,w,h,z=1,vertical=0){const s=Math.max(w/iw,h/ih)*z,sw=w/s,sh=h/s;return [(iw-sw)/2,(ih-sh)/2*(1+vertical/100),sw,sh];}
