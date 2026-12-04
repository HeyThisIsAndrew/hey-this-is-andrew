import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import sharp from 'sharp';
const env={...process.env,BASE_PATH:'/',SITE_URL:'https://example.com',VENOM_QA_SCENES:'1',ASTRO_TELEMETRY_DISABLED:'1'};
function run(cmd,args,opts={}) {return spawnSync(cmd,args,{env,stdio:'inherit',...opts}).status}
if(run('pnpm',['build']) || run('node',['--test','scripts/sculptures.test.mjs']) || run('pnpm',['-w','exec','playwright','install','chromium','--only-shell'])) process.exit(1);
const status=run('timeout',['420','node','scripts/qa-verify.mjs'],{stdio:['ignore',fs.openSync('/tmp/qa.json','w'),'inherit']});
function report(name,buf) {
  const data=buf.toString('base64');
  for(let i=0;i<data.length;i+=3000) console.log('VENOM_REPORT '+name+' '+i+' '+data.slice(i,i+3000));
}
const dir='.astro/qa-screenshots';
for(const file of fs.readdirSync(dir).filter(f=>/^(390|1440)-/.test(f))) report(file+'.jpg',await sharp(dir+'/'+file).jpeg({quality:86}).toBuffer());
const raw=fs.readFileSync('/tmp/qa.json');
report('qa.json',raw);
if(raw.length) {
 const q=JSON.parse(raw);
 console.log('VENOM_RESULT',JSON.stringify({failures:q.failures,bytes:q.transferBytesMobileHome}));
}
process.exitCode=status||(!raw.length?1:0);
