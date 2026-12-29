/** FlowForge Release Assurance. No dependencies, no wallet, no writes. MIT. */
export const VERSION = '1.0.0-beta.1';
export const MAX_MANIFEST_BYTES = 65536;
export const MAX_CHECKS = 24;
export const MAX_RPC_BYTES = 262144;
export const IMPLEMENTATION_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const OWNER_SELECTOR = '0x8da5cb5b';
const ROLE_SELECTOR = '0x91d14854';
const ZERO_ADDRESS = '0x'+'0'.repeat(40);
const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const WORD_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const DIGEST_PATTERN = /^[0-9a-fA-F]{64}$/;
const QUANTITY_PATTERN = /^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/;
const DATA_PATTERN = /^0x(?:[0-9a-fA-F]{2})*$/;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/;
const ALLOWED_METHODS = new Set(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getStorageAt']);
const encoder = new TextEncoder();

function object(value, location) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${location} must be an object.`);
  return value;
}
function exact(obj, required, optional, location) {
  for (const key of required) if (!Object.hasOwn(obj,key)) throw new Error(`${location}: missing ${key}.`);
  if (Object.keys(obj).some(k=>!required.includes(k) && !optional.includes(k))) throw new Error(`${location}: unknown field. Use the documented schema.`);
}
function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.length>max || /[\u0000-\u001f\u007f-\u009f]/.test(value)) throw new Error(`${label} must be 1–${max} printable characters.`);
  return value.trim();
}
function pattern(v, re, label) {
  if(typeof v !== 'string' || !re.test(v)) throw new Error(`${label} has invalid format.`);
  return v.toLowerCase();
}
function addr(v,label,allowZero=false){
  const a=pattern(v,ADDRESS_PATTERN,label);
  if (!allowZero && a===ZERO_ADDRESS) throw new Error(`${label} cannot be the zero address.`);
  return a;
}
function checkId(v, label){if(typeof v!=='string'||!ID_PATTERN.test(v))throw new Error(`${label} must be 1–48 letters, digits, underscores or dashes.`);return v;}

/** Validate without network activity; normalize and reject ambiguous/unknown fields. */
export function parseManifest(input) {
  const rawText = typeof input === 'string' ? input : JSON.stringify(input);
  if (typeof rawText !== 'string' || encoder.encode(rawText).length > MAX_MANIFEST_BYTES) throw new Error('Manifest exceeds 64 KiB.');
  let root;
  try { root=object(JSON.parse(rawText),'Manifest'); } catch { throw new Error('Manifest must be a valid JSON object.'); }
  exact(root,['schemaVersion','release','chainId','checks'],['phase','description','minBlockNumber','blockNumber'],'Manifest');
  if(root.schemaVersion!==1)throw new Error('Only manifest schemaVersion 1 is supported.');
  if(!Number.isSafeInteger(root.chainId)||root.chainId<1)throw new Error('chainId must be a positive JavaScript-safe integer.');
  if(!Array.isArray(root.checks)||root.checks.length===0||root.checks.length>MAX_CHECKS)throw new Error(`Provide 1–${MAX_CHECKS} checks.`);
  const phase=root.phase??'post-deploy';
  if(!['preflight','post-deploy','monitor'].includes(phase))throw new Error('Invalid phase.');
  const blockFields={};
  for(const name of ['minBlockNumber','blockNumber'])if(root[name]!==undefined){if(typeof root[name]!=='string'||!/^(?:0|[1-9][0-9]{0,77})$/.test(root[name])||BigInt(root[name])>=2n**256n)throw new Error(name+' must be a canonical decimal uint256 string.');blockFields[name]=root[name];}
  if(blockFields.minBlockNumber!==undefined&&blockFields.blockNumber!==undefined&&BigInt(blockFields.blockNumber)<BigInt(blockFields.minBlockNumber))throw new Error('Requested block is below the minimum deployment block.');
  const ids=new Set();
  const checks=root.checks.map((entry,i)=>{
    const p=`Check ${i+1}`;
    object(entry,p);
    const id=checkId(entry.id,`${p} id`);
    if(ids.has(id))throw new Error(`${p}: duplicate check id.`); ids.add(id);
    let base={id,label:text(entry.label,100,`${p} label`),kind:entry.kind,address:addr(entry.address,`${p} address`)};
    const common=['id','label','kind','address'];
    switch(entry.kind){
      case 'code-present': exact(entry,common,[],p); return base;
      case 'runtime-sha256': exact(entry,[...common,'expected'],[],p); return {...base,expected:pattern(entry.expected,DIGEST_PATTERN,`${p} expected SHA-256`)};
      case 'owner': exact(entry,[...common,'expected'],[],p); return {...base,expected:addr(entry.expected,`${p} owner`,true)};
      case 'role': exact(entry,[...common,'role','account','expected'],[],p);
        if(typeof entry.expected!=='boolean')throw new Error(`${p} expected must be boolean.`);
        return {...base,role:pattern(entry.role,WORD_PATTERN,`${p} role`),account:addr(entry.account,`${p} account`),expected:entry.expected};
      case 'implementation': exact(entry,[...common,'expected'],[],p); return {...base,expected:addr(entry.expected,`${p} implementation`)};
      case 'storage-word': exact(entry,[...common,'slot','expected'],[],p); return {...base,slot:pattern(entry.slot,WORD_PATTERN,`${p} slot`),expected:pattern(entry.expected,WORD_PATTERN,`${p} expected`)};
      default: throw new Error(`${p}: unsupported kind.`);
    }
  });
  return {schemaVersion:1,release:text(root.release,100,'Release'),chainId:root.chainId,phase,...blockFields,...(root.description===undefined?{}:{description:text(root.description,300,'Description')}),checks};
}

export async function sha256Bytes(bytes){
  if(!globalThis.crypto?.subtle)throw new Error('Secure browser context or Node.js 20+ required for SHA-256.');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export async function runtimeHash(data){
  if(typeof data!=='string'||!DATA_PATTERN.test(data)||data.length>MAX_RPC_BYTES)throw new Error('RPC returned invalid bytecode.');
  return sha256Bytes(Uint8Array.from(data.slice(2).match(/../g)??[],h=>parseInt(h,16)));
}
export async function manifestDigest(manifest){return sha256Bytes(encoder.encode(JSON.stringify(parseManifest(manifest))));}

export function validateRpcUrl(value){
  let url;try{url=new URL(value);}catch{throw new Error('Enter a full HTTPS RPC URL.');}
  const isLocal=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if((url.protocol!=='https:'&&!(isLocal&&url.protocol==='http:'))||url.username||url.password||url.hash)throw new Error('Use HTTPS, or HTTP only for localhost; credentials in userinfo and URL fragments are not accepted.');
  return url.href;
}

/** Direct caller-to-RPC with bounded response, no redirect, no cookies, no RPC URL in errors. */
export function createRpc(url,{signal,timeoutMs=8000,fetcher=globalThis.fetch}={}){
  const endpoint=validateRpcUrl(url);
  if(!Number.isFinite(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw new Error('RPC timeout must be 1–30000 ms.');
  let id=0;
  return async (method,params)=>{
    if(!ALLOWED_METHODS.has(method))throw new Error('RPC method denied: release assurance is read-only.');
    if(signal?.aborted)throw new Error('Run cancelled.');
    const requestId=++id;
    const scoped=AbortSignal.timeout(timeoutMs);
    const combined=signal?AbortSignal.any([scoped,signal]):scoped;
    let response;
    try{
      response=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:combined});
      if(!response.ok)throw new Error('HTTP');
      const reader=response.body?.getReader();
      if(!reader)throw new Error('BODY');
      let n=0;const chunks=[];
      while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_RPC_BYTES){void reader.cancel();throw new Error('LIMIT');} chunks.push(value);}
      const data=new Uint8Array(n);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
      let body;try{body=JSON.parse(new TextDecoder().decode(data));}catch{throw new Error('JSON');}
      if(!body||body.jsonrpc!=='2.0'||body.id!==requestId||Object.hasOwn(body,'error')||!Object.hasOwn(body,'result'))throw new Error('RPC');
      return body.result;
    }catch(err){
      if(signal?.aborted)throw new Error('Run cancelled.');
      if(scoped.aborted)throw new Error('RPC request timed out.');
      if(err?.message==='LIMIT')throw new Error('RPC response exceeded size limit.');
      if(err?.message==='RPC')throw new Error('RPC rejected the request or returned a malformed response. Verify endpoint and block-hash query support.');
      throw new Error('RPC unavailable or invalid response. Check endpoint, network and browser CORS.');
    }
  };
}

const qty=(value,label)=>{if(typeof value!=='string'||!QUANTITY_PATTERN.test(value))throw new Error(`Invalid ${label} from RPC.`);return BigInt(value);};
function block(value){
  if(!value||typeof value!=='object')throw new Error('Block unavailable.');
  qty(value.number,'block number');
  const hash=pattern(value.hash,WORD_PATTERN,'block hash');
  if(hash==='0x'+'0'.repeat(64))throw new Error('Block has no canonical hash.');
  return {number:value.number.toLowerCase(),hash};
}
function addressWord(value){
  const v=pattern(value,WORD_PATTERN,'ABI address word');
  if(v.slice(2,26)!=='0'.repeat(24))throw new Error('RPC returned non-canonical ABI address encoding.');
  return '0x'+v.slice(26);
}
function boolWord(value){const v=pattern(value,WORD_PATTERN,'ABI bool word');if(v==='0x'+'0'.repeat(64))return false;if(v==='0x'+'0'.repeat(63)+'1')return true;throw new Error('RPC returned non-canonical ABI boolean encoding.');}
function checkCode(data){if(typeof data!=='string'||!DATA_PATTERN.test(data)||data.length>MAX_RPC_BYTES)throw new Error('Invalid runtime bytecode from RPC.');return data.length>2;}
function expectedValue(check){return check.kind==='code-present'?true:check.expected;}
const safeError=()=> 'Check could not be observed at the pinned block. Verify ABI, contract code and RPC block-hash support.';

/** Check only explicitly supplied expectations; errors and noncanonical evidence never pass. */
export async function runRelease(input,rpc,{mode='live',signal,onProgress,clock=()=>new Date()}={}){
  const m=parseManifest(input);
  if(!['live','demo'].includes(mode))throw new Error('Mode must be live or demo.');
  const report={schemaVersion:1,engineVersion:VERSION,mode,release:m.release,phase:m.phase,chainId:m.chainId,manifest:m,manifestSha256:await manifestDigest(m),startedAt:clock().toISOString(),snapshot:null,status:'inconclusive',reason:null,checks:[]};
  const notify=(item)=>{try{onProgress?.(item);}catch{/* observers cannot alter verdict */}};
  const skipAll=(reason)=>{report.reason=reason;report.checks=m.checks.map(c=>({...c,expected:expectedValue(c),observed:null,status:'unknown',detail:reason}));return finish();};
  const finish=()=>({...report,completedAt:clock().toISOString(),counts:{pass:report.checks.filter(c=>c.status==='pass').length,fail:report.checks.filter(c=>c.status==='fail').length,unknown:report.checks.filter(c=>c.status==='unknown').length}});
  let pinned;
  try{
    if(signal?.aborted)return skipAll('Run cancelled.');
    const chain=qty(await rpc('eth_chainId',[]),'chain ID');
    if(chain!==BigInt(m.chainId))return skipAll(`Wrong chain: expected ${m.chainId}, RPC reported ${chain}.`);
    const blockTag=m.blockNumber===undefined?'latest':'0x'+BigInt(m.blockNumber).toString(16);
    pinned=block(await rpc('eth_getBlockByNumber',[blockTag,false]));
    if(m.blockNumber!==undefined&&BigInt(pinned.number)!==BigInt(m.blockNumber))return skipAll('RPC returned a different block than the explicitly requested block.');
    if(m.minBlockNumber!==undefined&&BigInt(pinned.number)<BigInt(m.minBlockNumber))return skipAll('RPC block is below the minimum release block. Wait for the deployment or use a healthy endpoint.');
    report.snapshot=pinned;
  }catch{return skipAll('Could not establish the requested chain and canonical block.');}
  const tag={blockHash:pinned.hash,requireCanonical:true};
  const codeCache=new Map();
  const getCode=async a=>{if(!codeCache.has(a)){const code=await rpc('eth_getCode',[a,tag]);checkCode(code);codeCache.set(a,code);}return codeCache.get(a);};
  const requireCode=async a=>{if(!checkCode(await getCode(a)))throw new Error('Address has no code.');};
  for(const c of m.checks){
    const row={...c,expected:expectedValue(c),observed:null,status:'unknown',detail:null};
    try{
      if(signal?.aborted)throw new Error('cancelled');
      switch(c.kind){
        case 'code-present': row.observed=checkCode(await getCode(c.address));break;
        case 'runtime-sha256': {const code=await getCode(c.address);if(!checkCode(code)){row.detail='No runtime bytecode at target address.';row.status='fail';break;}row.observed=await runtimeHash(code);break;}
        case 'owner': await requireCode(c.address);row.observed=addressWord(await rpc('eth_call',[{to:c.address,data:OWNER_SELECTOR},tag]));break;
        case 'role': await requireCode(c.address);row.observed=boolWord(await rpc('eth_call',[{to:c.address,data:ROLE_SELECTOR+c.role.slice(2)+c.account.slice(2).padStart(64,'0')},tag]));break;
        case 'implementation': await requireCode(c.address);row.observed=addressWord(await rpc('eth_getStorageAt',[c.address,IMPLEMENTATION_SLOT,tag]));if(row.observed===c.expected&&!checkCode(await getCode(row.observed))){row.status='fail';row.detail='Implementation pointer matches but target has no runtime bytecode.';}break;
        case 'storage-word': await requireCode(c.address);row.observed=pattern(await rpc('eth_getStorageAt',[c.address,c.slot,tag]),WORD_PATTERN,'storage word');break;
      }
      if(!row.detail){row.status=row.observed===row.expected?'pass':'fail';row.detail=row.status==='pass'?'Observed value matches the manifest.':'Observed value differs from the manifest.';}
    }catch{row.status='unknown';row.detail=signal?.aborted?'Run cancelled.':safeError();}
    report.checks.push(row);notify({...row});
  }
  try{
    if(signal?.aborted)throw new Error('cancelled');
    const chain=qty(await rpc('eth_chainId',[]),'chain ID');
    const again=block(await rpc('eth_getBlockByNumber',[pinned.number,false]));
    if(chain!==BigInt(m.chainId)||again.number!==pinned.number||again.hash!==pinned.hash)throw new Error('drift');
  }catch{report.reason=signal?.aborted?'Run cancelled; evidence cannot be trusted.':'Chain or block changed, or final canonical verification failed; repeat the run.';report.checks=report.checks.map(c=>({...c,status:'unknown',detail:report.reason}));return finish();}
  report.status=report.checks.some(c=>c.status==='fail')?'blocked':report.checks.some(c=>c.status==='unknown')?'inconclusive':'pass';
  return finish();
}

/** Compare reports from the same normalized manifest. Never compare demo to live or incomplete evidence. */
export function compareReports(previous,current){
  if(!previous||!current||previous.schemaVersion!==1||current.schemaVersion!==1||previous.mode!=='live'||current.mode!=='live'||!DIGEST_PATTERN.test(previous.manifestSha256)||previous.manifestSha256!==current.manifestSha256||previous.chainId!==current.chainId)throw new Error('Use two live reports from the same normalized manifest and chain.');
  if(!Array.isArray(previous.checks)||!Array.isArray(current.checks)||!previous.snapshot||!current.snapshot)throw new Error('Both reports need snapshot evidence.');
  const manifest=parseManifest(current.manifest);
  const priorManifest=parseManifest(previous.manifest);
  if(JSON.stringify(manifest)!==JSON.stringify(priorManifest))throw new Error('Report manifest bodies differ.');
  block(previous.snapshot);block(current.snapshot);
  if(previous.checks.length!==manifest.checks.length||current.checks.length!==manifest.checks.length)throw new Error('Report checks do not match the manifest.');
  return manifest.checks.map(c=>{
    const a=previous.checks.filter(x=>x.id===c.id),b=current.checks.filter(x=>x.id===c.id);
    if(a.length!==1||b.length!==1)throw new Error('Missing or duplicate report checks.');
    for(const row of [a[0],b[0]]){
      if(!['pass','fail','unknown'].includes(row.status)||row.kind!==c.kind||row.address!==c.address||row.expected!==expectedValue(c))throw new Error('Imported report check differs from manifest.');
      if(row.observed!==null&&typeof row.observed!=='boolean'&&typeof row.observed!=='string')throw new Error('Imported observed value has invalid type.');
      if(row.status==='pass'&&row.observed!==row.expected)throw new Error('Imported report claims a match despite different value.');
      if(row.status==='fail'&&row.observed===row.expected&&c.kind!=='implementation')throw new Error('Imported report claims a mismatch despite equal value.');
    }
    return {id:c.id,label:c.label,before:a[0].observed,after:b[0].observed,beforeStatus:a[0].status,afterStatus:b[0].status,drift:a[0].status==='unknown'||b[0].status==='unknown'?'unknown':a[0].observed===b[0].observed&&a[0].status===b[0].status?'unchanged':'changed'};
  });
}

const ADDR_A='0x1111111111111111111111111111111111111111';
const ADDR_B='0x2222222222222222222222222222222222222222';
const ADDR_C='0x3333333333333333333333333333333333333333';
const ADDR_D='0x4444444444444444444444444444444444444444';
export const DEMO_MANIFEST={schemaVersion:1,release:'Vault release / rehearsal',chainId:84532,phase:'post-deploy',description:'Synthetic rehearsal. These addresses and observations are not real deployments.',checks:[{id:'runtime',label:'Vault runtime exists',kind:'code-present',address:ADDR_A},{id:'owner',label:'Ownership moved to treasury multisig',kind:'owner',address:ADDR_A,expected:ADDR_B},{id:'minter',label:'Old deployer cannot mint',kind:'role',address:ADDR_A,role:'0x'+'a'.repeat(64),account:ADDR_C,expected:false},{id:'proxy',label:'Proxy points at approved implementation',kind:'implementation',address:ADDR_A,expected:ADDR_D}]};
export function createDemoRpc({drift=true}={}){
  return async(method,params)=>{
    if(method==='eth_chainId')return '0x14a34'; // 84532
    if(method==='eth_getBlockByNumber')return {number:'0x2a',hash:'0x'+'a'.repeat(64)};
    if(method==='eth_getCode')return '0x6000';
    if(method==='eth_call'){if(params[0].data===OWNER_SELECTOR)return '0x'+(drift?ADDR_C:ADDR_B).slice(2).padStart(64,'0');return '0x'+'0'.repeat(64);}
    if(method==='eth_getStorageAt')return '0x'+ADDR_D.slice(2).padStart(64,'0');
    throw new Error('unsupported demo request');
  };
}
