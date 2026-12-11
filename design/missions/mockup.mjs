// Mockup tool only: replaces the mission labels on a running page and screenshots the result. Edits no site files.
// Mobile first: base rules are the phone layout; desktop is added at 901px. Mission text is the site's current text.
// Usage: node mockup.mjs <site url> <chrome profile dir>      (needs Node 22+ and Chrome)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5185/', profile] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--hide-scrollbars', '--remote-debugging-port=9351', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9351/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };

const css = `
 .ms{--line:#e0e1c426;width:calc(100% - 24px);max-width:1200px;margin:18px auto 24px;display:flex;flex-direction:column;gap:10px}
 .ms *{box-sizing:border-box}
 .ms ul{margin:0;padding:0;list-style:none}
 .ms svg.lucide{flex:none}
 .ms-stage{position:relative;overflow:hidden;height:236px;border:1px solid var(--line);border-radius:3px;background:radial-gradient(ellipse at 50% 35%,#55593b,#2c2f1e 75%)}
 .ms-stage>svg.scene{position:absolute;inset:0;width:100%;height:100%}
 .ms-craft{position:absolute;left:50%;top:40%;width:min(74%,430px);transform:translate(-50%,-50%);filter:drop-shadow(0 22px 14px #0009)}
 .ms-name{position:absolute;left:12px;bottom:12px;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:3px;background:#1d1f13e6;font-size:.6875rem;font-weight:750;letter-spacing:.06em;text-transform:uppercase;color:#fff}
 .ms-name i,.ms-name:before{content:"";width:10px;height:10px;background:var(--orange)}
 .ms .ms-tabs{display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,auto);grid-auto-columns:132px;gap:8px;overflow:hidden;padding:2px 0}
 .ms-tab{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-height:88px;padding:12px;border:1px solid var(--line);border-radius:3px;background:#ffffff08;text-align:left;font-size:.75rem;font-weight:700;line-height:1.3;color:#f8f7f2}
 .ms-tab svg.lucide{width:24px;height:24px;color:#ff9a5c}
 .ms-tab.on{background:#f4f4ea;border-color:#f4f4ea;color:#232a10;box-shadow:0 16px 26px -16px #000}
 .ms-tab.on svg.lucide{color:#c4500f}
 .ms-tab.on:after{content:"";position:absolute;right:0;top:0;width:24px;height:24px;background:repeating-conic-gradient(var(--orange) 0 25%,transparent 0 50%) 0 0/12px 12px}
 .ms-detail{padding:18px 16px;border-radius:3px;background:#f4f4ea;color:#232a10}
 .ms-detail h3{margin:0 0 12px;font-size:1rem;font-weight:800;text-transform:uppercase;letter-spacing:-.005em;color:#232a10}
 .ms-detail li{display:grid;grid-template-columns:20px 1fr;gap:10px;padding:10px 0;border-top:1px solid #232a1020;font-size:.875rem;font-weight:500;line-height:1.55}
 .ms-detail li svg.lucide{width:20px;height:20px;color:#c4500f}
 @media(min-width:901px){
  .ms{display:grid;grid-template-columns:400px minmax(0,1fr);grid-template-areas:"tabs stage" "tabs detail";gap:12px;margin:34px auto 48px;width:calc(100% - 48px)}
  .ms .ms-tabs{grid-area:tabs;grid-auto-flow:row;grid-template-columns:1fr 1fr;grid-template-rows:repeat(4,minmax(0,1fr));gap:12px;padding:0}
  .ms-tab{min-height:112px;padding:18px;font-size:.875rem}
  .ms-tab svg.lucide{width:30px;height:30px}
  .ms-stage{grid-area:stage;height:360px}
  .ms-craft{width:min(58%,440px);top:46%}
  .ms-name{left:18px;bottom:18px}
  .ms-detail{grid-area:detail;padding:20px 24px}
  .ms-detail ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
  .ms-detail li{grid-template-columns:1fr;align-content:start;gap:10px;padding:14px 0 0}
 }`;

const change = `(async()=>{
 const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
 const i=n=>'<i data-lucide="'+n+'"></i>';
 const missions=[
  ['binoculars','Border & LoC Surveillance','border'],['radio-tower','Communication Support','relay'],['shield','Security Deployment','deploy'],['siren','Emergency Deployment','map'],
  ['waves','Coastal & Maritime Watch','coast'],['factory','Critical Infrastructure','site'],['truck','Convoy Overwatch','convoy'],['crosshair','Artillery Spotting','range']];
 const O='#fa681c',L='#e0e1c4';
 const base='<g stroke="'+L+'" stroke-opacity=".14" fill="none">'+[0,1,2,3,4,5,6].map(n=>'<path d="M'+(-80+n*170)+' 360L'+(250+n*50)+' 190"/>').join('')+[215,250,300].map(y=>'<path d="M0 '+y+'H760"/>').join('')+'</g>';
 const watch='<path d="M380 150L170 292H590Z" fill="'+O+'" fill-opacity=".10"/><ellipse cx="380" cy="292" rx="210" ry="30" fill="none" stroke="'+O+'" stroke-opacity=".7" stroke-dasharray="7 7"/>';
 const scenes={
  border:watch+'<path d="M0 300C120 262 210 322 330 288S560 262 760 300" fill="none" stroke="'+O+'" stroke-width="3" stroke-dasharray="16 8"/>',
  coast:'<path d="M0 262C140 236 240 292 380 266S620 238 760 270V360H0Z" fill="#6f8f94" fill-opacity=".28"/>'+[290,314,338].map(y=>'<path d="M0 '+y+'q40-12 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0" fill="none" stroke="#b9d2d3" stroke-opacity=".45"/>').join('')+watch,
  convoy:watch+'<path d="M-20 340C180 300 260 268 440 282S650 300 780 250" fill="none" stroke="'+L+'" stroke-opacity=".5" stroke-width="18"/>'+[[250,288],[330,276],[410,279]].map(([x,y])=>'<rect x="'+x+'" y="'+(y-9)+'" width="34" height="16" fill="'+O+'"/>').join('')
 };
 const vtol='assets/previews/vtol.webp';
 const bullets=[['timer','Persistent 5-hour aerial watch over forward sectors without runway infrastructure.'],['video','Live day/night EO/IR video feed to ground command stations.'],['volume-1','Low acoustic and thermal signature from electric PEM fuel-cell propulsion.']];
 const detail={
  border:bullets,
  coast:[['ship','Designed for patrol vessel deck launch and vertical recovery.'],['waves','Sustained monitoring of coastlines, creeks, and harbour approaches.'],['map-pin','Resilient airframe built and assembled in Pune, India.']],
  convoy:[['route','Multi-hour route reconnaissance ahead of moving ground convoys.'],['triangle-alert','Real-time hazard identification across mountainous and remote corridors.'],['package','One shared hydrogen power family simplifies unit logistics.']]
 };
 window.mission=key=>{
  const m=missions.find(x=>x[2]===key);
  return '<div class="ms"><div class="ms-tabs">'+missions.map(([icon,name,k])=>'<span class="ms-tab'+(k===key?' on':'')+'">'+i(icon)+name+'</span>').join('')+'</div>'
  +'<div class="ms-stage"><svg class="scene" viewBox="0 0 760 360" preserveAspectRatio="xMidYMax slice">'+base+scenes[key]+'</svg><img class="ms-craft" alt="RAJAS RJS-H1 3D preview" src="'+vtol+'"><span class="ms-name">'+m[1]+'</span></div>'
  +'<div class="ms-detail"><h3>'+m[1]+'</h3><ul>'+detail[key].map(([icon,text])=>'<li>'+i(icon)+'<span>'+text+'</span></li>').join('')+'</ul></div></div>';
 };
 const arena=document.querySelector('#missions-arena');
 const holder=document.createElement('div');holder.id='ms-holder';holder.innerHTML=window.mission('border');arena.replaceWith(holder);
 lucide.createIcons();
 document.querySelector('#masthead').style.visibility='hidden';
 await document.querySelector('.ms-craft').decode();await document.fonts.ready;
 return true;
})()`;
const box = sel => run(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return {y:Math.floor(r.top+scrollY),h:Math.ceil(r.height)}})()`);
const shot = async (file, y, h, width) => writeFileSync(here + file, Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width, height: h, scale: 1 } })).data, 'base64'));

for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'phone' });
  await send('Page.navigate', { url: site + '?mm=' + name });
  for (let i = 0; i < 40 && !(await run(`!!document.querySelector('#missions-arena')`)); i++) await sleep(500);
  await sleep(2500);
  await run(`document.querySelector('#rajas-missions').scrollIntoView({block:'start',behavior:'instant'})`); await sleep(1200);
  await run(change); await sleep(900);
  const s = await box('#rajas-missions'), m = await box('#ms-holder');
  const h = m.y + m.h - s.y;
  console.log(name, JSON.stringify({ height: h, overflow: await run('document.documentElement.scrollWidth-document.documentElement.clientWidth'),
    clipped: await run(`[...document.querySelectorAll('.ms-tab')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>e.textContent)`) }));
  await shot(name + '.png', s.y, h, width);
}
// three missions, to show how the stage changes with each label
const height = await run(`(async()=>{const w=document.createElement('div');w.id='ms-states';w.style.cssText='position:absolute;left:0;top:0;z-index:999;width:1440px;padding:1px 0 24px;background:#26291a';
 w.innerHTML=['border','coast','convoy'].map(window.mission).join('');document.body.append(w);lucide.createIcons();scrollTo(0,0);await new Promise(r=>setTimeout(r,800));return Math.ceil(w.getBoundingClientRect().height)})()`);
await shot('states.png', 0, height, 1440);
ws.close(); chrome.kill();
