const { chromium } = require('playwright'); const fs = require('fs');
const B=process.env.BASE || 'http://127.0.0.1:8791'; const pages=Object.fromEntries(fs.readFileSync('pages.txt','utf8').trim().split(/\s+/).map(s=>s.split('=')));
const d=JSON.parse(fs.readFileSync('controls.json')); const ids=d.widgets.filter(w=>w.type!=='container').map(w=>[w.id,w.type]);
(async()=>{const b=await chromium.launch();
for (const vw of [1440,390]) {
const p=await b.newPage({viewport:{width:vw,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message.slice(0,150)));
await p.goto(`${B}/?page_id=${pages.C}`,{waitUntil:'networkidle',timeout:180000});
const H=await p.evaluate(()=>document.documentElement.scrollHeight);
for(let y=0;y<H;y+=500){await p.evaluate(y=>window.scrollTo(0,y),y);await p.waitForTimeout(120);}
await p.waitForTimeout(2500);
const r=await p.evaluate(ids=>ids.map(([id,t])=>{const el=document.querySelector('.refraction-element-'+id); if(!el) return [t,'absent'];
 const cs=getComputedStyle(el); const rect=el.getBoundingClientRect();
 if(!rect.height) return [t,'no-size'];
 return [t, el.classList.contains('refraction-invisible')?'STILL-HIDDEN':(cs.opacity!=='1'||cs.visibility==='hidden')?'NOT-VISIBLE op='+cs.opacity+' vis='+cs.visibility:(el.classList.contains('animated')?'revealed':'NO-ANIMATION-CLASS')];}),ids);
const c={}; r.forEach(([t,s])=>{const k=s.split(' ')[0];c[k]=(c[k]||0)+1;});
console.log(vw,JSON.stringify(c)); r.filter(([t,s])=>!/revealed|absent|no-size/.test(s)).forEach(x=>console.log('  ',x.join(' ')));
console.log('  page errors',errs.length?errs:'none'); await p.close();}
await b.close();})();
