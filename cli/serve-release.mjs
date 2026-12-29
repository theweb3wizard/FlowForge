#!/usr/bin/env node
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const port=Number(process.env.PORT??9002);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port.');
const root=fileURLToPath(new URL(process.argv.includes('--dist')?'../dist/':'../public/release/',import.meta.url));
const routes=new Map([['/','index.html'],['/release','index.html'],['/release/','index.html'],['/release/index.html','index.html'],['/index.html','index.html']]);
for(const file of ['evm-release-checklist.html','engine.mjs','app.mjs','styles.css','icon.svg','llms.txt','manifest.schema.json','robots.txt','sitemap.xml']){routes.set('/'+file,file);routes.set('/release/'+file,file)}
const types={html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',txt:'text/plain; charset=utf-8',json:'application/json',xml:'application/xml'};
createServer(async(req,res)=>{
  const name=routes.get(new URL(req.url,'http://localhost').pathname);
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src https: http://localhost:* http://127.0.0.1:* http://[::1]:*; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"};
  if(!['GET','HEAD'].includes(req.method)||!name){res.writeHead(!name?404:405,headers);res.end();return;}
  try{const body=await readFile(resolve(root,name));res.writeHead(200,{...headers,'Content-Type':types[name.split('.').pop()]});res.end(req.method==='HEAD'?undefined:body)}catch{res.writeHead(404,headers);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('FlowForge Release Assurance: http://127.0.0.1:'+port));
