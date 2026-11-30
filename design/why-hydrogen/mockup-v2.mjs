// Mockup tool only (version 2): swaps the "Why hydrogen" section on the running page and screenshots it. Edits no site files.
// Body text comes from the company content document; "More time in the air" is a proposed heading.
// Usage: node mockup-v2.mjs <site url> <chrome profile dir>      (needs Node 22+ and Chrome)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5180/', profile] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--remote-debugging-port=9340', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9340/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };

const css = `
 #hydrogen.why{display:block;background:#f4f4ea;color:#232a10;padding:72px max(24px,calc((100% - 1160px)/2)) 0;overflow:hidden}
 .why *,.flightbox *{box-sizing:border-box}
 .why h2,.why h3,.why p,.why ul,.flightbox h3,.flightbox p{margin:0;padding:0;list-style:none}
 .why svg.lucide,.flightbox svg.lucide{flex:none;width:22px;height:22px}
 .why h2{font-size:48px;line-height:1.1;font-weight:800;letter-spacing:-.02em;text-transform:uppercase;color:#232a10}
 .why .lead{margin-top:18px;max-width:62ch;font-size:17px;font-weight:500;line-height:1.65;color:#414a28}

 .why .compare{margin-top:28px}
 .row,.axis{display:grid;grid-template-columns:240px minmax(0,1fr);column-gap:32px;align-items:center}
 .row{padding:12px 0;border-top:1px solid #232a1022}
 .row h3{display:flex;align-items:center;gap:14px;font-size:14px;font-weight:750;letter-spacing:.03em;text-transform:uppercase}
 .row h3 svg.lucide{color:#6b7350}
 .h2mark{display:grid;place-items:center;width:30px;height:30px;margin-left:-4px;border-radius:3px;background:#c4500f;color:#fff;font-size:12px;letter-spacing:0}
 .why .note{margin-top:6px;font-size:14px;font-weight:500;line-height:1.5;color:#4d5632}
 .track{position:relative;height:40px;background:repeating-linear-gradient(90deg,#232a1016 0 1px,transparent 1px 20%);border-right:1px solid #232a1016}
 .bar{position:absolute;left:0;top:0;bottom:0;border-radius:0 2px 2px 0}
 .tag{position:absolute;top:0;line-height:40px;font-size:14px;font-weight:750;white-space:nowrap}
 .axis{padding-top:8px;border-top:1px solid #232a1022}
 .axis div{display:flex;justify-content:space-between;font-size:12px;font-weight:650;color:#4d5632}

 .flightbox{margin-top:48px;background:#fff;color:#232a10;border-radius:3px;box-shadow:0 28px 56px -40px #232a1080;font-family:Montserrat,sans-serif}
 .flighthead{padding:28px 36px 0}
 .flighthead h3{font-size:26px;font-weight:800;text-transform:uppercase;letter-spacing:-.01em}
 .flighthead p{margin-top:10px;max-width:72ch;font-size:15px;font-weight:500;line-height:1.65;color:#414a28}
 .tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:20px 36px 0}
 .tab{display:flex;align-items:center;gap:12px;min-height:56px;padding:0 20px;border:1px solid #232a102b;border-radius:3px;font-size:13px;font-weight:750;text-transform:uppercase;letter-spacing:.03em}
 .tab svg.lucide{color:#c4500f}
 .tab.on{background:#232a10;border-color:#232a10;color:#fff}.tab.on svg.lucide{color:#ff9a5c}
 .stage{position:relative;margin:8px 36px 0}
 .stage>svg{display:block;width:100%;height:auto}
 .craft{position:absolute;width:19%;transform:translate(-50%,-58%);filter:drop-shadow(0 14px 12px #232a1040)}
 .explain{display:flex;align-items:center;gap:20px;margin:0;padding:20px 36px 24px;border-top:1px solid #232a1018}
 .explain p{font-size:17px;font-weight:600;line-height:1.55;max-width:80ch}
 .pinmark{width:14px;height:14px;flex:none;background:#fa681c}
 .vpath{display:none}

 .why .benefits{display:grid;grid-template-columns:repeat(3,1fr);gap:48px;margin-top:36px;padding:0 0 48px}
 .benefits li{display:grid;grid-template-columns:28px 1fr;column-gap:16px;align-content:start}
 .benefits svg.lucide{grid-row:span 2;width:26px;height:26px;color:#c4500f}
 .why .benefits h3{font-size:15px;font-weight:750;text-transform:uppercase}
 .why .benefits p{margin-top:6px;font-size:14px;font-weight:500;line-height:1.6;color:#4d5632}
 .safety{display:flex;align-items:center;gap:24px;margin:0 calc(-1 * max(24px,calc((100vw - 1160px)/2)));padding:32px max(24px,calc((100vw - 1160px)/2));background:#42452a;color:#fff}
 .safety>svg.lucide{width:40px;height:40px;color:#ff9a5c}
 .safety div{margin-right:auto;max-width:70ch}
 .why .safety h3{font-size:16px;font-weight:750;text-transform:uppercase}
 .why .safety p{margin-top:6px;font-size:15px;font-weight:500;line-height:1.55;color:#eceddf}
 .why-link{display:inline-flex;align-items:center;gap:12px;min-height:50px;padding:0 22px;border:1px solid #ffffff99;border-radius:3px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
 .why .why-link svg.lucide{width:17px;height:17px}

 @media(max-width:900px){
  #hydrogen.why{padding:56px 18px 0}
  .why h2{font-size:32px}.why .lead{font-size:15px;margin-top:12px}
  .why .compare{margin-top:24px}
  .row{grid-template-columns:1fr;row-gap:10px;padding:16px 0}
  .track{height:34px}.tag{line-height:34px;font-size:13px}
  .axis{grid-template-columns:1fr}.axis>span{display:none}
  .why .note{margin-top:4px;font-size:14px}
  .row .note{grid-row:3}
  .row>div:first-child{display:contents}
  .flightbox{margin-top:36px}
  .flighthead{padding:24px 18px 0}.flighthead h3{font-size:20px}.flighthead p{font-size:15px}
  .tabs,.stage,.explain{display:none}
  .vpath{display:block;position:relative;margin:20px 18px 0;padding-bottom:12px}
  .vpath:before{content:"";position:absolute;left:6px;top:28px;bottom:40px;width:2px;background:#232a1033}
  .vstep{position:relative;padding:0 0 8px 34px}
  .vstep:before{content:"";position:absolute;left:0;top:21px;width:14px;height:14px;background:#fff;border:2px solid #fa681c;box-sizing:border-box}
  .vstep.on:before{background:#fa681c}
  .vtab{display:flex;align-items:center;gap:10px;min-height:56px;padding:0 14px;border:1px solid #232a102b;border-radius:3px;font-size:13px;font-weight:750;text-transform:uppercase}
  .vtab svg.lucide{color:#c4500f;width:20px;height:20px}
  .vstep.on .vtab{background:#232a10;border-color:#232a10;color:#fff;border-radius:3px 3px 0 0}.vstep.on .vtab svg.lucide{color:#ff9a5c}
  .vbody{padding:14px;border:1px solid #232a102b;border-top:0;border-radius:0 0 3px 3px}
  .vbody img{display:block;width:78%;margin:0 auto 4px;filter:drop-shadow(0 10px 10px #232a1040)}
  .flightbox .vbody p{font-size:15px;font-weight:500;line-height:1.55}
  .why .benefits{grid-template-columns:1fr;gap:22px;margin-top:40px;padding-bottom:40px}
  .safety{flex-direction:column;align-items:flex-start;gap:14px;margin:0 -18px;padding:28px 18px}
  .why-link{width:100%;justify-content:center}
 }`;

const change = `(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 // use the site's own RJS-H1 3D preview as the aircraft
 let craft='';
 const holder=document.querySelector('[data-preview="vtol"]');
 if(holder){holder.scrollIntoView();for(let n=0;n<40&&!craft;n++){await wait(250);craft=holder.querySelector('img[src^="data:"]')?.src||''}}
 const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
 const i=n=>'<i data-lucide="'+n+'"></i>';
 const states=[
  {key:'lift',icon:'battery-charging',tab:'Battery buffer for lift',text:'Take-off and landing need a short burst of high power. A small battery supplies it, then recharges from the fuel cell in flight.'},
  {key:'cruise',icon:'zap',tab:'Fuel cell for cruise',text:'The fuel cell supplies steady power for long forward flight on the wing.'},
  {key:'range',icon:'plane',tab:'Fixed wing for range',text:'After take-off, the aircraft flies on its wing like a plane, which uses far less energy than hovering.'}];
 const place={lift:[190,140],cruise:[470,70],range:[780,70]};
 const draw=key=>{
  const seg=(d,on,dash)=>'<path d="'+d+'" fill="none" stroke="'+(on?'#c4500f':'#232a10')+'" stroke-opacity="'+(on?1:.28)+'" stroke-width="'+(on?5:2)+'"'+(dash?' stroke-dasharray="9 8"':'')+'/>';
  const [x,y]=place[key];
  const labels=[['Vertical take-off',212,196,'start'],['Forward cruise',548,124,'middle'],['Vertical landing',884,196,'end']];
  return '<svg viewBox="0 0 1096 230" role="img" aria-label="Flight profile"><line x1="0" y1="212" x2="1096" y2="212" stroke="#232a10" stroke-opacity=".2"/>'
   +seg('M190 212V122Q190 70 252 70',key==='lift',true)+seg('M252 70H844',key!=='lift',false)+seg('M844 70Q906 70 906 122V212',key==='lift',true)
   +(key==='range'?'<path d="M300 30H700M300 20V40M700 20V40" stroke="#c4500f" stroke-width="2" fill="none"/><text x="500" y="18" text-anchor="middle" font-family="Montserrat" font-size="13" font-weight="700" fill="#232a10">Wing carries the aircraft</text>':'')
   +labels.map(([t,a,b,c])=>'<text x="'+a+'" y="'+b+'" text-anchor="'+c+'" font-family="Montserrat" font-size="13" font-weight="700" fill="#232a10">'+t+'</text>').join('')
   +'<rect x="'+(x-7)+'" y="'+(y-7)+'" width="14" height="14" fill="#fa681c" stroke="#fff" stroke-width="2"/></svg>'
   +(craft?'<img class="craft" alt="RAJAS RJS-H1 3D preview" src="'+craft+'" style="left:'+(x/1096*100)+'%;top:'+(y/230*100)+'%">':'');
 };
 window.flightBox=key=>{
  const s=states.find(a=>a.key===key);
  return '<div class="flightbox"><div class="flighthead"><h3>How the hybrid system works</h3><p>Hydrogen from an onboard cylinder combines with oxygen from the air inside a PEM fuel cell. This produces electricity, water vapour and a small amount of heat.</p></div>'
  +'<div class="tabs">'+states.map(a=>'<span class="tab'+(a.key===key?' on':'')+'">'+i(a.icon)+a.tab+'</span>').join('')+'</div>'
  +'<div class="stage">'+draw(key)+'</div><div class="explain"><span class="pinmark"></span><p>'+s.text+'</p></div>'
  +'<div class="vpath">'+states.map(a=>'<div class="vstep'+(a.key===key?' on':'')+'"><div class="vtab">'+i(a.icon)+a.tab+'</div>'+(a.key===key?'<div class="vbody">'+(craft?'<img alt="" src="'+craft+'">':'')+'<p>'+a.text+'</p></div>':'')+'</div>').join('')+'</div></div>';
 };
 const row=(head,note,bar)=>'<div class="row"><div><h3>'+head+'</h3><p class="note">'+note+'</p></div><div class="track">'+bar+'</div></div>';
 const benefit=(icon,name,text)=>'<li>'+i(icon)+'<h3>'+name+'</h3><p>'+text+'</p></li>';
 const s=document.querySelector('#hydrogen');
 s.className='why';
 s.innerHTML='<h2>More time in the air</h2><p class="lead">Battery drones are simple to build, but a battery carries limited energy for its weight. A hydrogen fuel cell drives the same electric motors, and the stored energy lasts several times longer.</p>'
 +'<div class="compare" aria-label="Endurance comparison">'
 +row(i('battery')+'Battery drone','With a useful sensor, most fly an hour or less.','<span class="bar" style="width:20%;background:#8f9674"></span><b class="tag" style="left:calc(20% + 12px)">1 hour or less</b>')
 +row(i('fuel')+'Petrol-engine drone','Noisy, runs hot, needs engine maintenance.','<span class="bar" style="width:62%;background:linear-gradient(90deg,#8f9674 0 30%,#8f967400)"></span><b class="tag" style="left:14px;color:#161b08">Longer, no figure</b>')
 +row('<span class="h2mark">H&#8322;</span>Hydrogen RJS-H1','With a 5 kg payload. No combustion, no moving engine.','<span class="bar" style="width:100%;background:#c4500f"></span><b class="tag" style="left:14px;color:#fff">Up to 5 hours</b>')
 +'<div class="axis"><span></span><div>'+['0','1 h','2 h','3 h','4 h','5 h'].map(t=>'<span>'+t+'</span>').join('')+'</div></div></div>'
 +window.flightBox('cruise')
 +'<ul class="benefits">'
 +benefit('volume-1','Low signature','Electric motors and no exhaust flame: quieter and cooler than an engine-driven drone of the same size.')
 +benefit('repeat','Fast turnaround','A hydrogen cylinder is swapped in minutes. Recharging a large battery pack takes hours.')
 +benefit('wrench','Simple maintenance','A fuel cell has no pistons, carburettor or spark plugs to service.')
 +'</ul>'
 +'<div class="safety">'+i('shield-check')+'<div><h3>Hydrogen safety</h3><p>Every fuel system is leak-tested before it leaves the factory. Our ground-handling procedures come from the gas-plant safety practice of our parent company.</p></div><a class="why-link">Our gas-engineering story '+i('arrow-right')+'</a></div>';
 lucide.createIcons();
 window.gsap?.globalTimeline.getChildren().forEach(t=>t.progress(1));
 document.querySelector('#masthead').style.visibility='hidden';document.querySelector('.hero .floating').style.visibility='hidden';
 await document.fonts.ready;
 return Boolean(craft);
})()`;

const shot = async (file, clip) => writeFileSync(here + file, Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...clip, scale: 1 } })).data, 'base64'));
for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'phone' });
  await send('Page.navigate', { url: site + '?why2=' + name });
  await sleep(3500);
  const craft = await run(change);
  await sleep(900);
  const box = await run(`(()=>{const r=document.querySelector('#hydrogen').getBoundingClientRect();return {y:r.top+scrollY,h:Math.ceil(r.height),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}})()`);
  console.log(name, JSON.stringify({ craft, ...box }));
  await shot('v2-' + name + '.png', { x: 0, y: box.y, width, height: box.h });
}
// the three tab states side by side, as they would change on tap
const h = await run(`(async()=>{const wrap=document.createElement('div');wrap.id='states';wrap.style.cssText='position:absolute;left:0;top:0;z-index:999;width:1440px;padding:8px 140px 48px;background:#d9dbd1';
 wrap.innerHTML=['lift','cruise','range'].map(k=>window.flightBox(k).replace(/<div class="flighthead">.*?<\\/div>/,'').replace('flightbox"','flightbox" style="margin-top:40px;padding-top:4px"')).join('');
 document.body.append(wrap);lucide.createIcons();scrollTo(0,0);await new Promise(r=>setTimeout(r,500));return Math.ceil(wrap.getBoundingClientRect().height)})()`);
await shot('v2-states.png', { x: 0, y: 0, width: 1440, height: h });
console.log('states', h);
ws.close(); chrome.kill();
