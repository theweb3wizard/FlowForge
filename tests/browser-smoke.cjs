/* Real browser smoke: run with PLAYWRIGHT installed and optionally CHROMIUM_PATH. */
const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
(async()=>{
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const url=process.env.FLOWFORGE_TEST_URL||'http://127.0.0.1:19002/';
const out=process.env.FLOWFORGE_SCREENSHOTS;
const screenshot=async(page,name)=>{if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png')});}};
try{
 const desktop=await browser.newContext({viewport:{width:1440,height:1024},reducedMotion:'reduce'});const page=await desktop.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message)); const network=[];page.on('request',r=>network.push(r.url()));
 await page.goto(url);await page.getByRole('heading',{name:'Know what actually reached the chain.'}).waitFor();
 assert.equal(await page.locator('#check-count').textContent(),'4 checks');
 assert.ok(await page.locator('#run').isVisible());
 await screenshot(page,'flowforge-desktop-home');
 await page.locator('.workspace-nav a[href="#collect-panel"]').click(); assert.equal(await page.locator('#empty-result').isVisible(),true); await screenshot(page,'flowforge-desktop-empty');
 await page.locator('#run').click();
 await page.locator('#result-status').waitFor({state:'visible'});assert.match(await page.locator('#result-status').textContent(),/REHEARSAL.*blocked/i);
 assert.equal(await page.locator('#pass-count').textContent(),'3');assert.equal(await page.locator('#fail-count').textContent(),'1');
 assert.ok(network.every(u=>u.startsWith(new URL(url).origin)),'demo must not reach external origins');
 await page.locator('.workspace-nav a[href="#evidence-panel"]').click();await screenshot(page,'flowforge-desktop-result'); await page.locator('.workspace-nav a[href="#manifest-panel"]').click();await screenshot(page,'flowforge-desktop-workspace');
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-report').click()]);
 const file=await download.path();const report=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(report.mode,'demo');assert.equal(report.status,'blocked');
 await page.locator('#json-mode').click();await page.locator('#manifest-json').fill('{bad');await page.locator('#validate').click();assert.match(await page.locator('#manifest-message').textContent(),/valid JSON/);await page.locator('#manifest-message').scrollIntoViewIfNeeded();await screenshot(page,'flowforge-desktop-error');
 await page.locator('#form-mode').click();assert.ok(await page.locator('#manifest-json').isVisible(),'invalid JSON must remain in editor instead of disappearing');
 await page.locator('#load-demo').click();await page.locator('#check-0-address').fill('0x123');
 await page.locator('#validate').click();assert.match(await page.locator('#manifest-message').textContent(),/invalid format/);
 await page.locator('#load-demo').click();
 await page.locator('#add-check').click();assert.equal(await page.locator('#check-count').textContent(),'5 checks');await page.getByRole('button',{name:'Remove expectation 5'}).click();assert.equal(await page.locator('#check-count').textContent(),'4 checks');
 await page.locator('#live-mode').click();await page.locator('#rpc-url').fill('https://rpc.invalid/test-secret');await page.locator('#run').click();assert.match(await page.locator('#run-message').textContent(),/authorize/);
 let liveCalls=0;
 await page.route('https://rpc.invalid/**',async route=>{liveCalls++;const r=route.request();const body=r.postDataJSON(); assert.equal(r.method(),'POST');const payload={jsonrpc:'2.0',id:body.id};if(body.method==='eth_chainId')payload.result='0x14a34';else if(body.method==='eth_getBlockByNumber')payload.result={hash:'0x'+'a'.repeat(64),number:'0x2a'};else if(body.method==='eth_getCode')payload.result='0x6000';else if(body.method==='eth_getStorageAt')payload.result='0x'+'0'.repeat(24)+'4'.repeat(40);else if(body.method==='eth_call')payload.result=body.params[0].data==='0x8da5cb5b'?'0x'+'0'.repeat(24)+'2'.repeat(40):'0x'+'0'.repeat(64);else throw Error('unexpected method '+body.method);await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify(payload)});});
 await page.locator('#rpc-consent').check(); await page.locator('#run').click();await page.locator('#result-status').waitFor({state:'visible'});assert.match(await page.locator('#result-status').textContent(),/LIVE.*match/i);assert.equal(await page.locator('#pass-count').textContent(),'4');assert.ok(liveCalls>0);await page.locator('.workspace-nav a[href="#evidence-panel"]').click();await screenshot(page,'flowforge-desktop-live');
 const [liveDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download-report').click()]);const liveFile=await liveDownload.path();const liveReport=JSON.parse(fs.readFileSync(liveFile,'utf8'));assert.equal(liveReport.mode,'live');assert.ok(!JSON.stringify(liveReport).includes('test-secret'));
 assert.deepEqual(errors,[]);await desktop.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});const m=await mobile.newPage();await m.goto(url);assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'mobile overflow');await screenshot(m,'flowforge-mobile-home');await m.locator('.workspace-nav a[href="#manifest-panel"]').click();await screenshot(m,'flowforge-mobile-workspace');await m.locator('.workspace-nav a[href="#collect-panel"]').click();await screenshot(m,'flowforge-mobile-empty');await m.locator('#run').click();await m.locator('#result-status').waitFor({state:'visible'});await m.locator('#result-status').scrollIntoViewIfNeeded();await screenshot(m,'flowforge-mobile-results');assert.match(await m.locator('#result-status').textContent(),/REHEARSAL.*blocked/i);assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await mobile.close();
 const small=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const narrow=await small.newPage();await narrow.goto(url);assert.equal(await narrow.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'320px mobile overflow');await screenshot(narrow,'flowforge-small-mobile-home');await narrow.locator('.workspace-nav a[href="#collect-panel"]').click();await narrow.locator('#run').click();await narrow.locator('#result-status').waitFor({state:'visible'});assert.equal(await narrow.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'320px result overflow');await small.close();
 const ref=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const refPage=await ref.newPage();await refPage.goto(url);await refPage.getByRole('link',{name:'Read the EVM checklist'}).click();await refPage.getByRole('heading',{name:'EVM smart contract deployment and upgrade checklist'}).waitFor();assert.equal(await refPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'reference mobile overflow');await screenshot(refPage,'flowforge-mobile-checklist');await refPage.getByRole('link',{name:'Try the read-only workspace'}).click();await refPage.getByRole('heading',{name:'Verify before the handover.'}).waitFor();await ref.close();
 console.log('PASS desktop + mobile: sample, live mock HTTP RPC, invalid JSON, invalid target, builder add/remove, consent, download and responsive overflow; no JS exceptions or external demo requests.');
} finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
