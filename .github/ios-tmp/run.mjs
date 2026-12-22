import { spawn, execFileSync as x } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = path.resolve('out-ios'); fs.mkdirSync(out, { recursive: true });
const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'ios-'));
x('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=440:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(proj, 'mau.mp4')]);
const studio = spawn('node', ['bin/reels-studio.mjs', 'studio', '--project', proj, '--port', '7731']);
let log = ''; studio.stdout.on('data', (d) => { log += d; }); studio.stderr.on('data', (d) => { log += d; });
for (let i = 0; i < 60 && !/"url":"/.test(log); i++) await wait(500);
const url = log.match(/"url":"([^"]+)"/)[1];
const list = JSON.parse(x('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
const all = Object.entries(list).filter(([k]) => k.includes('iOS')).flatMap(([k, v]) => v.map((d) => ({ ...d, os: k.split('.').pop() }))).filter((d) => /^iPhone/.test(d.name));
const dev = all.filter((d) => /iPhone 1[67]( Pro)?$/.test(d.name)).pop() || all.pop();
console.log('MÁY ẢO', dev.name, dev.os);
x('xcrun', ['simctl', 'boot', dev.udid]); x('xcrun', ['simctl', 'bootstatus', dev.udid, '-b'], { stdio: 'ignore' });
const drv = spawn('safaridriver', ['-p', '4444'], { stdio: 'inherit' }); drv.on('exit', (c) => console.log('safaridriver thoát', c)); await wait(4000);
const wd = async (m, p, b) => { const r = await fetch('http://localhost:4444' + p, { method: m, body: b && JSON.stringify(b) }); const j = await r.json(); if (!r.ok) throw new Error(p + ' ' + JSON.stringify(j).slice(0, 300)); return j.value; };
let bad = 0; const say = (n, ok, more = '') => { if (!ok) bad++; console.log((ok ? 'ĐẠT ' : 'HỎNG ') + n + ' ' + more); };
let s;
for (let i = 0; i < 4 && !s; i++) { try { s = (await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': dev.udid } } })).sessionId; } catch (e) { console.log(String(e), String(e.cause)); await wait(8000); } }
const S = '/session/' + s;
const js = (code, ...args) => wd('POST', S + '/execute/sync', { script: code, args });
const shot = async (n) => { fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(await wd('GET', S + '/screenshot'), 'base64')); x('xcrun', ['simctl', 'io', dev.udid, 'screenshot', path.join(out, n + '-may.png')], { stdio: 'ignore' }); };
const click = async (sel) => { const e = Object.values(await wd('POST', S + '/element', { using: 'css selector', value: sel }))[0]; await wd('POST', S + '/element/' + e + '/click', {}); };
const seen = (id) => js("const e=document.getElementById(arguments[0]),r=e.getBoundingClientRect();const f=y=>{const t=document.elementFromPoint(r.x+r.width/2,y);return !!t&&(t===e||e.contains(t)||t.contains(e)&&t.classList.contains('cr-dock'))};return r.height>0&&f(r.top+3)&&f(r.bottom-3)", id);
try {
  await wd('POST', S + '/url', { url }); await wait(4000);
  await js("window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))");
  console.log(await js('return navigator.userAgent+" | "+innerWidth+"x"+innerHeight+" dpr"+devicePixelRatio'));
  await shot('1-tao-video');
  say('nút Tạo video thấy được', await seen('cr-create'));
  say('phông thương hiệu', await js("return document.fonts.check('16px \"Be Vietnam Pro\"')&&document.fonts.check('700 16px \"Bricolage Grotesque\"')"));
  await js("document.getElementById('cr-idea').value='Trời còn tối, thuyền cập bờ.';scrollTo(0,0)");
  await click('#cr-create'); await wait(6000);
  say('báo lỗi thiếu VieNeu thấy được', await seen('cr-status') && await js("return document.getElementById('cr-status').dataset.error==='true'"), await js("return document.getElementById('cr-status').textContent"));
  await shot('2-bao-loi');
  await click('#btn-mobile-nav'); await wait(800); await shot('3-ngan-them');
  say('ngăn Thêm mở', await js("return document.getElementById('sidebar').classList.contains('mobile-open')&&document.querySelector('.main-col').inert"));
  await click('#btn-sheet-close'); await wait(600);
  say('ngăn Thêm đóng', await js("return !document.getElementById('sidebar').classList.contains('mobile-open')"));
  for (const id of await js('return Object.keys(SCREEN_TITLES)')) {
    await js('goTo(arguments[0])', id); await wait(350);
    const r = await js('return [document.documentElement.scrollWidth,innerWidth,document.querySelectorAll(".screen:not([hidden])").length]');
    say('màn ' + id, r[0] <= r[1] && r[2] === 1, r.join('/'));
  }
  await click('.tab-btn[data-nav="library"]'); await wait(800); await shot('4-thu-vien');
  await click('.tab-btn[data-nav="review"]'); await wait(2500);
  await wd('POST', S + '/timeouts', { script: 20000 });
  const v = await wd('POST', S + '/execute/async', { script: "const d=arguments[0],p=player;p.muted=true;p.playsInline=true;Promise.resolve(p.play()).then(()=>setTimeout(()=>d([p.currentTime,p.videoWidth,p.videoHeight,p.error&&p.error.code]),2000),e=>d([0,String(e)]))", args: [] });
  say('video phát trên Safari', v[0] > 0.5, JSON.stringify(v)); await shot('5-duyet');
  await wd('POST', S + '/back', {}); await wait(800);
  say('nút lùi về Thư viện', await js('return document.body.dataset.screen') === 'library');
  await js("applyTheme('dark');goTo('create')"); await wait(800); await shot('6-nen-toi');
  const e = await js('return window.__e'); say('không lỗi JavaScript', e.length === 0, JSON.stringify(e));
} catch (e) { bad++; console.log('DỪNG', String(e)); await shot('loi').catch(() => {}); }
await wd('DELETE', S).catch(() => {}); drv.kill(); studio.kill();
console.log('SỐ MỤC HỎNG', bad); process.exit(bad ? 1 : 0);
