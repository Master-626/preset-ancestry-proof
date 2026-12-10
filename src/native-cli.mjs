import {readFile,writeFile,stat} from 'node:fs/promises';
import {analyze,enumerate} from './engine.mjs';
const use='inventory old.ini new.ini | impact old.ini new.ini --preset print:NAME --key OPTION [--preset ...] [--key ...] [--out new-report.json] [--fail-on-findings]';
async function read(p){if(!p||p.startsWith('--'))throw Error(use);if((await stat(p)).size>25*1024*1024)throw Error('INI too large');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await readFile(p))}
export async function native(cmd,args,clearStatuses){
 const baseline=await read(args.shift()),candidate=await read(args.shift());
 if(cmd==='inventory'){if(args.length)throw Error(use);console.log(JSON.stringify(enumerate(baseline,candidate),null,2));return}
 let out,fail=false;const keys=[],presets=[];while(args.length){const f=args.shift();if(f==='--fail-on-findings'){fail=true;continue}const v=args.shift();if(!v||v.startsWith('--'))throw Error(use);
 if(f==='--key')keys.push(v);else if(f==='--preset')presets.push(v);else if(f==='--out'&&!out)out=v;else throw Error(use)}
 if(!keys.length||!presets.length)throw Error(use);const report=await analyze({title:'Native bundle impact',baseline,candidate,presets,keys});
 const b=JSON.stringify(report,null,2)+'\n';if(out)await writeFile(out,b,{flag:'wx'});else process.stdout.write(b);
 if(fail&&report.rows.some(r=>!clearStatuses.includes(r.status)))process.exitCode=3;
}
