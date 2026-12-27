/* Build SCAN-20261227-0623Z | Stamped 2026-12-27T06:23:36Z */
/* Rule engine tests: every fixture, coverage, sample safety and random hostile text. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const SCAN = require('../src/core.js'), FIX = require('../src/fixtures.js');
let n = 0; const ok = (v, m) => { n++; assert.ok(v, m); }, eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const ids = r => [...new Set(r.flags.map(f => f.id))].sort();

for (const f of FIX) { const r = SCAN.inspect(f.text); eq([r.type, ids(r)], [f.type, f.rules], f.name); }
ok(SCAN.inspect('https://example.com/', { partial: true }).verdict.level === 'caution', 'a partly read code never gets the all-clear');
for (const r of SCAN.RULES) { ok(r.id === 'READ-01' || FIX.some(f => f.rules.includes(r.id)), 'no fixture for ' + r.id); ok(r.say.plain && r.say.analyst); }
for (const t of Object.keys(SCAN.TYPES)) ok(FIX.some(f => f.type === t), 'no fixture for type ' + t);
ok(!/\bsafe\b/i.test(JSON.stringify([SCAN.VERDICT, SCAN.TYPES, SCAN.RULES])), 'a result says safe');

// Plan section 6: samples use reserved names and numbers only
for (const f of FIX.filter(x => x.sample)) {
  for (const [, h] of f.text.matchAll(/https?:\/\/(?:[^/@]*@)?([^/?#\s]+)/g)) ok(/(^|\.)(example\.(com|org)|[a-z0-9-]+\.test|[a-z0-9-]+\.invalid)$/.test(h) || h === '192.0.2.10', f.name + ' uses ' + h);
  for (const [p] of f.text.matchAll(/\+1\d{10}|\d{3}-\d{3}-\d{4}/g)) ok(/55501\d\d$/.test(p.replace(/\D/g, '')), f.name + ' uses ' + p);
}

// Reading levels: every type and rule has the short and family wording, at about grade 6 or below
for (const [k, t] of Object.entries(SCAN.TYPES)) ok(t.short && t.talk, 'wording missing for ' + k);
for (const r of SCAN.RULES) ok(r.say.short, 'short wording missing for ' + r.id);
const syl = w => Math.max(1, (w.toLowerCase().replace(/(?:es|ed|e)$/, '').match(/[aeiouy]+/g) || []).length);
const grade = list => { const s = list.join(' '), w = s.match(/[A-Za-z'’-]+/g), n = s.match(/[.?!]+/g).length; return 0.39 * w.length / n + 11.8 * w.reduce((a, x) => a + syl(x), 0) / w.length - 15.59; };
const levels = { seniors: [...Object.values(SCAN.TYPES).flatMap(t => [t.short, t.act]), ...SCAN.RULES.map(r => r.say.short)], family: [...Object.values(SCAN.TYPES).flatMap(t => [t.does, t.act, t.talk]), ...SCAN.RULES.map(r => r.say.plain)] };
for (const [k, list] of Object.entries(levels)) { console.log(`reading grade, ${k}: ${grade(list).toFixed(1)}`); ok(grade(list) <= 6.5, k + ' wording reads above grade 6'); }

// The page never asks for sensors or reads device details (the camera for scanning is the one exception)
const { readFileSync } = await import('node:fs');
const own = ['core', 'ui', 'worker', 'lessons', 'rounds', 'quiz'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('');
ok(!/geolocation|DeviceMotion|DeviceOrientation|Notification|userAgent|sendBeacon|XMLHttpRequest|WebSocket|\bfetch\(/.test(own), 'page code touches a sensor, device detail or network call');
eq(own.match(/getUserMedia\(/g).length, 1, 'one camera request only'); ok(/audio: false/.test(own));

// Lessons: every row of plan sections 4a and 4b has a card with a harmless sample
const { SCAN_LESSONS: L, SCAN_SOURCES: SRC, SCAN_SCENES: SC } = require('../src/lessons.js');
eq(['type', 'trick', 'kid'].map(g => L.filter(l => l.group === g).length), [15, 8, 6], 'card count');
for (const l of L.filter(l => l.group === 'kid')) ok(/grown-up/.test(l.move), 'kid card does not end with a grown-up: ' + l.id);
for (const l of L) { ok(l.see && l.does && l.tell && l.move && SC[l.scene], 'incomplete card ' + l.id); if (l.group !== 'note') ok(FIX.some(f => f.sample && f.name === l.sample), 'no harmless sample for ' + l.id); if (l.source) ok(SRC[l.source], 'bad source ' + l.id); }
eq(new Set(L.map(l => l.id)).size, L.length, 'unique ids');
const cards = L.flatMap(l => [l.see, l.does, l.tell, l.move]); console.log(`reading grade, lessons: ${grade(cards).toFixed(1)}`); ok(grade(cards) <= 6.5);

// Spot the trap: at least ten scenes, each on a harmless sample
const R = require('../src/rounds.js');
for (const [who, each] of [['adult', 4], ['kid', 3]]) for (const best of ['go', 'check', 'leave']) ok(R.filter(r => (r.who === who || r.who === 'both') && r.best === best).length >= each, `not enough ${best} scenes for ${who}`);
for (const r of R.filter(r => r.who !== 'adult')) ok(!/bank|crypto|work email|password/i.test(r.story + r.why), 'grown-up topic in a kid scene: ' + r.story);
for (const r of R.filter(r => r.best === 'go')) eq(SCAN.inspect(FIX.find(f => f.name === r.sample).text).verdict.level, 'none', 'a scan-it scene shows a warning: ' + r.story);
const QZ = require('../src/quiz.js'); ok(QZ.length === 5 && QZ.every(([q, a, i]) => q && a.length === 3 && a[i]) && new Set(QZ.map(q => q[2])).size === 3, 'quiz shape and mixed answer positions');
for (const r of R) ok(SC[r.scene] && ['go', 'check', 'leave'].includes(r.best) && r.story && r.why && FIX.some(f => f.sample && f.name === r.sample), 'bad round ' + r.story);
ok(grade(R.flatMap(r => [r.story, r.why])) <= 6.5, 'game wording reads above grade 6');

// Defanged text never holds a live link
for (const f of FIX) ok(!/https?:\/\//i.test(SCAN.defang(f.text)), 'live link after defang: ' + f.name);

// Severity and ordinary sites
const level = t => SCAN.inspect(t).verdict.level;
eq(level('https://example.com/'), 'none'); eq(level('http://example.com/'), 'caution'); eq(level('https://192.0.2.1/'), 'warning');
for (const u of ['https://www.amazon.co.uk/x', 'https://support.apple.com/', 'https://pineapple.org/', 'https://purchase.example.com/', 'https://www.gov.uk/', 'https://example.museum/']) eq(level(u), 'none', u);

// Hostile text: never throws, always gives a verdict, stays quick
let seed = 7; const rnd = m => (seed = seed * 1103515245 + 12345 & 0x7fffffff) % m;
const bits = ['http://', 'https://', '%', '%ff', '@', '\\', ':', ';', '\u0000', '\u202e', 'xn--', 'xn--a-', '.', '/', '?', '#', '&', '=', 'WIFI:', 'S:', 'BEGIN:VCARD\n', 'TEL', '__proto__', 'constructor', 'data:', 'otpauth://', 'sms:', '\ud800', '😀', 'а', 'a', '1', ' ', '\n', '['];
const t0 = Date.now();
for (let i = 0; i < 20000; i++) { let s = ''; for (let k = rnd(30); k >= 0; k--) s += bits[rnd(bits.length)]; const r = SCAN.inspect(s); assert.ok(r.verdict.title && r.about.name); SCAN.defang(s); }
n++;
for (const big of ['a'.repeat(1e6), 'https://' + 'a.'.repeat(5e5), 'https://a.test/?' + '&u=//x'.repeat(1e5), 'BEGIN:VCARD\n' + 'TEL:1\n'.repeat(1e5), 'https://xn--' + 'z'.repeat(1e5), '1 '.repeat(5e5), 'mailto:' + '%'.repeat(1e5)]) { const t = Date.now(); SCAN.defang(SCAN.inspect(big).text); ok(Date.now() - t < 1000, 'slow input ' + big.slice(0, 20)); }
console.log(`unit: ${n} checks passed, 20,000 random inputs, ${Date.now() - t0} ms`);
