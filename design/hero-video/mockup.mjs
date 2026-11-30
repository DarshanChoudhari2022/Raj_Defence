// Mockup tool only: puts the supplied video behind the live hero, with phone content centred. Edits no site files.
// Mobile-first: the base rules are the phone layout; the desktop layout is added at 901px.
// Usage: node mockup.mjs <site url> <chrome profile dir>      (needs Node 22+, Chrome and source.mp4 beside this file)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5180/', profile] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=9347', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9347/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };

const css = `
 /* phone first */
 .hero.vh{display:flex!important;flex-direction:column;align-items:stretch;justify-content:center;height:auto!important;min-height:calc(100svh - var(--header))!important;padding:66px 18px 0!important;background:#10130b!important;overflow:visible!important}
 .vh .vh-video{position:absolute;inset:0;width:100%;height:100%;max-height:none;background:none;object-fit:cover;z-index:-3}
 .vh .vh-shade{position:absolute;inset:0;z-index:-2;background:linear-gradient(180deg,rgba(10,13,7,.62) 0%,rgba(10,13,7,.7) 45%,rgba(10,13,7,.62) 70%,rgba(16,19,11,.94) 100%)}
 .vh .vh-copy{display:flex;flex-direction:column;align-items:center;text-align:center;margin:auto 0}
 .vh .vh-mark{width:60px;height:10px;margin-bottom:18px;background:repeating-conic-gradient(var(--orange) 0 25%,transparent 0 50%) 0 0/10px 10px}
 .vh h1{font-size:clamp(1.6rem,7.4vw,2.5rem);line-height:1.14;font-weight:800;letter-spacing:-.015em;color:#fff;text-wrap:balance}
 .vh h1 span{display:block}.vh h1 .accent{color:#ffb27d}
 .vh .vh-copy p{max-width:44ch;margin:16px auto 0;font-size:.875rem;font-weight:500;line-height:1.6;color:#f3f3ea;text-shadow:0 1px 10px #000c}
 .vh .acts{display:grid;gap:10px;width:100%;max-width:420px;margin-top:24px}
 .vh .act{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:50px;padding:0 18px;border-radius:3px;font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;white-space:nowrap}
 .vh .act svg{width:17px;height:17px;flex:none}
 .vh .main{background:#c4500f}
 .vh .alt{border:1px solid #ffffff8c;background:#10140a80}
 .vh .links{display:flex;justify-content:center;gap:24px;margin-top:10px}
 .vh .link{display:inline-flex;align-items:center;gap:10px;min-height:48px;font-size:.6875rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff}
 .vh .link i,.vh .link>svg{width:34px;height:34px;padding:9px;box-sizing:border-box;border:1px solid #ffffffa6;border-radius:50%}
 .vh .power{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:32px 0 0;padding:0;list-style:none}
 .vh .power li{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px;border-radius:3px;background:rgba(68,71,45,.88);text-align:center;font-size:.625rem;font-weight:750;line-height:1.35;letter-spacing:.03em;text-transform:uppercase;color:#fff}
 .vh .power svg{width:20px;height:20px;color:#ff9a5c}
 @media(max-width:380px){.vh .links{gap:14px}.vh .link{gap:8px;font-size:.625rem;letter-spacing:.03em;white-space:nowrap}.vh .link i,.vh .link>svg{width:30px;height:30px;padding:8px}}
 .vh .pause{position:absolute;right:14px;top:12px;display:grid;place-items:center;width:44px;height:44px;border:1px solid #ffffff80;border-radius:50%;background:#10140a99;color:#fff}
 .vh .pause svg{width:16px;height:16px}
 .vh .floating{position:relative!important;left:auto!important;bottom:auto!important;width:100%!important;max-width:420px;align-self:center;height:auto!important;min-height:78px;margin:12px 0 -26px!important;padding:14px 52px 14px 20px!important;justify-content:center}
 .vh .floating .down{left:auto!important;right:22px;top:50%!important;margin-top:-9px!important}
 @media(min-width:901px){
  .hero.vh{height:calc(100svh - var(--header) - 34px)!important;min-height:580px!important;padding:0 clamp(28px,5.6vw,120px)!important}
  .vh .vh-shade{background:linear-gradient(96deg,rgba(9,12,6,.88) 0%,rgba(9,12,6,.7) 34%,rgba(9,12,6,.16) 62%,rgba(9,12,6,.08) 100%),linear-gradient(0deg,rgba(12,15,8,.72) 0%,transparent 30%)}
  .vh .vh-copy{display:grid;grid-template-columns:12px minmax(0,1fr);column-gap:22px;align-items:start;justify-items:start;text-align:left;width:min(680px,60%);margin:auto 0;transform:translateY(-3%)}
  .vh .vh-mark{grid-column:1;grid-row:1;width:12px;height:100%;margin:0;background-size:12px 12px;background:repeating-conic-gradient(var(--orange) 0 25%,transparent 0 50%) 0 0/12px 12px}
  .vh h1{grid-column:2;font-size:clamp(2.2rem,min(3.5vw,6.6svh),3.5rem);line-height:1.1;text-wrap:normal}
  .vh .vh-copy>p,.vh .acts,.vh .links{grid-column:2}
  .vh .vh-copy p{margin:clamp(14px,2.4svh,22px) 0 0;max-width:50ch;font-size:1.0625rem}
  .vh .acts{display:flex;width:auto;max-width:none;margin-top:clamp(20px,3.6svh,32px)}
  .vh .act{padding:0 24px}
  .vh .links{justify-content:flex-start;margin-top:clamp(8px,1.8svh,16px);gap:32px}
  .vh .link i,.vh .link>svg{width:40px;height:40px;padding:12px}
  .vh .power{position:absolute;right:clamp(28px,5.6vw,120px);bottom:30px;display:flex;gap:8px;margin:0}
  .vh .power li{flex-direction:row;gap:10px;padding:0 16px;height:48px;font-size:.6875rem;white-space:nowrap}
  .vh .pause{top:auto;bottom:92px;right:clamp(28px,5.6vw,120px)}
  .vh .floating{position:absolute!important;left:clamp(62px,7.9vw,154px)!important;bottom:-34px!important;width:min(360px,30%)!important;margin:0!important;height:94px!important}
 }
 @media(min-width:901px) and (max-width:1279px){.vh .power li svg{display:none}.vh .power li{padding:0 10px}.vh .floating{width:26%!important}}`;

const change = `(async()=>{
 const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
 const i=n=>'<i data-lucide="'+n+'"></i>';
 const hero=document.querySelector('.hero'),tab=hero.querySelector('.floating');
 window.gsap?.globalTimeline.getChildren().forEach(t=>t.progress(1));
 hero.className='hero vh';hero.removeAttribute('style');
 hero.innerHTML='<video class="vh-video" muted playsinline preload="auto" src="/design/hero-video/source.mp4"></video><div class="vh-shade"></div>'
 +'<div class="vh-copy"><span class="vh-mark"></span><h1><span>Hydrogen-powered</span><span>unmanned systems.</span><span class="accent">Built in India.</span></h1>'
 +'<p>Raj Defence and Aerospace designs and manufactures long-endurance hydrogen fuel-cell drones for the armed forces, central armed police forces and homeland security agencies.</p>'
 +'<div class="acts"><span class="act main">Request a briefing '+i('arrow-right')+'</span><span class="act alt">'+i('file-text')+' Capability statement</span></div>'
 +'<div class="links"><span class="link">'+i('play')+'Watch overview</span><span class="link">'+i('rotate-3d')+'View RJS-H1 in 3D</span></div></div>'
 +'<ul class="power"><li>'+i('zap')+'Fuel cell for cruise</li><li>'+i('battery-charging')+'Battery buffer for lift</li><li>'+i('plane')+'Fixed wing for range</li></ul>'
 +'<span class="pause" aria-label="Pause background video">'+i('pause')+'</span>';
 tab.removeAttribute('style');hero.append(tab);
 lucide.createIcons();
 const v=hero.querySelector('video');
 await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(new Error(v.error?.message))});
 await document.fonts.ready;
 return true;
})()`;
const seek = t => run(`(async()=>{const v=document.querySelector('.vh-video');v.currentTime=${t};await new Promise(r=>v.onseeked=r);await new Promise(r=>setTimeout(r,400));return v.currentTime})()`);
const probe = `(()=>{const W=document.documentElement.clientWidth,vis=e=>e.getClientRects().length&&getComputedStyle(e).display!=='none';
 const els=[...document.querySelectorAll('.vh h1,.vh .vh-copy p,.vh .act,.vh .link,.vh .power li,.vh .pause,.vh .floating')].filter(vis).map(e=>[e.className||e.tagName,e.getBoundingClientRect()]);
 const overlap=[];els.forEach(([a,r],i)=>els.slice(i+1).forEach(([b,s])=>{if(r.left<s.right-1&&s.left<r.right-1&&r.top<s.bottom-1&&s.top<r.bottom-1)overlap.push(a+'/'+b)}));
 const h=document.querySelector('.hero').getBoundingClientRect(),copy=document.querySelector('.vh-copy').getBoundingClientRect();
 return {hero:Math.round(h.height),viewport:innerHeight,overflow:document.documentElement.scrollWidth-W,overlap,copyCentreOffset:Math.round(copy.x+copy.width/2-W/2),outside:els.filter(([,r])=>r.right>W+1||r.left<-1).length}})()`;

for (const [name, width, height] of [['phone', 390, 844], ['phone-small', 360, 640], ['desktop', 1440, 900], ['laptop', 1366, 650]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name.startsWith('phone') });
  await send('Page.navigate', { url: site + '?hv=' + name });
  await sleep(3500);
  await run(change); await sleep(500);
  console.log(name, JSON.stringify(await run(probe)));
  const shotHeight = Math.max(height, await run(`Math.ceil(document.querySelector('.hero .floating').getBoundingClientRect().bottom+scrollY+12)`));
  for (const [moment, t] of [['dark', 4], ['bright', 15]]) {
    await seek(t);
    if (name === 'laptop' && moment === 'dark') continue;
    if (name === 'phone-small' && moment === 'dark') continue;
    writeFileSync(here + `${name}-${moment}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: shotHeight, scale: 1 } })).data, 'base64'));
  }
}
ws.close(); chrome.kill();
