/* Build SCAN-20261227-0623Z | Stamped 2026-12-27T06:23:36Z */
/* Drives the built page in Chromium. Usage: node tests/browser.mjs [page.html] [screenshot folder] */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import QRCode from 'qrcode';
const { PNG } = createRequire(import.meta.url)('pngjs');

const file = resolve(process.argv[2] || join(import.meta.dirname, '../dist/index.html')), shots = process.argv[3], tmp = mkdtempSync(join(tmpdir(), 'scan-'));
let n = 0; const ok = (v, m) => { n++; assert.ok(v, m); console.log('  ok  ' + m); };

// Draw codes on a gray picture: [text, x, y, dot size, degrees]
function picture(w, h, codes, name) {
  const p = new PNG({ width: w, height: h }); p.data.fill(200); for (let i = 3; i < p.data.length; i += 4) p.data[i] = 255;
  for (const [text, x, y, s, deg = 0] of codes) {
    const m = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules, side = (m.size + 8) * s, r = deg * Math.PI / 180, R = Math.ceil(side * .75);
    for (let j = -R; j < R; j++) for (let i = -R; i < R; i++) {
      const u = Math.floor((i * Math.cos(r) + j * Math.sin(r) + side / 2) / s) - 4, v = Math.floor((-i * Math.sin(r) + j * Math.cos(r) + side / 2) / s) - 4;
      if (u < -4 || v < -4 || u >= m.size + 4 || v >= m.size + 4) continue;
      const X = Math.round(x + side / 2 + i), Y = Math.round(y + side / 2 + j); if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const on = u >= 0 && v >= 0 && u < m.size && v < m.size && m.data[v * m.size + u]; p.data.fill(on ? 20 : 250, (Y * w + X) * 4, (Y * w + X) * 4 + 3);
    }
  }
  if (name) writeFileSync(join(tmp, name), PNG.sync.write(p));
  return p;
}
picture(700, 700, [['https://xn--mpleharborbank-vtl.test/login', 120, 120, 10]], 'one.png');
picture(900, 900, [['http://example.org/hours', 200, 200, 11, 27]], 'turned.png');
picture(1500, 1100, [['https://example.com/menu', 40, 40, 9], ['tel:+12025550123', 900, 60, 9], ['WIFI:S:TRAINING-ONLY;T:nopass;;', 450, 620, 9]], 'three.png');
picture(4000, 3000, [['https://192.0.2.10/account', 2300, 1500, 14]], 'large.png');
picture(500, 500, [['<img src=x onerror="document.title=\'owned\'"><script>document.title="owned"</script>', 20, 20, 8]], 'markup.png');
picture(500, 400, [], 'blank.png');
const bytesCode = QRCode.create([{ data: Buffer.from([0xff, 0xfe, 0x41, 0x80]), mode: 'byte' }]).modules;
{ const s = 10, w = (bytesCode.size + 8) * s, p = new PNG({ width: w, height: w }); p.data.fill(255); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = Math.floor(x / s) - 4, v = Math.floor(y / s) - 4; if (u >= 0 && v >= 0 && u < bytesCode.size && v < bytesCode.size && bytesCode.data[v * bytesCode.size + u]) p.data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3); } writeFileSync(join(tmp, 'bytes.png'), PNG.sync.write(p)); }
const bomb = Buffer.from(readFileSync(join(tmp, 'blank.png'))); bomb.writeUInt32BE(60000, 16); bomb.writeUInt32BE(60000, 20); writeFileSync(join(tmp, 'bomb.png'), bomb);
writeFileSync(join(tmp, 'vector.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><image href="https://example.com/x.png"/></svg>');
writeFileSync(join(tmp, 'broken.png'), readFileSync(join(tmp, 'one.png')).subarray(0, 300));
{ const p = picture(640, 480, [['http://192.0.2.10/meter', 160, 80, 10]]), y = Buffer.alloc(640 * 480); for (let i = 0; i < y.length; i++) y[i] = p.data[i * 4];
  const f = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(640 * 480 / 2, 128)]); writeFileSync(join(tmp, 'cam.y4m'), Buffer.concat([Buffer.from('YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420\n'), f, f, f])); }

const html = readFileSync(file), server = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(html); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const web = `http://127.0.0.1:${server.address().port}/`;
const launch = { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${join(tmp, 'cam.y4m')}`] };
if (process.env.CHROME) launch.executablePath = process.env.CHROME;
const browser = await chromium.launch(launch);
const requests = [], errors = [];
async function open(url, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  await ctx.addInitScript(() => { window.cams = 0; const m = navigator.mediaDevices; if (m) { const g = m.getUserMedia.bind(m); m.getUserMedia = c => { window.cams++; return g(c); }; } });
  ctx.on('request', r => { if (!/^(blob|data):/.test(r.url()) && r.url().split('#')[0] !== url.split('#')[0] && !r.url().endsWith('/favicon.ico')) requests.push(r.url()); });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(url); return p;
}
const load = async (p, name) => { await p.setInputFiles('#file', join(tmp, name)); await p.waitForFunction(() => !/Reading/.test(document.getElementById('status').textContent), null, { timeout: 30000 }); };
const text = (p, s) => p.locator(s).innerText();

try {
  for (const [kind, url] of [['web', web], ['file', pathToFileURL(file).href]]) {
    console.log(kind + ' address');
    const t = await open(url + '#self-test');
    await t.waitForSelector('#selftest[data-result]', { timeout: 90000 });
    ok(await t.getAttribute('#selftest', 'data-result') === 'pass', 'self-test: ' + await text(t, '#testsum'));
    await t.context().close();
  }
  const p = await open(web);
  console.log('photos');
  await load(p, 'one.png'); ok(/Stop/.test(await text(p, '.card h3')) && /almost like a well-known name/.test(await text(p, '.card')), 'lookalike address is a warning');
  if (shots) await p.screenshot({ path: join(shots, 'phone-result.png'), fullPage: true });
  await load(p, 'turned.png'); ok(/Be careful/.test(await text(p, '.card h3')), 'turned code is read');
  await load(p, 'three.png'); ok(await p.locator('.card').count() === 3, 'three codes in one picture are listed');
  await load(p, 'large.png'); ok(await p.locator('.card').count() === 1, '12-megapixel photo is read');
  await load(p, 'bytes.png'); ok(await p.locator('.card').count() === 1, 'code with invalid text is still shown');
  await load(p, 'blank.png'); ok(/No QR code/.test(await text(p, '#status')) && await p.locator('.card').count() === 0, 'picture without a code gives advice');
  const pair = (a, b, w, h, x, y, name) => picture(w, h, [[a, 10, 10, 8], [b, x, y, 8]], name);
  pair('http://192.0.2.10/x.apk', 'https://example.com/menu', 620, 320, 320, 10, 'side.png');
  pair('http://192.0.2.10/x.apk', 'https://example.com/menu', 320, 620, 10, 320, 'stack.png');
  for (const f of ['side.png', 'stack.png']) { await load(p, f); ok(await p.locator('.card').count() === 2, 'two close codes are both read: ' + f); }
  console.log('hostile input');
  await load(p, 'markup.png'); ok(await p.locator('.card img, .card script, .card a').count() === 0 && await p.title() === 'Look Before You Scan', 'markup in a code stays text');
  await load(p, 'bomb.png'); ok(/too many pixels/.test(await text(p, '#status')), 'oversized picture is refused before it is unpacked');
  await load(p, 'vector.svg'); ok(/does not look like a photo/.test(await text(p, '#status')), 'SVG file is refused');
  await load(p, 'broken.png'); ok(/could not be opened|No QR/.test(await text(p, '#status')), 'damaged picture does not crash the page');
  const before = errors.length, asked = requests.length;
  const blocked = await p.evaluate(async () => { const r = []; for (const f of [() => fetch('https://example.com/'), () => new Promise((y, x) => { const i = new Image(); i.onload = y; i.onerror = x; i.src = 'https://example.com/a.png'; })]) try { await f(); r.push(false); } catch { r.push(true); } const s = document.createElement('script'); s.textContent = 'window.owned=1'; document.body.append(s); return [...r, !window.owned]; });
  ok(blocked.every(Boolean), 'browser policy blocks fetch, images and added scripts'); errors.length = before;
  ok(asked === 0, 'zero requests before the deliberate attempts above'); requests.length = asked; // Chromium also reports attempts it blocked
  console.log('camera');
  ok(await p.evaluate(() => window.cams) === 0, 'camera is not requested before a tap');
  await p.click('#start'); await p.waitForSelector('.card', { timeout: 30000 });
  ok(/Stop/.test(await text(p, '.card h3')) && await p.evaluate(() => window.cams === 1 && !document.getElementById('video').srcObject), 'camera reads a code, then turns off');
  console.log('views');
  await p.selectOption('#view', 'analyst'); ok(/URL-02/.test(await text(p, '.card')) && /hxxp:\/\/192\[\.\]0/.test(await text(p, '.card pre >> nth=0')), 'Analyst view shows rule IDs, defanged text and bytes');
  for (const width of [320, 390, 720, 1280]) for (const scheme of ['light', 'dark']) { await p.setViewportSize({ width, height: 800 }); await p.emulateMedia({ colorScheme: scheme }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll at ' + width); }
  ok(true, 'no sideways scroll from 320 to 1280 pixels');
  ok(await p.evaluate(() => [...document.querySelectorAll('button,select')].filter(e => e.offsetParent).every(e => e.offsetHeight >= 48)), 'touch targets are at least 48 pixels tall');
  if (shots) { await p.screenshot({ path: join(shots, 'desktop-dark.png'), fullPage: true }); await p.emulateMedia({ colorScheme: 'light' }); await p.click('#again'); await p.selectOption('#view', 'standard'); await p.screenshot({ path: join(shots, 'desktop.png') }); }
  await p.setViewportSize({ width: 390, height: 844 });
  await load(p, 'one.png');
  await p.selectOption('#view', 'senior');
  ok(await p.locator('.card .line').count() === 1 && await p.locator('.card .flags li').count() === 1 && await p.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)) > 21.9, 'Seniors view is large type with one line and one reason');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Seniors view has no sideways scroll on a phone');
  if (shots) await p.screenshot({ path: join(shots, 'senior.png'), fullPage: true });
  await p.selectOption('#view', 'family');
  ok(/Talk about it together/.test(await text(p, '.card')), 'Family view adds a question to discuss');
  await p.reload();
  ok(await p.inputValue('#view') === 'family', 'chosen view is remembered');
  ok(await p.locator('.stages li').count() === 4 && await p.locator('.after button, .after input, .after a').count() === 0, 'after-you-tap lesson is drawings only, with nothing to press');
  console.log('lessons');
  await p.selectOption('#view', 'standard');
  const openAll = async (scope, count) => {
    const buttons = p.locator(scope + ' [data-sample]');
    ok(await buttons.count() === count, count + ' cards open a sample in ' + scope);
    for (let i = 0; i < count; i++) {
      const name = await buttons.nth(i).getAttribute('data-sample');
      await buttons.nth(i).evaluate(b => b.closest('details').open = true);
      await buttons.nth(i).click();
      await p.waitForFunction(n => document.getElementById('pick').value === n && /in the training sample/.test(document.getElementById('status').textContent), name, { timeout: 30000 });
    }
    ok(true, 'every sample in ' + scope + ' is read');
  };
  await openAll('.forgrown', 23);
  await p.setViewportSize({ width: 320, height: 800 });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'open cards fit a 320 pixel screen');
  await p.setViewportSize({ width: 390, height: 844 });
  if (shots) { await p.evaluate(() => document.querySelectorAll('.lesson').forEach((d, i) => d.open = i === 0)); await p.locator('.lessons').screenshot({ path: join(shots, 'lessons.png') }); }
  console.log('game');
  const playAll = async () => { const seen = []; while (await p.locator('#choices').isVisible()) { seen.push(await text(p, '#round .story')); await p.click('[data-pick=leave]'); assert.equal(await p.locator('#reveal .card').count(), 1); await p.click('#next'); } return seen; };
  await p.click('#reset');
  const first = await playAll();
  ok(first.length === 12 && /best choice 4 of 12/.test(await text(p, '#score')), 'always walking away scores only 4 of 12');
  await p.reload(); ok(/All done/.test(await text(p, '#score')), 'progress is kept');
  await p.click('#again-missed'); ok(/Scene 1 of 8/.test(await text(p, '#score')), 'missed scenes can be replayed');
  const orders = new Set(); for (let i = 0; i < 6; i++) { await p.click('#reset'); orders.add(await text(p, '#round .story')); }
  ok(orders.size > 1, 'scenes are shuffled');
  console.log('before and after check');
  const answer = async pick => { for (let i = 0; i < 5; i++) await p.check(`#q${i}-${pick(i)}`); await p.click('#quizgo'); };
  await answer(() => 0); ok(/Before: 2 of 5/.test(await text(p, '#quizsay')), 'starting score is saved');
  await p.reload(); ok(/Before: 2 of 5/.test(await text(p, '#quizsay')), 'starting score survives a reload');
  await answer(i => [1, 0, 2, 2, 0][i]); ok(/Before: 2 of 5\. After: 5 of 5/.test(await text(p, '#quizsay')), 'after score is compared');
  await p.click('#quizreset'); ok(await p.locator('#quiz').isVisible(), 'check can be started over');
  console.log('kids');
  await p.selectOption('#view', 'kids');
  ok(!await p.locator('#choose').isVisible() && !await p.locator('#start').isVisible() && await p.locator('a[href^=http]:visible').count() === 0, 'Kids mode has no camera, photo button or outside links');
  await p.setInputFiles('#file', join(tmp, 'one.png')); await p.waitForTimeout(800);
  ok(await p.locator('#results .card').count() === 0, 'Kids mode reads no pictures');
  ok(await p.locator('.forgrown:visible, .samples:visible, .quizbox:visible').count() === 0, 'Kids mode hides grown-up lessons, sample list and quiz');
  await openAll('.forkids', 6);
  await p.click('#reset'); const kidStories = await playAll();
  ok(kidStories.length === 9 && !/bank|crypto|work email/i.test(kidStories.join(' ')) && /All done/.test(await text(p, '#score')), 'Kids game has nine age-fit scenes and no score');
  await p.click('#reset'); let marked = 0;
  while (await p.locator('#choices').isVisible()) { await p.click('[data-pick=check]'); if (/A better choice/.test(await text(p, '#reveal'))) marked++; assert.ok(/grown-up/.test(await text(p, '#reveal'))); await p.click('#next'); }
  ok(marked === 0, 'a child who asks first is never marked wrong');
  ok(await p.locator('#whatnow').isVisible() && /not in trouble/.test(await text(p, '#whatnow')) && !/bank/.test(await text(p, '#whatnow')), 'Kids get simple after-scan help');
  await p.selectOption('#view', 'standard'); await p.click('#reset'); await p.click('[data-pick=leave]');
  ok(!await p.locator('#reveal .card').isVisible() && await p.locator('#reveal summary').isVisible(), 'the scene answer leads and the code result is folded away');
  await p.locator('#lesson-sticker').evaluate(d => d.open = true); await p.click('#lesson-sticker [data-sample]'); await p.waitForSelector('#lessonnote:not([hidden])');
  ok(/Sticker on top/.test(await text(p, '#lessonnote')), 'a lesson sample keeps the lesson advice beside the result');
  ok(await p.evaluate(() => !!(document.querySelector('.quizbox').compareDocumentPosition(document.querySelector('.how')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'the check comes before the teaching');
  await p.selectOption('#view', 'kids');
  await p.evaluate(() => location.hash = 'facilitator'); ok(!await p.locator('#facilitator').isVisible(), 'facilitator page stays closed in Kids mode');
  await p.evaluate(() => location.hash = '');
  console.log('printables');
  await p.selectOption('#view', 'standard'); await p.setViewportSize({ width: 1000, height: 1200 });
  for (const id of ['print-fridge', 'print-family', 'print-workshop']) {
    await p.evaluate(h => location.hash = h, id); await p.waitForSelector('#' + id + ':not([hidden])');
    for (const format of ['Letter', 'A4']) { const pdf = (await p.pdf({ format, preferCSSPageSize: false })).toString('latin1'); ok((pdf.match(/\/Type\s*\/Page\b/g) || []).length === 1, id + ' fits one ' + format + ' page'); }
    if (shots) await p.screenshot({ path: join(shots, id + '.png') });
  }
  await p.evaluate(() => location.hash = 'facilitator'); ok(await p.locator('#facilitator canvas').count() === 4, 'facilitator page shows four codes');
  if (shots) { await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: join(shots, 'facilitator.png') }); await p.evaluate(() => location.hash = ''); await p.locator('.game').screenshot({ path: join(shots, 'game.png') }); }
  console.log('accessibility (automated WCAG checks)');
  await p.evaluate(readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'));
  const axe = async what => { const found = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map(v => v.id + ' @ ' + v.nodes.slice(0, 3).map(x => x.target.join(' ')).join(', '))); assert.deepEqual(found, [], what + ': ' + found.join('; ')); ok(true, 'no automated violations: ' + what); };
  await p.setViewportSize({ width: 390, height: 844 });
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    for (const v of ['standard', 'senior', 'kids', 'analyst']) {
      await p.evaluate(() => location.hash = ''); await p.selectOption('#view', v);
      await p.evaluate(() => { document.querySelectorAll('.lesson').forEach((d, i) => d.open = i < 2); document.getElementById('reset').click(); document.querySelector('[data-pick=go]').click(); });
      await axe(v + ' view, ' + scheme);
    }
    await p.selectOption('#view', 'standard');
    for (const h of ['print-fridge', 'facilitator', 'self-test']) { await p.evaluate(x => location.hash = x, h); if (h === 'self-test') await p.waitForSelector('#selftest[data-result]'); await axe(h + ', ' + scheme); }
    await p.evaluate(() => location.hash = '');
  }
  await p.emulateMedia({ colorScheme: 'light' });
  await p.reload(); const reached = new Set();
  for (let i = 0; i < 60; i++) { await p.keyboard.press('Tab'); reached.add(await p.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim().slice(0, 30))); }
  ok(['choose', 'start', 'view', 'reset', 'q0-0', 'quizgo'].every(x => reached.has(x)), 'main controls are reachable by keyboard');
  ok(requests.length === 0, 'zero network requests across every step ' + requests.join(' '));
  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  console.log(`browser: ${n} checks passed (${browser.version()})`);
} finally { await browser.close(); server.close(); }
