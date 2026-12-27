/* Build SCAN-20261227-0623Z | Stamped 2026-12-27T06:23:36Z */
/* Page behaviour. Decoded content only ever reaches the page through textContent. */
{
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const MAX_FILE = 25e6, MAX_PIXELS = 70e6, MAX_SIDE = 2400, TIME_LIMIT = 15000;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage is optional */ } } };

  /* ---------- decoding ---------- */
  let worker = null, job = 0, pending = null;
  function getWorker() {
    if (worker) return worker;
    const src = $('decoder').textContent + '\n' + $('finder').textContent;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = e => { if (!pending || e.data.id !== pending.id) return; if (e.data.done) pending.end(false); else pending.codes.push(e.data.code); };
    worker.onerror = e => { e.preventDefault(); if (pending) pending.end(true); };
    return worker;
  }
  function decode(img, many) {
    if (pending) pending.end(true);
    return new Promise(done => {
      const p = pending = { id: ++job, codes: [] };
      const timer = setTimeout(() => p.end(true), TIME_LIMIT);
      p.end = failed => { clearTimeout(timer); if (pending === p) pending = null; if (failed && worker) { worker.terminate(); worker = null; } done({ codes: p.codes, failed }); };
      try { getWorker().postMessage({ id: p.id, px: img.data.buffer, w: img.width, h: img.height, many }, [img.data.buffer]); } catch { p.end(true); }
    });
  }
  function pixels(source, w, h, maxSide) {
    const k = Math.min(1, maxSide / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(source, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  }

  // Read the picture's size from its header before unpacking it, so a tiny file cannot fill the memory.
  function headerSize(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length;
    const tag = (o, s) => o + s.length <= n && [...s].every((ch, i) => b[o + i] === ch.charCodeAt(0));
    if (n < 30) return null;
    if (tag(1, 'PNG')) return [v.getUint32(16), v.getUint32(20)];
    if (tag(0, 'GIF8')) return [v.getUint16(6, true), v.getUint16(8, true)];
    if (tag(0, 'BM')) return [Math.abs(v.getInt32(18, true)), Math.abs(v.getInt32(22, true))];
    if (tag(0, 'RIFF') && tag(8, 'WEBP')) {
      if (tag(12, 'VP8X')) return [1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(26, true) >>> 8 & 0xffffff)];
      if (tag(12, 'VP8L')) { const x = v.getUint32(21, true); return [1 + (x & 0x3fff), 1 + (x >>> 14 & 0x3fff)]; }
      return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let o = 2; o + 9 < n;) {
        if (b[o] !== 0xff) { o++; continue; }
        const m = b[o + 1];
        if (m === 0xff) { o++; continue; }
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(o + 7), v.getUint16(o + 5)];
        if (m === 1 || (m >= 0xd0 && m <= 0xd9)) { o += 2; continue; }
        o += 2 + v.getUint16(o + 2);
      }
      return null;
    }
    if (tag(4, 'ftyp')) { // HEIC and AVIF: take the largest declared size
      let best = null;
      for (let o = 8; o + 16 < Math.min(n, 1e6); o++) if (tag(o, 'ispe')) { const s = [v.getUint32(o + 8), v.getUint32(o + 12)]; if (!best || s[0] * s[1] > best[0] * best[1]) best = s; }
      return best;
    }
    return null;
  }

  /* ---------- messages and results ---------- */
  const say = (msg, bad) => { $('status').textContent = msg; $('status').className = bad ? 'bad' : ''; if (bad) $('status').scrollIntoView({ block: 'center' }); };
  const view = () => $('view').value;
  const analyst = () => view() === 'analyst';
  const kids = () => view() === 'kids';

  /* ---------- read aloud: only voices that run on the device, so no words leave it ---------- */
  const voice = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).find(v => v.localService && /^en/i.test(v.lang));
  const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  function speak(words) {
    const v = voice(); if (!v) return;
    hush();
    const u = new SpeechSynthesisUtterance(words); u.voice = v; u.rate = 0.9; speechSynthesis.speak(u);
  }
  let shown = [];

  function hexDump(bytes) {
    const rows = [];
    for (let i = 0; i < Math.min(bytes.length, 512); i += 8) {
      const part = bytes.slice(i, i + 8);
      rows.push(i.toString(16).padStart(4, '0') + '  ' + part.map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(24) + ' ' + part.map(b => b > 31 && b < 127 ? String.fromCharCode(b) : '.').join(''));
    }
    if (bytes.length > 512) rows.push('… ' + (bytes.length - 512) + ' more bytes');
    return rows.join('\n');
  }
  const LEVEL = { warning: 'Warning', caution: 'Caution', info: 'Note' };

  function card(code, index, total) {
    const r = SCAN.inspect(code.text, { partial: code.partial }), a = el('article', 'card ' + r.verdict.level);
    const head = el('header');
    if (total > 1) head.append(el('p', 'count', 'Code ' + (index + 1) + ' of ' + total));
    head.append(el('h3', '', r.verdict.title));
    a.append(head);
    const body = el('div', 'body');
    const facts = el('dl', 'facts');
    const fact = (k, v, cls) => { const d = el('div'); d.append(el('dt', '', k), el('dd', cls || '', v)); facts.append(d); };
    const senior = view() === 'senior' || kids();
    if (senior) body.append(el('p', 'line', r.about.short));
    else { fact('What it is', r.about.name); fact('What a phone would do', r.about.does); }
    const main = r.links[0];
    if (main && !r.fields.some(f => f[0] === 'Network')) fact(r.links.length > 1 ? 'Where the first link goes' : 'Where it goes', SCAN.defang(SCAN.clip(main.hostShown, 200)) + (main.host !== main.hostShown ? ' (really ' + SCAN.defang(SCAN.clip(main.host, 200)) + ')' : ''), 'mono');
    body.append(facts);

    if (r.flags.length) {
      body.append(el('h4', '', senior ? 'The main reason' : 'What we noticed'));
      const ul = el('ul', 'flags');
      const seen = new Set();
      for (const f of senior ? r.flags.slice(0, 1) : r.flags) {
        if (!analyst() && seen.has(f.id)) continue;
        seen.add(f.id);
        const li = el('li', f.severity);
        li.append(el('b', '', LEVEL[f.severity]), el('span', '', senior ? f.say.short : f.say.plain));
        if (analyst()) li.append(el('small', '', f.id + (f.host ? ' on ' + SCAN.defang(f.host) : '') + '. ' + f.say.analyst + (f.why ? ' Evidence: ' + SCAN.defang(f.why) + '.' : '')));
        ul.append(li);
      }
      body.append(ul);
    }
    const act = el('div', 'act'); const advice = kids() ? 'Show a grown-up before you do anything.' : r.about.act;
    act.append(el('h4', '', 'What to do'), el('p', '', advice)); body.append(act);
    if (view() === 'family') { const t = el('div', 'act talk'); t.append(el('h4', '', 'Talk about it together'), el('p', '', r.about.talk)); body.append(t); }
    if (voice()) {
      const b = el('button', 'solid aloud', 'Read it aloud'); b.type = 'button';
      b.addEventListener('click', () => speak([r.verdict.title, senior ? r.about.short : r.about.does, 'What to do.', advice].join(' ')));
      body.append(b);
    }

    if (analyst()) {
      const d = el('section', 'deep');
      d.append(el('h4', '', 'Parsed fields'));
      const dl = el('dl', 'fields');
      for (const [k, v] of r.fields) dl.append(el('dt', '', k), el('dd', 'mono', SCAN.defang(SCAN.clip(v, 400))));
      d.append(dl);
      d.append(el('h4', '', 'Decoded text, defanged'), el('pre', '', SCAN.defang(SCAN.clip(r.text, SCAN.MAX_TEXT)) || '(empty)'));
      const bytes = code.bytes || Array.from(new TextEncoder().encode(r.text));
      d.append(el('h4', '', 'Raw bytes' + (code.version ? ', QR version ' + code.version : '')), el('pre', '', hexDump(bytes) || '(empty)'));
      if (code.odd) d.append(el('p', '', 'The bytes are not valid UTF-8, so they are shown as Latin-1. Other scanners may read this code differently.'));
      body.append(d);
    }
    a.append(body);
    return a;
  }
  function draw() { hush(); $('results').replaceChildren(...shown.map((c, i) => card(c, i, shown.length))); $('again').hidden = !shown.length; }
  function show(codes, from) {
    shown = codes; draw();
    say(codes.length > 1 ? 'Found ' + codes.length + ' codes ' + from + '. Each one is explained below.' : 'Read one code ' + from + '. Nothing was opened.');
    $('results').focus({ preventScroll: true });
    $('answer').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function clear() { shown = []; $('lessonnote').hidden = true; draw(); }

  async function readFile(file) {
    stopCamera(); clear();
    if (!file || kids()) return;
    const mine = ++reading;
    if (file.size > MAX_FILE) return say('That picture is too large. Try a screenshot of it instead.', true);
    say('Reading the picture on this device…');
    let img;
    try {
      const size = headerSize(new Uint8Array(await file.slice(0, 1e6).arrayBuffer()));
      if (!size || !size[0] || !size[1]) return say('This file does not look like a photo. Use a JPEG or PNG picture, or a screenshot.', true);
      if (size[0] * size[1] > MAX_PIXELS) return say('That picture has too many pixels to open here. Try a screenshot of it instead.', true);
      img = await createImageBitmap(file);
      if (mine !== reading) return img.close();
    } catch { return say('This picture could not be opened. Try a screenshot of it instead.', true); }
    const data = pixels(img, img.width, img.height, MAX_SIDE); img.close();
    const { codes, failed } = await decode(data, true);
    if (mine !== reading || kids()) return;
    if (failed) for (const c of codes) c.partial = true;
    if (codes.length) {
      show(codes, 'in the picture');
      $('status').textContent += failed ? ' Reading stopped early, so other codes may be missing.' : ' If the picture holds more codes than this, crop to one and try again.';
      return;
    }
    say(failed ? 'This picture took too long to read. Crop it so the code fills most of it, then try again.' : 'No QR code could be read. Crop the picture so the code fills most of it, or take a sharper one.', true);
  }

  let reading = 0;

  /* ---------- camera: only after a tap ---------- */
  let stream = null, session = 0;
  function stopCamera() {
    session++;
    if (stream) for (const t of stream.getTracks()) t.stop();
    stream = null; $('video').srcObject = null; $('camera').hidden = true; $('start').hidden = false;
  }
  async function startCamera() {
    clear(); stopCamera();
    if (kids()) return;
    const mine = session;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return say('The camera is not available on this page. Choose a photo instead.', true);
    say('Your browser will ask to use the camera. The picture stays on this device.');
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 } } }); }
    catch { return say('The camera did not start. You can choose a photo instead.', true); }
    if (mine !== session) { for (const t of s.getTracks()) t.stop(); return; }
    stream = s; const v = $('video'); v.srcObject = s; $('camera').hidden = false; $('start').hidden = true; $('stop').focus();
    try { await v.play(); } catch { /* the loop below waits for frames */ }
    say('Point the camera at the code. Nothing will open.');
    while (mine === session) {
      if (v.videoWidth) {
        const { codes } = await decode(pixels(v, v.videoWidth, v.videoHeight, 900), false);
        if (mine !== session) return;
        if (codes.length) {
          const all = await decode(pixels(v, v.videoWidth, v.videoHeight, 1600), true);
          if (mine !== session) return;
          stopCamera();
          return show(all.codes.length ? all.codes : codes, 'with the camera');
        }
      }
      await new Promise(r => setTimeout(r, 150));
    }
  }

  /* ---------- training samples: drawn from stored dots, always labeled ---------- */
  function sampleCanvas(s) {
    const bits = atob(s.dots), q = 4, px = Math.max(4, Math.floor(420 / (s.size + q * 2))), side = (s.size + q * 2) * px, c = document.createElement('canvas');
    c.width = side; c.height = side + 44;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    for (let i = 0; i < s.size * s.size; i++) if (bits.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1) g.fillRect((i % s.size + q) * px, (Math.floor(i / s.size) + q) * px, px, px);
    g.fillStyle = '#c4320a'; g.fillRect(0, side, side, 44);
    g.fillStyle = '#fff'; g.font = '700 24px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TRAINING SAMPLE', side / 2, side + 23);
    return c;
  }
  const readCanvas = async c => decode(c.getContext('2d').getImageData(0, 0, c.width, c.height), true);
  async function trySample() {
    const s = SCAN_SAMPLES[$('pick').selectedIndex]; if (!s) return;
    stopCamera(); clear();
    const c = sampleCanvas(s); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Training sample code: ' + s.name);
    $('sampleart').replaceChildren(c);
    say('Reading the sample…');
    const { codes } = await readCanvas(c);
    if (codes.length) show(codes, 'in the training sample'); else say('The sample could not be read in this browser.', true);
  }

  /* ---------- self-test, at #self-test ---------- */
  async function selfTest() {
    const box = $('selftest'), rows = [];
    $('testsum').textContent = 'Running…';
    const check = (name, ok, note) => rows.push([name, ok, note || '']);
    for (const f of SCAN_FIXTURES) {
      const r = SCAN.inspect(f.text), got = [...new Set(r.flags.map(x => x.id))].sort();
      check('Rules: ' + f.name, r.type === f.type && got.join() === f.rules.join(), r.type + ' [' + got.join(', ') + ']');
    }
    for (const s of SCAN_SAMPLES) {
      const f = SCAN_FIXTURES.find(x => x.name === s.name), { codes } = await readCanvas(sampleCanvas(s));
      check('Picture: ' + s.name, codes.length === 1 && codes[0].text === f.text, codes.length + ' code(s) read');
    }
    const trial = card({ text: '<img src=x onerror=alert(1)> https://example.com/' }, 0, 1);
    check('Markup is shown as text', !trial.querySelector('img,a,script,iframe'));
    check('No result claims a code is safe', !/\bsafe\b/i.test(JSON.stringify([SCAN.VERDICT, SCAN.TYPES, SCAN.RULES])));
    const bad = rows.filter(r => !r[1]).length;
    $('testsum').textContent = bad ? bad + ' of ' + rows.length + ' checks failed' : 'All ' + rows.length + ' checks passed';
    $('testrows').replaceChildren(...rows.map(([n, ok, note]) => { const tr = el('tr', ok ? '' : 'fail'); tr.append(el('td', '', ok ? 'Pass' : 'Fail'), el('td', '', n), el('td', '', note)); return tr; }));
    box.dataset.result = bad ? 'fail' : 'pass';
  }
  function route() {
    const h = location.hash.slice(1), page = h === 'self-test' ? $('selftest') : /^(print-(fridge|family|workshop)|facilitator)$/.test(h) && !kids() ? $(h) : null;
    for (const m of [$('selftest'), $('facilitator'), ...document.querySelectorAll('.sheet')]) m.hidden = m !== page;
    $('inspector').hidden = !!page;
    if (page) {
      stopCamera(); hush(); scrollTo(0, 0);
      const h1 = page.querySelector('h1'); h1.tabIndex = -1; h1.focus(); document.title = h1.textContent + ', Look Before You Scan';
    } else document.title = 'Look Before You Scan';
    if (h === 'self-test') selfTest();
  }

  /* ---------- wiring ---------- */
  $('pick').append(...SCAN_SAMPLES.map(s => el('option', '', s.name)));
  $('choose').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; readFile(f); });
  $('start').addEventListener('click', startCamera);
  $('stop').addEventListener('click', () => { stopCamera(); say('Camera off.'); $('start').focus(); });
  $('try').addEventListener('click', trySample);
  for (const b of document.querySelectorAll('[data-sample]')) b.addEventListener('click', () => {
    $('pick').selectedIndex = SCAN_SAMPLES.findIndex(s => s.name === b.dataset.sample);
    const l = SCAN_LESSONS.find(x => 'lesson-' + x.id === b.closest('details').id);
    trySample().then(() => {
      $('lessonnote').textContent = 'From the lesson "' + l.title + '": ' + l.move + ' The result below only reads the code. It cannot see stickers, stories or who gave it to you.';
      $('lessonnote').hidden = false;
    });
  });
  $('again').addEventListener('click', () => { clear(); $('sampleart').replaceChildren(); say('Ready for another code.'); $(kids() ? 'view' : 'choose').focus(); scrollTo(0, 0); });
  const setView = v => { $('view').value = v; if (!$('view').value) $('view').value = 'standard'; document.body.dataset.view = document.documentElement.dataset.view = view(); if (kids()) { stopCamera(); reading++; } };
  setView(store.get('scan-view') || (store.get('scan-analyst') === '1' ? 'analyst' : 'standard'));
  $('view').addEventListener('change', () => { setView(view()); store.set('scan-view', view()); if (kids()) { clear(); $('sampleart').replaceChildren(); say('Kids mode is on.'); } else draw(); playRound(); });
  if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', draw);
  document.addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])][0]; if (f) { e.preventDefault(); readFile(f); } });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) readFile(f); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) { stopCamera(); say('Camera off.'); } });

  /* ---------- spot the trap ---------- */
  const player = () => kids() ? 'kid' : 'adult';
  const EACH = { adult: 4, kid: 3 };
  const LABELS = { adult: { go: 'Scan it', check: 'Check first', leave: 'Walk away' }, kid: { go: 'OK with a grown-up', check: 'Ask first', leave: 'Walk away' } };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fits = i => SCAN_ROUNDS[i].who === 'both' || SCAN_ROUNDS[i].who === player();
  const deal = () => shuffle(['go', 'check', 'leave'].flatMap(k => shuffle(SCAN_ROUNDS.map((r, i) => i).filter(i => fits(i) && SCAN_ROUNDS[i].best === k)).slice(0, EACH[player()])));
  let game;
  const key = () => 'scan-game-' + player();
  const keep = () => store.set(key(), JSON.stringify(game));
  function load() {
    try {
      const g = JSON.parse(store.get(key())), list = x => Array.isArray(x) && x.every(i => Number.isInteger(i) && i >= 0 && i < SCAN_ROUNDS.length && fits(i));
      if (list(g.order) && list(g.missed) && g.order.length && Number.isInteger(g.turn) && g.turn >= 0 && g.turn <= g.order.length && Number.isInteger(g.right) && g.right >= 0 && g.right <= g.turn) return g;
    } catch { /* no saved game */ }
    return { order: deal(), turn: 0, right: 0, missed: [] };
  }
  const restart = order => { game = { order, turn: 0, right: 0, missed: [] }; keep(); playRound(); };
  function playRound() {
    game = game && game.who === player() ? game : { ...load(), who: player() };
    const r = SCAN_ROUNDS[game.order[game.turn]];
    $('reveal').replaceChildren(); $('next').hidden = true; $('choices').hidden = !r; $('again-missed').hidden = !!r || !game.missed.length; $('newgame').hidden = !!r;
    for (const b of $('choices').children) { b.disabled = false; b.textContent = LABELS[player()][b.dataset.pick]; }
    $('score').textContent = r ? 'Scene ' + (game.turn + 1) + ' of ' + game.order.length + '.' + (kids() ? '' : ' ' + game.right + ' best choices so far.') : kids() ? 'All done. Well done for thinking first.' : 'All done. You made the best choice ' + game.right + ' of ' + game.order.length + ' times.';
    if (!r) return $('round').replaceChildren();
    const art = el('div', 'art'); art.append(new DOMParser().parseFromString(SCAN_SCENES[r.scene].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml').documentElement);
    $('round').replaceChildren(art, el('p', 'story', r.story));
  }
  function choose(pick) {
    const index = game.order[game.turn], r = SCAN_ROUNDS[index]; if (!r || !$('next').hidden) return;
    for (const b of $('choices').children) b.disabled = true;
    const good = pick === r.best || (kids() && pick === 'check');
    if (good) game.right++; else game.missed.push(index);
    const verdict = el('div', 'act');
    verdict.append(el('h4', '', good ? (pick === r.best ? 'Good choice.' : 'Asking is always a good choice.') : 'A better choice: ' + LABELS[player()][r.best] + '.'), el('p', '', (pick === r.best ? '' : good ? 'For this one you could also pick: ' + LABELS[player()][r.best] + '. ' : '') + r.why));
    if (kids()) verdict.append(el('p', '', 'Show a grown-up before you scan a real code.'));
    const more = el('details', 'codeonly');
    more.append(el('summary', '', 'What the code alone shows'), el('p', '', 'The page only reads the code. It cannot see stickers, stories or who gave it to you.'), card({ text: SCAN_FIXTURES.find(f => f.name === r.sample).text }, 0, 1));
    $('reveal').replaceChildren(verdict, more);
    game.turn++; keep(); $('next').hidden = false;
    $('score').textContent = kids() ? 'Scene ' + game.turn + ' of ' + game.order.length + ' done.' : game.right + ' best choices out of ' + game.turn + '.';
    verdict.tabIndex = -1; verdict.focus();
  }
  for (const b of $('choices').children) b.addEventListener('click', () => choose(b.dataset.pick));
  const toTop = () => { $('gameh').tabIndex = -1; $('gameh').focus(); };
  $('next').addEventListener('click', () => { playRound(); toTop(); });
  $('again-missed').addEventListener('click', () => { restart(shuffle([...game.missed])); toTop(); });
  $('newgame').addEventListener('click', () => { restart(deal()); toTop(); });
  $('reset').addEventListener('click', () => restart(deal()));
  playRound();

  /* ---------- before-and-after check: only the two scores are kept, in this browser ---------- */
  let scores = {};
  try { const q = JSON.parse(store.get('scan-quiz')); for (const k of ['before', 'after']) if (Number.isInteger(q[k]) && q[k] >= 0 && q[k] <= SCAN_QUIZ.length) scores[k] = q[k]; } catch { /* none yet */ }
  function drawQuiz(note) {
    const step = scores.before === undefined ? 'before' : scores.after === undefined ? 'after' : '';
    const n = SCAN_QUIZ.length;
    $('quizsay').textContent = note || (step === 'before' ? 'Answer these before you learn. You will try them again later.' : step === 'after' ? 'Before: ' + scores.before + ' of ' + n + '. After the lessons and the game, answer them again.' : 'Before: ' + scores.before + ' of ' + n + '. After: ' + scores.after + ' of ' + n + '.');
    $('quiz').hidden = !step;
    $('quizreset').hidden = step === 'before';
    $('quiz').reset();
    $('quizgo').textContent = step === 'after' ? 'Check my answers again' : 'Save my starting score';
  }
  $('questions').append(...SCAN_QUIZ.map(([q, answers], i) => {
    const f = el('fieldset'); f.append(el('legend', '', q));
    answers.forEach((a, j) => { const l = el('label'), x = el('input'); x.type = 'radio'; x.name = 'q' + i; x.id = 'q' + i + '-' + j; x.value = j; x.required = true; l.append(x, ' ' + a); f.append(l); });
    return f;
  }));
  $('quiz').addEventListener('submit', e => {
    e.preventDefault();
    const wrong = SCAN_QUIZ.map((q, i) => Number(new FormData($('quiz')).get('q' + i)) === q[2] ? null : i + 1).filter(Boolean);
    const step = scores.before === undefined ? 'before' : 'after';
    scores[step] = SCAN_QUIZ.length - wrong.length; store.set('scan-quiz', JSON.stringify(scores));
    drawQuiz(step === 'after' ? 'Before: ' + scores.before + ' of ' + SCAN_QUIZ.length + '. After: ' + scores.after + ' of ' + SCAN_QUIZ.length + '.' + (wrong.length ? ' Look again at question ' + wrong.join(', ') + ': ' + wrong.map(i => SCAN_QUIZ[i - 1][1][SCAN_QUIZ[i - 1][2]]).join('; ') + '.' : '') : '');
    $('quizsay').tabIndex = -1; $('quizsay').focus();
  });
  $('quizreset').addEventListener('click', () => { scores = {}; store.set('scan-quiz', '{}'); drawQuiz(); });
  drawQuiz();

  /* ---------- facilitator codes and printing ---------- */
  for (const li of document.querySelectorAll('[data-show]')) {
    const s = SCAN_SAMPLES.find(x => x.name === li.dataset.show), d = el('details'), f = SCAN_FIXTURES.find(x => x.name === s.name), r = SCAN.inspect(f.text);
    const c = sampleCanvas(s); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Training sample code: ' + s.name);
    d.append(el('summary', '', 'Show the answer'), el('p', '', r.verdict.title + ' ' + r.about.short + ' ' + r.about.act));
    li.append(c, d);
  }
  for (const b of document.querySelectorAll('.printbtn')) b.addEventListener('click', () => print());

  addEventListener('hashchange', route);
  route();
}
