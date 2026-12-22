import { spawn, execFileSync as x } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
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
let up = false;
for (let i = 0; i < 45 && !up; i++) { up = await fetch('http://localhost:4444/status').then(() => true, () => false); if (!up) await wait(2000); }
console.log('safaridriver nghe cổng:', up);
if (!up) try { console.log(x('sh', ['-c', 'ps aux | grep -i safaridriver | grep -v grep; lsof -nP -iTCP:4444; true']).toString()); } catch {}
let s, S = '';
if (up) for (let i = 0; i < 3 && !s; i++) { try { s = (await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': dev.udid } } })).sessionId; S = '/session/' + s; } catch (e) { console.log(String(e), String(e.cause)); await wait(8000); } }
// Dự phòng: proxy cùng máy chèn một đoạn nhận lệnh vào trang, Safari thật trong máy ảo tự chạy lệnh.
const queue = [], waiting = new Map(); let seq = 0, ticket = null;
const give = () => { if (ticket && queue.length) { ticket.end(JSON.stringify(queue.shift())); ticket = null; } };
const agent = "(async()=>{for(;;){try{const r=await fetch('/__next');const c=await r.json();if(!c)continue;let v;try{v=await new Promise((ok,no)=>{try{const f=new Function(c.code);if(c.async)f.call(null,...c.args,ok);else ok(f.apply(null,c.args))}catch(e){no(e)}})}catch(e){v={__err:String(e)}}await fetch('/__done?id='+c.id,{method:'POST',body:JSON.stringify(v===undefined?null:v)})}catch(e){await new Promise(z=>setTimeout(z,300))}}})()";
const proxy = http.createServer((q, a) => {
  if (q.url === '/__next') { ticket = a; q.on('close', () => { if (ticket === a) ticket = null; }); setTimeout(() => { if (ticket === a) { ticket = null; a.end('null'); } }, 10000); return give(); }
  if (q.url.startsWith('/__done')) { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { waiting.get(q.url.split('id=')[1])?.(JSON.parse(b)); a.end('1'); }); return; }
  if (q.url === '/__t.js') { a.setHeader('Content-Type', 'text/javascript'); return a.end(agent); }
  const h = { ...q.headers, host: '127.0.0.1:7731', 'accept-encoding': 'identity' };
  if (h.origin) h.origin = 'http://127.0.0.1:7731'; if (h.referer) h.referer = h.referer.replace(':7732', ':7731');
  q.pipe(http.request({ port: 7731, host: '127.0.0.1', method: q.method, path: q.url, headers: h }, (r) => {
    const hs = { ...r.headers };
    if (!/text\/html/.test(hs['content-type'] || '')) { a.writeHead(r.statusCode, hs); return r.pipe(a); }
    delete hs['content-length']; delete hs['content-security-policy']; let b = '';
    r.setEncoding('utf8'); r.on('data', (d) => { b += d; }).on('end', () => { a.writeHead(r.statusCode, hs); a.end(b.replace('</body>', '<script src="/__t.js"></script></body>')); });
  }).on('error', () => a.destroy()));
}).listen(7732, '127.0.0.1');
const viaPage = (code, args, async = false) => new Promise((ok, no) => { const id = String(++seq); const t = setTimeout(() => no(new Error('trang không trả lời: ' + code.slice(0, 80))), 40000); waiting.set(id, (v) => { clearTimeout(t); v?.__err ? no(new Error(v.__err)) : ok(v); }); queue.push({ id, code, args, async }); give(); });
const js = (code, ...args) => (s ? wd('POST', S + '/execute/sync', { script: code, args }) : viaPage(code, args));
const jsAsync = (code) => (s ? wd('POST', S + '/execute/async', { script: code, args: [] }) : viaPage(code, [], true));
const shot = async (n) => { if (s) fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(await wd('GET', S + '/screenshot'), 'base64')); x('xcrun', ['simctl', 'io', dev.udid, 'screenshot', path.join(out, n + '-may.png')], { stdio: 'ignore' }); };
// Bấm thật bằng ngón tay ảo; nếu trang không nhận được cú chạm nào thì ghi lại và bấm bằng click().
const click = async (sel) => {
  if (!s) return js('document.querySelector(arguments[0]).click()', sel);
  await js("window.__c=[];if(!window.__l){window.__l=1;for(const t of ['touchstart','touchend','touchcancel','pointerdown','pointercancel','click'])addEventListener(t,e=>__c.push(t+'@'+(e.target.closest?.('button')?.id||e.target.tagName)+' '+Math.round(e.clientX||0)+','+Math.round(e.clientY||0)),true)}");
  const box = await js("const r=document.querySelector(arguments[0]).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)", sel);
  let how = 'element click';
  try { const e = Object.values(await wd('POST', S + '/element', { using: 'css selector', value: sel }))[0]; await wd('POST', S + '/element/' + e + '/click', {}); } catch (e) { how += ' lỗi ' + String(e).slice(0, 160); }
  for (let i = 0; i < 12 && !(await js('return window.__c')).some((g) => g.startsWith('click')); i++) await wait(500);
  let got = await js('return window.__c');
  if (!got.some((g) => g.startsWith('click'))) {
    how += ' -> chạm bằng actions';
    try { await wd('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'f', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: box[0] + (box[2] >> 1), y: box[1] + (box[3] >> 1) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 80 }, { type: 'pointerUp', button: 0 }] }] }); } catch (e) { how += ' lỗi ' + String(e).slice(0, 160); }
    for (let i = 0; i < 12 && !(await js('return window.__c')).some((g) => g.startsWith('click')); i++) await wait(500);
    got = await js('return window.__c');
  }
  if (!got.some((g) => g.startsWith('click'))) { how += ' -> click() trong trang'; await js('document.querySelector(arguments[0]).click()', sel); }
  console.log('BẤM', sel, JSON.stringify(box), how, JSON.stringify(got));
};
console.log('CÁCH ĐIỀU KHIỂN', s ? 'safaridriver, bấm thật' : 'đoạn mã trong trang, bấm bằng click()');
const seen = (id) => js("const e=document.getElementById(arguments[0]),r=e.getBoundingClientRect();const f=y=>{const t=document.elementFromPoint(r.x+r.width/2,y);return !!t&&(t===e||e.contains(t)||t.contains(e)&&t.classList.contains('cr-dock'))};return r.height>0&&f(r.top+3)&&f(r.bottom-3)", id);
http.createServer((q, a) => { a.setHeader('Content-Type', 'text/html'); a.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><button id="doi-chung" style="position:fixed;left:33px;top:565px;width:327px;height:54px">Đối chứng</button>'); }).listen(7733, '127.0.0.1');
try {
  if (s) { await wd('POST', S + '/url', { url: 'http://127.0.0.1:7733/' }); await wait(3000); console.log('TRANG TRẮNG ĐỐI CHỨNG'); await click('#doi-chung'); await click('#doi-chung'); }
  if (s) { await wd('POST', S + '/url', { url }); await wait(4000); }
  else { for (let i = 0; i < 4; i++) { try { x('xcrun', ['simctl', 'openurl', dev.udid, url.replace(':7731', ':7732')]); break; } catch (e) { console.log(String(e).slice(0, 200)); await wait(10000); } } await wait(8000); }
  await js("window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))");
  console.log(await js('return navigator.userAgent+" | "+innerWidth+"x"+innerHeight+" dpr"+devicePixelRatio'));
  await shot('1-tao-video');
  say('nút Tạo video thấy được', await seen('cr-create'));
  say('phông thương hiệu', await js("return document.fonts.check('16px \"Be Vietnam Pro\"')&&document.fonts.check('700 16px \"Bricolage Grotesque\"')"));
  await js("document.getElementById('cr-idea').value='Trời còn tối, thuyền cập bờ.';scrollTo(0,0)");
  await click('#cr-create'); await wait(6000);
  console.log('TRẠNG THÁI', JSON.stringify(await js("const q=i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.top,r.bottom].map(Math.round)};return {chu:document.getElementById('cr-status').textContent,loi:document.getElementById('cr-status').dataset.error,mode:document.querySelector('[name=mode]:checked').value,khoa:document.getElementById('cr-create').matches(':disabled'),status:q('cr-status'),nut:q('cr-create'),tab:q('tabbar'),cao:innerHeight,vv:Math.round(visualViewport.height),y:scrollY,e:window.__e}")));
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
  if (s) await wd('POST', S + '/timeouts', { script: 20000 });
  const v = await jsAsync("const d=arguments[0],p=player;p.muted=true;p.playsInline=true;Promise.resolve(p.play()).then(()=>setTimeout(()=>d([p.currentTime,p.videoWidth,p.videoHeight,p.error&&p.error.code]),2000),e=>d([0,String(e)]))");
  say('video phát trên Safari', v[0] > 0.5, JSON.stringify(v)); await shot('5-duyet');
  await js('setTimeout(()=>history.back(),50)'); await wait(800);
  say('nút lùi về Thư viện', await js('return document.body.dataset.screen') === 'library');
  await js("applyTheme('dark');goTo('create')"); await wait(800); await shot('6-nen-toi');
  const e = await js('return window.__e'); say('không lỗi JavaScript', e.length === 0, JSON.stringify(e));
} catch (e) { bad++; console.log('DỪNG', String(e)); await shot('loi').catch(() => {}); }
if (s) await wd('DELETE', S).catch(() => {}); drv.kill(); studio.kill();
console.log('SỐ MỤC HỎNG', bad); process.exit(bad ? 1 : 0);
