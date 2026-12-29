#!/usr/bin/env node
import {readFile,stat,writeFile} from 'node:fs/promises';
import {parseManifest,manifestDigest,createRpc,createDemoRpc,DEMO_MANIFEST,runRelease,compareReports,MAX_MANIFEST_BYTES} from '../public/release/engine.mjs';
const help='FlowForge Release Assurance\n  node cli/flowforge-release.mjs validate <manifest.json>\n  node cli/flowforge-release.mjs demo [--output <file>]\n  FLOWFORGE_RPC_URL=https://… node cli/flowforge-release.mjs check <manifest.json> [--output <file>]\n  node cli/flowforge-release.mjs compare <previous-evidence.json> <current-evidence.json>\n\nExit 0 matches / valid; 1 mismatch; 2 inconclusive or error. Demo intentionally exits 1.';
async function read(path,max=MAX_MANIFEST_BYTES){if(!path)throw new Error('A JSON file is required.');if((await stat(path)).size>max)throw new Error('File exceeds allowed size.');return readFile(path,'utf8')}
const args=process.argv.slice(2),command=args.shift();
if(!command||command==='--help'||command==='-h'){console.log(help);process.exitCode=0;}
else try{
  if(command==='validate'){if(args.length!==1)throw new Error('Usage: validate <manifest.json>');const manifest=parseManifest(await read(args[0]));console.log(JSON.stringify({valid:true,manifestSha256:await manifestDigest(manifest),checks:manifest.checks.length},null,2))}
  else if(command==='compare'){
    if(args.length!==2)throw new Error('Usage: compare <previous-evidence.json> <current-evidence.json>');
    const a=JSON.parse(await read(args[0],262144)),b=JSON.parse(await read(args[1],262144));
    if(await manifestDigest(a.manifest)!==a.manifestSha256||await manifestDigest(b.manifest)!==b.manifestSha256)throw new Error('Imported manifest digest mismatch.');
    const result=compareReports(a,b);console.log(JSON.stringify({warning:'Imported reports are not authenticated attestations.',checks:result},null,2));
    process.exitCode=result.some(r=>r.drift==='unknown')?2:result.some(r=>r.drift==='changed')?1:0;
  }
  else if(command==='demo'||command==='check'){
    const manifest=command==='demo'?DEMO_MANIFEST:parseManifest(await read(args.shift()));
    let output=null;
    if(args.length){if(args.length!==2||args[0]!=='--output'||!args[1])throw new Error('Unknown arguments. Use --output <file>.');output=args[1];}
    const controller=new AbortController();const onSigint=()=>controller.abort();process.once('SIGINT',onSigint);
    const rpc=command==='demo'?createDemoRpc():createRpc(process.env.FLOWFORGE_RPC_URL??'',{signal:controller.signal});
    try{
      const report=await runRelease(manifest,rpc,{mode:command==='demo'?'demo':'live',signal:controller.signal});
      const json=JSON.stringify(report,null,2)+'\n';
      if(output)await writeFile(output,json,{flag:'wx',mode:0o600});else process.stdout.write(json);
      process.exitCode=report.status==='pass'?0:report.status==='blocked'?1:2;
    }finally{process.removeListener('SIGINT',onSigint);}
  }
  else throw new Error('Unknown command. Use --help.');
}catch(err){console.error('FlowForge: '+(err.message||'Operation failed.'));process.exitCode=2;}
