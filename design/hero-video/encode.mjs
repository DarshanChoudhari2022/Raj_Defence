// Re-encodes design/hero-video/source.mp4 into small, silent web versions with Chrome's own H.264 encoder.
// Usage: node encode.mjs <site url> <chrome profile dir>      (the dev server must be running; takes about a minute)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [site = 'http://localhost:5180/', profile] = process.argv.slice(2);
const assets = fileURLToPath(new URL('../../assets/', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--remote-debugging-port=9348', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); target = await fetch('http://127.0.0.1:9348/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
await send('Page.navigate', { url: site }); await sleep(2500);

// phone: the centre 9:16 slice (the part a phone shows anyway); desktop: the full frame
const variants = [
  { name: 'hero-phone', crop: [437, 0, 406, 720], size: [406, 720], bitrate: 900000 },
  { name: 'hero-wide', crop: [0, 0, 1280, 720], size: [960, 540], bitrate: 1500000 }
];
const watcher = setInterval(() => run('String(window.progress)').then(p => console.error('progress', p)).catch(() => {}), 3000);
for (const v of variants.filter(v => !process.argv[4] || v.name === process.argv[4])) {
  const out = await run(`(async()=>{
   const types=['video/mp4;codecs=avc1.4D401F','video/mp4;codecs=avc1.42E01F','video/mp4;codecs=avc1','video/mp4'];
   const type=types.find(t=>MediaRecorder.isTypeSupported(t));if(!type)throw new Error('no H.264 recorder');
   const video=document.createElement('video');video.muted=true;video.preload='auto';video.src='/design/hero-video/source.mp4';
   await new Promise((res,rej)=>{video.oncanplaythrough=res;video.onerror=()=>rej(new Error(video.error?.message))});
   const [sx,sy,sw,sh]=${JSON.stringify(v.crop)},[w,h]=${JSON.stringify(v.size)};
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const g=canvas.getContext('2d',{alpha:false});
   const draw=()=>g.drawImage(video,sx,sy,sw,sh,0,0,w,h);
   const seek=t=>new Promise(r=>{video.onseeked=r;video.currentTime=t});
   await seek(4);draw();const poster=canvas.toDataURL('image/webp',.72);
   await seek(0);draw();
   const stream=canvas.captureStream(30),chunks=[];
   const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:${v.bitrate}});
   recorder.ondataavailable=e=>e.data.size&&chunks.push(e.data);
   const stopped=new Promise(r=>recorder.onstop=r);
   let frames=0;const tick=()=>{draw();frames++;if(!video.ended)video.requestVideoFrameCallback(tick)};
   video.requestVideoFrameCallback(tick);
   recorder.start(1000);await video.play();
   await new Promise((res,rej)=>{const began=Date.now();const watch=setInterval(()=>{window.progress=[+video.currentTime.toFixed(1),frames,video.readyState,video.paused,chunks.length];if(video.ended||video.currentTime>video.duration-.45){clearInterval(watch);res()}else if(Date.now()-began>60000){clearInterval(watch);rej(new Error('stalled '+window.progress))}else if(video.paused)video.play()},150);window.progress="started"});
   window.progress='stopping '+recorder.state+' '+video.ended;if(recorder.state!=='inactive')recorder.stop();await stopped;window.progress='stopped '+chunks.reduce((n,c)=>n+c.size,0);
   const blob=new Blob(chunks,{type:'video/mp4'});
   const data=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob)});
   window.progress='read '+data.length;
   // read the result back to confirm it plays
   const check=document.createElement('video');check.muted=true;check.src=URL.createObjectURL(blob);
   await new Promise((res,rej)=>{check.onloadedmetadata=res;check.onerror=()=>rej(new Error('encoded file does not play'));setTimeout(()=>rej(new Error('no metadata')),8000)});window.progress='verified';
   if(!isFinite(check.duration)){check.currentTime=1e6;await new Promise(r=>{check.ondurationchange=check.onseeked=r;setTimeout(r,4000)})}
   return {type,frames,size:blob.size,duration:+check.duration.toFixed(2),w:check.videoWidth,h:check.videoHeight,data,poster}})()`);
  writeFileSync(assets + v.name + '.mp4', Buffer.from(out.data.slice(out.data.indexOf('base64,') + 7), 'base64'));
  writeFileSync(assets + v.name + '.webp', Buffer.from(out.poster.slice(out.poster.indexOf('base64,') + 7), 'base64'));
  delete out.data; out.posterKB = Math.round(out.poster.length * .75 / 1024); delete out.poster;
  console.log(v.name, JSON.stringify(out));
}
clearInterval(watcher); ws.close(); chrome.kill();
