// Mockup tool only: swaps the "Why hydrogen" section on the running page and screenshots it. Edits no site files.
// All section text comes from the company content document.
// Usage: node mockup.mjs <site url> <chrome profile dir>      (needs Node 22+ and Chrome)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5180/', profile] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--hide-scrollbars', '--remote-debugging-port=9339', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9339/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };

const css = `
 #hydrogen.why{display:block;background:#f4f4ea;color:#232a10;padding:96px max(24px,calc((100% - 1160px)/2)) 0;overflow:hidden}
 .why *{box-sizing:border-box}
 .why h2,.why h3,.why p,.why ul,.why ol{margin:0;padding:0;list-style:none}
 .why svg{flex:none;width:22px;height:22px}
 .why-head{display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:end}
 .why-head h2{font-size:44px;line-height:1.12;font-weight:800;letter-spacing:-.02em;text-transform:uppercase;color:#232a10}
 .why-head p{font-size:17px;line-height:1.65;color:#49512f;max-width:48ch}
 .compare{margin-top:56px;background:#fff;border:1px solid #232a1014;border-radius:3px;box-shadow:0 22px 44px -32px #232a1066}
 .row{display:grid;grid-template-columns:250px minmax(0,1fr) 330px;gap:32px;align-items:center;padding:26px 32px;border-top:1px solid #232a1014}
 .row:first-child{border-top:0}
 .row h3{display:flex;gap:14px;align-items:center;font-size:14px;font-weight:750;letter-spacing:.03em;text-transform:uppercase}
 .row h3 svg{color:#6b7350}
 .track{position:relative;height:34px;background:#232a100b;border-radius:2px}
 .fill{position:absolute;inset:0 auto 0 0;display:flex;align-items:center;padding:0 14px;background:#9aa081;color:#161b08;font-size:13px;font-weight:750;white-space:nowrap;border-radius:2px}
 .track .out{position:absolute;left:calc(20% + 12px);top:0;line-height:34px;font-size:13px;font-weight:750;white-space:nowrap}
 .open{display:flex;align-items:center;height:34px;padding:0 14px;border:1px dashed #232a1055;border-radius:2px;font-size:13px;font-weight:650;color:#49512f}
 .row p{font-size:14px;line-height:1.55;color:#49512f}
 .row.h2{background:#232a10;color:#fff;border-radius:0 0 3px 3px}
 .row.h2 h3 svg{color:#ff9a5c}.row.h2 p{color:#e4e6d6}
 .row.h2 .track{background:#ffffff1a}.row.h2 .fill{background:#c4500f;color:#fff}
 .how{margin-top:96px}
 .how-top{display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:end}
 .why h2.sub{font-size:28px;font-weight:800;text-transform:uppercase;letter-spacing:-.01em}
 .how-top p{font-size:15px;line-height:1.65;color:#49512f}
 .flight{position:relative;margin-top:28px}
 .flight>svg{display:block;width:100%;height:auto}
 .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.why .steps{margin-top:8px}
 .step{padding:22px 24px 24px;border:1px solid #232a1022;border-radius:3px}
 .step.on{background:#fff;border-color:#c4500f;box-shadow:0 22px 40px -28px #232a1080}
 .step h3{display:flex;align-items:center;gap:12px;font-size:14px;font-weight:750;text-transform:uppercase;letter-spacing:.02em}
 .step h3 svg{color:#c4500f}
 .step p{margin-top:10px;font-size:14px;line-height:1.6;color:#49512f}
 .why .field{display:grid;grid-template-columns:repeat(4,1fr);gap:40px;margin-top:80px;padding-top:40px;border-top:1px solid #232a1026}
 .field li svg{width:28px;height:28px;color:#c4500f}
 .field h3{margin-top:16px;font-size:16px;font-weight:750}
 .field p{margin-top:8px;font-size:14px;line-height:1.6;color:#49512f}
 .safety{display:flex;align-items:center;gap:28px;margin:72px calc(-1 * max(24px,calc((100vw - 1160px)/2))) 0;padding:40px max(24px,calc((100vw - 1160px)/2));background:#42452a;color:#fff}
 .safety>svg{width:44px;height:44px;color:#ff9a5c}
 .safety div{margin-right:auto;max-width:64ch}
 .safety h3{font-size:18px;font-weight:750;text-transform:uppercase}
 .safety p{margin-top:8px;font-size:15px;line-height:1.6;color:#eceddf}
 .why-link{display:inline-flex;align-items:center;gap:12px;min-height:50px;padding:0 22px;border:1px solid #ffffff99;border-radius:3px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
 .why-link svg{width:17px;height:17px}
 @media(max-width:900px){
  #hydrogen.why{padding:56px 18px 0}
  .why-head,.how-top{grid-template-columns:1fr;gap:14px}
  .why-head h2{font-size:28px}.why-head p{font-size:14px}
  .compare{margin-top:28px}
  .row{grid-template-columns:1fr;gap:12px;padding:20px 18px}
  .row p{font-size:13px}
  .how{margin-top:56px}.why h2.sub{font-size:22px}.how-top p{font-size:13px}
  .flight>svg{display:none}.flight{margin-top:20px}
  .steps{grid-template-columns:1fr;gap:10px}.step{padding:18px}.step p{font-size:13px}
  .why .field{grid-template-columns:1fr;gap:0;margin-top:44px;padding-top:0}
  .field li{display:grid;grid-template-columns:28px 1fr;column-gap:16px;padding:20px 0;border-bottom:1px solid #232a1020}
  .field li svg{grid-row:span 2;width:24px;height:24px}.field h3{margin:0;font-size:15px}.field p{font-size:13px;margin-top:6px}
  .safety{flex-direction:column;align-items:flex-start;gap:16px;margin:32px -18px 0;padding:32px 18px}
  .why-link{width:100%;justify-content:center}
 }`;

const change = `(()=>{
 const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
 const i=n=>'<i data-lucide="'+n+'"></i>';
 const row=(cls,icon,name,bar,text)=>'<div class="row '+cls+'"><h3>'+i(icon)+name+'</h3>'+bar+'<p>'+text+'</p></div>';
 const step=(cls,icon,name,text)=>'<li class="step '+cls+'"><h3>'+i(icon)+name+'</h3><p>'+text+'</p></li>';
 const field=(icon,name,text)=>'<li>'+i(icon)+'<h3>'+name+'</h3><p>'+text+'</p></li>';
 const flight='<svg viewBox="0 0 1160 210" role="img" aria-label="Flight profile: battery for take-off and landing, fuel cell and fixed wing for cruise">'
  +'<line x1="0" y1="190" x2="1160" y2="190" stroke="#232a10" stroke-opacity=".22"/>'
  +'<path d="M190 190V92Q190 52 250 52" fill="none" stroke="#c4500f" stroke-width="3" stroke-dasharray="7 7"/>'
  +'<path d="M250 52H910" fill="none" stroke="#232a10" stroke-width="3"/>'
  +'<path d="M910 52Q970 52 970 92V190" fill="none" stroke="#c4500f" stroke-width="3" stroke-dasharray="7 7"/>'
  +'<g fill="#f4f4ea" stroke="#c4500f" stroke-width="3"><circle cx="190" cy="120" r="9"/><circle cx="580" cy="52" r="15" fill="#c4500f"/><circle cx="850" cy="52" r="9"/></g>'
  +'<g fill="#232a10" font-family="Montserrat" font-size="13" font-weight="700"><text x="208" y="170">Vertical take-off</text><text x="580" y="94" text-anchor="middle">Forward cruise</text><text x="952" y="170" text-anchor="end">Vertical landing</text></g></svg>';
 const s=document.querySelector('#hydrogen');
 s.className='why';
 s.innerHTML='<div class="why-head"><h2>Why our drones<br>run on hydrogen</h2><p>Battery drones are simple to build, but a battery carries limited energy for its weight. A hydrogen fuel cell drives the same electric motors, and the stored energy lasts several times longer.</p></div>'
 +'<div class="compare">'
 +row('','battery','Battery drone','<div class="track"><span class="fill" style="width:20%"></span><b class="out">1 hour or less</b></div>','Once a useful sensor is added, most can fly for an hour or less.')
 +row('','fuel','Petrol-engine drone','<div class="open">Flies longer than battery</div>','Noisy, runs hot and needs regular engine maintenance.')
 +row('h2','atom','Hydrogen RJS-H1','<div class="track"><span class="fill" style="width:100%">Up to 5 hours</span></div>','With a 5 kg payload. No combustion and no moving engine.')
 +'</div>'
 +'<div class="how"><div class="how-top"><h2 class="sub">How the hybrid system works</h2><p>Hydrogen from an onboard cylinder combines with oxygen from the air inside a PEM fuel cell. This produces electricity, water vapour and a small amount of heat.</p></div>'
 +'<div class="flight">'+flight+'<ol class="steps">'
 +step('','battery-charging','Battery buffer for lift','Take-off and landing need a short burst of high power. A small battery supplies it, then recharges from the fuel cell in flight.')
 +step('on','zap','Fuel cell for cruise','The fuel cell supplies steady power for long forward flight on the wing.')
 +step('','plane','Fixed wing for range','After take-off, the aircraft flies on its wing like a plane, which uses far less energy than hovering.')
 +'</ol></div></div>'
 +'<ul class="field">'
 +field('timer','Endurance','Up to 5 hours with a 5 kg payload on the RAJAS RJS-H1.')
 +field('volume-1','Low signature','Electric motors and no exhaust flame: quieter and cooler than an engine-driven drone of the same size.')
 +field('repeat','Fast turnaround','A hydrogen cylinder is swapped in minutes. Recharging a large battery pack takes hours.')
 +field('wrench','Simple maintenance','A fuel cell has no pistons, carburettor or spark plugs to service.')
 +'</ul>'
 +'<div class="safety">'+i('shield-check')+'<div><h3>Hydrogen safety</h3><p>Every fuel system is leak-tested before it leaves the factory. Our ground-handling procedures come from the gas-plant safety practice of our parent company.</p></div><a class="why-link">Our gas-engineering story '+i('arrow-right')+'</a></div>';
 lucide.createIcons();
 return true;
})()`;

for (const [name, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'phone' });
  await send('Page.navigate', { url: site + '?why=' + name });
  await sleep(3500);
  await run(change);
  await run(`window.gsap?.globalTimeline.getChildren().forEach(t=>t.progress(1));document.querySelector('#masthead').style.visibility='hidden';document.querySelector('.hero .floating').style.visibility='hidden';document.fonts.ready.then(()=>1)`);
  await sleep(900);
  const box = await run(`(()=>{const r=document.querySelector('#hydrogen').getBoundingClientRect();return {y:r.top+scrollY,h:r.height,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    clipped:[...document.querySelectorAll('#hydrogen *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1).length}})()`);
  console.log(name, JSON.stringify(box));
  writeFileSync(here + name + '.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: box.y, width, height: Math.ceil(box.h), scale: 1 } })).data, 'base64'));
}
ws.close(); chrome.kill();
