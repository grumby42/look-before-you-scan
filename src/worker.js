/* Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z */
/* Finds QR codes in raw pixels. Runs in a worker so a hostile picture can be stopped by a time limit.
   Expects jsQR to be defined first. Posts each code as it is found, then {done}. */
const findCodes = (px, W, H, many, report) => {
  const found = [];
  const textOf = q => {
    // jsQR drops text that is not valid UTF-8. Fall back to showing the bytes as Latin-1 so nothing is hidden.
    const total = q.chunks.reduce((n, c) => n + (c.type === 'byte' && !c.text && c.bytes.length ? 1 : 0), 0);
    return total ? { text: q.binaryData.map(b => String.fromCharCode(b)).join(''), odd: true } : { text: q.data, odd: false };
  };
  const paint = (x0, y0, x1, y1) => { // cover a code that was read, so the next one can be found
    for (let y = Math.max(0, y0 | 0); y < Math.min(H, y1); y++) px.fill(255, (y * W + Math.max(0, x0 | 0)) * 4, (y * W + Math.min(W, Math.ceil(x1))) * 4);
  };
  const crop = (x, y, w, h, step) => {
    const cw = Math.floor(w / step), ch = Math.floor(h / step), out = new Uint8ClampedArray(cw * ch * 4);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const s = ((y + j * step) * W + x + i * step) * 4, d = (j * cw + i) * 4;
      out[d] = px[s]; out[d + 1] = px[s + 1]; out[d + 2] = px[s + 2]; out[d + 3] = 255;
    }
    return [out, cw, ch];
  };
  const look = (x, y, w, h, step) => {
    for (let n = 0; n < 12 && found.length < 12; n++) {
      const [d, cw, ch] = crop(x, y, w, h, step);
      if (cw < 21 || ch < 21) return;
      let q = null;
      try { q = jsQR(d, cw, ch, { inversionAttempts: many ? 'attemptBoth' : 'dontInvert' }); } catch { return; }
      if (!q) return;
      const L = q.location, P = [L.topLeftCorner, L.topRightCorner, L.bottomLeftCorner, L.bottomRightCorner];
      const xs = P.map(p => x + p.x * step), ys = P.map(p => y + p.y * step);
      const { text, odd } = textOf(q);
      const bytes = Array.from(q.binaryData).slice(0, 3000);
      if ((text || bytes.length) && !found.includes(text)) { found.push(text); report({ text, odd, bytes, version: q.version, partial: !!q.partial }); }
      if (!many) return;
      paint(Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2);
    }
  };
  const big = Math.max(W, H);
  look(0, 0, W, H, Math.max(1, Math.round(big / 900)));
  if (!many) return;
  if (big > 1300) look(0, 0, W, H, 1);
  // Halves and strips separate codes that sit side by side or stacked.
  for (const n of [2, 3, 4]) {
    const sw = Math.min(W, Math.floor(W / n * 1.12)), sh = Math.min(H, Math.floor(H / n * 1.12));
    for (let i = 0; i < n; i++) {
      look(Math.min(W - sw, Math.floor(i * W / n)), 0, sw, H, 1);
      look(0, Math.min(H - sh, Math.floor(i * H / n)), W, sh, 1);
    }
  }
  for (const n of [2, 3]) { // overlapping tiles catch several codes in one picture
    const w = Math.floor(W / n * 1.3), h = Math.floor(H / n * 1.3);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) look(Math.min(W - w, Math.floor(c * W / n)), Math.min(H - h, Math.floor(r * H / n)), w, h, 1);
  }
};
if (typeof WorkerGlobalScope !== 'undefined') onmessage = e => {
  const { px, w, h, many, id } = e.data;
  findCodes(new Uint8ClampedArray(px), w, h, many, code => postMessage({ id, code }));
  postMessage({ id, done: true });
};
