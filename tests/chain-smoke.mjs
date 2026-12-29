/**
 * Local EVM-only test fixture. This test refuses all non-loopback URLs and
 * checks chain ID 31337 before deploying synthetic contracts. No user funds,
 * credentials or public network. The product itself has no write methods.
 */
import assert from 'node:assert/strict';
import solc from 'solc';
import { createRpc,runRelease,runtimeHash,IMPLEMENTATION_SLOT } from '../public/release/engine.mjs';
const endpoint='http://127.0.0.1:'+(process.env.FLOWFORGE_LOCAL_TEST_PORT??'19005');
let id=0;
async function testRpc(method,params){
 const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(5000)});
 const r=await resp.json();if(r.error)throw new Error(r.error.message);return r.result;
}
assert.equal(await testRpc('eth_chainId',[]),'0x7a69','Local fixture requires ephemeral chain 31337.');
const [sender,owner]=await testRpc('eth_accounts',[]);assert.ok(sender&&owner);
const source='pragma solidity ^0.8.0; contract ReleaseFixture { address public owner; bytes32 public marker; constructor(address owner_) { owner=owner_; marker=bytes32(uint256(0xcafe)); } function hasRole(bytes32 role,address who) external view returns(bool){ return role==bytes32(0)&&who==owner; } function setImplementation(address target) external { bytes32 slot=0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc; assembly { sstore(slot,target) } } }';
const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'Fixture.sol':{content:source}},settings:{evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}})));
assert.ok(!compiled.errors?.some(e=>e.severity==='error'),JSON.stringify(compiled.errors));
const bytes=compiled.contracts['Fixture.sol'].ReleaseFixture.evm.bytecode.object;
const deploy=async()=>{const tx=await testRpc('eth_sendTransaction',[{from:sender,data:'0x'+bytes+owner.slice(2).padStart(64,'0'),gas:'0x4c4b40'}]);const receipt=await testRpc('eth_getTransactionReceipt',[tx]);assert.equal(receipt.status,'0x1');return receipt.contractAddress;};
const address=await deploy(),implementation=await deploy();
assert.match(address,/^0x[0-9a-f]{40}$/i);
const selector=await import('viem').then(m=>m.toFunctionSelector('setImplementation(address)'));
const tx=await testRpc('eth_sendTransaction',[{from:sender,to:address,data:selector+implementation.slice(2).padStart(64,'0'),gas:'0x4c4b40'}]);
assert.equal((await testRpc('eth_getTransactionReceipt',[tx])).status,'0x1');
const runtime=await testRpc('eth_getCode',[address,'latest']);
const root={schemaVersion:1,release:'Local fixture',chainId:31337,checks:[{id:'code',label:'Code',kind:'code-present',address},{id:'digest',label:'Code digest',kind:'runtime-sha256',address,expected:await runtimeHash(runtime)},{id:'owner',label:'Owner',kind:'owner',address,expected:owner},{id:'role',label:'Role',kind:'role',address,role:'0x'+'0'.repeat(64),account:owner,expected:true},{id:'old',label:'Old deployer role',kind:'role',address,role:'0x'+'0'.repeat(64),account:sender,expected:false},{id:'implementation',label:'Implementation',kind:'implementation',address,expected:implementation},{id:'word',label:'Implementation slot word',kind:'storage-word',address,slot:IMPLEMENTATION_SLOT,expected:'0x'+implementation.slice(2).padStart(64,'0')} ]};
const report=await runRelease(root,createRpc(endpoint));
assert.equal(report.status,'pass',JSON.stringify(report.checks));
assert.equal(report.counts.pass,7);
root.checks[2].expected=sender;
const rejected=await runRelease(root,createRpc(endpoint));
assert.equal(rejected.status,'blocked');assert.equal(rejected.counts.fail,1);
console.log('PASS actual local EVM (Hardhat/EDR): 7 on-chain state checks, including runtime digest, canonical reads, owner/role, proxy and storage; incorrect owner blocked.');
