/* Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z */
/* Assembles index.html and stamps every generated file. Usage: node build.mjs [output folder]
   With no folder it writes dist/index.html. With a folder it ships stamped copies of everything there. */
import { readFileSync as read, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import QRCode from 'qrcode';
import { minify } from 'terser';

const root = import.meta.dirname, src = f => read(join(root, f), 'utf8');
const now = new Date().toISOString(), utc = now.slice(0, 19) + 'Z';
const build = 'SCAN-' + now.slice(0, 10).replace(/-/g, '') + '-' + now.slice(11, 16).replace(':', '') + 'Z';
const stamp = s => s.replace(/@stamp|Build SCAN-\d{8}-\d{4}Z \| Stamped [\dTZ:-]+/, `Build ${build} | Stamped ${utc}`);
const hash = s => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };

const fixtures = createRequire(import.meta.url)('./src/fixtures.js');
const samples = fixtures.filter(f => f.sample).map(f => {
  const m = QRCode.create(f.text, { errorCorrectionLevel: f.text.length > 200 ? 'L' : 'M' }).modules;
  const dots = Buffer.alloc(Math.ceil(m.size * m.size / 8));
  m.data.forEach((on, i) => { if (on) dots[i >> 3] |= 128 >> (i & 7); });
  return { name: f.name, size: m.size, dots: dots.toString('base64') };
});

const { SCAN_LESSONS, SCAN_SOURCES, SCAN_SCENES } = createRequire(import.meta.url)('./src/lessons.js');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lesson = l => {
  if (l.sample && !samples.some(s => s.name === l.sample)) throw new Error('Lesson ' + l.id + ' names a missing sample: ' + l.sample);
  const rows = [['The situation', l.see], ['What the code would do', l.does], ['The tell', l.tell], ['The right move', l.move]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  const src = l.source ? `<p class="src">Source: <a href="${esc(SCAN_SOURCES[l.source][1])}" rel="noreferrer noopener" target="_blank">${esc(SCAN_SOURCES[l.source][0])}</a></p>` : '';
  const go = l.sample ? `<button type="button" class="solid" data-sample="${esc(l.sample)}">Look inside a sample</button>` : '';
  return `<details class="lesson" id="lesson-${l.id}"><summary>${SCAN_SCENES[l.scene]}<span>${esc(l.title)}</span></summary><dl>${rows}</dl>${go}${src}</details>`;
};
const group = (g, h) => `<h3>${h}</h3><div class="cards">${SCAN_LESSONS.filter(l => l.group === g).map(lesson).join('')}</div>`;
const lessons = `<div class="forkids">` + group('kid', 'Lessons for kids') + `</div><div class="forgrown">` + group('trick', 'Tricks scammers use') + group('type', 'What a code can ask a phone to do') + group('note', 'Not every sign-in code is a trap') + '</div>';
const sheets = src('src/sheets.html').replace(/<!-- @stamp -->\n/, '').replace(/<\/main>/g, `<p class="stampline">Look Before You Scan. Build ${build}. Built ${utc}.</p><p class="noprint"><button type="button" class="solid printbtn">Print this</button> <a href="#">Back</a> If the button does nothing, use your browser's Print menu.</p></main>`);
/* Changes to jsQR 1.4.0 (Apache 2.0 asks that changes be stated): it now reports "partial" when a code holds
   modes it does not decode (linked sets and FNC1), so the page never shows part of a code as if it were all of it. */
let qr = src('vendor/jsQR-1.4.0.js');
for (const [from, to] of [
  [/(result\.chunks\.push\(\{\s*type: Mode\.Kanji,\s*bytes: kanjiResult\.bytes,\s*text: kanjiResult\.text,\s*\}\);\s*\})/, `$1
        else {
            result.partial = true;
            var skip = mode === 3 ? 16 : mode === 9 ? 8 : mode === 5 ? 0 : -1;
            if (skip < 0 || skip > stream.available()) { return result; }
            if (skip) { stream.readBits(skip); }
        }`],
  [/binaryData: decoded\.bytes,/, 'binaryData: decoded.bytes,\n                partial: decoded.partial,']
]) { if (!from.test(qr)) throw new Error('jsQR patch no longer applies'); qr = qr.replace(from, to); }
const decoder = (await minify(qr, { compress: true, mangle: true })).code.replace(/<\/script/gi, '<\\/script');
const finder = stamp(src('src/worker.js'));
const app = [src('src/core.js'), src('src/fixtures.js'), src('src/lessons.js'), src('src/rounds.js'), src('src/quiz.js'), `const SCAN_SAMPLES = ${JSON.stringify(samples)};`, src('src/ui.js')].map(stamp).join('\n');
const css = stamp(src('src/style.css'));
for (const s of [decoder, finder, app]) if (/<\/script|<!--/i.test(s)) throw new Error('A script contains text that would break the page');
const csp = ["default-src 'none'", `script-src ${[decoder, finder, app].map(hash).join(' ')}`, `style-src ${hash(css)}`, 'worker-src blob:', "connect-src 'none'", "img-src 'none'", "form-action 'none'", "base-uri 'none'"].join('; ');
const parts = { csp, lessons, sheets, css, decoder, finder, app, build, utc, license: src('vendor/jsQR-LICENSE.txt').replace(/--/g, '- -') };
const page = stamp(src('src/template.html')).replace(/@(sheets|lessons|csp|css|decoder|finder|app|build|utc|license)\b/g, (_, k) => parts[k]);

const out = process.argv[2];
if (!out) put(join(root, 'dist/index.html'), page);
else {
  put(join(out, 'index.html'), page);
  for (const f of ['src/core.js', 'src/fixtures.js', 'src/lessons.js', 'src/rounds.js', 'src/quiz.js', 'src/worker.js', 'src/ui.js', 'src/style.css', 'build.mjs', 'tests/unit.mjs', 'tests/browser.mjs', 'README.md', 'LICENSE', '.gitignore'])
    put(join(out, f), stamp(src(f)));
  for (const f of ['src/template.html', 'src/sheets.html']) put(join(out, f), stamp(src(f)));
  put(join(out, 'package.json'), JSON.stringify({ ...JSON.parse(src('package.json')), build, stamped: utc }, null, 2) + '\n');
  put(join(out, '.nojekyll'), '');
  for (const f of ['vendor/jsQR-1.4.0.js', 'vendor/jsQR-LICENSE.txt']) put(join(out, f), src(f));
}
console.log(JSON.stringify({ build, utc, bytes: Buffer.byteLength(page), samples: samples.length }));
