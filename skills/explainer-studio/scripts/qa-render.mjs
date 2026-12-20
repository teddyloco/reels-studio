// MIT License — Explainer Studio Render QA Check (FFprobe + Volumedetect + Decode)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function argVal(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const videoArg = process.argv[2];
if (!videoArg || videoArg.startsWith('-')) {
  console.error('Usage: node qa-render.mjs <video.mp4> [--width 1920] [--height 1080] [--fps 30]');
  process.exit(1);
}

const videoPath = path.resolve(videoArg);
if (!fs.existsSync(videoPath)) {
  console.error(`Missing video file: ${videoPath}`);
  process.exit(1);
}

const expectedW = Number(argVal('--width', '1920'));
const expectedH = Number(argVal('--height', '1080'));
const expectedFps = Number(argVal('--fps', '30'));

const probe = spawnSync(
  'ffprobe',
  [
    '-v',
    'error',
    '-show_entries',
    'format=duration,size,bit_rate:stream=index,codec_name,width,height,r_frame_rate,sample_rate,channels',
    '-of',
    'json',
    videoPath,
  ],
  { encoding: 'utf8' }
);
if (probe.status !== 0) {
  console.error(probe.stderr || 'ffprobe failed');
  process.exit(1);
}

const info = JSON.parse(probe.stdout);
const vStream = (info.streams || []).find((s) => s.width && s.height);
const aStream = (info.streams || []).find((s) => s.sample_rate);
if (!vStream) {
  console.error('No video stream found.');
  process.exit(1);
}

const [num, den] = String(vStream.r_frame_rate || '0/1').split('/').map(Number);
const actualFps = den ? num / den : num;
if (vStream.width !== expectedW || vStream.height !== expectedH) {
  console.error(`Dimension mismatch: got ${vStream.width}x${vStream.height}, expected ${expectedW}x${expectedH}`);
  process.exit(1);
}
if (Math.abs(actualFps - expectedFps) > 0.1) {
  console.error(`FPS mismatch: got ${vStream.r_frame_rate}, expected ${expectedFps}`);
  process.exit(1);
}

const decode = spawnSync('ffmpeg', ['-v', 'error', '-i', videoPath, '-f', 'null', '-'], { encoding: 'utf8' });
if (decode.status !== 0) {
  console.error(decode.stderr || 'Full decode failed');
  process.exit(1);
}

const vol = spawnSync('ffmpeg', ['-hide_banner', '-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'], {
  encoding: 'utf8',
});
const volText = `${vol.stdout || ''}\n${vol.stderr || ''}`;
const meanMatch = volText.match(/mean_volume:\s*([-0-9.]+)\s*dB/);
const maxMatch = volText.match(/max_volume:\s*([-0-9.]+)\s*dB/);

const report = {
  path: videoPath,
  durationSec: Number(Number(info.format.duration || 0).toFixed(3)),
  sizeBytes: Number(info.format.size || 0),
  videoCodec: vStream.codec_name,
  width: vStream.width,
  height: vStream.height,
  fps: vStream.r_frame_rate,
  audioCodec: aStream ? aStream.codec_name : null,
  audioSampleRate: aStream ? Number(aStream.sample_rate) : null,
  audioChannels: aStream ? Number(aStream.channels) : null,
  meanVolumeDb: meanMatch ? Number(meanMatch[1]) : null,
  maxVolumeDb: maxMatch ? Number(maxMatch[1]) : null,
  decode: 'PASS',
};

console.log(JSON.stringify(report, null, 2));
