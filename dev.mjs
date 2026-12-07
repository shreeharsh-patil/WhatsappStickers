import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import generate from './api/generate.mjs';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
const files=new Set(['/index.html','/style.css','/studio.mjs','/core.mjs','/mascot.svg','/mark.svg']);
createServer(async (req,res)=>{
 res.status=n=>{res.statusCode=n;return res;};res.json=v=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v));};res.send=v=>res.end(v);
 const url=(req.url??'/').split('?')[0];
 if(url==='/api/generate')return generate(req,res);
 const file=url==='/'?'/index.html':url;
 if(!files.has(file)){res.statusCode=404;return res.end('Not found');}
 try{const b=await readFile(new URL('./dist'+file,import.meta.url));res.setHeader('Content-Type',types[file.slice(file.lastIndexOf('.'))]);res.end(b);}catch{res.statusCode=500;res.end('Unable to serve file');}
}).listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Sticker Cartel running locally'));
