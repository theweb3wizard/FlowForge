#!/usr/bin/env node
import {mkdir,readdir,readFile,writeFile,rm,lstat} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
const source=fileURLToPath(new URL('../public/release/',import.meta.url));
const pages=['index.html','evm-release-checklist.html'];
const pagePath=file=>file==='index.html'?'/':'/'+file;
const allowed=[...pages,'app.mjs','engine.mjs','styles.css','icon.svg','llms.txt','manifest.schema.json','robots.txt','_headers','sitemap.xml'];
export function parseSiteOrigin(input){
  if(!input)return null;
  let url;try{url=new URL(input);}catch{throw new Error('FLOWFORGE_SITE_ORIGIN must be a verified HTTPS origin.');}
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash||!url.hostname.includes('.')||url.hostname==='localhost')throw new Error('FLOWFORGE_SITE_ORIGIN must be the actual verified HTTPS origin (no path, credentials, query or port).');
  return url.origin;
}
/** Copy only the dependency-free supported public-beta files into a deployable directory. */
export async function buildRelease({destination=fileURLToPath(new URL('../dist/',import.meta.url)),siteOrigin=process.env.FLOWFORGE_SITE_ORIGIN}={}){
  const origin=parseSiteOrigin(siteOrigin);
  await mkdir(destination,{recursive:true});
  const dir=await lstat(destination);if(!dir.isDirectory()||dir.isSymbolicLink())throw new Error('Build output must be a real directory.');
  for(const item of await readdir(destination,{withFileTypes:true})){
    if(!allowed.includes(item.name)||!item.isFile()||item.isSymbolicLink())throw new Error('Output contains unknown files; use a clean build directory.');
  }
  for(const file of allowed.filter(x=>![...pages,'robots.txt','sitemap.xml'].includes(x)))await writeFile(join(destination,file),await readFile(join(source,file)));
  for(const page of pages){
    let html=await readFile(join(source,page),'utf8');
    if(origin){
      const canonical=origin+pagePath(page);
      html=html.replace('</head>','<link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'"></head>');
    }else{
      html=html.replace('content="index,follow"','content="noindex,nofollow"');
    }
    await writeFile(join(destination,page),html);
  }
  if(origin){
    await writeFile(join(destination,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
    await writeFile(join(destination,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.map(page=>'<url><loc>'+origin+pagePath(page)+'</loc></url>').join('')+'</urlset>\n');
  }else{
    await writeFile(join(destination,'robots.txt'),'User-agent: *\nDisallow: /\n');
    await rm(join(destination,'sitemap.xml'),{force:true});
  }
  return {destination:resolve(destination),indexed:!!origin};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{const r=await buildRelease();console.log('Static release built: '+r.destination+(r.indexed?' · indexable canonical origin configured':' · preview noindex (configure FLOWFORGE_SITE_ORIGIN for public launch).'));}
  catch(err){console.error('FlowForge build: '+err.message);process.exitCode=1;}
}
