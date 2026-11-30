// Mockup tool only: swaps the footer on the running page and screenshots it. Edits no site files.
// Usage: node mockup.mjs <site url> <chrome profile dir>      (needs Node 22+ and Chrome)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5180/', profile] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--hide-scrollbars', '--remote-debugging-port=9344', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9344/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };

const css = `
 footer.f2{padding:0!important;background:#1d1f13!important;border:0!important;color:#f8f7f2}
 .f2 *{box-sizing:border-box}
 .f2 h2,.f2 h3,.f2 p,.f2 ul{margin:0;padding:0;list-style:none}
 .f2 svg{flex:none;width:18px;height:18px}
 .f2 .wrap{width:min(1160px,calc(100% - 48px));margin:0 auto}
 .f2 .cta{background:#42452a}
 .f2 .cta .wrap{display:flex;align-items:center;gap:40px;padding:48px 0}
 .f2 .marked2{display:flex;gap:22px;margin-right:auto}
 .f2 .check{width:12px;flex:none;background:repeating-conic-gradient(#fa681c 0 25%,transparent 0 50%) 0 0/12px 12px}
 .f2 .cta h2{font-size:34px;line-height:1.15;font-weight:800;text-transform:uppercase;letter-spacing:-.015em;color:#fff}
 .f2 .cta p{margin-top:10px;max-width:58ch;font-size:15px;font-weight:500;line-height:1.65;color:#eceddf;text-transform:none}
 .f2 .brief{display:inline-flex;align-items:center;justify-content:center;gap:12px;height:54px;padding:0 28px;border-radius:3px;background:#c4500f;color:#fff;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
 .f2 .main{display:grid;grid-template-columns:1.35fr 1.1fr .9fr 1fr;gap:48px;padding:56px 0 40px}
 .f2 .brand2 img{width:178px;height:auto}
 .f2 .motto{margin-top:24px;font-size:19px;line-height:1.4;font-weight:800;text-transform:uppercase;letter-spacing:-.01em}
 .f2 .motto span{display:block}.f2 .motto span+span{color:#ffb27d}
 .f2 .group{margin-top:14px;font-size:13px;color:#c9cab8}
 .f2 nav{display:block}.f2 li a .u{white-space:nowrap}
  .f2 h3{margin-bottom:10px;font-size:12px;font-weight:750;letter-spacing:.1em;text-transform:uppercase;color:#ff9a5c}
 .f2 li a{display:flex;align-items:center;gap:10px;min-height:34px;font-size:14px;font-weight:500;color:#e4e5d6}
 .f2 li a .u{position:relative}
 .f2 li a.demo{color:#fff}.f2 li a.demo .u:after{content:"";position:absolute;left:0;right:0;bottom:-4px;height:2px;background:#fa681c}
 .f2 .dev{padding:2px 7px;border:1px solid #ff9a5c80;border-radius:2px;font-size:11px;font-weight:600;color:#ffbd96;white-space:nowrap}
 .f2 .mail{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:0 6px 0 14px;border:1px solid #ffffff2b;border-radius:3px;font-size:14px;font-weight:600}
 .f2 .copy{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 12px;border-radius:2px;background:#ffffff17;font-size:12px;font-weight:700}
 .f2 .place{display:flex;align-items:center;gap:10px;margin-top:14px;font-size:14px;color:#e4e5d6}.f2 .place svg{color:#ff9a5c}
 .f2 .supply{display:flex;align-items:center;gap:14px;padding:20px 0;border-top:1px solid #ffffff1f;font-size:13px;font-weight:500;line-height:1.6;color:#d9dac9}
 .f2 .supply svg{width:22px;height:22px;color:#ff9a5c}
 .f2 .base{display:flex;align-items:center;gap:24px;padding:16px 0;border-top:1px solid #ffffff1f;font-size:12px;color:#c9cab8}
 .f2 .base .legal{display:flex;gap:20px;margin-left:auto}
 .f2 .base .legal span{display:flex;align-items:center;min-height:44px}
 .f2 .top{display:inline-flex;align-items:center;gap:10px;height:44px;padding:0 16px;border:1px solid #ffffff40;border-radius:3px;font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#fff}
 @media(max-width:900px){
  .f2 .wrap{width:calc(100% - 36px)}
  .f2 .cta .wrap{flex-direction:column;align-items:stretch;gap:24px;padding:36px 0}
  .f2 .marked2{gap:14px}.f2 .check{width:10px;background-size:10px 10px}
  .f2 .cta h2{font-size:26px}.f2 .cta p{font-size:14px}
  .f2 .main{grid-template-columns:1fr 1fr;gap:32px 16px;padding:40px 0 28px}
  .f2 .brand2,.f2 .systems,.f2 .contact2{grid-column:1/-1}
  .f2 .motto{font-size:15px;margin-top:18px}
  .f2 li a .u{white-space:normal}
  .f2 .systems ul{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}
  .f2 .company{grid-column:1/-1}.f2 .company ul{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}
  .f2 li a{min-height:48px;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;font-size:14px;line-height:1.35}
  .f2 .base{flex-wrap:wrap;gap:8px 16px;padding:16px 0 20px}
  .f2 .base>p{width:100%;line-height:1.6}
  .f2 .base .legal{margin:0 auto 0 0}
 }`;

const change = `(()=>{
 const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
 const i=n=>'<i data-lucide="'+n+'"></i>';
 const link=(name,dev,cls)=>'<li><a class="'+(cls||'')+'"><span class="u">'+name+'</span>'+(dev?'<span class="dev">In development</span>':'')+'</a></li>';
 const f=document.querySelector('footer');f.className='f2';
 f.innerHTML='<div class="cta"><div class="wrap"><div class="marked2"><span class="check"></span><div><h2>Talk to our team</h2><p>We work with the armed forces, central armed police forces, state police, defence PSUs and authorised integrators.</p></div></div><a class="brief">Request a briefing '+i('arrow-right')+'</a></div></div>'
 +'<div class="wrap main"><div class="brand2"><img src="assets/raj-logo.png" alt="RAJ Defence & Aerospace"><p class="motto"><span>Hydrogen-powered unmanned systems.</span><span>Built in India.</span></p><p class="group">A Raj Group company, Pune</p></div>'
 +'<nav class="systems"><h3>Systems</h3><ul>'+link('RAJAS RJS-H1',false,'demo')+link('RAJAS Heavy-Lift',true)+link('Hydrogen Loitering Munition')+link('Hydrogen ISR Drone')+link('Maritime UAV')+link('Underwater Vehicle')+link('Interceptor Drone',true)+'</ul></nav>'
 +'<nav class="company"><h3>Company</h3><ul>'+link('About us')+link('Quality &amp; compliance')+link('Contact')+'</ul></nav>'
 +'<div class="contact2"><h3>Contact</h3><div class="mail"><span>info@rajda.in</span><span class="copy">'+i('copy')+'Copy</span></div><p class="place">'+i('map-pin')+'Pune, Maharashtra, India</p></div></div>'
 +'<div class="wrap"><p class="supply">'+i('shield-check')+'We supply governments and authorised entities, under Indian licensing and end-user rules.</p>'
 +'<div class="base"><p>&copy; 2026 Raj Defence &amp; Aerospace Pvt. Ltd. All rights reserved.</p><div class="legal"><span>Privacy Policy</span><span>Terms of Use</span></div><span class="top">Back to top '+i('arrow-up')+'</span></div></div>';
 lucide.createIcons();
 document.querySelector('#masthead').style.display='none';
 return document.fonts.ready.then(()=>true);
})()`;

for (const [name, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'phone' });
  await send('Page.navigate', { url: site + '?footer=' + name });
  await sleep(3500);
  await run(change); await sleep(900);
  const box = await run(`(()=>{const r=document.querySelector('footer').getBoundingClientRect(),W=document.documentElement.clientWidth;return {y:Math.floor(r.top+scrollY),h:Math.ceil(r.height),overflow:document.documentElement.scrollWidth-W,
    outside:[...document.querySelectorAll('footer *')].filter(e=>e.getBoundingClientRect().right>W+1).length}})()`);
  console.log(name, JSON.stringify(box));
  writeFileSync(here + name + '.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: box.y, width, height: box.h, scale: 1 } })).data, 'base64'));
}
ws.close(); chrome.kill();
