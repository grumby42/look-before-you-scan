/* Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z */
/* Look Before You Scan: classifier and rule engine.
   Pure functions. No page access, no network, no storage. Input is always treated as hostile text. */
const SCAN = (() => {
  'use strict';

  const MAX_TEXT = 7089; // most characters any single QR code can hold (Version 40-L, digits only)

  /* ---------- text handling ---------- */

  // Characters that are invisible or that reorder text on screen.
  const HIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0\uFFF9-\uFFFB]|\uDB40[\uDC00-\uDFFF]/g;
  const code = ch => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
  const showHidden = s => String(s).replace(HIDDEN, ch => '[' + code(ch) + ']');
  const hiddenIn = s => [...new Set((String(s).match(HIDDEN) || []).map(code))];
  const clip = (s, n) => { const a = Array.from(String(s)); return a.length > n ? a.slice(0, n).join('') + '… (' + (a.length - n) + ' more characters)' : a.join(''); };

  // Write links so that no app turns them back into something tappable.
  const defang = s => showHidden(s)
    .replace(/\bhttp(s?):/gi, 'hxxp$1:')
    .replace(/\b(data|javascript|vbscript|ftp|file|blob|intent|market|tel|sms|smsto|mailto):/gi, '$1[:]')
    .replace(/([^\s.[\]])\.(?=[^\s.])/g, '$1[.]');

  // Browsers drop tabs and line breaks inside a link, and leading blanks. Do the same before reading the scheme.
  const squash = s => s.replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '').replace(/[\t\r\n]/g, '');
  const safeDecode = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

  // RFC 3492 decoder, so a lookalike name can be shown the way the learner would see it.
  function punyDecode(input) {
    const out = []; let i = 0, n = 128, bias = 72;
    const cut = input.lastIndexOf('-');
    for (let j = 0; j < Math.max(cut, 0); j++) out.push(input.charCodeAt(j));
    for (let p = cut > 0 ? cut + 1 : 0; p < input.length;) {
      const old = i;
      for (let w = 1, k = 36; ; k += 36) {
        if (p >= input.length) return null;
        const c = input.charCodeAt(p++);
        const d = c - 48 < 10 && c >= 48 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : 36;
        if (d >= 36) return null;
        i += d * w;
        if (i > 0x7fffffff) return null;
        const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
        if (d < t) break;
        w *= 36 - t;
      }
      const len = out.length + 1;
      let delta = old === 0 ? Math.floor((i - old) / 700) : (i - old) >> 1;
      delta += Math.floor(delta / len);
      let k = 0;
      while (delta > 455) { delta = Math.floor(delta / 35); k += 36; }
      bias = k + Math.floor(36 * delta / (delta + 38));
      n += Math.floor(i / len); i %= len;
      if (n > 0x10ffff) return null;
      out.splice(i++, 0, n);
    }
    try { return String.fromCodePoint(...out); } catch { return null; }
  }
  const hostToUnicode = h => h.split('.').map(l => l.startsWith('xn--') ? (punyDecode(l.slice(4)) || l) : l).join('.');

  /* ---------- reference lists: short, slow to change, never a "known bad" list ---------- */

  // short.test is an invented entry for training samples.
  const SHORTENERS = ['short.test', 'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'v.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'rb.gy', 't.ly', 'shorturl.at', 'tiny.cc', 'bl.ink', 'lnkd.in', 'qrco.de', 'qr.io', 'me-qr.com', 'q-r.to', 'l.ead.me', 'scnv.io', 'flowcode.com', 'linktr.ee'];

  // Names often imitated. Used only to notice a name in the wrong place, never shown as an example.
  // mapleharborbank is an invented entry for training samples.
  const WATCHED = ['mapleharborbank', 'paypal', 'apple', 'icloud', 'amazon', 'google', 'gmail', 'microsoft', 'office365', 'outlook', 'netflix', 'facebook', 'instagram', 'whatsapp', 'telegram', 'usps', 'fedex', 'dhl', 'irs', 'medicare', 'chase', 'wellsfargo', 'bankofamerica', 'citibank', 'capitalone', 'venmo', 'zelle', 'coinbase', 'binance', 'roblox', 'fortnite', 'minecraft', 'ebay', 'walmart', 'costco', 'docusign'];
  const BAIT = '(?:log-?in|sign-?in|secure|security|support|help|verify|verification|pay|payments?|billing|account|refund|rewards?|online|service|update|alerts?|gift|free|usa?)';

  const TWO_PART = /^(?:co|com|org|net|gov|gob|edu|ac|or|ne|go|ltd|plc|nhs|police)\.[a-z]{2}$/;
  // .test is treated as common so that training samples are not all flagged for it.
  const COMMON_TLD = new Set(['com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'info', 'biz', 'app', 'dev', 'test']);
  const INSTALLABLE = /\.(apk|apks|xapk|aab|ipa|exe|msi|msix|appx|scr|bat|cmd|ps1|vbs|jar|dmg|pkg|deb|rpm|iso|crx|xpi|mobileconfig)$/i;
  const STORE_HOST = /^(?:play\.google\.com|apps\.apple\.com|itunes\.apple\.com)$/;
  const PAY_HOST = /^(?:paypal\.me|(?:www\.)?venmo\.com|cash\.app|buy\.stripe\.com)$/;

  /* ---------- links ---------- */

  function registrable(host) {
    const p = host.split('.');
    if (p.length <= 2) return host;
    return p.slice(TWO_PART.test(p.slice(-2).join('.')) ? -3 : -2).join('.');
  }

  function parseLink(raw) {
    const text = squash(raw);
    if (!/^https?:/i.test(text)) return null;
    let u;
    try { u = new URL(text); } catch { return null; }
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!host) return null;
    const isIP = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
    const params = [];
    for (const part of [u.search.slice(1), u.hash.slice(1)]) for (const kv of part.split('&').slice(0, 1000)) if (kv) params.push(safeDecode(safeDecode(kv)));
    return {
      raw: text, scheme: u.protocol.slice(0, -1), host, hostShown: hostToUnicode(host), isIP,
      domain: isIP ? host : registrable(host), tld: isIP ? '' : host.split('.').pop(),
      port: u.port, user: safeDecode(u.username), hasUser: !!(u.username || u.password),
      path: safeDecode(u.pathname), params, extra: u.search.length + u.hash.length
    };
  }

  const LINK_RE = /https?:\/\/[^\s<>"'\\]+/gi;
  const BARE_RE = /(?<![\p{L}\p{N}@.\/_-])(?:[\p{L}\p{N}._-]+@)?(?:[\p{L}\p{N}-]+\.)+(?:xn--[a-z0-9-]+|\p{L}{2,})(?![\p{L}\p{N}@_-])(?:[\/?#][^\s<>"'\\]*)?/giu;
  const LIKELY_END = /\.(?:com|net|org|info|biz|io|co|us|uk|ru|cn|top|xyz|app|dev|test|invalid|example|gov|edu)$/i;
  const trimEnd = x => x.replace(/[),.;!?]+$/, '');
  function findLinks(s) {
    const found = (s.match(LINK_RE) || []).map(x => ({ url: trimEnd(x), bare: false }));
    for (const x of s.replace(LINK_RE, ' ').replace(/\b(?:mailto|sip|xmpp):\S+/gi, ' ').match(BARE_RE) || []) {
      const v = trimEnd(x), host = v.split(/[\/?#]/)[0], path = v.length > host.length;
      if (host.includes('@') && !path) continue; // an email address
      if (path || LIKELY_END.test(host) || /xn--|[^\x00-\x7f]/.test(host)) found.push({ url: 'http://' + v, bare: true });
    }
    return found.slice(0, 8);
  }
  const linksIn = s => findLinks(s).map(f => { const l = parseLink(f.url); return l && { ...l, bare: f.bare }; }).filter(Boolean);
  const PHONE_RE = /(?:\+|\b)\d[\d\s().-]{5,18}\d\b/;

  // Fold characters that look alike, so "paypaI" and Cyrillic letters compare equal to the name they imitate.
  const FOLD = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ɡ: 'g', ո: 'n', м: 'm', т: 't', к: 'k', в: 'b', н: 'h', α: 'a', ο: 'o', ρ: 'p', ν: 'v', ι: 'i', κ: 'k', τ: 't', υ: 'u', ı: 'i', ł: 'l', ø: 'o' };
  const fold = s => Array.from(s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')).map(c => FOLD[c] || c).join('')
    .replace(/0/g, 'o').replace(/[1|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
  function oneEditApart(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    if (Math.max(a.length, b.length) - i - j <= 1) return true;
    return a.length === b.length && a.length - i - j === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]; // two letters swapped
  }
  function lookalike(link) {
    if (link.isIP) return null;
    const label = hostToUnicode(link.domain.split('.')[0]);
    if (WATCHED.includes(label)) {
      const end = link.domain.slice(link.domain.indexOf('.') + 1);
      const usual = label === 'mapleharborbank' ? end === 'test' : /^(?:com|gov|net|org|co\.uk|de|fr|ca|com\.au|co\.jp|it|es|nl|in)$/.test(end);
      return usual ? null : label;
    }
    const folded = fold(label);
    for (const name of WATCHED) {
      if (folded === fold(name)) return name;
      if (name.length >= 6 && oneEditApart(folded, fold(name))) return name;
      const parts = label.split('-').map(fold);
      if (parts.length > 1 && parts.includes(fold(name))) return name;
      if (new RegExp('^(?:' + BAIT + '-?' + name + '|' + name + '-?' + BAIT + ')$').test(label)) return name;
    }
    return null;
  }
  function nameInWrongPlace(link) {
    if (link.isIP) return null;
    const own = link.domain.split('.')[0];
    if (WATCHED.includes(own)) return null;
    const words = s => s.toLowerCase().split(/[^\p{L}\p{N}]+/u);
    const sub = words(link.host.slice(0, -link.domain.length));
    const joined = link.host.slice(0, -link.domain.length).replace(/[.-]/g, '');
    const inSub = WATCHED.find(n => sub.includes(n) || (n.length >= 6 && joined.includes(n)));
    if (inSub) return { name: inSub, where: 'subdomain' };
    const inPath = WATCHED.find(n => words(link.path).includes(n));
    return inPath ? { name: inPath, where: 'path' } : null;
  }
  const LETTERS = [['Latin', /\p{Script=Latin}/u], ['Cyrillic', /\p{Script=Cyrillic}/u], ['Greek', /\p{Script=Greek}/u], ['Armenian', /\p{Script=Armenian}/u], ['Hebrew', /\p{Script=Hebrew}/u], ['Arabic', /\p{Script=Arabic}/u], ['Cherokee', /\p{Script=Cherokee}/u]];
  const alphabets = s => LETTERS.filter(([, re]) => re.test(s)).map(([n]) => n);

  /* ---------- payload types (plan section 4a) ---------- */

  const TYPES = {
    link:     { name: 'Web link', does: 'Open a web page.', act: 'Read the address. If you did not expect this code, do not open it. Go to the organization the way you normally would.' },
    login:    { name: 'Sign-in or device-link request', does: 'Approve a sign-in, or connect another device to one of your accounts.', act: 'Do not scan it with your phone unless you started this sign-in yourself, just now, on a device in front of you.' },
    passkey:  { name: 'Passkey sign-in', does: 'Use a passkey on your phone to sign in on a nearby computer.', act: 'Continue only if you started this sign-in yourself, just now, on the computer in front of you.' },
    inline:   { name: 'Page or program stored inside the code', does: 'Try to show a page that has no website behind it, or run a small program. Phones differ in whether they allow this.', act: 'Do not open it. There is no address to check.' },
    wifi:     { name: 'Wi-Fi network', does: 'Offer to join a Wi-Fi network.', act: 'Ask the staff or the owner for the network name before you join. Do not bank or shop on a network you do not know.' },
    sms:      { name: 'Text message', does: 'Open a text message with the number and words already filled in.', act: 'Do not press send unless you know the number and why you are texting it.' },
    tel:      { name: 'Phone call', does: 'Offer to dial a phone number.', act: 'Do not call it. Use the number on your card, your bill or the official website.' },
    email:    { name: 'Email', does: 'Open an email with the address, and perhaps the words, already filled in.', act: 'Do not press send unless you know who will receive it.' },
    contact:  { name: 'Contact card', does: 'Offer to save a person or company in your contacts.', act: 'Do not save it unless the person handed it to you. A saved name can make a stranger’s call look trusted.' },
    event:    { name: 'Calendar event', does: 'Offer to add an event to your calendar.', act: 'Check who is inviting you. Do not follow links or phone numbers inside the event.' },
    otp:      { name: 'Authenticator setup', does: 'Add a sign-in code account to your authenticator app, or copy accounts out of one.', act: 'Use it only if you are setting up security on an account yourself right now. Never show such a code to anyone.' },
    payment:  { name: 'Payment request', does: 'Open a payment or crypto app with the receiver already filled in.', act: 'Do not pay from a code you did not expect. Contact the company the way you normally would, or ask someone you trust first.' },
    app:      { name: 'App or app store link', does: 'Open an app, or start installing one.', act: 'Do not install from a code. Search for the app by name in your phone’s own app store.' },
    device:   { name: 'Device setup', does: 'Start changing how a phone or other device is set up, such as its phone plan or who manages it.', act: 'Stop unless you are setting up this device with someone you trust, right now.' },
    location: { name: 'Map location', does: 'Open a map at a certain place.', act: 'This only points to a place. Still check who gave you the code.' },
    text:     { name: 'Plain text', does: 'Show some words.', act: 'Words cannot do anything by themselves. Be careful if they tell you to call, pay or visit something.' },
    unknown:  { name: 'Unrecognized code', does: 'Depend on which apps are on the phone. This page does not recognize the format.', act: 'Do not open it unless you know who made it and what it is for.' }
  };

  // Text like WIFI:S:name;T:WPA;; with backslash escapes. Shared by Wi-Fi, MeCard and MATMSG codes.
  function semicolonFields(body) {
    const out = []; let cur = '';
    for (let i = 0; i < body.length; i++) {
      if (body[i] === '\\' && i + 1 < body.length) cur += body[++i];
      else if (body[i] === ';') { if (cur) out.push(cur); cur = ''; }
      else cur += body[i];
    }
    if (cur) out.push(cur);
    return out.slice(0, 1000).map(f => { const c = f.indexOf(':'); return c < 0 ? ['', f] : [f.slice(0, c).toUpperCase(), f.slice(c + 1)]; });
  }
  function cardLines(text) {
    return text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n').filter(Boolean).slice(0, 1000).map(l => {
      const c = l.indexOf(':');
      return c < 0 ? ['', l] : [l.slice(0, c).split(';')[0].replace(/^item\d+\./i, '').toUpperCase(), l.slice(c + 1).replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1')];
    });
  }
  function query(s) {
    const q = s.indexOf('?'); const out = {};
    if (q >= 0) for (const kv of s.slice(q + 1).split('&').slice(0, 60)) { const e = kv.indexOf('='); if (e > 0) { const k = safeDecode(kv.slice(0, e)).toLowerCase(); if (!Object.prototype.hasOwnProperty.call(out, k)) out[k] = safeDecode(kv.slice(e + 1)); } }
    return out;
  }
  const label = (pairs) => pairs.filter(([, v]) => v !== undefined && v !== '');

  // Sign-in formats. Sources are listed in README.md. "generic" is a pattern, not a published format.
  const LOGIN = [
    ['messaging app device link', t => /^(?:sgnl:\/\/linkdevice|tsdevice:)/i.test(t)],
    ['messaging app sign-in token', t => /^tg:\/\/login\b/i.test(t)],
    ['chat service remote sign-in', (t, l) => l && /^(?:www\.)?discord(?:app)?\.com$/.test(l.host) && /^\/ra\//.test(l.path)],
    ['messaging app companion link (format not confirmed by its maker)', (t, l) => l && l.host === 'wa.me' && /^\/settings\/linked_devices/.test(l.path)],
    ['generic sign-in-by-scan address', (t, l) => l && /(?:^|[\/._-])(?:qr-?(?:code-?)?(?:log-?in|sign-?in|auth)|(?:log-?in|sign-?in|auth)-?qr|link-?device|device-?(?:log-?in|link|auth))(?:$|[\/._-])/i.test(l.path)]
  ];

  function classify(input, depth) {
    const text = String(input).slice(0, MAX_TEXT);
    const t = squash(text);
    const lower = t.toLowerCase();
    const made = (type, fields, more) => ({ type, text, fields: label(fields), links: [], ...more });

    // Wrappers some scanners accept around a link
    const wrap = /^(?:urlto:|url:)(?=\S)/i.exec(t);
    if (wrap && !depth) return { ...classify(t.slice(wrap[0].length), 1), text };
    if (/^mebkm:/i.test(t) && !depth) { const url = semicolonFields(t.slice(6)).find(f => f[0] === 'URL'); if (url) return { ...classify(url[1], 1), text }; }

    if (/^(?:data|javascript|vbscript|blob|file|about|view-source):/.test(lower)) {
      const c = t.indexOf(':'), comma = t.indexOf(',');
      const isData = lower.startsWith('data:');
      return made('inline', [['Scheme', t.slice(0, c).toLowerCase()], ['Declared content', isData ? (t.slice(5, comma < 0 ? 60 : comma) || 'text/plain') : 'script or local content'], ['Size', t.length + ' characters']], { links: [] });
    }

    let link = parseLink(t);
    if (!link && !/\s/.test(t) && /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#:]|$)/i.test(t)) link = parseLink('http://' + t); // phones add the scheme themselves
    const login = LOGIN.find(([, test]) => test(t, link));
    if (login) return made('login', [['Matched format', login[0]], ['Site', link ? link.hostShown : '']], { links: link ? [link] : [], login: login[0] });
    if (link) {
      const lines = /[\r\n\t]/.test(text.trim());
      const others = lines ? linksIn(text).filter(l => l.host !== link.host) : [];
      const type = STORE_HOST.test(link.host) ? 'app' : PAY_HOST.test(link.host) ? 'payment' : 'link';
      return made(type, [['Site', link.hostShown], ['Registered domain', link.domain], ['Host as sent', link.host !== link.hostShown ? link.host : ''], ['Port', link.port], ['Path', link.path], ['Query and fragment', link.extra ? link.extra + ' characters' : '']], { links: [link, ...others], lines });
    }

    const inner = linksIn(text);
    const withInner = { links: inner, nested: true };

    if (lower.startsWith('fido:/')) return made('passkey', [['Format', 'Cross-device passkey request']]);
    if (lower.startsWith('wifi:')) {
      const f = Object.fromEntries(semicolonFields(text.trim().slice(5)));
      const sec = (f.T || 'nopass').toUpperCase();
      return made('wifi', [['Network', f.S], ['Security', sec === 'NOPASS' ? 'None' : sec], ['Password', f.P], ['Hidden network', /^true$/i.test(f.H || '') ? 'Yes' : '']], { ...withInner, security: sec, hasPassword: !!f.P });
    }
    if (/^(?:sms|smsto|mms|mmsto):/.test(lower)) {
      const rest = text.trim().replace(/^[a-z]+:/i, '');
      const q = query(rest), m = /^([^?:]*)(?::([\s\S]*))?/.exec(rest);
      return made('sms', [['To', safeDecode(m[1])], ['Message', q.body || (rest.includes('?') ? '' : m[2])]], { ...withInner, number: m[1] });
    }
    if (lower.startsWith('tel:')) { const n = safeDecode(t.slice(4)); return made('tel', [['Number', n]], { number: n }); }
    if (lower.startsWith('mailto:')) { const q = query(t); return made('email', [['To', safeDecode(t.slice(7).split('?')[0]) || q.to], ['Copy to', q.cc || q.bcc], ['Subject', q.subject], ['Message', q.body]], { links: linksIn((q.body || '') + ' ' + (q.subject || '')), nested: true }); }
    if (/^(?:matmsg|smtp):/.test(lower)) {
      if (lower.startsWith('smtp:')) { const p = text.trim().slice(5).split(':'); return made('email', [['To', p[0]], ['Subject', p[1]], ['Message', p.slice(2).join(':')]], withInner); }
      const f = Object.fromEntries(semicolonFields(text.trim().slice(7))); return made('email', [['To', f.TO], ['Subject', f.SUB], ['Message', f.BODY]], withInner);
    }
    if (/^(?:begin:vcard|mecard:|bizcard:)/.test(lower)) {
      const v = lower.startsWith('begin') ? cardLines(text) : semicolonFields(text.trim().replace(/^[a-z]+:/i, ''));
      const get = (...k) => v.filter(([n]) => k.includes(n)).map(x => x[1]).join(', ');
      return made('contact', [['Name', get('FN') || get('N')], ['Organization', get('ORG')], ['Title', get('TITLE')], ['Phone', get('TEL')], ['Email', get('EMAIL')], ['Web', get('URL')], ['Note', get('NOTE')]], withInner);
    }
    if (/^begin:(?:vevent|vcalendar)/.test(lower)) {
      const v = cardLines(text), get = k => (v.find(([n]) => n === k) || [])[1];
      return made('event', [['Title', get('SUMMARY')], ['Starts', get('DTSTART')], ['Ends', get('DTEND')], ['Place', get('LOCATION')], ['Details', get('DESCRIPTION')], ['Link', get('URL')]], { ...withInner, hasPhone: PHONE_RE.test(['SUMMARY', 'DESCRIPTION', 'LOCATION'].map(get).join(' ')) });
    }
    if (/^otpauth(?:-migration)?:/.test(lower)) { const q = query(t); return made('otp', [['Action', lower.startsWith('otpauth-m') ? 'Copies accounts out of an authenticator app' : 'Adds an account'], ['Account', safeDecode(t.replace(/^[^/]*\/\/[^/]*\/?/, '').split('?')[0])], ['Issuer', q.issuer], ['Contains a secret key', q.secret || q.data ? 'Yes' : 'No']]); }
    if (/^(?:bitcoin|bitcoincash|ethereum|litecoin|dogecoin|monero|solana|tron|ripple|cardano|lightning|lnurlp?|upi|paypal|venmo|cashapp|zelle|alipays?|weixin|wxp|pix|payto|web\+stellar):/.test(lower)
      || /^000201\d{2}/.test(t) || /^BCD\r?\n00[12]\r?\n/.test(text) || /^SPC\r?\n/.test(text)
      || /^(?:bc1[a-z0-9]{25,87}|0x[0-9a-f]{40}|lnbc[a-z0-9]{40,}|[13][1-9A-HJ-NP-Za-km-z]{25,34}|T[1-9A-HJ-NP-Za-km-z]{33})$/i.test(t)) {
      const m = /^([a-z][a-z0-9+.-]*):(?:\/\/)?([^?]*)/i.exec(t), q = query(t);
      return made('payment', [['Method', m ? m[1].toLowerCase() : /^000201/.test(t) ? 'Merchant payment code' : /^(?:BCD|SPC)/.test(t) ? 'Bank transfer form' : 'Crypto address'], ['Pay to', q.pa || (m ? m[2] : /^(?:000201|BCD|SPC)/.test(t) ? '' : t)], ['Name', q.pn || q.label], ['Amount', q.amount || q.am || q.value], ['Message', q.message || q.tn]], withInner);
    }
    if (/^lpa:/.test(lower)) return made('device', [['Kind', 'eSIM (phone plan) setup'], ['Server', t.split('$')[1]]]);
    if (/^dpp:/.test(lower)) return made('device', [['Kind', 'Wi-Fi device setup']]);
    if (/^mt:[a-z0-9.-]{10,}$/i.test(t)) return made('device', [['Kind', 'Smart home device setup']]);
    if (/android\.app\.extra\.PROVISIONING_/.test(text)) return made('device', [['Kind', 'Enrolls a phone so that someone else manages it']], withInner);
    if (/^(?:market|itms|itms-apps|itms-appss|itms-services|intent|android-app|ms-appinstaller|ms-windows-store):/.test(lower)) return made('app', [['Kind', /^(?:itms-services|ms-appinstaller)/.test(lower) ? 'Installs from outside the app store' : /^intent/.test(lower) ? 'Opens a chosen app directly' : 'App store page'], ['Target', t.replace(/^[^:]*:\/*/, '')]], withInner);
    if (lower.startsWith('geo:')) { const q = query(t.replace(/\+/g, ' ')).q || ''; return made('location', [['Coordinates', t.slice(4).split('?')[0]], ['Search', q]], { links: linksIn(q), nested: true, hasPhone: PHONE_RE.test(q) }); }

    const scheme = /^([a-z][a-z0-9+.-]{1,40}):([\s\S]*)$/i.exec(t);
    if (scheme && (scheme[2].startsWith('//') || (/^\S+$/.test(scheme[2]) && /[a-z]/i.test(scheme[2])))) return made('unknown', [['Scheme', scheme[1].toLowerCase()]], withInner);
    if (t.length >= 40 && !inner.length && /^[\w+\/=,@.:-]+$/.test(t)) return made('unknown', [['Scheme', 'none, a long code']], withInner);
    return made('text', [['Length', text.length + ' characters']], { ...withInner, hasPhone: PHONE_RE.test(text) });
  }

  /* ---------- rules (plan section 5b) ----------
     test(p, link) returns false, true, or { why, severity } to add detail.
     scope "link" rules run once for every link found, including links inside messages, cards and events.
     say.plain is the everyday wording. P2 adds the other reading levels beside it. */

  const LINKS = ['link', 'login', 'app', 'payment', 'inline', 'sms', 'email', 'contact', 'event', 'wifi', 'device', 'text', 'unknown', 'location'];
  const RULES = [
    { id: 'URL-01', scope: 'link', applies_to: LINKS, severity: 'caution', test: (p, l) => l.scheme === 'http' && !l.bare, say: { plain: 'The connection is not private. Others on the network could read or change the page.', analyst: 'Scheme is http, or no scheme was given, so the first request is unencrypted.' } },
    { id: 'URL-02', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => l.isIP && { why: 'Resolves to ' + l.host }, say: { plain: 'The address is only numbers, not a name. Real companies rarely send people to addresses like this.', analyst: 'Host is a literal IP address (after normalizing hex, octal and integer forms).' } },
    { id: 'URL-03', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => { const a = [...new Set(l.hostShown.split('.').flatMap(x => { const s = alphabets(x); return s.length > 1 ? s : []; }))]; return (/(?:^|\.)xn--/.test(l.host)) && { why: l.host + (a.length ? '; mixes ' + a.join(' and ') : '') }; }, say: { plain: 'The address uses special letters that can look just like ordinary ones. This trick can copy a real name.', analyst: 'Host contains an internationalized (punycode) label. Legitimate non-English sites also use these.' } },
    { id: 'URL-04', scope: 'link', applies_to: LINKS, severity: 'caution', test: (p, l) => SHORTENERS.some(s => l.host === s || l.host === 'www.' + s), say: { plain: 'This is a shortened link. It hides where you will end up, and the owner can often change the destination later.', analyst: 'Host is a known shortening or dynamic-code service. The final destination cannot be seen offline.' } },
    { id: 'URL-05', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => l.hasUser && { why: 'Text before @ is ignored; the real host is ' + l.host }, say: { plain: 'The start of this address is a decoy. The real website is the part after the @ sign.', analyst: 'Userinfo is present before the host.' } },
    { id: 'URL-06', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => { const n = nameInWrongPlace(l); return n && { why: '"' + n.name + '" in the ' + n.where + '; the registered domain is ' + l.domain, severity: n.where === 'path' ? 'caution' : 'warning' }; }, say: { plain: 'A well-known name appears in this address, but the website does not belong to that name.', analyst: 'Watched name appears outside the registered domain. Path-only matches are lowered to caution.' } },
    { id: 'URL-07', scope: 'link', applies_to: LINKS, severity: 'info', test: (p, l) => l.extra > 500 && { why: l.extra + ' characters' }, say: { plain: 'This link carries a lot of extra data. That is unusual, but not always bad.', analyst: 'Query plus fragment is over 500 characters. Page content may be carried in the link.' } },
    { id: 'URL-08', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => { const hit = [l.path, ...l.params].find(x => INSTALLABLE.test(x.replace(/\/+$/, ''))); return hit && { why: clip(hit, 120) }; }, say: { plain: 'This link leads straight to a file that installs something.', analyst: 'Path or parameter ends in an installable file type.' } },
    { id: 'URL-10', scope: 'link', applies_to: LINKS, severity: 'warning', test: (p, l) => { const n = lookalike(l); return n && { why: l.hostShown + ' resembles "' + n + '"', severity: l.domain.split('.')[0] === n ? 'caution' : 'warning' }; }, say: { plain: 'This address looks almost like a well-known name, but it is not the same.', analyst: 'Registered domain resembles a watched name after folding lookalike characters, one edit, or added bait words.' } },
    { id: 'URL-11', scope: 'link', applies_to: LINKS, severity: 'caution', test: (p, l) => { const hit = l.params.find(x => /=\s*(?:https?:)?\/\/[^/\s]/i.test(x) || /^https?:\/\//i.test(x)); return hit && { why: clip(hit, 120) }; }, say: { plain: 'This link may pass you along to a second website.', analyst: 'A parameter holds another full address, which suggests a redirect.' } },
    { id: 'LINE-01', applies_to: ['link', 'app', 'payment'], severity: 'caution', test: p => !!p.lines, say: { plain: 'The link is split over more than one line. Your phone may read it differently from this page.', analyst: 'Line breaks or tabs inside a link payload. Each address found is checked.' } },
    { id: 'READ-01', applies_to: Object.keys(TYPES), severity: 'caution', test: p => !!p.partial, say: { plain: 'This page could not read all of this code or picture. Something may be missing.', analyst: 'Unsupported QR mode (linked set or FNC1) or the decoder ran out of time.' } },
    { id: 'DATA-01', applies_to: ['inline'], severity: 'warning', test: () => true, say: { plain: 'The page is hidden inside the code itself, so there is no website name to check.', analyst: 'data:, javascript: or another local-content scheme.' } },
    { id: 'WIFI-01', applies_to: ['wifi'], severity: 'warning', test: () => true, say: { plain: 'This would connect your phone to someone else’s network. The owner could watch or redirect what you do.', analyst: 'Wi-Fi join request.' } },
    { id: 'WIFI-02', applies_to: ['wifi'], severity: 'warning', test: p => (p.security === 'NOPASS' || p.security === 'WEP' || !p.hasPassword) && { why: 'Security: ' + (p.security === 'NOPASS' ? 'none' : p.security) }, say: { plain: 'The network has no password, or uses old protection that is easy to break.', analyst: 'Open network, WEP, or no password supplied.' } },
    { id: 'MSG-01', applies_to: ['sms', 'email'], severity: 'caution', test: () => true, say: { plain: 'Someone else wrote this message for you to send. Sending it tells them your number or address is real.', analyst: 'Pre-addressed message. Check for paid short codes and reply harvesting.' } },
    { id: 'TEL-01', applies_to: ['tel', 'sms'], severity: 'caution', test: p => { const n = p.number.replace(/[^\d+]/g, ''); if (p.type === 'sms') return /^\d{3,6}$/.test(n) && { why: 'Short code ' + n }; return { why: /^(?:\+?1)?900\d{7}$/.test(n) ? 'Premium-rate number' : /^(?:\+(?!1)|00|011)/.test(n) ? 'International number' : 'Number supplied by the code' }; }, say: { plain: 'The number comes from the code, so you cannot tell who will answer or what it will cost.', analyst: 'Phone number or short code supplied by the payload.' } },
    { id: 'TEL-02', applies_to: ['tel'], severity: 'warning', test: p => /[*#]/.test(p.number) && { why: clip(p.number, 60) }, say: { plain: 'This is not a normal number. Codes with * or # can change phone settings, such as sending your calls to someone else.', analyst: 'Dial string contains * or #, as used by carrier and device control codes.' } },
    { id: 'CARD-01', applies_to: ['contact'], severity: 'warning', test: p => { const plain = (p.text + ' ' + p.fields.map(f => f[1]).join(' ')).replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (x, h) => String.fromCharCode(parseInt(h, 16))); const m = /\b(bank|fraud|support|security|helpdesk|help desk|refunds?|police|medicare|irs|tax|social security)\b/i.exec(plain + ' ' + fold(plain.toLowerCase())); return m && { why: 'Matched "' + m[1] + '"' }; }, say: { plain: 'This would save a stranger’s number under an official-sounding name.', analyst: 'Contact text contains a trust word.' } },
    { id: 'OTP-01', applies_to: ['otp'], severity: 'warning', test: () => true, say: { plain: 'This changes the app that protects your sign-ins. Whoever made the code knows its secret.', analyst: 'otpauth or otpauth-migration payload carrying a shared secret.' } },
    { id: 'PAY-01', applies_to: ['payment'], severity: 'warning', test: () => true, say: { plain: 'This asks you to send money. Crypto payments usually cannot be taken back.', analyst: 'Payment or cryptocurrency request.' } },
    { id: 'APP-01', applies_to: ['app', 'device'], severity: 'warning', test: () => true, say: { plain: 'This would open or install an app, or change how the device is set up.', analyst: 'App, install or device-provisioning payload.' } },
    { id: 'LOGIN-01', applies_to: ['login'], severity: 'warning', test: p => ({ why: p.login }), say: { plain: 'Scanning this could sign a stranger in to your account.', analyst: 'Matches a sign-in-by-scan or device-link pattern.' } },
    { id: 'PASSKEY-01', applies_to: ['passkey'], severity: 'caution', test: () => true, say: { plain: 'This is a sign-in request. It is built to work only near the computer that shows it, but it should still be one you started.', analyst: 'FIDO cross-device request. The protocol requires proof of proximity over Bluetooth.' } },
    { id: 'TXT-01', applies_to: ['wifi', 'sms', 'email', 'contact', 'event', 'text', 'unknown', 'location'], severity: 'caution', test: p => (p.links.length > 0 && { why: p.links.length + ' link(s) inside' }) || (!!p.hasPhone && { why: 'Phone number inside' }), say: { plain: 'There is a link or phone number tucked inside.', analyst: 'Secondary link or phone number inside a non-link payload.' } },
    { id: 'GEN-01', applies_to: ['unknown'], severity: 'caution', test: () => true, say: { plain: 'This page does not recognize what this code does.', analyst: 'Unrecognized scheme.' } },
    { id: 'GEN-02', applies_to: Object.keys(TYPES), severity: 'warning', test: p => { const h = hiddenIn(p.text); return h.length > 0 && { why: h.slice(0, 8).join(', ') }; }, say: { plain: 'The code contains invisible characters that can disguise what it says.', analyst: 'Control, zero-width or text-direction characters are present.' } }
  ];
  // Runs last: it only fires beside another flag on the same link.
  const TLD_RULE = { id: 'URL-09', scope: 'link', applies_to: LINKS, severity: 'caution', say: { plain: 'The address has a less common ending, together with other warning signs.', analyst: 'Uncommon top-level domain combined with at least one other link flag.' } };

  /* ---------- reading levels (plan section 2) ----------
     short: one line a person can act on (Seniors). talk: a question to discuss (Family). */
  const TYPE_WORDS = {
    link: ['This opens a web page. Check who gave it to you first.', 'Who do we think put this code here? How could we check?'],
    login: ['This could let a stranger into your account. Do not scan it.', 'Why would someone want us to sign in for them?'],
    passkey: ['This is a sign-in. Stop unless you just started it.', 'Did one of us just try to sign in? How do we know?'],
    inline: ['A page is hidden in this code. Do not open it.', 'A real shop has a web address. Why might a code hide its page?'],
    wifi: ['This wants your phone to join a Wi-Fi network. Ask first.', 'Who runs this network? Who could we ask?'],
    sms: ['This writes a text for you. Do not press send.', 'What could a stranger learn if we sent this text?'],
    tel: ['This wants you to call a number. Do not call it.', 'Where could we find the real number?'],
    email: ['This writes an email for you. Do not press send.', 'Who would get this email? Do we know them?'],
    contact: ['This adds a name to your contacts. Do not save it.', 'Why might a stranger want to be saved as someone we trust?'],
    event: ['This adds a date to your calendar. Check who sent it.', 'Do we know who is inviting us?'],
    otp: ['This changes your sign-in app. Do not use it unless you asked for it.', 'Which codes in our house should we never share?'],
    payment: ['This asks for money. Do not pay.', 'What should we do when someone asks us to pay in a hurry?'],
    app: ['This wants to open or add an app. Do not install it.', 'Who in our family says yes before a new app goes on a phone?'],
    device: ['This changes how your phone is set up. Stop.', 'Who can we ask before we change phone settings?'],
    location: ['This shows a place on a map.', 'Is this a place we know? Who sent it?'],
    text: ['This only shows words. Be careful what they ask you to do.', 'Do the words ask us to call, pay or visit? What then?'],
    unknown: ['This page does not know this code. Do not open it.', 'When we are not sure, who do we ask?']
  };
  const RULE_WORDS = {
    'URL-01': 'The connection is not private.', 'URL-02': 'The address is only numbers.', 'URL-03': 'The address uses trick letters.',
    'URL-04': 'The real address is hidden.', 'URL-05': 'The start of the address is fake.', 'URL-06': 'A big name is used by another site.',
    'URL-07': 'The link carries a lot of extra data.', 'URL-08': 'It may install something.', 'URL-09': 'The address has an odd ending.',
    'URL-10': 'The name is almost right, but not quite.', 'URL-11': 'It may send you on to another site.', 'DATA-01': 'There is no web address to check.',
    'WIFI-01': 'The owner of the network could watch you.', 'WIFI-02': 'The network is not well locked.', 'MSG-01': 'A stranger wrote the message.',
    'TEL-01': 'You cannot tell who will answer.', 'TEL-02': 'It could change your phone settings.', 'CARD-01': 'It uses a name you might trust.',
    'OTP-01': 'The maker of the code knows its secret.', 'PAY-01': 'Money sent this way may not come back.', 'APP-01': 'It could change your phone.',
    'LOGIN-01': 'A stranger could get into your account.', 'PASSKEY-01': 'Only say yes if you started it.', 'TXT-01': 'There is a link or number inside.',
    'GEN-01': 'We do not know what it does.', 'GEN-02': 'It has hidden characters.', 'LINE-01': 'The link is split in an odd way.', 'READ-01': 'Not all of it could be read.'
  };
  for (const [k, [short, talk]] of Object.entries(TYPE_WORDS)) Object.assign(TYPES[k], { short, talk });
  for (const r of [...RULES, TLD_RULE]) r.say.short = RULE_WORDS[r.id];

  const RANK = { info: 0, caution: 1, warning: 2 };
  const VERDICT = {
    warning: { level: 'warning', title: 'Stop. This has warning signs.' },
    caution: { level: 'caution', title: 'Be careful. Check first.' },
    none: { level: 'none', title: 'No warning signs found. Still check who gave you this code.' }
  };

  const STOP_LINK = 'Do not open it. Go to the organization the way you normally would, or ask someone you trust.';

  function inspect(input, opts) {
    const p = classify(input);
    p.partial = !!(opts && opts.partial);
    const flags = [];
    const add = (r, hit, link) => flags.push({ id: r.id, severity: hit.severity || r.severity, say: r.say, why: hit.why || '', host: link && p.nested ? link.host : '' });
    for (const r of RULES) {
      if (!r.applies_to.includes(p.type)) continue;
      if (r.scope === 'link') { for (const l of p.links) { const hit = r.test(p, l); if (hit) add(r, hit, l); } }
      else { const hit = r.test(p); if (hit) add(r, hit); }
    }
    for (const l of p.links) {
      if (l.isIP || l.tld.length === 2 || COMMON_TLD.has(l.tld)) continue;
      const others = flags.some(f => f.id.startsWith('URL-') && f.severity !== 'info' && (!p.nested || f.host === l.host));
      if (others) add(TLD_RULE, { why: '.' + l.tld }, l);
    }
    flags.sort((a, b) => RANK[b.severity] - RANK[a.severity]);
    const worst = flags.length ? flags[0].severity : 'info';
    return { type: p.type, about: p.type === 'link' && worst === 'warning' ? { ...TYPES.link, act: STOP_LINK, short: 'This link has warning signs. Do not open it.' } : TYPES[p.type], text: p.text, fields: p.fields, links: p.links, flags, verdict: VERDICT[worst === 'info' ? 'none' : worst] };
  }

  return { inspect, classify, defang, showHidden, clip, hostToUnicode, TYPES, RULES: [...RULES, TLD_RULE], VERDICT, MAX_TEXT };
})();
if (typeof module !== 'undefined') module.exports = SCAN;
