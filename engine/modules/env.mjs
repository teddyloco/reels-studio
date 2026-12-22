// Reels Studio v2.0 — Environment Module: doctor, setup, keys, plugins

import fs from 'node:fs';
import path from 'node:path';
import { getKeysPath, loadConfig, loadKeys, saveConfig, saveKeys } from '../core/config.mjs';
import { ReelsStudioError, ERROR_CODES } from '../core/errors.mjs';
import { runCmd, whichBin } from '../core/exec.mjs';
import { ZERO_PAYWALL } from '../core/kernel.mjs';
import { validateSshHost, withSafeTempDir } from '../core/paths.mjs';
import { detectLocalMlRuntimes } from '../core/python-runtime.mjs';

export function compareNodeSemver(versionStr, [minMaj, minMin = 0, minPatch = 0]) {
  const parts = String(versionStr || '').replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const [maj = 0, min = 0, pat = 0] = parts;
  if (maj !== minMaj) return maj - minMaj;
  if (min !== minMin) return min - minMin;
  return pat - minPatch;
}

const KEY_NAME_RE = /^[A-Z][A-Z0-9_]{1,63}$/;

const CHROME_MAC_PATHS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
];

function detectOsKey(platform = process.platform) {
  if (platform === 'darwin') return 'macos';
  if (platform === 'win32') return 'windows';
  return 'linux';
}

export function detectTools() {
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0], 10);
  const mlRuntimes = detectLocalMlRuntimes();
  const tools = {
    node: { available: nodeMajor >= 20, version: process.versions.node, path: process.execPath },
    ffmpeg: probeBin(['ffmpeg']),
    ffprobe: probeBin(['ffprobe']),
    python3: probeBin(['python3', 'python']),
    'yt-dlp': probeBin(['yt-dlp']),
    'whisper-cli': probeBin(['whisper-cli', 'whisper']),
    'edge-tts': probeBin(['edge-tts']),
    say: probeBin(['say']),
    'espeak-ng': probeBin(['espeak-ng', 'espeak']),
    chrome: probeBin(
      [process.env.REELS_STUDIO_CHROME_BIN, 'google-chrome', 'chromium', 'chromium-browser', 'chrome'].filter(Boolean),
      CHROME_MAC_PATHS,
    ),
    ssh: probeBin(['ssh']),
    ...mlRuntimes,
  };
  return tools;
}

export function buildDoctorChecks(tools, platform = process.platform) {
  const osKey = detectOsKey(platform);
  const whisperInstalled = Boolean(
    tools['faster-whisper']?.available ||
    tools['whisper-cli']?.available ||
    tools['parakeet-mlx']?.available,
  );
  const whisperPath =
    tools['faster-whisper']?.path ||
    tools['whisper-cli']?.path ||
    tools['parakeet-mlx']?.path ||
    null;

  const rawChecks = [
    {
      id: 'node',
      name: 'Node.js (>= 20)',
      required: true,
      installed: Boolean(tools.node?.available),
      version: tools.node?.version ? `v${tools.node.version}` : null,
      path: tools.node?.path || null,
      purpose_vi: 'Chạy toàn bộ nhân Reels Studio v4.3.0, 126 lệnh CLI, 110 công cụ MCP và cơ sở dữ liệu reels.db.',
      estimated_size_vi: '~40 MB (miễn phí 100%)',
      install_commands: {
        macos: 'brew install node',
        windows: 'winget install OpenJS.NodeJS.LTS',
        linux: 'sudo apt-get update && sudo apt-get install -y nodejs npm',
      },
    },
    {
      id: 'ffmpeg',
      name: 'FFmpeg',
      required: true,
      installed: Boolean(tools.ffmpeg?.available),
      version: null,
      path: tools.ffmpeg?.path || null,
      purpose_vi: 'Cắt ghép video, loại khoảng lặng, chuẩn hóa âm thanh 48kHz 0 rè (-14 LUFS) và xuất MP4.',
      estimated_size_vi: '~80 MB (miễn phí 100%)',
      install_commands: {
        macos: 'brew install ffmpeg',
        windows: 'winget install Gyan.FFmpeg',
        linux: 'sudo apt-get update && sudo apt-get install -y ffmpeg',
      },
    },
    {
      id: 'ffprobe',
      name: 'FFprobe (đi kèm FFmpeg)',
      required: true,
      installed: Boolean(tools.ffprobe?.available),
      version: null,
      path: tools.ffprobe?.path || null,
      purpose_vi: 'Đọc độ dài, độ phân giải, FPS và luồng âm thanh/phụ đề của video trước khi xử lý.',
      estimated_size_vi: 'Đi kèm gói FFmpeg (miễn phí 100%)',
      install_commands: {
        macos: 'brew install ffmpeg',
        windows: 'winget install Gyan.FFmpeg',
        linux: 'sudo apt-get update && sudo apt-get install -y ffmpeg',
      },
    },
    {
      id: 'python3',
      name: 'Python 3',
      required: false,
      installed: Boolean(tools.python3?.available),
      version: null,
      path: tools.python3?.path || null,
      purpose_vi: 'Chạy các mô-đun AI cục bộ: nhận dạng giọng nói Whisper, đọc tiếng Việt VieNeu-TTS, tách nền và render motion.',
      estimated_size_vi: '~60 MB (miễn phí 100%)',
      install_commands: {
        macos: 'brew install python',
        windows: 'winget install Python.Python.3.12',
        linux: 'sudo apt-get update && sudo apt-get install -y python3 python3-venv python3-pip',
      },
    },
    {
      id: 'whisper',
      name: 'Whisper / ASR cục bộ',
      required: false,
      installed: whisperInstalled,
      version: null,
      path: whisperPath,
      purpose_vi: 'Chuyển giọng nói trong video thành phụ đề tiếng Việt/Anh có mốc từng từ để tạo phụ đề karaoke tự động.',
      estimated_size_vi: '~150 MB thư viện + model gọn (miễn phí 100%)',
      install_commands: {
        macos: 'python3 -m venv ~/.reels-studio/venv && ~/.reels-studio/venv/bin/pip install -U faster-whisper',
        windows: 'python -m venv %USERPROFILE%\\.reels-studio\\venv && %USERPROFILE%\\.reels-studio\\venv\\Scripts\\pip install -U faster-whisper',
        linux: 'python3 -m venv ~/.reels-studio/venv && ~/.reels-studio/venv/bin/pip install -U faster-whisper',
      },
    },
    {
      id: 'vieneu',
      name: 'VieNeu-TTS v3 Turbo (48kHz)',
      required: false,
      installed: Boolean(tools['vieneu-tts']?.available),
      version: tools['vieneu-tts']?.model_cached ? '48kHz (model đã tải sẵn)' : null,
      path: tools['vieneu-tts']?.path || null,
      purpose_vi: 'Đọc thuyết minh tiếng Việt tự nhiên 48kHz ngay trên máy (0đ, không cần API key trả phí).',
      estimated_size_vi: '~250 MB thư viện + model cục bộ (miễn phí 100%)',
      install_commands: {
        macos: 'python3 -m venv ~/.reels-studio/venv && ~/.reels-studio/venv/bin/pip install -U vieneu',
        windows: 'python -m venv %USERPROFILE%\\.reels-studio\\venv && %USERPROFILE%\\.reels-studio\\venv\\Scripts\\pip install -U vieneu',
        linux: 'python3 -m venv ~/.reels-studio/venv && ~/.reels-studio/venv/bin/pip install -U vieneu',
      },
    },
  ];

  const checks = rawChecks.map((item) => ({
    ...item,
    status_vi: item.installed ? 'Đã cài sẵn' : (item.required ? 'Thiếu (Bắt buộc)' : 'Thiếu (Tùy chọn)'),
    recommended_install: item.installed ? null : item.install_commands[osKey],
  }));

  const missingRequired = checks.filter((c) => c.required && !c.installed).map((c) => c.id);
  const missingOptional = checks.filter((c) => !c.required && !c.installed).map((c) => c.id);
  const summaryVi = missingRequired.length > 0
    ? `Máy đang thiếu công cụ bắt buộc (${missingRequired.join(', ')}). Hãy xin phép người dùng 1 câu rồi chạy lệnh cài theo đúng hệ điều hành (${osKey}).`
    : missingOptional.length > 0
      ? `Công cụ lõi (Node.js + FFmpeg/FFprobe) đã sẵn sàng XANH. Còn thiếu thành phần tùy chọn (${missingOptional.join(', ')}) — chỉ cần cài khi dùng ASR/TTS cục bộ.`
      : 'Toàn bộ công cụ lõi và AI cục bộ (Node, FFmpeg, FFprobe, Python 3, Whisper, VieNeu-TTS) đều đã sẵn sàng XANH 100%.';

  return { osKey, checks, missingRequired, missingOptional, summaryVi };
}

export function buildExtendedChecks(tools, platform = process.platform) {
  const osKey = detectOsKey(platform);
  const nodeVer = tools.node?.version || process.versions.node;
  const nodeHfOk = compareNodeSemver(nodeVer, [22, 19, 0]) >= 0;
  const items = [
    {
      id: 'node_hyperframes',
      name: 'Node.js (>= 22.19 cho HyperFrames)',
      installed: nodeHfOk,
      version: `v${nodeVer}`,
      license: 'MIT',
      purpose_vi: 'HyperFrames yêu cầu Node.js từ 22.19 trở lên (cùng FFmpeg) để render đồ họa HTML/GSAP cục bộ.',
      estimated_size_vi: '~40 MB (nếu cần nâng cấp Node)',
      install_commands: {
        macos: 'nvm install 22 && nvm use 22',
        windows: 'winget upgrade OpenJS.NodeJS.LTS',
        linux: 'nvm install 22 && nvm use 22',
      },
    },
    {
      id: 'yt-dlp',
      name: 'yt-dlp (tải video tham khảo)',
      installed: Boolean(tools['yt-dlp']?.available),
      version: null,
      path: tools['yt-dlp']?.path || null,
      license: 'Unlicense',
      purpose_vi: 'Chỉ dùng để tải video tham khảo vào thư mục Tham khảo để xem và học gu; tuyệt đối không tái sử dụng hình, tiếng hay nhạc và không vượt đăng nhập.',
      estimated_size_vi: '~25 MB (miễn phí 100%)',
      install_commands: {
        macos: 'brew install yt-dlp',
        windows: 'winget install yt-dlp.yt-dlp',
        linux: 'python3 -m pip install -U yt-dlp',
      },
    },
    {
      id: 'hyperframes',
      name: 'HyperFrames (HTML Motion Engine)',
      installed: Boolean(whichBin(['hyperframes']) || (nodeHfOk && tools.ffmpeg?.available)),
      via_npx: !whichBin(['hyperframes']),
      license: 'Apache-2.0',
      purpose_vi: 'Render thành phần HTML/CSS/GSAP định lượng thành video (chạy qua npx hoặc cài trong dự án).',
      estimated_size_vi: '~80 MB khi gọi npx lần đầu (Apache-2.0)',
      install_commands: {
        macos: 'npx hyperframes --version',
        windows: 'npx hyperframes --version',
        linux: 'npx hyperframes --version',
      },
    },
    {
      id: 'remotion',
      name: 'Remotion (React Video Engine)',
      installed: Boolean(whichBin(['remotion']) || fs.existsSync(path.join(process.cwd(), 'node_modules', '.bin', 'remotion'))),
      via_npx: !whichBin(['remotion']),
      license: 'Remotion License (miễn phí cá nhân & đội <= 3 người)',
      purpose_vi: 'Dựng video đồ họa lập trình bằng React/TSX (cá nhân và công ty tối đa 3 người miễn phí; lớn hơn cần mua giấy phép).',
      estimated_size_vi: '~180 MB khi cài vào dự án',
      install_commands: {
        macos: 'npm install --save-dev remotion @remotion/cli',
        windows: 'npm install --save-dev remotion @remotion/cli',
        linux: 'npm install --save-dev remotion @remotion/cli',
      },
    },
    {
      id: 'chrome',
      name: 'Chrome / Chromium (Motion Render)',
      installed: Boolean(tools.chrome?.available),
      path: tools.chrome?.path || null,
      license: 'BSD / Freeware',
      purpose_vi: 'Dùng cùng Playwright để chụp khung hình HTML 1080x1920 30fps sang MP4 sạch không watermark.',
      estimated_size_vi: '~160 MB (Playwright Chromium)',
      install_commands: {
        macos: 'python3 -m playwright install chromium',
        windows: 'python -m playwright install chromium',
        linux: 'python3 -m playwright install chromium',
      },
    },
  ];
  return items.map((it) => ({
    ...it,
    status_vi: it.installed ? 'Sẵn sàng' : 'Chưa cài (Tùy chọn)',
    recommended_install: it.installed ? null : it.install_commands[osKey],
  }));
}

export async function runDoctorSmoke(tools) {
  const results = [];
  // 1. Node ESM + optional node:sqlite probe
  let sqliteAvailable = false;
  try {
    await import('node:sqlite');
    sqliteAvailable = true;
  } catch {}
  results.push({ id: 'node_runtime', status: 'pass', detail: `v${process.versions.node} (node:sqlite=${sqliteAvailable})` });

  // 2. Real FFmpeg encode + FFprobe verify on a tiny synthetic 0.2s clip
  if (tools.ffmpeg?.available && tools.ffprobe?.available) {
    try {
      await withSafeTempDir('reels-doctor-smoke-', async (tmpDir) => {
        const sampleMp4 = path.join(tmpDir, 'smoke.mp4');
        const enc = await runCmd(
          'ffmpeg',
          ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=#2563EB:s=160x160:r=15:d=0.2', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=0.2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-shortest', sampleMp4],
          { timeoutMs: 20_000, allowFail: true },
        );
        if (!enc.ok || !fs.existsSync(sampleMp4) || fs.statSync(sampleMp4).size <= 0) {
          results.push({ id: 'ffmpeg_encode', status: 'fail', detail: (enc.stderr || 'Encode failed').slice(0, 200) });
          return;
        }
        const bytes = fs.statSync(sampleMp4).size;
        results.push({ id: 'ffmpeg_encode', status: 'pass', detail: `Encoded 160x160 0.2s MP4 (${bytes} bytes)` });

        const prb = await runCmd(
          'ffprobe',
          ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', sampleMp4],
          { timeoutMs: 10_000, allowFail: true },
        );
        if (!prb.ok) {
          results.push({ id: 'ffprobe_read', status: 'fail', detail: (prb.stderr || 'Probe failed').slice(0, 200) });
          return;
        }
        const parsed = JSON.parse(prb.stdout || '{}');
        const vs = (parsed.streams || []).find((s) => s.codec_type === 'video');
        const dur = Number(parsed.format?.duration || 0);
        results.push({
          id: 'ffprobe_read',
          status: vs && vs.width === 160 && dur > 0 ? 'pass' : 'fail',
          detail: vs ? `${vs.width}x${vs.height}, dur=${dur.toFixed(2)}s` : 'No video stream found',
        });
      });
    } catch (err) {
      results.push({ id: 'ffmpeg_encode', status: 'fail', detail: String(err?.message || err).slice(0, 200) });
    }
  } else {
    results.push({ id: 'ffmpeg_encode', status: 'skip', detail: 'FFmpeg or FFprobe missing' });
  }

  // 3. Optional yt-dlp version execution (non-blocking)
  if (tools['yt-dlp']?.available) {
    const yt = await runCmd('yt-dlp', ['--version'], { timeoutMs: 8_000, allowFail: true });
    results.push({ id: 'yt_dlp_exec', status: yt.ok ? 'pass' : 'fail', detail: (yt.stdout || yt.stderr || '').trim().slice(0, 80) });
  } else {
    results.push({ id: 'yt_dlp_exec', status: 'skip', detail: 'Not installed (optional)' });
  }

  // 4. Optional Python Playwright import probe (non-blocking)
  if (tools.python3?.available) {
    const pw = await runCmd('python3', ['-c', 'import playwright; print("ok")'], { timeoutMs: 10_000, allowFail: true });
    results.push({ id: 'playwright_py', status: pw.ok ? 'pass' : 'skip', detail: pw.ok ? 'playwright import ok' : 'Not installed in default python3' });
  } else {
    results.push({ id: 'playwright_py', status: 'skip', detail: 'python3 missing' });
  }

  const allCorePassed = results
    .filter((r) => ['node_runtime', 'ffmpeg_encode', 'ffprobe_read'].includes(r.id))
    .every((r) => r.status === 'pass');
  return { all_core_passed: allCorePassed, probes: results };
}

function probeBin(names, extraPaths = []) {
  const found = whichBin(names, extraPaths);
  return { available: Boolean(found), path: found };
}

async function readStdinText() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function runDoctor({ flags }) {
  const tools = detectTools();
  const report = buildDoctorChecks(tools);
  const missingCore = [];
  if (!tools.ffmpeg.available) missingCore.push('ffmpeg');
  if (!tools.ffprobe.available) missingCore.push('ffprobe');

  if (missingCore.length > 0) {
    throw new ReelsStudioError(
      ERROR_CODES.TOOL_MISSING,
      `Required media tools missing: ${missingCore.join(', ')}`,
      {
        exitCode: 2,
        hint: 'Cài FFmpeg: macOS (brew install ffmpeg) | Windows (winget install Gyan.FFmpeg) | Linux (sudo apt-get install -y ffmpeg)',
        detail: {
          missing: missingCore,
          platform: process.platform,
          os_key: report.osKey,
          checks: report.checks,
          missing_required: report.missingRequired,
          missing_optional: report.missingOptional,
          summary_vi: report.summaryVi,
          tools,
        },
      },
    );
  }

  let remote = null;
  if (flags.remote) {
    const host = validateSshHost(String(flags.remote));
    if (!tools.ssh.available) {
      throw new ReelsStudioError(ERROR_CODES.TOOL_MISSING, 'ssh client not found on PATH', {
        exitCode: 2,
        hint: 'Install OpenSSH client to check remote hosts.',
      });
    }
    const res = await runCmd('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', '--', host, 'true'], {
      timeoutMs: 10_000,
      timeoutCode: ERROR_CODES.NETWORK_OR_REMOTE,
      errorCode: ERROR_CODES.NETWORK_OR_REMOTE,
      allowFail: true,
    });
    if (!res.ok) {
      throw new ReelsStudioError(
        ERROR_CODES.NETWORK_OR_REMOTE,
        `Remote SSH host "${host}" is unreachable`,
        { exitCode: 1, hint: 'Verify SSH config, keys, and network connectivity.', detail: { host, code: res.code } },
      );
    }
    remote = { host, reachable: true };
  }

  const extendedChecks = buildExtendedChecks(tools);
  const hyperframesReady = Boolean(compareNodeSemver(tools.node?.version, [22, 19, 0]) >= 0 && tools.ffmpeg?.available);
  const smoke = flags.smoke ? await runDoctorSmoke(tools) : null;

  return {
    zero_paywall: ZERO_PAYWALL,
    platform: process.platform,
    os_key: report.osKey,
    node: tools.node,
    hyperframes_ready: hyperframesReady,
    tools,
    checks: report.checks,
    extended_checks: extendedChecks,
    missing_required: report.missingRequired,
    missing_optional: report.missingOptional,
    summary_vi: report.summaryVi,
    install_consent_policy_vi: 'Trước khi cài bất kỳ gói nào, liệt kê tên công cụ + dung lượng ước tính + nguồn chính thức rồi chờ người dùng đồng ý. Không bao giờ yêu cầu gõ mật khẩu hệ thống vào khung chat.',
    ...(smoke ? { smoke } : {}),
    remote,
    ready: smoke ? Boolean(smoke.all_core_passed) : true,
  };
}

export default {
  name: 'env',
  version: '2.0.0',
  provides: ['env'],
  needs: [],

  register(api) {
    api.registerService('env', { detectTools, runDoctor });

    api.registerCommand({
      name: 'doctor',
      summary: 'Check local media/agent toolchain and optional remote SSH host',
      usage: 'reels-studio doctor [--smoke] [--remote <host>] [--json]',
      run: runDoctor,
    });

    api.registerCommand({
      name: 'setup',
      summary: 'One-step check and multi-agent skill installation',
      usage: 'reels-studio setup [--target all|claude|codex|antigravity|dsh] [--base-home <dir>] [--dry-run]',
      async run({ kernel, flags }) {
        const doctor = flags['skip-doctor'] ? { skipped: true } : await runDoctor({ flags: {} });
        const hostsSvc = kernel.getService('hosts');
        if (!hostsSvc) {
          throw new ReelsStudioError(ERROR_CODES.RENDER_FAILED, 'Hosts plugin is not active');
        }
        const skills = hostsSvc.installSkills({
          target: String(flags.target || 'all'),
          baseHome: flags['base-home'] ? String(flags['base-home']) : undefined,
          dryRun: Boolean(flags['dry-run']),
        });
        return { zero_paywall: ZERO_PAYWALL, doctor, skills };
      },
    });

    api.registerCommand({
      name: 'keys',
      summary: 'Manage local 0600 API keys (ls | set <name> | rm <name>; forbids argv secrets)',
      usage: 'reels-studio keys [ls | set <NAME> | rm <NAME>]',
      async run({ args, flags }) {
        const action = args[0] || 'ls';
        if (action === 'ls') {
          const keys = loadKeys();
          const keysPath = getKeysPath();
          let mode = null;
          try {
            mode = `0${(fs.statSync(keysPath).mode & 0o777).toString(8)}`;
          } catch {}
          return {
            action: 'ls',
            path: keysPath,
            mode,
            keys: Object.keys(keys).sort(),
          };
        }

        if (action === 'set') {
          const rawName = args[1];
          // Strictly reject secret values passed via argv or flags
          if (
            args.length > 2 ||
            flags.value !== undefined ||
            flags.secret !== undefined ||
            flags.key !== undefined ||
            (typeof rawName === 'string' && rawName.includes('='))
          ) {
            throw new ReelsStudioError(
              ERROR_CODES.INPUT_INVALID,
              'Passing secret values on command-line argv is forbidden.',
              {
                exitCode: 2,
                hint: 'Pass the key via REELS_STUDIO_KEY_VALUE env var or pipe it on stdin: printf "%s" "$VAL" | reels-studio keys set NAME',
              },
            );
          }
          if (!rawName || !KEY_NAME_RE.test(rawName)) {
            throw new ReelsStudioError(
              ERROR_CODES.INPUT_INVALID,
              `Invalid key name: "${rawName || ''}"`,
              { exitCode: 2, hint: 'Key name must match ^[A-Z][A-Z0-9_]{1,63}$ (e.g. PEXELS_API_KEY).' },
            );
          }

          let secretVal = process.env.REELS_STUDIO_KEY_VALUE;
          if (secretVal === undefined) {
            secretVal = await readStdinText();
          }
          secretVal = String(secretVal || '').replace(/[\r\n]+$/, '');
          if (!secretVal) {
            throw new ReelsStudioError(
              ERROR_CODES.INPUT_INVALID,
              `No secret value received for "${rawName}".`,
              { exitCode: 2, hint: 'Provide the value via REELS_STUDIO_KEY_VALUE env var or stdin.' },
            );
          }

          const keys = loadKeys();
          keys[rawName] = secretVal;
          const savedPath = saveKeys(keys);
          const mode = `0${(fs.statSync(savedPath).mode & 0o777).toString(8)}`;
          return { action: 'set', name: rawName, path: savedPath, mode, stored: true };
        }

        if (action === 'rm') {
          const name = args[1];
          if (!name || !KEY_NAME_RE.test(name)) {
            throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, `Invalid key name: "${name || ''}"`);
          }
          const keys = loadKeys();
          const existed = Object.prototype.hasOwnProperty.call(keys, name);
          delete keys[name];
          const savedPath = saveKeys(keys);
          return { action: 'rm', name, removed: existed, path: savedPath };
        }

        throw new ReelsStudioError(
          ERROR_CODES.INPUT_INVALID,
          `Unknown keys subcommand: "${action}"`,
          { hint: 'Use one of: ls, set <NAME>, rm <NAME>.' },
        );
      },
    });

    api.registerCommand({
      name: 'plugins',
      summary: 'List, enable, or disable Reels Studio kernel plugins',
      usage: 'reels-studio plugins [ls | enable <name> | disable <name>]',
      async run({ kernel, args }) {
        const action = args[0] || 'ls';
        if (action === 'ls') {
          return {
            action: 'ls',
            zero_paywall: ZERO_PAYWALL,
            plugins: kernel.plugins,
          };
        }

        const targetName = args[1];
        if (!targetName) {
          throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, 'Plugin name is required');
        }
        const known = kernel.plugins.some((p) => p.name === targetName);
        if (!known) {
          throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, `Unknown plugin: "${targetName}"`);
        }

        const cfg = loadConfig();
        const set = new Set(cfg.disabledPlugins);
        if (action === 'disable') {
          if (targetName === 'env') {
            throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, 'Core "env" plugin cannot be disabled');
          }
          set.add(targetName);
        } else if (action === 'enable') {
          set.delete(targetName);
        } else {
          throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, `Unknown plugins subcommand: "${action}"`);
        }
        const saved = saveConfig({ disabledPlugins: [...set] });
        return { action, plugin: targetName, disabled_plugins: saved.disabledPlugins };
      },
    });
  },
};
