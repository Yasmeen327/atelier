// Pure logic for Mon Petit Atelier: text cleaning, sentence and word splitting,
// read-back comparison, streak and the reminder file. No DOM, so it can be tested alone.

export const pad = n => String(n).padStart(2, '0');
export const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const pdate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = pdate(k); d.setDate(d.getDate() + n); return dkey(d); };

/* ---------- 1. From PDF text items to lines ---------- */

// items: PDF.js text items of one page. Returns lines from top to bottom.
export function linesFromItems(items) {
  const its = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const t = it.transform, size = Math.hypot(t[0], t[1]) || it.height || 10;
    its.push({ str: it.str, x: t[4], y: t[5], w: it.width || 0, s: size });
  }
  its.sort((a, b) => (Math.abs(a.y - b.y) > 0.45 * Math.max(a.s, b.s) ? b.y - a.y : a.x - b.x));
  const lines = [];
  for (const it of its) {
    const L = lines[lines.length - 1];
    if (L && Math.abs(L.y - it.y) <= 0.45 * Math.max(L.s, it.s)) {
      const gap = it.x - L.x2;
      L.t += (gap > 0.18 * it.s && !/\s$/.test(L.t) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
      L.x2 = Math.max(L.x2, it.x + it.w); L.s = Math.max(L.s, it.s);
    } else lines.push({ t: it.str, x: it.x, x2: it.x + it.w, y: it.y, s: it.s });
  }
  return lines;
}

/* ---------- 2. Cleaning ---------- */

const ROMAN = { I: 1, V: 5, X: 10, L: 50 };
export function roman(s) {
  if (!/^[IVXL]{1,7}$/.test(s)) return 0;
  let n = 0;
  for (let i = 0; i < s.length; i++) { const a = ROMAN[s[i]], b = ROMAN[s[i + 1]] || 0; n += a < b ? -a : a; }
  return n >= 1 && n <= 60 && toRoman(n) === s ? n : 0;
}
export function toRoman(n) {
  const map = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = '';
  for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
  return s;
}
const ORD = { premier: 1, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
// Returns a chapter title for a heading line, or null.
export function chapterHeading(t) {
  const s = t.trim().replace(/[.\s]+$/, '');
  if (s.length > 40) return null;
  let m = s.match(/^chapitre\s+([ivxl]+|\d{1,2}|[a-zé]+)(?:\s*[-–—:.]\s*(.{1,28}))?$/i);
  if (m) {
    const k = m[1], n = roman(k.toUpperCase()) || (/^\d+$/.test(k) ? +k : ORD[k.toLowerCase()] || 0);
    if (n) return 'Chapitre ' + toRoman(n) + (m[2] ? ' · ' + m[2] : '');
  }
  m = s.match(/^(premier|deuxième|troisième|quatrième|cinquième|sixième|septième|huitième|neuvième|dixième)\s+chapitre$/i);
  if (m) return 'Chapitre ' + toRoman(['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième'].indexOf(m[1].toLowerCase()) + 1);
  if (roman(s)) return 'Chapitre ' + s;
  return null;
}

const PAGE_NUM = /^(?:page\s*)?[-–—·•\s]*\d{1,4}(?:\s*[\/|]\s*\d{1,4})?[-–—·•\s]*$/i;
const TERMINAL = /[.!?…:»"”)]\s*$/;
const DASH_START = /^[—–-]\s/;
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export function fixText(t) {
  return t.normalize('NFC')
    .replace(/\u00AD/g, '').replace(/[\u2010\u2011]/g, '-').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl')
    .replace(/[\t\u2000-\u200A]+/g, ' ').replace(/ {2,}/g, ' ')
    .replace(/ ([;:!?»])/g, '\u00A0$1').replace(/« /g, '«\u00A0')
    .trim();
}
// After a line-end hyphen, these second halves mean the hyphen belongs to the word (peut-être, dit-il, celui-ci).
const KEEP_HYPHEN = /^(il|elle|ils|elles|on|je|tu|nous|vous|ce|là|ci|même|mêmes|moi|toi|lui|leur|les|le|la|en|y|t|être|dessus|dessous|midi|vous)(?![\p{L}])/iu;
export function joinLines(lines) {
  let out = '';
  for (const raw of lines) {
    const t = raw.trim(); if (!t) continue;
    if (!out) { out = t; continue; }
    if (/[\p{L}][-\u2010]$/u.test(out) && /^[\p{Ll}]/u.test(t)) out = KEEP_HYPHEN.test(t) ? out.slice(0, -1) + '-' + t : out.slice(0, -1) + t;
    else if (/\u00AD$/.test(out)) out = out.slice(0, -1) + t;
    else out += ' ' + t;
  }
  return fixText(out);
}

// pages: [{ h, lines: [{ t, x, x2, y, s }] }], lines from top to bottom.
// Returns { chapters: [{ title, paras: [string] }], stats }.
export function cleanBook(pages) {
  const stats = { pages: pages.length, headers: 0, pageNumbers: 0, chars: 0 };
  pages = pages.map(p => ({ h: p.h || 0, lines: p.lines.map(l => ({ ...l, t: l.t.replace(/\s+/g, ' ').trim() })).filter(l => l.t) }));
  // running headers and footers: the same text (digits aside) at the top or bottom of many pages
  const keyOf = l => l.t.toLowerCase().replace(/\d+/g, '#');
  const edge = p => [...p.lines.slice(0, 2), ...p.lines.slice(-2)];
  const count = new Map();
  for (const p of pages) for (const k of new Set(edge(p).map(keyOf))) count.set(k, (count.get(k) || 0) + 1);
  const need = Math.max(3, Math.ceil(pages.length * 0.25));
  for (const p of pages) {
    const e = new Set(edge(p));
    p.lines = p.lines.filter(l => { if (e.has(l) && count.get(keyOf(l)) >= need && l.t.length < 70 && !chapterHeading(l.t)) { stats.headers++; return false; } return true; });
    const isNum = (l, i) => PAGE_NUM.test(l.t) && (i === 0 || i === p.lines.length - 1 || (p.h && (l.y > p.h * 0.93 || l.y < p.h * 0.09)));
    p.lines = p.lines.filter((l, i) => { if (isNum(l, i)) { stats.pageNumbers++; return false; } return true; });
  }
  const all = pages.flatMap(p => p.lines);
  stats.chars = all.reduce((a, l) => a + l.t.length, 0);
  const size = median(all.map(l => l.s)) || 10;
  const rightEdge = (() => { const xs = all.map(l => l.x2).sort((a, b) => a - b); return xs[Math.floor(xs.length * 0.9)] || 0; })();
  const gaps = []; for (const p of pages) for (let i = 1; i < p.lines.length; i++) gaps.push(p.lines[i - 1].y - p.lines[i].y);
  const gap = median(gaps.filter(g => g > 0)) || size * 1.3;
  // left margin per page, steadied by the other pages of the same side (odd and even pages differ in books)
  const pageMin = pages.map(p => { const b = p.lines.filter(l => l.t.length >= 12); return (b.length ? b : p.lines).reduce((m, l) => Math.min(m, l.x), Infinity); });
  const sideMed = [0, 1].map(par => median(pageMin.filter((m, i) => i % 2 === par && isFinite(m))));
  const marginOf = i => { const m = pageMin[i], s = sideMed[i % 2]; return !isFinite(m) ? 0 : Math.abs(m - s) < 4 * size ? Math.min(m, s) : m; };
  // books that never indent the first line separate paragraphs with a blank line instead
  const indented = pages.reduce((a, p, i) => a + p.lines.filter(l => l.x - marginOf(i) > 0.8 * size && l.x2 > rightEdge - 3 * size).length, 0);
  const blockStyle = indented < all.length * 0.03;
  const chapters = []; let cur = { title: '', paras: [] }, buf = [], prev = null;
  const flush = () => { if (buf.length) { const t = joinLines(buf); if (t) cur.paras.push(t); buf = []; } };
  pages.forEach((p, pi) => {
    const margin = marginOf(pi);
    p.lines.forEach((l, i) => {
      const head = chapterHeading(l.t);
      if (head && (l.x - margin > size || l.t.length <= 14)) { flush(); if (cur.paras.length || cur.title) chapters.push(cur); cur = { title: head, paras: [] }; prev = null; return; }
      const samePage = i > 0 && prev === p.lines[i - 1];
      const indent = l.x - margin > 0.8 * size;
      const prevShort = prev && prev.x2 < rightEdge - 0.12 * (rightEdge - margin);
      const breakHere = !prev || !buf.length || DASH_START.test(l.t) || indent
        || (samePage && prev.y - l.y > 1.5 * gap)
        || (prevShort && TERMINAL.test(prev.t))
        || (blockStyle && !samePage && TERMINAL.test(prev.t) && /^[\p{Lu}«"“]/u.test(l.t));
      if (breakHere) flush();
      buf.push(l.t); prev = l;
    });
  });
  flush(); if (cur.paras.length || cur.title) chapters.push(cur);
  return { chapters, stats };
}

/* ---------- 3. Sentences, words, passages ---------- */

const ABBR = /(?:^|[\s(«"“])(?:M|MM|Mme|Mmes|Mlle|Dr|Me|St|Ste|cf|etc|p|pp|vol|n°|[A-Z])\.$/;
export function sentences(text) {
  const out = []; let start = 0;
  const re = /([.!?…]+[»"”’)\]]*)(\s+)(?=[\p{Lu}«"“—–\d(])|\n+/gu; let m;
  while ((m = re.exec(text))) {
    if (m[1]) { const end = m.index + m[1].length; if (ABBR.test(text.slice(Math.max(0, end - 8), end))) continue; if (text.slice(start, end).trim()) out.push({ start, end }); start = end + m[2].length; }
    else { if (text.slice(start, m.index).trim()) out.push({ start, end: m.index }); start = m.index + m[0].length; }
  }
  if (text.slice(start).trim()) out.push({ start, end: text.length });
  return out;
}
const WORD = /[\p{L}\p{N}]+(?:[’'\-\u2011][\p{L}\p{N}]+)*/gu;
export function tokens(text) { const out = []; let m; WORD.lastIndex = 0; while ((m = WORD.exec(text))) out.push({ start: m.index, end: m.index + m[0].length, word: m[0] }); return out; }
export const wordCount = t => (t.match(WORD) || []).length;

// Splits one long paragraph at sentence ends into pieces of at most `max` words.
export function splitLong(text, max) {
  if (wordCount(text) <= max) return [text];
  const ss = sentences(text).map(s => text.slice(s.start, s.end).trim());
  const total = wordCount(text), parts = Math.ceil(total / max), target = total / parts;
  const out = []; let cur = [], n = 0;
  for (const s of ss) {
    const w = wordCount(s);
    if (cur.length && n + w > max) { out.push(cur.join(' ')); cur = []; n = 0; }
    cur.push(s); n += w;
    if (n >= target && out.length < parts - 1) { out.push(cur.join(' ')); cur = []; n = 0; }
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}
// Groups short dialogue lines together and splits long paragraphs, so each practice unit is a short passage.
export function toPassages(chapters, { min = 12, max = 55 } = {}) {
  let seq = 0;
  const out = chapters.map((ch, ci) => {
    const units = ch.paras.flatMap(p => splitLong(p, max)), ps = []; let cur = [], n = 0;
    const push = () => { if (cur.length) { ps.push({ id: 'p' + (++seq), text: cur.join('\n') }); cur = []; n = 0; } };
    for (const u of units) { const w = wordCount(u); if (cur.length && n + w > max) push(); cur.push(u); n += w; if (n >= min) push(); }
    push();
    // a very short last piece joins the one before it
    for (let i = ps.length - 1; i > 0; i--) if (wordCount(ps[i].text) < 6 && wordCount(ps[i - 1].text) + wordCount(ps[i].text) <= max + 8) { ps[i - 1].text += '\n' + ps[i].text; ps.splice(i, 1); }
    return { title: ch.title || (ci === 0 ? 'Ouverture' : 'Partie ' + (ci + 1)), passages: ps };
  }).filter(c => c.passages.length);
  if (out.length === 1 && out[0].passages.length > 30) {
    const all = out[0].passages, parts = [];
    for (let i = 0; i < all.length; i += 20) parts.push({ title: 'Partie ' + (parts.length + 1), passages: all.slice(i, i + 20) });
    return parts;
  }
  return out;
}

/* ---------- 4. Read-back comparison ---------- */

const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const TENS = { 20: 'vingt', 30: 'trente', 40: 'quarante', 50: 'cinquante', 60: 'soixante' };
export function frNumber(n) {
  if (n < 17) return UNITS[n];
  if (n < 20) return 'dix-' + UNITS[n - 10];
  if (n < 70) { const t = Math.floor(n / 10) * 10, u = n - t; return TENS[t] + (u === 1 ? ' et un' : u ? '-' + UNITS[u] : ''); }
  if (n < 80) return 'soixante' + (n === 71 ? ' et onze' : '-' + frNumber(n - 60));
  if (n < 100) return 'quatre-vingt' + (n === 80 ? 's' : '-' + frNumber(n - 80));
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return (h > 1 ? UNITS[h] + ' ' : '') + 'cent' + (r ? ' ' + frNumber(r) : h > 1 ? 's' : ''); }
  if (n < 1000000) { const k = Math.floor(n / 1000), r = n % 1000; return (k > 1 ? frNumber(k) + ' ' : '') + 'mille' + (r ? ' ' + frNumber(r) : ''); }
  return String(n);
}
// lower case, no accents, no punctuation: "L’Étoile" and "l'etoile" compare equal
export const norm = w => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’\u2011]/g, m => (m === '’' ? "'" : '-'));
function subWords(word) {
  const out = [];
  for (const part of norm(word).split(/['\-\s]+/)) {
    if (!part) continue;
    if (/^\d+$/.test(part) && +part < 1000000) out.push(...norm(frNumber(+part)).split(/[-\s]+/)); else out.push(part);
  }
  return out;
}
const WHOLE = { est: 'E', et: 'E', es: 'E', ai: 'E', ont: 'O', on: 'O', sont: 'sO', son: 'sO', a: 'a', as: 'a', ou: 'U', aout: 'U', eu: 'u', eut: 'u', les: 'lE', des: 'dE', mes: 'mE', mais: 'mE', tes: 'tE', ses: 'sE', ces: 'sE', sait: 'sE', sais: 'sE', c: 's', s: 's', qu: 'k', un: 'I', une: 'un' };
// A rough French sound key, so that homophones (mes/mais, dessin/dessins, parle/parlent) count as the same word.
export function phon(k) {
  if (WHOLE[k]) return WHOLE[k];
  let s = k.replace(/[^a-z]/g, '');
  if (s.length > 3) s = s.replace(/(?:ent|es|e)$/, '');
  if (s.length > 2) s = s.replace(/(?:er|ez|et|ait|ais|aient)$/, 'E').replace(/[stxdpz]+$/, '');
  s = s.replace(/eaux?|aux?/g, 'o').replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/ch/g, 'S').replace(/gn/g, 'N').replace(/ou/g, 'U').replace(/oi/g, 'wa')
    .replace(/ain|ein|in|im|un|um(?![aeiouynm])/g, 'I').replace(/(?:an|am|en|em)(?![aeiouynm])/g, 'A').replace(/(?:on|om)(?![aeiouynm])/g, 'O')
    .replace(/ai|ei/g, 'E').replace(/c(?=[eiyE])/g, 's').replace(/c/g, 'k').replace(/(?<=[aeiouyEUOAI])s(?=[aeiouyEUOAI])/g, 'z')
    .replace(/h/g, '').replace(/y/g, 'i').replace(/e$/, '').replace(/(.)\1+/g, '$1');
  return s || k;
}
export function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (x, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
// 2 same word (or same sound), 1 close, 0 different
export function wordMatch(a, b) {
  if (a === b) return 2;
  const pa = phon(a), pb = phon(b);
  if (pa && pa === pb) return 2;
  const sim = 1 - lev(a, b) / Math.max(a.length, b.length), psim = 1 - lev(pa, pb) / Math.max(pa.length, pb.length, 1);
  return Math.max(sim, psim) >= 0.6 && Math.max(a.length, b.length) > 2 ? 1 : 0;
}
// Compares the text with what was heard. Returns one status per word of the text:
// 'ok' (matched), 'unclear' or 'missed', plus a score from 0 to 100.
export function compare(expected, heard) {
  const words = tokens(expected), E = [], owner = [];
  words.forEach((w, i) => { for (const s of subWords(w.word)) { E.push(s); owner.push(i); } });
  const H = tokens(heard || '').flatMap(w => subWords(w.word));
  const m = E.length, n = H.length, INS = 0.7, DEL = 1, cost = k => (k === 2 ? 0 : k === 1 ? 0.6 : 1.5);
  const D = Array.from({ length: m + 1 }, () => new Float32Array(n + 1)), K = Array.from({ length: m + 1 }, () => new Int8Array(n + 1));
  for (let i = 1; i <= m; i++) D[i][0] = i * DEL;
  for (let j = 1; j <= n; j++) D[0][j] = j * INS;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const k = wordMatch(E[i - 1], H[j - 1]); K[i][j] = k;
    D[i][j] = Math.min(D[i - 1][j - 1] + cost(k), D[i - 1][j] + DEL, D[i][j - 1] + INS);
  }
  const sub = new Array(m).fill(0); let i = m, j = n, extra = 0;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + cost(K[i][j]))) < 1e-6) { sub[i - 1] = K[i][j]; i--; j--; }
    else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + DEL)) < 1e-6) { sub[i - 1] = 0; i--; }
    else { extra++; j--; }
  }
  const res = words.map(w => ({ ...w, status: 'missed' })); let pts = 0;
  words.forEach((w, wi) => {
    const idx = owner.map((o, k) => (o === wi ? k : -1)).filter(k => k >= 0), st = idx.map(k => sub[k]);
    // an elided letter (l', d', j', n') is carried by the word it is attached to
    idx.forEach((k, q) => { if (st[q] < 2 && E[k].length === 1 && st[q + 1] === 2) st[q] = 2; });
    const good = st.filter(x => x === 2).length, some = st.filter(x => x > 0).length;
    res[wi].status = !st.length || good === st.length ? 'ok' : some ? 'unclear' : 'missed';
    pts += res[wi].status === 'ok' ? 1 : res[wi].status === 'unclear' ? 0.5 : 0;
  });
  return { words: res, score: words.length ? Math.round(100 * pts / words.length) : 0, extra, heard: H.length };
}

/* ---------- 5. Streak and reminder ---------- */

export function streak(days, today) {
  let k = today, n = 0;
  if (!(days[k] && days[k].n > 0)) k = addDays(k, -1);
  while (days[k] && days[k].n > 0) { n++; k = addDays(k, -1); }
  return n;
}
export function reminderICS(time, title, now = new Date()) {
  const [hh, mm] = time.split(':').map(Number), d = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mon Petit Atelier//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:atelier-${stamp}@mon-petit-atelier`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${pad(hh)}${pad(mm)}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${title}`, 'DESCRIPTION:Quelques minutes de lecture à voix haute.', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
