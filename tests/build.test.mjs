import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildRelease,parseSiteOrigin} from '../cli/build-release.mjs';
const fixture=async fn=>{const dir=await mkdtemp(join(tmpdir(),'flowforge-build-'));try{await fn(dir)}finally{await rm(dir,{recursive:true,force:true})}};
test('static output contains only dependency-free beta, not legacy routes or secrets',async()=>fixture(async dir=>{const out=await buildRelease({destination:dir,siteOrigin:''});assert.equal(out.indexed,false);const list=await readdir(dir);assert.deepEqual(list.sort(),['_headers','app.mjs','engine.mjs','evm-release-checklist.html','icon.svg','index.html','llms.txt','manifest.schema.json','robots.txt','styles.css'].sort());const html=await readFile(join(dir,'index.html'),'utf8');assert.match(html,/noindex,nofollow/);assert.match(await readFile(join(dir,'robots.txt'),'utf8'),/Disallow: \//);assert.match(await readFile(join(dir,'_headers'),'utf8'),/Content-Security-Policy/)}));
test('verified origin creates canonical metadata, sitemap, indexable robots',async()=>fixture(async dir=>{await buildRelease({destination:dir,siteOrigin:'https://release.example.org'});const html=await readFile(join(dir,'index.html'),'utf8');assert.match(html,/<link rel="canonical" href="https:\/\/release.example.org\/">/);assert.match(html,/index,follow/);assert.match(await readFile(join(dir,'sitemap.xml'),'utf8'),/https:\/\/release.example.org\//);await buildRelease({destination:dir,siteOrigin:''});assert.ok(!(await readdir(dir)).includes('sitemap.xml'));assert.match(await readFile(join(dir,'index.html'),'utf8'),/noindex,nofollow/)}));
test('rejects insecure, credentialed or nonorigin values',()=>{for(const origin of ['http://release.example.org','https://user:pass@example.com','https://example.com/path','https://example.com?key=abc','https://example.com#x','https://example.com:8443','not a url'])assert.throws(()=>parseSiteOrigin(origin));});
test('preserves unknown output files instead of deleting',async()=>fixture(async dir=>{const p=join(dir,'private.txt');await writeFile(p,'test');await assert.rejects(buildRelease({destination:dir,siteOrigin:''}),/unknown files/);assert.equal(await readFile(p,'utf8'),'test')}));
test('rejects symlink output entries instead of following them',async()=>fixture(async dir=>{const p=join(dir,'engine.mjs');await symlink('/tmp',p);await assert.rejects(buildRelease({destination:dir,siteOrigin:''}),/unknown files/)}));

test('all public pages have distinct canonical metadata, crawlable links and noindex previews',async()=>fixture(async dir=>{
  const origin='https://release.example.org';
  await buildRelease({destination:dir,siteOrigin:origin});
  const home=await readFile(join(dir,'index.html'),'utf8');
  const guide=await readFile(join(dir,'evm-release-checklist.html'),'utf8');
  assert.match(home,/href="\.\/evm-release-checklist\.html"/);
  assert.match(guide,/href="\.\/#workspace"/);
  assert.ok(guide.includes('<link rel="canonical" href="'+origin+'/evm-release-checklist.html">'));
  assert.ok(guide.includes('<meta property="og:url" content="'+origin+'/evm-release-checklist.html">'));
  assert.match(guide,/index,follow/);
  assert.ok(guide.includes('https://theweb3wizard.xyz/start'));
  assert.ok(guide.includes('https://spellbook.theweb3wizard.xyz/skills'));
  const xml=await readFile(join(dir,'sitemap.xml'),'utf8');
  assert.ok(xml.includes('<loc>'+origin+'/</loc>'));
  assert.ok(xml.includes('<loc>'+origin+'/evm-release-checklist.html</loc>'));
  await buildRelease({destination:dir,siteOrigin:''});
  for(const file of ['index.html','evm-release-checklist.html']){
    const html=await readFile(join(dir,file),'utf8');
    assert.match(html,/noindex,nofollow/);
    assert.doesNotMatch(html,/rel="canonical"|property="og:url"/);
  }
}));
