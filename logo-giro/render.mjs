// Renders the spinning chrome logo in headless Chromium and encodes:
//   out/logo-giro-fundo-branco.mp4     (H.264, white background)
//   out/logo-giro-transparente.webm    (VP9 + alpha, for web)
//   out/logo-giro-transparente.mov     (ProRes 4444 + alpha, for editors)
//   out/logo-giro-estilo-poster.mp4    (H.264, neon poster look: compose.py over the same frames)
// usage: node render.mjs [--stills 0,0.5,1]   (stills -> out/still_*.png, transparent)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const FPS = 60, LOOPS = 2;                // 2 full turns per file (loops seamlessly)
const SS = 2;                             // supersampling: render at 2x, downscale with lanczos
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SS });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForFunction(() => window.sceneReady === true, null, { timeout: 120000 });
const OUT = path.join(ROOT, 'out'); fs.mkdirSync(OUT, { recursive: true });
const shot = (file) => page.screenshot({ path: file, type: 'png', omitBackground: true });

const stillsArg = process.argv.indexOf('--stills');
if (stillsArg > 0) {
  for (const t of process.argv[stillsArg + 1].split(',').map(Number)) {
    await page.evaluate((t) => window.renderAt(t, null), t);
    await shot(path.join(OUT, `still_${String(t).replace('.', '_')}.png`));
  }
} else {
  const period = await page.evaluate(() => window.PERIOD);
  const dir = path.join(ROOT, 'frames');
  const encodeOnly = process.argv.includes('--encode-only');      // reuse frames/ from a previous run
  if (!encodeOnly) { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); }
  const N = Math.round(FPS * period), t0 = Date.now();   // one turn; repeated LOOPS times at encode
  for (let i = 0; i < (encodeOnly ? 0 : N); i++) {
    await page.evaluate((t) => window.renderAt(t, null), i / FPS);
    await shot(path.join(dir, `f${String(i).padStart(4, '0')}.png`));
    if (i % 30 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  const inp = ['-y', '-stream_loop', String(LOOPS - 1), '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.png')];
  const scale = "scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int";
  const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  ff([...inp, '-f', 'lavfi', '-i', 'color=white:s=1920x1080:r=' + FPS,
    '-filter_complex', `[0]format=rgba,premultiply=inplace=1,${scale}[l];[1]format=rgba[bg];[bg][l]overlay=shortest=1:alpha=premultiplied:format=rgb,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, ...tags,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-profile:v', 'high', '-movflags', '+faststart', path.join(OUT, 'logo-giro-fundo-branco.mp4')]);
  ff([...inp, '-vf', `${scale}:out_color_matrix=bt709:out_range=tv,format=yuva420p`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '18', '-row-mt', '1',
    '-auto-alt-ref', '0', ...tags, path.join(OUT, 'logo-giro-transparente.webm')]);
  ff([...inp, '-vf', `${scale}:out_color_matrix=bt709:out_range=tv,format=yuva444p10le`, '-c:v', 'prores_ks', '-profile:v', '4444', '-alpha_bits', '16',
    '-vendor', 'apl0', ...tags, path.join(OUT, 'logo-giro-transparente.mov')]);
  const styled = path.join(ROOT, 'frames-estilo');
  execFileSync('python3', [path.join(ROOT, 'compose.py'), dir, styled], { stdio: 'inherit' });
  ff(['-y', '-stream_loop', String(LOOPS - 1), '-framerate', String(FPS), '-i', path.join(styled, 'f%04d.png'),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', ...tags,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '30M', '-bufsize', '60M', '-tune', 'grain', '-profile:v', 'high', '-movflags', '+faststart',
    path.join(OUT, 'logo-giro-estilo-poster.mp4')]);
}
await browser.close(); server.close();
