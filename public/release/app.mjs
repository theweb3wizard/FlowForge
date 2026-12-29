import {DEMO_MANIFEST,MAX_CHECKS,MAX_MANIFEST_BYTES,parseManifest,manifestDigest,createDemoRpc,createRpc,runRelease,compareReports,validateRpcUrl} from './engine.mjs';

const $=id=>document.getElementById(id);
let manifest=structuredClone(DEMO_MANIFEST);
let editor='form';let mode='demo';let serial=10;let currentReport=null;let controller=null;
const types={'code-present':'Runtime code exists','runtime-sha256':'Runtime code SHA-256','owner':'Contract owner (EIP / Ownable)','role':'Role membership (AccessControl)','implementation':'EIP-1967 implementation','storage-word':'Storage word (32-byte)'};
const expectedLabel={'runtime-sha256':'Expected SHA-256 (64 hex characters, no 0x)','owner':'Expected owner address','role':'Expected role membership','implementation':'Expected implementation address','storage-word':'Expected storage word (0x + 64 hex)'};
function make(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e}
function notice(id,text,status=''){const e=$(id);e.className='notice'+(status?' '+status:'');e.textContent=text;}
function resetResult(){currentReport=null;$('empty-result').hidden=false;$('results').hidden=true;$('result-badge').textContent='NOT RUN';$('result-badge').className='badge';notice('run-message','');}
function updateDirty(){resetResult();$('rpc-consent').checked=false;notice('manifest-message','');}
function field(parent,check,index,name,value,label,options=null,placeholder=''){
  const f=make('div','field');const id='check-'+index+'-'+name;const lab=make('label','',label);lab.htmlFor=id;f.append(lab);
  const input=make(options?'select':'input');input.id=id;input.dataset.field=name;
  if(options){for(const [v,title] of options){const opt=make('option','',title);opt.value=v;input.append(opt)}input.value=String(value??options[0][0]);}
  else{input.value=value??'';input.placeholder=placeholder;input.autocomplete='off';input.spellcheck=false;input.maxLength=name==='label'?100:name==='id'?48:100;}
  input.addEventListener('input',()=>{
    check[name]=name==='expected'&&check.kind==='role'?input.value==='true':input.value;
    updateDirty();
    if(name==='kind'){const {id,label,address,kind}=check;manifest.checks[index]={id,label,address,kind,...(kind==='role'?{role:'',account:'',expected:false}:kind==='storage-word'?{slot:'',expected:''}:kind==='code-present'?{}:{expected:''})};renderBuilder();document.getElementById('check-'+index+'-kind')?.focus();}
  });f.append(input);parent.append(f);return input;
}
function renderBuilder(){
  const el=$('checks');el.replaceChildren();
  manifest.checks.forEach((check,i)=>{
    const box=make('article','check');const heading=make('div','check-header');heading.append(make('strong','',String(i+1).padStart(2,'0')+' / EXPECTATION'));
    const del=make('button','delete-check','Remove');del.type='button';del.setAttribute('aria-label','Remove expectation '+(i+1));del.addEventListener('click',()=>{manifest.checks.splice(i,1);renderBuilder();updateDirty();$('add-check').focus()});heading.append(del);box.append(heading);
    field(box,check,i,'label',check.label,'Check label',null,'Describe what must be true');
    field(box,check,i,'kind',check.kind,'Check type',Object.entries(types));
    field(box,check,i,'address',check.address,'Contract address',null,'0x…');
    if(check.kind==='role'){field(box,check,i,'role',check.role,'Role ID (bytes32)',null,'0x…');field(box,check,i,'account',check.account,'Account to check',null,'0x…');}
    if(check.kind==='storage-word')field(box,check,i,'slot',check.slot,'Storage slot (0x + 64 hex)',null,'0x…');
    if(check.kind!=='code-present')field(box,check,i,'expected',check.expected,expectedLabel[check.kind],check.kind==='role'?[['false','Must not have role'],['true','Must have role']]:null);
    el.append(box);
  });
  $('check-count').textContent=manifest.checks.length+' checks';$('add-check').disabled=manifest.checks.length>=MAX_CHECKS||!!controller;
}
function syncInputs(){ $('release-name').value=manifest.release;$('chain-id').value=manifest.chainId;$('phase').value=manifest.phase??'post-deploy';$('description').value=manifest.description??'';$('min-block').value=manifest.minBlockNumber??'';$('exact-block').value=manifest.blockNumber??'';renderBuilder();$('manifest-json').value=JSON.stringify(manifest,null,2);}
function getManifest(){if(editor==='json')return parseManifest($('manifest-json').value);return parseManifest(manifest)}
function setTab(next){if(next===editor)return;
  if(next==='json'){$('manifest-json').value=JSON.stringify(manifest,null,2);}
  else{try{manifest=parseManifest($('manifest-json').value);syncInputs()}catch(err){notice('manifest-message',err.message,'error');return}}
  editor=next;$('builder-panel').hidden=editor!=='form';$('json-panel').hidden=editor!=='json';
  for(const [id,k] of [['form-mode','form'],['json-mode','json']]){$(id).classList.toggle('active',editor===k);$(id).setAttribute('aria-pressed',String(editor===k));}
}
function setMode(next){if(controller)return;mode=next;for(const [id,k] of [['demo-mode','demo'],['live-mode','live']]){$(id).classList.toggle('active',mode===k);$(id).setAttribute('aria-pressed',String(mode===k));}
  $('rpc-panel').hidden=mode!=='live';$('demo-note').hidden=mode!=='demo';$('rpc-consent').checked=false;$('run').textContent=mode==='demo'?'Run sample checks':'Run live checks';resetResult();
}
function readFile(input,max){const file=input.files?.[0];if(!file)throw new Error('Select a JSON file.');if(file.size>max)throw new Error('File exceeds allowed size.');return file.text();}
function download(value,fileName){const blob=new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const a=make('a');a.href=url;a.download=fileName;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function filename(name){return String(name).toLowerCase().replace(/[^a-z0-9_-]+/g,'-').slice(0,64)||'release'}
function setBusy(busy){
  document.querySelectorAll('.manifest-card input,.manifest-card select,.manifest-card textarea,.manifest-card button,.mode,.run-card input').forEach(e=>e.disabled=busy);
  $('run').disabled=busy;$('cancel').disabled=!busy;if(!busy)$('add-check').disabled=manifest.checks.length>=MAX_CHECKS;
}
function showReport(report){
  currentReport=report;$('empty-result').hidden=true;$('results').hidden=false;
  const label=report.status==='pass'?'All defined checks match':report.status==='blocked'?'Release blocked — mismatch found':'Inconclusive — evidence missing';
  const summary=$('result-status');summary.textContent=(report.mode==='demo'?'REHEARSAL · ':'LIVE · ')+label;summary.className='summary '+report.status;
  $('result-badge').textContent=report.mode==='demo'?'SYNTHETIC':report.status.toUpperCase();
  $('result-meta').textContent='Release: '+report.release+'\nChain: '+report.chainId+'\nBlock: '+(report.snapshot?.number??'not established')+'\nHash: '+(report.snapshot?.hash??'—')+'\nManifest SHA-256: '+report.manifestSha256;
  $('pass-count').textContent=report.counts.pass;$('fail-count').textContent=report.counts.fail;$('unknown-count').textContent=report.counts.unknown;
  const container=$('result-rows');container.replaceChildren();
  for(const row of report.checks){const item=make('article','result-row');const top=make('div','result-row-top');top.append(make('strong','',row.label),make('span','badge '+row.status,row.status.toUpperCase()));item.append(top);const dl=make('dl');for(const [label,value] of [['Expected',row.expected],['Observed',row.observed],['Target',row.address]]){dl.append(make('dt','',label),make('dd','',value===null?'Unavailable':String(value)))}item.append(dl,make('p','',row.detail));container.append(item);}
  $('result-reason').hidden=!report.reason;$('result-reason').textContent=report.reason??'';
  summary.focus({preventScroll:true});
}
async function run(){
  if(controller)return;
  resetResult();let m,rpc;controller=new AbortController();setBusy(true);
  try{
    m=getManifest();if(mode==='demo'&&await manifestDigest(m)!==await manifestDigest(DEMO_MANIFEST))throw new Error('Rehearsal supports only the unmodified synthetic sample. Load sample or choose Live RPC.');
    if(mode==='live'){if(!$('rpc-consent').checked)throw new Error('Confirm that you authorize read-only RPC requests.');validateRpcUrl($('rpc-url').value);}
    rpc=mode==='demo'?createDemoRpc():createRpc($('rpc-url').value,{signal:controller.signal});
    notice('run-message','Establishing chain and block…');
    let checked=0;
    const report=await runRelease(m,rpc,{mode,signal:controller.signal,onProgress:()=>notice('run-message','Checking '+(++checked)+' of '+m.checks.length+' expectations…')});
    showReport(report);notice('run-message','Checks complete. Review the evidence.',report.status==='pass'?'success':'');
  }catch(err){notice('run-message',err.message||'Run failed.','error');}
  finally{controller=null;setBusy(false);}
}
for(const [id,key] of [['release-name','release'],['chain-id','chainId'],['phase','phase'],['description','description'],['min-block','minBlockNumber'],['exact-block','blockNumber']])$(id).addEventListener('input',e=>{if(['description','minBlockNumber','blockNumber'].includes(key)&&!e.target.value.trim()){delete manifest.description;updateDirty();return;}manifest[key]=key==='chainId'?(/^\d+$/.test(e.target.value)?Number(e.target.value):null):e.target.value;updateDirty();});
$('manifest-json').addEventListener('input',updateDirty);$('form-mode').onclick=()=>setTab('form');$('json-mode').onclick=()=>setTab('json');
$('load-demo').onclick=()=>{manifest=structuredClone(DEMO_MANIFEST);syncInputs();setTab('form');setMode('demo');notice('manifest-message','Synthetic sample loaded.','success')};
$('add-check').onclick=()=>{if(manifest.checks.length>=MAX_CHECKS)return;let id;do{id='check-'+(++serial)}while(manifest.checks.some(c=>c.id===id));manifest.checks.push({id,label:'',kind:'code-present',address:''});renderBuilder();updateDirty();document.getElementById('check-'+(manifest.checks.length-1)+'-label')?.focus()};
$('manifest-file').onchange=async e=>{try{manifest=parseManifest(await readFile(e.target,MAX_MANIFEST_BYTES));syncInputs();setTab('form');updateDirty();notice('manifest-message','Manifest imported.','success')}catch(err){notice('manifest-message',err.message,'error')}finally{e.target.value=''}};
$('validate').onclick=async()=>{try{const m=getManifest();notice('manifest-message',m.checks.length+' valid checks · SHA-256 '+await manifestDigest(m),'success')}catch(err){notice('manifest-message',err.message,'error')}};
$('download-manifest').onclick=()=>{try{const m=getManifest();download(m,filename(m.release)+'.manifest.json')}catch(err){notice('manifest-message',err.message,'error')}};
$('demo-mode').onclick=()=>setMode('demo');$('live-mode').onclick=()=>setMode('live');$('rpc-url').addEventListener('input',()=>{$('rpc-consent').checked=false;resetResult()});$('run').onclick=run;$('cancel').onclick=()=>controller?.abort();
$('download-report').onclick=()=>{if(currentReport)download(currentReport,filename(currentReport.release)+'.'+currentReport.mode+'.evidence.json')};
$('copy-report').onclick=async()=>{try{if(currentReport){await navigator.clipboard.writeText(JSON.stringify(currentReport,null,2));notice('run-message','Evidence JSON copied.','success')}}catch{notice('run-message','Clipboard unavailable. Download the evidence instead.','error')}};
$('compare').onclick=async()=>{const el=$('comparison');el.replaceChildren();try{
  const a=JSON.parse(await readFile($('previous-report'),262144));const b=JSON.parse(await readFile($('current-report'),262144));
  if(await manifestDigest(a.manifest)!==a.manifestSha256||await manifestDigest(b.manifest)!==b.manifestSha256)throw new Error('Imported manifest digest mismatch.');
  const results=compareReports(a,b);
  for(const row of results){const item=make('article','result-row');item.append(make('strong','',row.label),make('p','',row.drift.toUpperCase()+' · '+String(row.before)+' → '+String(row.after)));el.append(item)}
}catch(err){el.append(make('p','notice error',err.message||'Could not compare reports.'))}};
syncInputs();
