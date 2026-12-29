/**
 * Experimental recovery primitive for future staged wallet integration.
 * Not imported by the public product, no signer or persistence implementation.
 * A caller MUST supply an atomic durable journal and independent intent checks.
 * Under no condition is an ambiguous operation automatically retried.
 */
const ADDRESS=/^0x[0-9a-fA-F]{40}$/;
const HASH=/^0x[0-9a-fA-F]{64}$/;
function validIntent(i){
  if(!i||typeof i.id!=='string'||!i.id||i.id.length>128||!Number.isSafeInteger(i.chainId)||i.chainId<1||
  typeof i.account!=='string'||!ADDRESS.test(i.account)||typeof i.payloadHash!=='string'||!HASH.test(i.payloadHash)||
  !['deploy','interact'].includes(i.kind))throw new Error('Malformed transaction intent.');
  return {id:i.id,chainId:i.chainId,kind:i.kind,account:i.account.toLowerCase(),payloadHash:i.payloadHash.toLowerCase()};
}
function sameContext(context,intent){return context?.chainId===intent.chainId&&typeof context.account==='string'&&context.account.toLowerCase()===intent.account;}
const record=(intent,stage,hash=null,detail='')=>({intent,stage,txHash:hash,detail});
/** Atomically reserve intent BEFORE asking an operator's wallet. */
export async function submitGuardedStep(raw,deps,{signal}={}){
  const intent=validIntent(raw);let hash=null;
  if(signal?.aborted)return record(intent,'not-started',null,'Cancelled before reservation.');
  try{if(!sameContext(await deps.readContext(),intent))return record(intent,'not-started',null,'Wallet chain or account mismatch.');}catch{return record(intent,'not-started',null,'Could not verify wallet context.');}
  try{
    // Must return false for an existing intent, atomically even under concurrent processes.
    if(await deps.journal.reserve(intent)!==true)return record(intent,'existing',null,'Intent already exists. Reconcile; do not send again.');
  }catch{return record(intent,'not-started',null,'Durable reservation failed. No send attempted.');}
  const save=async (state)=>{try{return await deps.journal.record(state)===true;}catch{return false;}};
  if(signal?.aborted){const state=record(intent,'not-started',null,'Cancelled before wallet request.');await save(state);return state;}
  try{if(!sameContext(await deps.readContext(),intent)){const state=record(intent,'not-started',null,'Wallet context changed after reservation; no send attempted.');await save(state);return state;}}catch{const state=record(intent,'not-started',null,'Wallet context could not be revalidated.');await save(state);return state;}
  // Do not race the wallet promise against an abort: it might return a hash even after UI cancellation.
  try{hash=await deps.requestWallet(intent);}
  catch{const state=record(intent,'unknown',null,'Wallet request rejected or returned an ambiguous transport error; inspect account and nonce independently.');await save(state);return state;}
  if(typeof hash!=='string'||!HASH.test(hash)){const state=record(intent,'unknown',null,'Wallet returned no valid transaction hash; manual reconciliation required.');await save(state);return state;}
  hash=hash.toLowerCase();
  const submitted=record(intent,'submitted',hash,'Hash recorded before receipt wait.');
  if(!await save(submitted))return record(intent,'unknown',hash,'Transaction hash returned but persistence failed. Stop; use the displayed hash to reconcile.');
  if(signal?.aborted)return record(intent,'submitted',hash,'UI cancelled; the transaction may still confirm.');
  return observeGuardedStep(submitted,deps,{signal});
}
/** Read-only reconciliation. Caller must check actual chain, sender + intent, never just trust the hash from the wallet. */
export async function observeGuardedStep(previous,deps,{signal}={}){
  const intent=validIntent(previous.intent);const hash=previous.txHash;
  if(typeof hash!=='string'||!HASH.test(hash))return record(intent,'unknown',null,'No verified hash. Do not resubmit; reconcile wallet history and nonce.');
  if(signal?.aborted)return record(intent,'submitted',hash,'UI cancelled, no new wallet request.');
  let result;
  try{
    const receipt=await deps.readReceipt(hash,intent.chainId);
    if(signal?.aborted)return record(intent,'submitted',hash,'UI cancelled; receipt state must be rechecked.');
    if(!receipt||typeof receipt.transactionHash!=='string'||receipt.transactionHash.toLowerCase()!==hash.toLowerCase()||
      !['success','reverted'].includes(receipt.status)||
      await deps.verifyTransaction(hash,intent)!==true){
      result=record(intent,'unknown',hash,'Receipt or transaction intent is not independently verified.'); 
    }else if(receipt.status==='reverted') result=record(intent,'reverted',hash,'Receipt confirms a revert on the reviewed transaction. No retry authorized.');
    else if(intent.kind==='deploy'&&(!ADDRESS.test(receipt.contractAddress??'')||/^0x0{40}$/.test(receipt.contractAddress??'')))
      result=record(intent,'unknown',hash,'Deployment receipt has no valid contract address.');
    else result={...record(intent,'confirmed',hash,'Receipt and submitted intent match. State assurance is still separate.'),contractAddress:receipt.contractAddress??null};
  }catch{result=record(intent,'unknown',hash,'Receipt or provider unavailable; do not infer failure or resubmit.');}
  try{if(await deps.journal.record(result)!==true)return record(intent,'unknown',hash,'Outcome not durably persisted. Stop and reconcile.');}
  catch{return record(intent,'unknown',hash,'Outcome not durably persisted. Stop and reconcile.');}
  return result;
}
export function resumeAdvice(previous){
  if(!previous||!previous.txHash)return {mayAutoResend:false,action:'manual-nonce-reconciliation'};
  if(previous.stage==='confirmed')return {mayAutoResend:false,action:'verify-post-deploy-state'};
  if(previous.stage==='reverted')return {mayAutoResend:false,action:'review-reverted-intent-before-new-approval'};
  return {mayAutoResend:false,action:'read-only-receipt-reconciliation'};
}
