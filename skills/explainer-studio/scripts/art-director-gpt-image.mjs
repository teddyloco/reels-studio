#!/usr/bin/env node
// MIT License — Explainer Studio Art Director & OpenAI-Compatible GPT Image Bridge
// Compiles 7-Part Studio Briefs and generates high-craft images via any OpenAI-compatible
// `/v1/images/generations` endpoint (default: https://api.openai.com/v1, model: gpt-image-1).

import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_MODEL = 'gpt-image-1';
export const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_GPT_IMAGE_MODELS = Object.freeze(['gpt-image-1']);
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function redactSecret(text, secret) {
  let s = String(text ?? '');
  if (secret && secret.length >= 6) {
    s = s.split(secret).join('[REDACTED]');
  }
  return s.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
}

export function defaultSizeForAspect(aspect = '16:9') {
  const norm = String(aspect || '16:9').trim();
  if (norm === '9:16' || norm === '2:3' || norm === '3:4' || norm === '4:5') return '1024x1536';
  if (norm === '1:1') return '1024x1024';
  return '1536x1024';
}

function isPrivateOrBlockedHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  const ipVer = net.isIP(host);
  if (ipVer === 4) {
    const parts = host.split('.').map((n) => Number(n));
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (ipVer === 6) {
    const norm = host.toLowerCase();
    if (norm === '::1' || norm === '::' || norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) {
      return true;
    }
    if (norm.startsWith('::ffff:')) {
      return isPrivateOrBlockedHost(norm.slice('::ffff:'.length));
    }
    return false;
  }
  return false;
}

export function assertSafeDownloadUrl(urlStr) {
  let parsed;
  try {
    parsed = new URL(String(urlStr || ''));
  } catch {
    throw new Error(`Invalid image download URL: ${urlStr}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS image download URL (protocol=${parsed.protocol})`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Refusing image download URL containing embedded credentials');
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error(`Refusing private/loopback/metadata image download host: ${parsed.hostname}`);
  }
  return parsed.href;
}

function assertNotSymlinkPath(targetPath) {
  try {
    const lst = fs.lstatSync(targetPath);
    if (lst.isSymbolicLink()) {
      throw new Error(`Refusing to read or overwrite symlink: ${targetPath}`);
    }
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
}

export function resolveSafeOutputPath(outDir, fileName) {
  const root = path.resolve(String(outDir || ''));
  const rawName = String(fileName || '').trim();
  if (!rawName) {
    throw new Error('Empty output file name');
  }
  if (path.isAbsolute(rawName)) {
    throw new Error(`Refusing absolute out_file outside outDir: ${rawName}`);
  }
  const resolved = path.resolve(root, rawName);
  const rel = path.relative(root, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path traversal blocked for out_file "${rawName}" outside "${root}"`);
  }
  // Check every existing path segment inside outDir for symlinks
  const segs = rel.split(path.sep).filter(Boolean);
  let cursor = root;
  assertNotSymlinkPath(cursor);
  for (const seg of segs) {
    cursor = path.join(cursor, seg);
    assertNotSymlinkPath(cursor);
  }
  return resolved;
}

function builtInCompileStudioPrompt(prompt, { aspectRatio = '16:9', domain = 'gpt_image_2', allowText = false } = {}) {
  if (String(prompt).includes('[STUDIO IMAGE BRIEF')) return String(prompt);
  const ratio = String(aspectRatio || '16:9');
  const domainLead = domain === 'gpt_image_2'
    ? 'Shot on Leica M11 50mm f/1.4 Summilux, museum-grade architectural still-life & editorial photography, diffused north-facing window softbox from camera left, warm bounce fill from right, honest tactile materials (matte obsidian anodized aluminum, brushed brass, raw unbleached cotton paper), natural shadow falloff.'
    : 'Museum-grade editorial photography on medium format camera, natural studio lighting, authentic surface micro-textures, refined chromatic harmony.';
  const textRule = allowText
    ? '[TEXT RULE]: Render ONLY explicitly quoted verbatim strings with razor-sharp contrast; invent zero unrequested labels.'
    : '[TEXT CONSTRAINT]: Do NOT render any text, letters, numbers, labels, watermarks, or logos anywhere in the image.';
  return [
    `[STUDIO IMAGE BRIEF - CANVAS ${ratio}]`,
    `[SUBJECT & SCENE]: ${String(prompt).trim()}`,
    `[COMPOSITION & FRAMING]: Canvas aspect ratio ${ratio}. Keep 15% unobstructed margin on all edges; clear visual hierarchy with generous calm negative space in designated text-safe zones.`,
    `[CAMERA, OPTICS & COLOR SCIENCE]: ${domainLead}`,
    textRule,
    '[STRICT CONSTRAINTS]: Zero purple AI-slop glow, zero plastic CGI sheen, zero clip-art look, zero printed font names or hex codes.',
  ].join('\n');
}

export async function loadArtDirectorCompiler(directorLibPath = '') {
  const explicit = String(directorLibPath || '').trim();
  if (explicit) {
    try {
      const abs = path.resolve(explicit);
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        const mod = await import(pathToFileURL(abs).href);
        if (typeof mod.compileStudioImagePrompt === 'function') {
          return {
            source: abs,
            compile: (prompt, opts) => mod.compileStudioImagePrompt(prompt, opts),
          };
        }
      }
    } catch {
      // Fall through to built-in MIT compiler
    }
  }
  return {
    source: 'built-in-mit',
    compile: (prompt, opts) => builtInCompileStudioPrompt(prompt, opts),
  };
}

export async function loadGatewaySdkFactory() {
  return {
    source: 'built-in-fetch',
    createClient: ({ baseUrl, apiKey, fetchImpl = globalThis.fetch }) => {
      const root = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '').replace(/\/v1$/, '');
      return {
        baseUrl: root,
        v1Url: `${root}/v1`,
        async generateImage({ model, prompt, aspectRatio, size, ...rest }) {
          const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
          if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
          const resp = await fetchImpl(`${root}/v1/images/generations`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ model, prompt, ...(size ? { size } : {}), ...(aspectRatio ? { aspectRatio } : {}), ...rest }),
            signal: rest.signal,
          });
          const rawText = await resp.text();
          let data;
          try {
            data = JSON.parse(rawText);
          } catch {
            data = { raw: rawText };
          }
          if (!resp.ok) {
            const err = new Error(data?.error?.message || data?.message || `API HTTP ${resp.status}`);
            err.status = resp.status;
            err.code = data?.error?.code || data?.code || null;
            err.body = data;
            throw err;
          }
          return data;
        },
      };
    },
  };
}

export function compileArtDirectorPrompt(prompt, compiler, options = {}) {
  const allowText = Boolean(options.allowText);
  const raw = String(prompt || '').trim();
  const guarded = allowText
    ? raw
    : `${raw}\nStrict visual hygiene: zero text, zero letters, zero numbers, zero captions, zero logos, zero watermarks anywhere in the frame.`;
  return compiler.compile(guarded, {
    aspectRatio: options.aspectRatio || '16:9',
    domain: options.domain || 'gpt_image_2',
    referenceCount: 0,
  });
}

export function readApiConfig({ baseUrl = '' } = {}) {
  const envUrl = String(baseUrl || process.env.OPENAI_BASE_URL || DEFAULT_BASE_URL).trim();
  const envKey = String(process.env.OPENAI_API_KEY || '').trim();
  const normalized = envUrl.replace(/\/+$/, '').replace(/\/v1$/, '');
  return {
    source: baseUrl ? 'flag' : (process.env.OPENAI_BASE_URL ? 'env' : 'default'),
    baseUrl: normalized,
    apiKey: envKey,
  };
}

export function inspectPngBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    return null;
  }
  if (buf.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (!(width > 0 && height > 0)) return null;
  return { format: 'png', width, height, bytes: buf.length };
}

export function parseReservationOrAuthBlock(status, bodyTextOrObj = '') {
  const code = typeof bodyTextOrObj === 'object' && bodyTextOrObj
    ? String(bodyTextOrObj?.error?.code || bodyTextOrObj?.code || '')
    : '';
  const txt = typeof bodyTextOrObj === 'string'
    ? bodyTextOrObj
    : JSON.stringify(bodyTextOrObj || '');
  if (status === 401 || status === 403) return true;
  if (status === 429 && (code === 'account_reserved' || code === 'insufficient_quota' || /account_reserved|insufficient_quota|quota_exceeded/i.test(txt))) {
    return true;
  }
  if (/unauthorized|forbidden/i.test(txt)) return true;
  return false;
}

export async function generateGptImage({
  prompt,
  outPath,
  model = String(process.env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL),
  fallbackModels = DEFAULT_GPT_IMAGE_MODELS,
  size = '1536x1024',
  aspectRatio = '16:9',
  quality = 'high',
  domain = 'gpt_image_2',
  allowText = false,
  directorLib = '',
  baseUrl = '',
  timeoutMs = 240_000,
  fetchImpl = globalThis.fetch,
}) {
  if (!prompt || !String(prompt).trim()) {
    throw new Error('Missing --prompt');
  }
  if (!outPath) {
    throw new Error('Missing --out path');
  }

  const absOut = path.resolve(outPath);
  assertNotSymlinkPath(absOut);
  assertNotSymlinkPath(path.dirname(absOut));

  const models = [model, ...fallbackModels.filter((m) => m !== model)].filter((m) => /(?:^|\/)gpt-image/i.test(m));
  if (models.length === 0) {
    throw new Error(`Only GPT Image models are allowed (got "${model}")`);
  }

  const compiler = await loadArtDirectorCompiler(directorLib);
  const sdk = await loadGatewaySdkFactory();
  const compiledPrompt = compileArtDirectorPrompt(prompt, compiler, { aspectRatio, domain, allowText });
  const cfg = readApiConfig({ baseUrl });
  const client = sdk.createClient({
    baseUrl: cfg.baseUrl,
    apiKey: cfg.apiKey || null,
    fetchImpl,
  });
  const endpoint = `${client.v1Url}/images/generations`;

  let lastErr = null;
  for (const m of models) {
    let payload;
    try {
      payload = await client.generateImage({
        model: m,
        prompt: compiledPrompt,
        aspectRatio,
        size,
        quality,
        n: 1,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const status = Number(err?.status || 0);
      const bodyObj = err?.body ?? err?.message ?? '';
      const rawSnippet = redactSecret(
        typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj),
        cfg.apiKey,
      ).slice(0, 600);
      const wrapped = new Error(`HTTP ${status || 'ERR'} from ${endpoint} (${m}): ${rawSnippet}`);
      wrapped.status = status;
      if (parseReservationOrAuthBlock(status, bodyObj)) {
        wrapped.blockedByPolicy = true;
        throw wrapped;
      }
      lastErr = wrapped;
      continue;
    }

    const item = Array.isArray(payload?.data) ? payload.data[0] : null;
    let imgBuf = null;
    if (item?.b64_json) {
      imgBuf = Buffer.from(String(item.b64_json).replace(/\s+/g, ''), 'base64');
    } else if (item?.url) {
      const safeUrl = assertSafeDownloadUrl(item.url);
      const dl = await fetchImpl(safeUrl, { redirect: 'error', signal: AbortSignal.timeout(60_000) });
      if (!dl.ok) {
        lastErr = new Error(`Image URL download HTTP ${dl.status} (${m})`);
        continue;
      }
      imgBuf = Buffer.from(await dl.arrayBuffer());
    }
    if (!imgBuf || imgBuf.length < 1024) {
      lastErr = new Error(`Empty image payload returned by ${m}`);
      continue;
    }

    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    assertNotSymlinkPath(absOut);
    const tmpOut = `${absOut}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpOut, imgBuf, { flag: 'wx' });
    fs.renameSync(tmpOut, absOut);

    const pngInfo = inspectPngBuffer(imgBuf);
    const sha256 = crypto.createHash('sha256').update(imgBuf).digest('hex');

    return {
      ok: true,
      model_requested: model,
      model_used: payload?.model || m,
      api_source: cfg.source,
      endpoint,
      director_compiler: compiler.source,
      domain,
      aspect_ratio: aspectRatio,
      requested_size: size,
      quality,
      out_path: absOut,
      bytes: imgBuf.length,
      sha256,
      dimensions: pngInfo ? { width: pngInfo.width, height: pngInfo.height, format: pngInfo.format } : null,
      compiled_prompt: compiledPrompt,
    };
  }

  throw lastErr || new Error('All GPT Image models failed');
}

function parseCliArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq !== -1) {
      flags[a.slice(2, eq)] = a.slice(eq + 1);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

async function main() {
  const flags = parseCliArgs(process.argv.slice(2));
  const pretty = Boolean(flags.pretty);
  const emit = (obj, code = 0) => {
    process.stdout.write(`${JSON.stringify(obj, null, pretty ? 2 : 0)}\n`);
    process.exit(code);
  };

  const model = String(flags.model || process.env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL);
  const fallbackModels = flags['no-fallback']
    ? []
    : String(flags['fallback-models'] || DEFAULT_GPT_IMAGE_MODELS.join(','))
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  const aspectRatio = String(flags.aspect || '16:9');
  const size = String(flags.size || defaultSizeForAspect(aspectRatio));
  const quality = String(flags.quality || 'high');
  const domain = String(flags.domain || 'gpt_image_2');
  const allowText = Boolean(flags['allow-text']);
  const directorLib = String(flags['director-lib'] || '');
  const baseUrl = String(flags['base-url'] || '');
  const overwrite = Boolean(flags.overwrite);
  const dryRunCompile = Boolean(flags['dry-run-compile']);

  if (flags.manifest) {
    const manifestPath = path.resolve(String(flags.manifest));
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rawItems = Array.isArray(manifest)
      ? manifest
      : (manifest.plates || manifest.scenes || manifest.items || []);
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      emit({ ok: false, error: `No plates/scenes found in manifest: ${manifestPath}` }, 2);
    }
    const onlySet = flags.only
      ? new Set(String(flags.only).split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const outDir = path.resolve(String(flags['out-dir'] || path.dirname(manifestPath)));

    if (dryRunCompile) {
      const compiler = await loadArtDirectorCompiler(directorLib);
      const sdk = await loadGatewaySdkFactory();
      const cfg = readApiConfig({ baseUrl });
      const client = sdk.createClient({ baseUrl: cfg.baseUrl, apiKey: cfg.apiKey ? '[CONFIGURED]' : null });
      const compiled = [];
      for (let idx = 0; idx < rawItems.length; idx++) {
        const item = rawItems[idx];
        const id = String(item.id || `plate-${String(idx + 1).padStart(2, '0')}`);
        if (onlySet && !onlySet.has(id)) continue;
        const ar = item.aspect_ratio || aspectRatio;
        const sz = item.size || (flags.size ? size : defaultSizeForAspect(ar));
        const fileName = String(item.out_file || `${id}.png`);
        try {
          resolveSafeOutputPath(outDir, fileName);
        } catch (err) {
          emit({ ok: false, failed_id: id, error: err?.message || String(err) }, 2);
        }
        compiled.push({
          id,
          out_file: fileName,
          model: item.model || model,
          aspect_ratio: ar,
          size: sz,
          domain: item.domain || domain,
          compiled_prompt: compileArtDirectorPrompt(item.prompt, compiler, {
            aspectRatio: ar,
            domain: item.domain || domain,
            allowText: item.allow_text ?? allowText,
          }),
        });
      }
      const briefPath = flags['brief-out']
        ? path.resolve(String(flags['brief-out']))
        : path.join(path.dirname(manifestPath), 'compiled-briefs.json');
      fs.mkdirSync(path.dirname(briefPath), { recursive: true });
      const report = {
        ok: true,
        dry_run: true,
        model_requested: model,
        api_source: cfg.source,
        endpoint: `${client.v1Url}/images/generations`,
        director_compiler: compiler.source,
        count: compiled.length,
        items: compiled,
      };
      fs.writeFileSync(briefPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
      emit({ ...report, compiled_briefs_path: briefPath }, 0);
    }

    fs.mkdirSync(outDir, { recursive: true });
    const results = [];
    for (let idx = 0; idx < rawItems.length; idx++) {
      const item = rawItems[idx];
      const id = String(item.id || `plate-${String(idx + 1).padStart(2, '0')}`);
      if (onlySet && !onlySet.has(id)) continue;
      const fileName = String(item.out_file || `${id}.png`);
      let targetOut;
      try {
        targetOut = resolveSafeOutputPath(outDir, fileName);
      } catch (err) {
        emit({ ok: false, failed_id: id, error: err?.message || String(err), completed: results }, 2);
      }

      if (!overwrite && fs.existsSync(targetOut)) {
        const existing = fs.readFileSync(targetOut);
        const pngInfo = inspectPngBuffer(existing);
        if (pngInfo) {
          results.push({
            id,
            skipped: true,
            out_path: targetOut,
            bytes: existing.length,
            sha256: crypto.createHash('sha256').update(existing).digest('hex'),
            dimensions: { width: pngInfo.width, height: pngInfo.height, format: pngInfo.format },
          });
          continue;
        }
      }

      try {
        const itemAspect = item.aspect_ratio || aspectRatio;
        const res = await generateGptImage({
          prompt: item.prompt,
          outPath: targetOut,
          model: item.model || model,
          fallbackModels,
          size: item.size || (flags.size ? size : defaultSizeForAspect(itemAspect)),
          aspectRatio: itemAspect,
          quality: item.quality || quality,
          domain: item.domain || domain,
          allowText: item.allow_text ?? allowText,
          directorLib,
          baseUrl,
        });
        results.push({ id, ...res });
      } catch (err) {
        emit({
          ok: false,
          failed_id: id,
          blocked_by_policy: Boolean(err?.blockedByPolicy),
          error: err?.message || String(err),
          completed: results,
        }, 1);
      }
    }

    const artManifestPath = path.join(outDir, 'art-manifest.json');
    fs.writeFileSync(artManifestPath, `${JSON.stringify({ ok: true, count: results.length, items: results }, null, 2)}\n`, 'utf8');
    emit({ ok: true, count: results.length, art_manifest: artManifestPath, items: results }, 0);
  }

  if (!flags.prompt || !flags.out) {
    emit({
      ok: false,
      error: 'Usage: art-director-gpt-image.mjs (--prompt "..." --out out.png | --manifest plan.json --out-dir dir) [--model gpt-image-1] [--size 1536x1024] [--aspect 16:9] [--base-url https://api.openai.com/v1] [--dry-run-compile] [--pretty]',
    }, 2);
  }

  try {
    const res = await generateGptImage({
      prompt: String(flags.prompt),
      outPath: String(flags.out),
      model,
      fallbackModels,
      size,
      aspectRatio,
      quality,
      domain,
      allowText,
      directorLib,
      baseUrl,
    });
    emit(res, 0);
  } catch (err) {
    emit({
      ok: false,
      blocked_by_policy: Boolean(err?.blockedByPolicy),
      error: err?.message || String(err),
    }, 1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
