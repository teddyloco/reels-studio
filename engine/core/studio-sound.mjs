import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureContainedNonSymlink } from './paths.mjs';
import { ERROR_CODES } from './errors.mjs';

const run = promisify(execFile);
const types = new Map(Object.entries({
  '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.wasm':'application/wasm', '.svg':'image/svg+xml', '.png':'image/png',
  '.webp':'image/webp', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.ico':'image/x-icon', '.gif':'image/gif',
  '.wav':'audio/wav', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.flac':'audio/flac', '.mp4':'video/mp4',
  '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf', '.otf':'font/otf', '.webmanifest':'application/manifest+json',
  '.bin':'application/octet-stream', '.txt':'text/plain'
}));
function fail(send, res, status, message) {
  const code = status === 404 ? ERROR_CODES.SOURCE_INVALID : status >= 500 ? ERROR_CODES.RENDER_FAILED : ERROR_CODES.INPUT_INVALID;
  return send(res, status, { ok:false, error:{ code, message } });
}

const WALZER_GUIDE = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chưa bật Walzer</title>
<style>body{font:15px/1.55 system-ui,sans-serif;margin:0;padding:20px;background:#fff;color:#111827}h3{margin:0 0 8px}li{margin:6px 0}code{background:#f3f4f6;border-radius:4px;padding:1px 5px;word-break:break-all}</style></head><body>
<h3>Chưa bật trình soạn nhạc Walzer</h3>
<p>Phần này là tuỳ chọn. Muốn soạn nhạc ngay trong Studio:</p>
<ol>
<li>Chuẩn bị bản web Walzer có nút <strong>WAV</strong> gửi về Studio (thư mục chứa tệp <code>index.html</code>).</li>
<li>Đặt biến môi trường <code>REELS_WALZER_DIR</code> trỏ tới thư mục đó.</li>
<li>Tắt rồi mở lại Studio.</li>
</ol>
</body></html>`;

function walzerRoot() {
  try {
    const root = fs.realpathSync(process.env.REELS_WALZER_DIR);
    return fs.statSync(path.join(root, 'index.html')).isFile() ? root : null;
  } catch {
    return null;
  }
}

export function serveWalzer(res, pathname, send) {
  // Trang khung của màn Âm thanh: chưa cấu hình thì hiện hướng dẫn thay vì JSON lỗi.
  if (pathname === '/walzer/' && !walzerRoot()) {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'SAMEORIGIN', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"
    });
    return res.end(WALZER_GUIDE);
  }
  try {
    const root = fs.realpathSync(process.env.REELS_WALZER_DIR);
    const name = decodeURIComponent(pathname.slice('/walzer/'.length)) || 'index.html';
    const type = types.get(path.extname(name).toLowerCase());
    if (!type || name.includes('\\') || name.split('/').some(part => !part || part.startsWith('.'))) throw new Error();
    const file = ensureContainedNonSymlink(name, root);
    if (!fs.statSync(file).isFile()) throw new Error();
    res.writeHead(200, {
      'Content-Type': type, 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'SAMEORIGIN',
      'Content-Security-Policy': `default-src 'self'; base-uri 'self'; object-src 'none'; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${type.startsWith('text/html') ? "'unsafe-eval' " : ''}blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; frame-ancestors 'self'`
    });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    return fail(send, res, 404, 'Walzer asset not found');
  }
}

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
async function upload(req, file, limit, mix) {
  check(Number(req.headers['content-length'] || 0) <= limit, 'Upload too large', 413);
  const out = await fs.promises.open(file, 'wx', 0o600);
  let bytes = 0;
  const header = Buffer.alloc(12);
  try {
    for await (const chunk of req.iterator({ destroyOnReturn:false })) {
      if (bytes < 12) chunk.copy(header, bytes, 0, 12 - bytes);
      bytes += chunk.length;
      check(bytes <= limit, 'Upload too large', 413);
      await out.writeFile(chunk);
    }
    check(bytes > 12 && (mix ? header.toString('latin1',0,4) === 'RIFF' && header.toString('latin1',8) === 'WAVE' : header.toString('latin1',4,8) === 'ftyp'), 'Invalid media header');
  } finally { await out.close(); }
}

const input = (file, format) => ['-protocol_whitelist','file','-f',format,'-i',file];
async function probe(file, format) {
  const { stdout } = await run('ffprobe', ['-v','error','-show_entries','stream=codec_type,duration:stream_disposition=attached_pic:format=duration','-of','json',...input(file,format)], { timeout:15000, killSignal:'SIGKILL', maxBuffer:262144 });
  const { streams, format:meta } = JSON.parse(stdout);
  const stream = streams.find(s => format === 'wav' ? s.codec_type === 'audio' : s.codec_type === 'video' && !s.disposition?.attached_pic);
  const duration = Number(stream?.duration ?? meta?.duration);
  check(stream && Number.isFinite(duration) && duration > 0 && duration <= 600, 'Expected playable media up to 600 seconds');
  return { duration, audio:streams.some(s => s.codec_type === 'audio') };
}

export async function mixAudio(root, params, wav, output, { nested = false, exec = run } = {}) {
  const video = params.get('video');
  const mode = params.get('mode');
  const gain = Number(params.get('gain') ?? '1');
  const at = Number(params.get('at') ?? '0');
  check(video && !(nested ? /[\x00-\x1f]/ : /[\\/\x00-\x1f]/).test(video) && !video.includes('..') && /\.(mp4|mov|webm)$/i.test(video), 'Invalid video name');
  check(['music','fx'].includes(mode) && gain >= 0 && gain <= 1 && at >= 0 && (mode === 'fx' || at === 0), 'Invalid mode, gain or offset');
  const source = ensureContainedNonSymlink(video, root);
  check(fs.lstatSync(source, { throwIfNoEntry:false })?.isFile(), 'Video not found', 404);
  const format = /\.webm$/i.test(video) ? 'matroska' : 'mov';
  const { duration, audio } = await probe(source, format);
  check(at < duration, 'Offset outside video');
  await probe(wav, 'wav');
  const base = audio ? '[0:a:0]aresample=48000,apad' : 'anullsrc=r=48000:cl=stereo';
  const graph = `${base},atrim=duration=${duration}[base];[1:a:0]aresample=48000,volume=${gain},adelay=${Math.round(at*1000)}:all=1[layer];[base][layer]amix=inputs=2:duration=first:normalize=0[mix]`;
  await exec('ffmpeg', ['-nostdin','-v','error','-n',...input(source,format),
    ...(mode === 'music' ? ['-stream_loop','-1'] : []), ...input(wav,'wav'),
    '-filter_complex',graph,'-map','0:V:0','-map','[mix]','-t',String(duration),
    '-c:v',format === 'mov' ? 'copy' : 'libx264','-c:a','aac','-b:a','192k','-movflags','+faststart',output],
    { timeout:120000, killSignal:'SIGKILL', maxBuffer:262144 });
}

export async function handleSound(req, res, url, root, send) {
  const mix = url.pathname === '/api/sound/mix';
  let dir;
  try {
    const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    check(type === (mix ? 'audio/wav' : 'video/mp4'), 'Wrong media type', 415);
    dir = await fs.promises.mkdtemp(path.join(root,'.sound-'));
    const output = path.join(dir,'output.mp4');
    const body = mix ? path.join(dir,'input.wav') : output;
    await upload(req, body, (mix ? 64 : 512)*1024*1024, mix);
    if (mix) await mixAudio(root, url.searchParams, body, output);
    else await probe(output,'mov');
    const file = `${mix ? 'mix' : 'import'}-${randomUUID()}.mp4`;
    await fs.promises.link(output, ensureContainedNonSymlink(file,root));
    return send(res,200,{ ok:true, file });
  } catch (err) {
    if (err.status) return fail(send,res,err.status,err.message);
    if (err.killed) return fail(send,res,504,'Media processing timed out');
    if (err.code === 'ENOENT') return fail(send,res,500,'Media tool or file unavailable');
    return fail(send,res,400,'Cannot process media');
  } finally {
    if (dir) await fs.promises.rm(dir,{ recursive:true, force:true });
  }
}
