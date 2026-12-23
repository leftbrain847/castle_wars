import {createRequire} from 'node:module';import {readFileSync,existsSync,statSync,writeFileSync} from 'node:fs';import {extname} from 'node:path';
const pw=createRequire('/opt/node22/lib/node_modules/')('playwright');const ENG='/home/claude/3d_engine',CW='/home/claude/cw_shots';
const M={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.gltf':'model/gltf+json'};
const[,,shots='castle',w='1200',h='900',q='']=process.argv;
const b=await pw.chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,700)));p.on('console',m=>{const t=m.text();if(!/GPU stall|GL Driver/.test(t))console.log(m.type(),t.slice(0,500))});
await p.route('http://lab.local/**',r=>{const u=decodeURIComponent(new URL(r.request().url()).pathname);const f=u.startsWith('/__cw/')?CW+u.slice(5):ENG+u;if(!existsSync(f)||statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,body:readFileSync(f),contentType:M[extname(f)]||'application/octet-stream'})});
await p.goto('http://lab.local/__cw/index.html?w='+w+'&h='+h+'&'+q);await p.waitForFunction(()=>window.ready,null,{timeout:240000,polling:200});
for(const s of shots.split(',')){const t=Date.now();const d=await p.evaluate(s=>window.shot(s),s);writeFileSync(`${CW}/out/${s}${q?'_'+q.replace(/\W/g,''):''}.jpg`,Buffer.from(d.split(',')[1],'base64'));console.log(s,Date.now()-t,'ms');}
await b.close();
