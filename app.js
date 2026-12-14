import * as C from './core.js';

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const IC = {
  home: 'M3 11l9-7 9 7v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', book: 'M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1zM12 6v14',
  chart: 'M3 20h18M6 20v-8M12 20V5M18 20v-11', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7',
  play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', repeat: 'M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 1 0 1 6', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
  stop: 'M7 7h10v10H7z', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', eyeoff: 'M3 3l18 18M10 6a9 9 0 0 1 2-.3c6 0 10 6.300 10 6.300a17 17 0 0 1-3 3.700M6.500 7.500A17 17 0 0 0 2 12s4 7 10 7a9 9 0 0 0 4-1',
  dots: 'M5 12h.01M12 12h.01M19 12h.01', star: 'M12 3l2.600 5.600 6.100.700-4.500 4.200 1.200 6-5.400-3-5.400 3 1.200-6-4.500-4.200 6.100-.700z', voice: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2', plus: 'M12 5v14M5 12h14', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
};
const icon = (n, fill) => h('span', { html: `<svg class="ic${fill ? ' fill' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`, style: 'display:contents' });
const PLANET = `<svg class="planet" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="42" r="19" fill="#D9A86C"/><path d="M24 36c8 3 22 3 32-1M23 46c9 4 24 4 34 0" stroke="#C48E52" stroke-width="2.500" fill="none" stroke-linecap="round"/><ellipse cx="40" cy="43" rx="33" ry="8" fill="none" stroke="#F2C14E" stroke-width="2.500" transform="rotate(-18 40 43)"/><path d="M21.500 38.500a19 19 0 0 1 37-.800" fill="#D9A86C"/><circle cx="66" cy="14" r="5" fill="#5E8C6A"/><path d="M13 12l1.400 3.200 3.400.400-2.500 2.300.700 3.400-3-1.700-3 1.700.700-3.400-2.500-2.300 3.400-.400z" fill="#F2C14E"/><circle cx="70" cy="66" r="1.500" fill="#fff"/><circle cx="8" cy="60" r="1.200" fill="#fff"/></svg>`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const plural = (n, w, pl) => `${n} ${n === 1 ? w : pl || w + 's'}`;
let toastT;
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms); }
function openSheet(...kids) { const s = $('#sheet'); s.replaceChildren(h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, kids)); s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); }; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').replaceChildren(); }
const sheetHead = t => h('div', { class: 'row between' }, h('h2', {}, t), h('button', { class: 'iconbtn', 'aria-label': 'Close', onclick: closeSheet }, icon('x')));
function overlay(el) { const o = $('#overlay'); o.replaceChildren(el); o.hidden = false; }
function closeOverlay() { stopAll(); $('#overlay').hidden = true; $('#overlay').replaceChildren(); $('#dock').hidden = true; render(); }

/* ================= storage ================= */
const idb = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('atelier', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction('kv', mode); const q = f(t.objectStore('kv')); t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
})();
const DEFAULTS = () => ({ v: 1, pos: { c: 0, p: 0 }, done: {}, days: {}, words: [], concurrentFail: false,
  natReady: {}, natOffered: false,
  settings: { goal: 3, rate: 0.9, voice: '', engine: 'phone', natVoice: 'siwis', micMode: 'auto', hide: false, tap: 'sentence', reminder: '20:00' } });
let S = DEFAULTS(), B = null, TODAY = C.dkey(new Date());
const migrate = s => { const d = DEFAULTS(); return !s || typeof s !== 'object' ? d : { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } }; };
let saveT;
function save(now) { clearTimeout(saveT); const go = () => idb.set('state', S).catch(() => {}); if (now) go(); else saveT = setTimeout(go, 200); }
const saveBook = () => idb.set('book', B).catch(() => toast('Could not save the text on this device.'));

/* ================= environment ================= */
const UA = navigator.userAgent;
const isIOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(UA);
const standalone = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
const synth = window.speechSynthesis;
// What the mic button will do right now, and why.
function micPlan() {
  const mode = S.settings.micMode, rec = canRecord();
  const srTrust = !!SR && !(isIOS && standalone());
  let check = mode === 'record' ? false : mode === 'check' ? !!SR : srTrust;
  let why = '';
  if (check && !isIOS && !navigator.onLine) { check = false; why = 'You are offline, and checking your words needs internet. '; }
  if (!SR && mode !== 'record') why = 'This browser cannot check your words. ';
  else if (SR && !srTrust && mode === 'auto') why = 'Word checking is unreliable in an iPhone home screen app. ';
  let record = rec && (mode === 'record' || !check || (mode === 'auto' && !S.concurrentFail));
  if (mode === 'check' && check) record = rec && !S.concurrentFail;
  return { check, record, why, none: !check && !record };
}

/* ================= book helpers ================= */
const chap = () => B.chapters[S.pos.c];
const passage = () => chap().passages[S.pos.p];
const totalPassages = () => B.chapters.reduce((a, c) => a + c.passages.length, 0);
const doneCount = c => c.passages.filter(p => S.done[p.id]).length;
const todayCount = () => (S.days[TODAY] ? S.days[TODAY].n : 0);
function clampPos() { if (!B) return; S.pos.c = Math.max(0, Math.min(S.pos.c, B.chapters.length - 1)); S.pos.p = Math.max(0, Math.min(S.pos.p, chap().passages.length - 1)); }

/* ================= PDF import ================= */
async function importPDF(file) {
  if (!file) return;
  const status = h('p', {}, 'Opening the PDF…'), bar = h('i', {});
  openSheet(h('h2', {}, 'Reading your PDF'), status, h('div', { class: 'bar' }, bar), h('p', { class: 'small muted' }, 'This happens on your phone. Nothing is uploaded.'));
  try {
    const pdfjs = await import('./pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), tc = await page.getTextContent();
      pages.push({ h: page.view[3] - page.view[1], lines: C.linesFromItems(tc.items) });
      status.textContent = `Reading page ${i} of ${doc.numPages}…`; bar.style.width = Math.round(100 * i / doc.numPages) + '%';
    }
    const { chapters, stats } = C.cleanBook(pages);
    if (stats.chars < Math.max(200, stats.pages * 40)) {
      return openSheet(sheetHead('No text found in this PDF'),
        h('p', {}, `This PDF has ${plural(stats.pages, 'page')} but almost no selectable text. It is probably a scan: each page is a picture of the text.`),
        h('p', { class: 'muted' }, 'The app can only read PDFs with real text. Try another edition, or run this file through a text recognition (OCR) tool first, then load the result.'),
        h('button', { class: 'btn wide', onclick: closeSheet }, 'OK'));
    }
    const chs = C.toPassages(chapters);
    B = { name: file.name, importedAt: Date.now(), pages: stats.pages, chapters: chs, seq: totalOf(chs) + 1 };
    const first = chs.findIndex(c => /^Chapitre/.test(c.title));
    S.pos = { c: Math.max(0, first), p: 0 };
    await saveBook(); save(true);
    openSheet(sheetHead('Your book is ready'),
      h('p', {}, `${plural(chs.length, 'chapter')} and ${plural(totalOf(chs), 'paragraph')} from ${plural(stats.pages, 'page')}. ${stats.headers + stats.pageNumbers} page numbers and headers were removed.`),
      h('p', { class: 'muted small' }, 'The text is saved on this device. If a paragraph looks wrong, use the ⋯ button in the reader to edit, split or merge it.'),
      h('button', { class: 'btn wide', onclick: () => { closeSheet(); render(); } }, 'Start'));
    render();
  } catch (e) {
    const msg = e && e.name === 'PasswordException' ? 'This PDF is protected by a password. Remove the password first.' : e && /Invalid|Missing|Unexpected/i.test(e.name + e.message) ? 'This file could not be read as a PDF.' : 'Something went wrong while reading the PDF: ' + (e && e.message || e);
    openSheet(sheetHead('Could not read the PDF'), h('p', {}, msg), h('button', { class: 'btn wide', onclick: closeSheet }, 'OK'));
  }
}
const totalOf = chs => chs.reduce((a, c) => a + c.passages.length, 0);
function filePicker(label, cls) {
  const inp = h('input', { type: 'file', id: 'pdf-file', accept: 'application/pdf,.pdf', hidden: true, onchange: e => { importPDF(e.target.files[0]); e.target.value = ''; } });
  return [h('button', { class: cls || 'btn wide', onclick: () => inp.click() }, icon('book'), label), inp];
}

/* ================= voice (text to speech) ================= */
const tts = { voices: [], token: 0, playing: false, idx: 0, cb: null };
function loadVoices() {
  if (!synth) return;
  const all = synth.getVoices(); tts.any = all.length;
  tts.voices = all.filter(v => /^fr/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
}
// Phones ship several French voices of very different quality; the better ones usually say so in their name.
const voiceScore = v => (/premium|enhanced|natural|neural|wavenet|online|siri/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/fr[-_]FR/i.test(v.lang) ? 1 : 0) - (/compact|espeak/i.test(v.name + v.voiceURI) ? 3 : 0);
if (synth) { loadVoices(); if (synth.addEventListener) synth.addEventListener('voiceschanged', () => { loadVoices(); if (reader) reader.voiceNote(); }); }
const curVoice = () => tts.voices.find(v => v.voiceURI === S.settings.voice) || (!navigator.onLine && tts.voices.find(v => v.localService !== false)) || tts.voices[0] || null;
function voiceState() { if (!synth) return 'none'; if (!tts.voices.length) return tts.any ? 'nofr' : 'unknown'; return 'ok'; }
function utter(text, rate) {
  const u = new SpeechSynthesisUtterance(text.replace(/[\n]+/g, ' ')); const v = curVoice();
  u.lang = v ? v.lang : 'fr-FR'; if (v) { try { u.voice = v; } catch (e) { /* the language alone will pick a voice */ } } u.rate = rate; return u;
}
function ttsStop() { tts.token++; tts.playing = false; if (synth) synth.cancel(); if (nat.el) { try { nat.el.pause(); } catch (e) { /* idle */ } } if (nat.wake) { nat.wake(); nat.wake = null; } if (tts.cb) tts.cb({ type: 'stop' }); }

/* ---- natural voice: a neural French voice computed on the phone (see voice-worker.js) ---- */
const NAT = { siwis: 'Natural voice · woman', tom: 'Natural voice · man' };
const nat = { w: null, el: null, cache: new Map(), wait: new Map(), loads: new Map(), id: 0, status: '', failed: false, onStatus: null, unlocked: false };
const natOn = () => S.settings.engine === 'natural' && !nat.failed && !!window.Worker;
function wavURL(pcm, rate) {
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2)), str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const x = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true); }
  return URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }));
}
function natStatus(t) { nat.status = t; if (nat.onStatus) nat.onStatus(t); if (reader) reader.voiceNote(); }
function natFail(msg) {
  for (const w of nat.wait.values()) w.rej(new Error(msg)); nat.wait.clear(); for (const l of nat.loads.values()) l.rej(new Error(msg)); nat.loads.clear(); natStatus('');
}
function natWorker() {
  if (nat.w) return nat.w;
  const w = nat.w = new Worker('voice-worker.js');
  w.onmessage = e => { const m = e.data;
    if (m.type === 'progress') natStatus(m.starting ? 'Starting the voice…' : `Downloading the voice… ${Math.min(99, Math.round(100 * m.got / m.total))}%`);
    else if (m.type === 'audio') { natStatus(''); if (nat.cache.size > 90) { const k = nat.cache.keys().next().value; URL.revokeObjectURL(nat.cache.get(k)); nat.cache.delete(k); } const url = wavURL(m.pcm, m.rate); nat.cache.set(m.key, url); const wt = nat.wait.get(m.key); if (wt) { nat.wait.delete(m.key); wt.res(url); } }
    else if (m.type === 'ready') { natStatus(''); S.natReady[m.voice] = true; save(); const l = nat.loads.get(m.voice); if (l) { nat.loads.delete(m.voice); l.res(); } }
    else if (m.type === 'cancelled') { /* superseded by a newer request */ }
    else if (m.type === 'error') natFail(m.message); };
  w.onerror = e => { natFail(e.message || 'The voice engine stopped.'); try { w.terminate(); } catch (x) { /* gone */ } nat.w = null; };
  return w;
}
function natLoad(voice) { return new Promise((res, rej) => { nat.loads.set(voice, { res, rej }); natWorker().postMessage({ cmd: 'load', id: ++nat.id, voice }); }); }
// Returns one promise per text; asks the worker only for the ones not made yet.
function natGet(texts) {
  const voice = S.settings.natVoice, need = [], keys = [];
  const out = texts.map(t => { const key = voice + '|' + t; if (nat.cache.has(key)) return Promise.resolve(nat.cache.get(key)); if (nat.wait.has(key)) return nat.wait.get(key).p;
    let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); p.catch(() => {}); nat.wait.set(key, { p, res, rej }); need.push(t); keys.push(key); return p; });
  if (need.length) natWorker().postMessage({ cmd: 'synth', id: ++nat.id, voice, texts: need, keys });
  return out;
}
function natCancel() { if (!nat.w || !nat.wait.size) return; nat.w.postMessage({ cmd: 'cancel' }); for (const w of nat.wait.values()) w.rej(new Error('cancelled')); nat.wait.clear(); }
function speakNatural(pieces, rate, cb, from) {
  ttsStop(); const tk = ++tts.token; tts.cb = cb; tts.playing = true; tts.idx = from;
  const el = nat.el || (nat.el = new Audio());
  // phones only let audio start from a tap, so start a silent clip now and reuse the same player later
  if (!nat.unlocked) { nat.unlocked = true; el.src = wavURL(new Float32Array(1200), 22050); el.play().catch(() => {}); }
  const texts = pieces.slice(from).map(t => t.replace(/\n+/g, ' ').trim());
  // something new was asked for: it goes ahead of anything still being prepared
  if (texts.some(t => { const k = S.settings.natVoice + '|' + t; return !nat.cache.has(k) && !nat.wait.has(k); })) natCancel();
  const proms = natGet(texts);
  (async () => {
    try {
      for (let i = from; i < pieces.length; i++) {
        cb({ type: 'wait', i });
        const url = await proms[i - from]; if (tk !== tts.token) return;
        el.pause(); el.src = url; el.playbackRate = rate; el.preservesPitch = true;
        tts.idx = i; cb({ type: 'start', i });
        await el.play();
        await new Promise((res, rej) => { el.onended = res; el.onerror = () => rej(new Error('audio')); nat.wake = res;
          el.ontimeupdate = () => { if (tk === tts.token && el.duration) cb({ type: 'word', i, char: Math.floor(Math.min(0.999, Math.max(0, (el.currentTime - 0.12) / Math.max(0.2, el.duration - 0.3))) * pieces[i].length) }); }; });
        if (tk !== tts.token) return;
        cb({ type: 'end', i }); if (i < pieces.length - 1) { await sleep(240); if (tk !== tts.token) return; }
      }
      tts.playing = false; cb({ type: 'done' });
    } catch (e) { if (tk !== tts.token) return; tts.playing = false; cb({ type: 'error', error: 'natural', message: String(e && e.message || e) }); }
  })();
}
// Speaks a list of text pieces in order. cb gets {type:'start'|'word'|'end'|'done'|'stop'|'wait'|'error', i, char}.
function speak(pieces, rate, cb, from = 0) {
  if (natOn()) return speakNatural(pieces, rate, cb, from);
  if (!synth) { toast('This browser cannot read aloud.'); return; }
  ttsStop(); const tk = ++tts.token; tts.cb = cb; tts.playing = true; tts.idx = from;
  setTimeout(() => {
    if (tk !== tts.token) return;
    pieces.forEach((text, i) => {
      if (i < from) return;
      const u = utter(text, rate);
      u.onstart = () => { if (tk === tts.token) { tts.idx = i; cb({ type: 'start', i }); } };
      u.onboundary = e => { if (tk === tts.token && (!e.name || e.name === 'word')) cb({ type: 'word', i, char: e.charIndex }); };
      u.onend = () => { if (tk !== tts.token) return; cb({ type: 'end', i }); if (i === pieces.length - 1) { tts.playing = false; cb({ type: 'done' }); } };
      u.onerror = e => { if (tk !== tts.token || /cancel|interrupt/.test(e.error || '')) return; tts.playing = false; cb({ type: 'error', error: e.error }); };
      synth.speak(u);
    });
  }, 70);
}
function sayWord(word) { speak([word], Math.min(S.settings.rate, 0.85), () => {}); }

/* ================= microphone: check words and record ================= */
const mic = { live: false, sr: null, rec: null, stream: null, chunks: [], finals: [], interim: '', err: '', t0: 0, url: null, muted: false };
function stopAll() { ttsStop(); if (mic.live) micAbort(); if (mine) { mine.pause(); } }
function micAbort() { mic.live = false; try { mic.sr && mic.sr.abort(); } catch (e) { /* not started */ } try { mic.rec && mic.rec.state !== 'inactive' && mic.rec.stop(); } catch (e) { /* not started */ } if (mic.stream) mic.stream.getTracks().forEach(t => t.stop()); mic.sr = mic.rec = mic.stream = null; }
async function micStart(plan) {
  ttsStop(); Object.assign(mic, { live: true, chunks: [], finals: [], interim: '', err: '', recErr: '', t0: Date.now(), muted: false, plan });
  if (plan.record) {
    try {
      mic.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
      mic.rec = new MediaRecorder(mic.stream, type ? { mimeType: type } : undefined);
      mic.rec.ondataavailable = e => { if (e.data && e.data.size) mic.chunks.push(e.data); };
      mic.stream.getAudioTracks().forEach(t => (t.onmute = () => (mic.muted = true)));
      mic.rec.start();
    } catch (e) { mic.recErr = e.name || 'error'; mic.rec = null; if (mic.stream) mic.stream.getTracks().forEach(t => t.stop()); mic.stream = null; }
  }
  if (plan.check) {
    const start = () => {
      const r = mic.sr = new SR(); r.lang = 'fr-FR'; r.interimResults = true; r.maxAlternatives = 3; r.continuous = !isAndroid;
      r.onresult = e => { let it = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i]; if (res.isFinal) mic.finals.push([...res].map(a => a.transcript)); else it += res[0].transcript; } mic.interim = it; if (reader) reader.micTick(); };
      r.onerror = e => { if (e.error !== 'aborted' && !(e.error === 'no-speech' && mic.finals.length)) mic.err = e.error; };
      r.onend = () => { if (mic.live && !mic.err && Date.now() - mic.t0 < 90000) { try { start(); } catch (e) { mic.srDone && mic.srDone(); } } else mic.srDone && mic.srDone(); };
      r.start();
    };
    try { start(); } catch (e) { mic.err = 'start'; mic.sr = null; }
  }
  if (!mic.rec && !mic.sr) { mic.live = false; return false; }
  mic.guard = setTimeout(() => { if (mic.live && reader) reader.micPress(); }, 90000);
  return true;
}
async function micStop() {
  clearTimeout(mic.guard); mic.live = false;
  const srDone = mic.sr ? new Promise(res => { mic.srDone = res; setTimeout(res, 2500); }) : Promise.resolve();
  const recDone = mic.rec && mic.rec.state !== 'inactive' ? new Promise(res => { mic.rec.onstop = res; setTimeout(res, 2500); }) : Promise.resolve();
  try { mic.sr && mic.sr.stop(); } catch (e) { /* already ended */ }
  try { mic.rec && mic.rec.state !== 'inactive' && mic.rec.stop(); } catch (e) { /* already ended */ }
  await Promise.all([srDone, recDone]);
  if (mic.stream) mic.stream.getTracks().forEach(t => t.stop());
  const dur = (Date.now() - mic.t0) / 1000;
  let url = null; const size = mic.chunks.reduce((a, c) => a + c.size, 0);
  if (mic.rec && size > 800 && !mic.muted) { if (mic.url) URL.revokeObjectURL(mic.url); url = mic.url = URL.createObjectURL(new Blob(mic.chunks, { type: mic.rec.mimeType || 'audio/webm' })); }
  if (mic.interim && !mic.finals.length) mic.finals.push([mic.interim]);
  const out = { alts: mic.finals, err: mic.err, recErr: mic.recErr, url, dur, plan: mic.plan };
  mic.sr = mic.rec = mic.stream = null; mic.srDone = null;
  return out;
}
// Picks, for each recognised phrase, the alternative that fits the text best.
function bestTranscript(text, alts) {
  const chosen = alts.map(a => a[0]);
  alts.forEach((a, i) => { let best = C.compare(text, chosen.join(' ')).score; a.slice(1).forEach(alt => { const t = [...chosen]; t[i] = alt; const s = C.compare(text, t.join(' ')).score; if (s > best) { best = s; chosen[i] = alt; } }); });
  return chosen.join(' ').trim();
}
const SR_ERR = {
  'not-allowed': 'The microphone is blocked. Allow microphone access for this site in your browser settings, then try again.',
  'service-not-allowed': 'Speech recognition is switched off on this phone (on iPhone, turn on Siri and Dictation in Settings).',
  'audio-capture': 'No microphone was found, or another app is using it.', network: 'Checking your words needs internet, and the connection failed.',
  'no-speech': 'I did not hear anything. Hold the phone a little closer and try again.', 'language-not-supported': 'French speech recognition is not available on this device.', start: 'Speech recognition could not start on this device.',
};
let mine = null;
function playMine(url, btn) { if (!mine) mine = new Audio(); ttsStop(); mine.src = url; mine.play().catch(() => toast('The recording could not be played.')); }

/* ================= reader ================= */
let reader = null;
function openReader() {
  if (!B) return; clampPos(); stopAll();
  const st = { result: null, engaged: false, sIdx: -1, pausedAt: 0, playing: false, micState: 'idle', markMode: false };
  const textEl = h('div', { class: 'text', lang: 'fr' }), paper = h('div', { class: 'paper' }), below = h('div', { class: 'list' }), headT = h('div', { class: 't' });
  const micBtn = h('button', { class: 'mic', id: 'mic', 'aria-label': 'Read aloud' }), micNote = h('div', { class: 'micnote', id: 'micnote' });
  const playB = h('button', { class: 'round', id: 'play', 'aria-label': 'Play' }), voiceNoteEl = h('div', {});
  const eyeB = h('button', { class: 'iconbtn', id: 'eye', 'aria-label': 'Hide the text' });
  let sents = [], toks = [], wordEls = [], sentEls = [];

  function build() {
    const text = passage().text; sents = C.sentences(text); toks = C.tokens(text); wordEls = []; sentEls = [];
    textEl.replaceChildren(); let ti = 0, pos = 0;
    const addGap = (el, a, b) => { if (b <= a) return; text.slice(a, b).split('\n').forEach((part, k) => { if (k) el.append(h('br')); if (part) el.append(part); }); };
    sents.forEach((s, si) => {
      addGap(textEl, pos, s.start);
      const sp = h('span', { class: 's' }); let p = s.start;
      while (ti < toks.length && toks[ti].start < s.end) {
        const t = toks[ti], k = ti; addGap(sp, p, t.start);
        const w = h('span', { class: 'w' + (isHard(t.word) ? ' hard' : '') }, text.slice(t.start, t.end)); w.onclick = e => { e.stopPropagation(); tapWord(k, si); };
        wordEls.push(w); sp.append(w); p = t.end; ti++;
      }
      addGap(sp, p, s.end); sp.onclick = () => tapSentence(si); sentEls.push(sp); textEl.append(sp); pos = s.end;
    });
    addGap(textEl, pos, text.length);
  }
  const isHard = w => S.words.some(x => x.key === C.norm(w));
  const pieces = () => sents.map(s => passage().text.slice(s.start, s.end));
  function mark(si, wi) { sentEls.forEach((e, i) => e.classList.toggle('now', i === si)); wordEls.forEach((e, i) => e.classList.toggle('cur', i === wi)); }
  const onSpeak = e => {
    if (e.type === 'start') { st.sIdx = e.i; mark(e.i, -1); if (!st.playing) { st.playing = true; drawPlay(); } }
    else if (e.type === 'word') mark(e.i, tokAt(e.i, e.char));
    else if (e.type === 'done') { st.playing = false; st.pausedAt = 0; st.engaged = true; mark(-1, -1); drawPlay(); }
    else if (e.type === 'stop') { st.playing = false; mark(-1, -1); drawPlay(); }
    else if (e.type === 'error') { st.playing = false; mark(-1, -1); drawPlay(); voiceError(e); }
  };
  // the word being spoken: the last word of that sentence starting at or before the position
  function tokAt(si, char) { const at = sents[si].start + char; let k = -1; for (let i = 0; i < toks.length; i++) { if (toks[i].start < sents[si].start) continue; if (toks[i].start > at || toks[i].start >= sents[si].end) break; k = i; } return k; }
  function voiceError(e) {
    if (e.error === 'natural') { if (/cancelled/.test(e.message)) return; S.settings.engine = 'phone'; nat.failed = /download|fetch|network/i.test(e.message) ? false : true; save(); voiceNote(); return toast(/download|fetch|network/i.test(e.message) ? 'The natural voice needs internet for its first download. Using the phone voice for now.' : 'The natural voice could not run on this phone. Switched to the phone voice.', 6000); }
    toast(navigator.onLine ? 'The voice stopped unexpectedly. Try another voice.' : 'This voice needs internet. Choose another voice or reconnect.');
  }
  function play(from) { speak(pieces(), S.settings.rate, onSpeak, from); st.playing = true; drawPlay(); }
  function togglePlay() { if (st.playing) { st.pausedAt = Math.max(0, tts.idx); ttsStop(); } else play(st.pausedAt || 0); }
  function drawPlay() { playB.replaceChildren(icon(st.playing ? 'pause' : 'play', true)); playB.setAttribute('aria-label', st.playing ? 'Pause' : 'Play'); }
  function tapSentence(si) {
    if (st.markMode) return;
    if (S.settings.tap !== 'sentence') return;
    st.pausedAt = 0; st.engaged = true;
    speak([pieces()[si]], S.settings.rate, e => { if (e.type === 'start') mark(si, -1); else if (e.type === 'word') mark(si, tokAt(si, e.char)); else if (e.type === 'error') { st.playing = false; mark(-1, -1); drawPlay(); voiceError(e); } else if (e.type !== 'end' && e.type !== 'wait') { st.playing = false; mark(-1, -1); drawPlay(); } });
    st.playing = true; drawPlay();
  }
  function tapWord(k, si) {
    const word = toks[k].word;
    if (st.markMode) { toggleHard(word); wordEls.forEach((e, i) => e.classList.toggle('hard', isHard(toks[i].word))); return; }
    if (S.settings.tap === 'sentence') return tapSentence(si);
    mark(-1, k); sayWord(word);
    below.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'row between' }, h('span', { class: 'word', style: 'font-family:var(--serif);font-size:1.3rem' }, word),
      h('button', { class: 'btn small ' + (isHard(word) ? 'ghost' : 'sand'), onclick: () => { toggleHard(word); wordEls.forEach((e, i) => e.classList.toggle('hard', isHard(toks[i].word))); tapWord(k, si); } }, isHard(word) ? 'Remove from my words' : 'Add to difficult words'))));
  }
  function voiceNote() {
    const vs = voiceState(), v = curVoice(); let msg = null;
    if (vs === 'none') msg = 'This browser cannot read text aloud. Listening is not available here.';
    else if (vs === 'nofr') msg = 'No French voice is installed on this device. Add a French voice in your phone settings (Text to speech), then reopen the app. Until then the pronunciation may be wrong.';
    else if (v && v.localService === false && !navigator.onLine) msg = 'The selected voice needs internet and you are offline. Choose another voice with the voice button.';
    if (natOn()) msg = null;
    const kids = [];
    if (nat.status) kids.push(h('div', { class: 'note', id: 'natstatus' }, nat.status));
    if (msg) kids.push(h('div', { class: 'note warn' }, msg));
    if (!natOn() && !S.natOffered && window.Worker) kids.push(h('div', { class: 'note', id: 'natoffer' }, h('b', {}, 'Does the voice sound robotic? '), 'There is a more natural French voice you can download once (63 MB). ', h('button', { class: 'linkbtn', onclick: voiceSheet }, 'Choose a voice'), ' ', h('button', { class: 'linkbtn', style: 'color:var(--mist)', onclick: () => { S.natOffered = true; save(); voiceNote(); } }, 'Not now')));
    voiceNoteEl.replaceChildren(...kids);
  }
  const warm = () => { if (natOn() && S.natReady[S.settings.natVoice]) natGet(pieces().map(t => t.replace(/\n+/g, ' ').trim())); };
  function drawHead() { const c = chap(); headT.replaceChildren(h('b', {}, c.title), h('span', { class: 'small muted' }, `Paragraph ${S.pos.p + 1} of ${c.passages.length}` + (S.done[passage().id] ? ' · done' : ''))); }
  function drawEye() { paper.classList.toggle('veiled', S.settings.hide); eyeB.replaceChildren(icon(S.settings.hide ? 'eyeoff' : 'eye')); eyeB.classList.toggle('on', S.settings.hide); eyeB.setAttribute('aria-label', S.settings.hide ? 'Show the text' : 'Hide the text'); $('#veilnote', paper).hidden = !S.settings.hide; }
  function drawMic() {
    const plan = micPlan(); micBtn.classList.toggle('live', st.micState === 'live'); micBtn.replaceChildren(icon(st.micState === 'live' ? 'stop' : 'mic', st.micState === 'live'));
    micBtn.setAttribute('aria-label', st.micState === 'live' ? 'Stop' : 'Read aloud');
    micNote.textContent = st.micState === 'live' ? (mic.interim || (mic.finals.length ? 'Listening… tap to finish' : 'Read the paragraph aloud, then tap to finish'))
      : st.micState === 'busy' ? 'One moment…' : plan.none ? 'The microphone is not available in this browser.'
      : plan.check ? 'Tap and read aloud. I check your words' + (isIOS ? '.' : ' (needs internet).') : 'Tap and read aloud. I record you so you can compare by ear.';
  }
  async function micPress() {
    if (st.micState === 'busy') return;
    if (st.micState === 'live') { st.micState = 'busy'; drawMic(); const out = await micStop(); st.micState = 'idle'; drawMic(); return evaluate(out); }
    const plan = micPlan();
    if (plan.none) return showResult({ note: plan.why + 'The microphone cannot be used in this browser. You can still listen and repeat aloud.' });
    clearResult(); st.micState = 'busy'; drawMic();
    const ok = await micStart(plan);
    if (!ok) { st.micState = 'idle'; drawMic(); return showResult({ note: mic.recErr === 'NotAllowedError' || mic.err === 'not-allowed' ? SR_ERR['not-allowed'] : (SR_ERR[mic.err] || 'The microphone could not be started. Check that this site may use it.') }); }
    st.micState = 'live'; drawMic();
  }
  function evaluate(out) {
    st.engaged = true; const text = passage().text; const heard = out.alts.length ? bestTranscript(text, out.alts) : '';
    if (out.plan.check && heard) {
      const r = C.compare(text, heard); const d = (S.done[passage().id + ':t'] = S.done[passage().id + ':t'] || { tries: 0, best: 0 }); d.tries++; d.best = Math.max(d.best, r.score); save();
      return showResult({ r, heard, url: out.url });
    }
    let note = out.plan.why || '';
    if (out.plan.check) {
      // both at once failed with nothing heard: many phones cannot check and record together
      if (out.plan.record && out.dur > 1.5 && (!out.err || /audio-capture|no-speech|aborted/.test(out.err)) && !S.concurrentFail && out.url) { S.concurrentFail = true; save(); note = 'This phone could not check your words and record you at the same time. From now on the mic only checks your words. To record instead, change "After I read" in Settings. '; }
      else note += (SR_ERR[out.err] || 'I could not make out any words. ') + ' ';
    }
    if (!out.url && !note) note = out.recErr === 'NotAllowedError' ? SR_ERR['not-allowed'] : 'Nothing was recorded. Check the microphone permission for this site.';
    showResult({ note, url: out.url, self: !!out.url });
  }
  function clearResult() { st.result = null; st.markMode = false; wordEls.forEach(e => e.classList.remove('r-ok', 'r-unclear', 'r-missed')); below.replaceChildren(); $('#legend', paper).hidden = true; }
  function showResult(res) {
    st.result = res; const kids = [];
    const duo = res.url ? h('div', { class: 'row' }, h('button', { class: 'btn small sand grow', id: 'play-mine', onclick: () => playMine(res.url) }, icon('play', true), 'My reading'), h('button', { class: 'btn small ghost grow', onclick: () => play(0) }, icon('play', true), 'App voice')) : null;
    if (res.r) {
      res.r.words.forEach((w, i) => wordEls[i] && wordEls[i].classList.add(w.status === 'ok' ? 'r-ok' : w.status === 'unclear' ? 'r-unclear' : 'r-missed'));
      $('#legend', paper).hidden = false;
      const weak = [...new Set(res.r.words.filter(w => w.status !== 'ok' && w.word.length > 2).map(w => w.word))].slice(0, 8);
      kids.push(h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'score', id: 'score' }, res.r.score + '%'), h('div', { class: 'small muted' }, res.r.score >= 90 ? 'Très bien !' : res.r.score >= 65 ? 'Presque. Try the marked words again.' : 'Listen once more, then retry.')), h('button', { class: 'btn small ghost', onclick: () => micPress() }, icon('repeat'), 'Retry')),
        duo, h('p', { class: 'small muted' }, 'Heard: ', h('span', { lang: 'fr', style: 'font-family:var(--serif);font-style:italic' }, res.heard)),
        weak.length ? h('div', {}, h('p', { class: 'small muted', style: 'margin-bottom:6px' }, 'Tap a word to add it to your difficult words:'), h('div', { class: 'row wrap' }, weak.map(w => { const b = h('button', { class: 'chip', lang: 'fr' }, (isHard(w) ? '★ ' : '+ ') + w); b.onclick = () => { toggleHard(w); b.textContent = (isHard(w) ? '★ ' : '+ ') + w; }; return b; }))) : null));
    } else {
      if (res.note) kids.push(h('div', { class: 'note warn', id: 'micmsg' }, res.note));
      if (res.self) {
        st.markMode = true;
        kids.push(h('div', { class: 'card' }, h('h2', {}, 'Compare by ear'), duo, h('p', { class: 'small muted' }, 'Play both, then rate yourself. Tap any word in the text that was hard to add it to your list.'),
          h('div', { class: 'row' }, [['Good', 100], ['So-so', 60], ['Again', 20]].map(([l, v]) => h('button', { class: 'btn small grow ' + (v === 100 ? '' : 'ghost'), onclick: () => { const d = (S.done[passage().id + ':t'] = S.done[passage().id + ':t'] || { tries: 0, best: 0 }); d.tries++; d.best = Math.max(d.best, v); d.self = v; save(); st.markMode = false; if (v === 20) { below.replaceChildren(h('div', { class: 'note' }, 'Listen once more, then tap the mic to try again.')); } else next(); } }, l)))));
      }
    }
    below.replaceChildren(...kids);
    if (kids.length) below.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function go(dc, dp) { stopAll(); natCancel(); st.micState = 'idle'; S.pos = { c: dc, p: dp }; clampPos(); save(); st.engaged = false; st.pausedAt = 0; build(); clearResult(); drawHead(); drawMic(); voiceNote(); warm(); $('#overlay').scrollTop = 0; }
  function next() {
    const p = passage();
    if (st.engaged && !S.done[p.id]) {
      S.done[p.id] = { d: TODAY }; const day = (S.days[TODAY] = S.days[TODAY] || { n: 0 }); day.n++; save();
      if (day.n === S.settings.goal) toast('Daily goal reached. À demain !', 3800);
    }
    if (S.pos.p + 1 < chap().passages.length) go(S.pos.c, S.pos.p + 1);
    else if (S.pos.c + 1 < B.chapters.length) { toast('Chapter finished.'); go(S.pos.c + 1, 0); }
    else { closeOverlay(); openSheet(sheetHead('Fin'), h('p', {}, 'You reached the end of the book. Bravo !'), h('button', { class: 'btn wide', onclick: closeSheet }, 'Close')); }
  }
  function prev() { if (S.pos.p > 0) go(S.pos.c, S.pos.p - 1); else if (S.pos.c > 0) go(S.pos.c - 1, B.chapters[S.pos.c - 1].passages.length - 1); }

  const speedL = h('span', { class: 'num' }, S.settings.rate.toFixed(2) + '×');
  const speed = h('input', { type: 'range', id: 'speed', min: '0.6', max: '1.1', step: '0.05', value: S.settings.rate, 'aria-label': 'Speed', oninput: e => { S.settings.rate = +e.target.value; speedL.textContent = S.settings.rate.toFixed(2) + '×'; save(); }, onchange: () => { if (st.playing) play(Math.max(0, tts.idx)); } });
  const tapSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'What a tap plays' });
  const drawTap = () => tapSeg.replaceChildren(...[['sentence', 'Tap: sentence'], ['word', 'Tap: word']].map(([k, l]) => h('button', { 'aria-pressed': String(S.settings.tap === k), onclick: () => { S.settings.tap = k; save(); drawTap(); } }, l)));
  drawTap();
  playB.onclick = togglePlay; micBtn.onclick = micPress;
  eyeB.onclick = () => { S.settings.hide = !S.settings.hide; save(); drawEye(); };
  paper.append(textEl, h('p', { class: 'veilnote', id: 'veilnote', hidden: true }, 'Text hidden. Listen, then read it back from memory or show the text.'),
    h('div', { class: 'legend', id: 'legend', hidden: true }, h('b', { class: 'ok' }, 'matched'), h('b', { class: 'un' }, 'unclear'), h('b', { class: 'mi' }, 'missed')));
  overlay(h('div', { class: 'reader' },
    h('div', { class: 'rhead' }, h('button', { class: 'iconbtn', 'aria-label': 'Back to home', onclick: closeOverlay }, icon('back')), headT, eyeB, h('button', { class: 'iconbtn', id: 'more', 'aria-label': 'Fix this paragraph', onclick: () => editSheet() }, icon('dots'))),
    paper, voiceNoteEl,
    h('div', { class: 'listen' }, h('button', { class: 'round sm', id: 'repeat', 'aria-label': 'Repeat from the start', onclick: () => { st.pausedAt = 0; play(0); } }, icon('repeat')), playB,
      h('div', { class: 'speed' }, h('label', { for: 'speed' }, h('span', {}, 'Speed'), speedL), speed)),
    h('div', { class: 'row between wrap' }, tapSeg, h('button', { class: 'btn small ghost', id: 'voice', onclick: voiceSheet }, icon('voice'), 'Voice')),
    below));
  const dock = $('#dock'); dock.hidden = false;
  dock.replaceChildren(h('div', { class: 'in' }, h('button', { class: 'side', id: 'prev', onclick: prev }, icon('back'), 'Back'), h('div', {}, micBtn), h('button', { class: 'side next', id: 'next', onclick: next }, 'Next', icon('fwd'))));
  dock.prepend(micNote); dock.style.flexDirection = 'column'; dock.style.alignItems = 'center'; dock.style.gap = '6px';

  function editSheet() {
    stopAll(); const c = chap(), p = passage(), i = S.pos.p;
    const apply = () => { saveBook(); closeSheet(); go(S.pos.c, Math.min(S.pos.p, c.passages.length - 1)); };
    openSheet(sheetHead('Fix this paragraph'),
      h('p', { class: 'small muted' }, 'Use these if the PDF was split in the wrong place.'),
      h('button', { class: 'btn wide ghost', id: 'ed-edit', onclick: () => { const ta = h('textarea', { id: 'ed-text', lang: 'fr' }); ta.value = p.text; openSheet(sheetHead('Edit the text'), ta, h('button', { class: 'btn wide', id: 'ed-save', onclick: () => { const v = C.fixText(ta.value.replace(/[ \t]*\n[ \t]*/g, '\n')); if (!v) return toast('The paragraph cannot be empty. Use Delete instead.'); p.text = v; apply(); } }, 'Save')); } }, 'Edit the text'),
      h('button', { class: 'btn wide ghost', id: 'ed-split', disabled: sents.length < 2, onclick: () => openSheet(sheetHead('Split: where does the new paragraph start?'), h('div', { class: 'list' }, sents.slice(1).map((s, k) => h('button', { class: 'sentpick', lang: 'fr', onclick: () => { const a = p.text.slice(0, s.start).trim(), b = p.text.slice(s.start).trim(); p.text = a; c.passages.splice(i + 1, 0, { id: 'p' + (B.seq++), text: b }); apply(); } }, p.text.slice(s.start, s.end))))) }, 'Split into two'),
      h('button', { class: 'btn wide ghost', id: 'ed-merge', disabled: i + 1 >= c.passages.length, onclick: () => { const n = c.passages[i + 1]; p.text = p.text + '\n' + n.text; if (S.done[n.id] && !S.done[p.id]) delete S.done[n.id]; c.passages.splice(i + 1, 1); apply(); } }, 'Merge with the next paragraph'),
      h('button', { class: 'btn wide ghost', id: 'ed-del', onclick: () => openSheet(sheetHead('Delete this paragraph?'), h('p', { class: 'muted' }, 'Use this for stray lines such as a title page or a caption. It only removes it from the app.'), h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn grow', id: 'ed-del-yes', onclick: () => { c.passages.splice(i, 1); if (!c.passages.length) { B.chapters.splice(S.pos.c, 1); S.pos = { c: Math.min(S.pos.c, B.chapters.length - 1), p: 0 }; } if (!B.chapters.length) { B = null; idb.del('book'); closeSheet(); return closeOverlay(); } apply(); } }, 'Delete'))) }, 'Delete this paragraph'));
  }
  function voiceSheet() {
    loadVoices(); stopAll(); const vs = voiceState(), cur = curVoice();
    const natList = h('div', { class: 'list' });
    const drawNat = () => natList.replaceChildren(...Object.keys(NAT).map(k => {
      const on = natOn() && S.settings.natVoice === k, ready = !!S.natReady[k];
      const sub = h('span', { class: 'small muted' }, ready ? 'Downloaded. Works offline.' : '63 MB download, once. Then it works offline.');
      const pick = async () => {
        nat.failed = false; nat.onStatus = t => { if (t) sub.textContent = t; };
        try {
          sub.textContent = 'Preparing…'; await natLoad(k);
          S.settings.engine = 'natural'; S.settings.natVoice = k; S.natOffered = true; save(); nat.onStatus = null; closeSheet(); voiceNote(); warm();
          speak(['Bonjour ! Je vais lire avec vous.'], S.settings.rate, () => {});
        } catch (e) { nat.onStatus = null; sub.textContent = navigator.onLine ? 'This voice could not be started on this phone: ' + (e.message || e) : 'You are offline. Connect once to download this voice.'; }
      };
      return h('button', { class: 'item', id: 'nat-' + k, onclick: pick }, h('div', { class: 'row between' }, h('b', {}, NAT[k]), on ? h('span', { class: 'chip' }, 'selected') : !ready ? h('span', { class: 'chip' }, 'Download') : null), sub);
    }));
    drawNat();
    openSheet(sheetHead('Voice'),
      h('h2', {}, 'Natural voices'), h('p', { class: 'small muted' }, 'A more human-sounding French voice, made on your phone. The first sentence of a paragraph can take a few seconds.'), window.Worker ? natList : h('div', { class: 'note warn' }, 'Not available in this browser.'),
      h('h2', {}, 'Voices on this phone'),
      vs === 'ok' ? h('div', { class: 'list' }, tts.voices.map(v => h('button', { class: 'item', onclick: () => { S.settings.engine = 'phone'; S.settings.voice = v.voiceURI; save(); closeSheet(); voiceNote(); speak(['Bonjour ! Je vais lire avec vous.'], S.settings.rate, () => {}); } },
        h('div', { class: 'row between' }, h('b', {}, v.name), !natOn() && cur === v ? h('span', { class: 'chip' }, 'selected') : voiceScore(v) >= 4 ? h('span', { class: 'chip' }, 'better quality') : null), h('span', { class: 'small muted' }, v.lang + (v.localService === false ? ' · needs internet' : ' · works offline')))))
        : h('div', { class: 'note warn' }, vs === 'none' ? 'This browser cannot read text aloud.' : vs === 'nofr' ? 'No French voice is installed on this device. Add one in your phone settings under Text to speech (Android) or Accessibility, Spoken Content, Voices (iPhone).' : 'The list of voices is not available yet. The app will still try to read in French. If you hear nothing, install a French voice in your phone settings.'),
      h('p', { class: 'small muted' }, 'Phone voices come from your phone, not from this app. Better ones can be installed in the phone settings: on Android, Text-to-speech output, Google engine, install French voice data; on iPhone, Accessibility, Spoken Content, Voices, French, and pick an Enhanced or Premium voice.'));
  }
  reader = { voiceNote, micTick: drawMic, micPress };
  build(); drawHead(); drawPlay(); drawEye(); drawMic(); voiceNote(); warm();
}

/* ================= difficult words ================= */
function toggleHard(word) {
  const key = C.norm(word), i = S.words.findIndex(x => x.key === key);
  if (i >= 0) S.words.splice(i, 1); else { S.words.unshift({ w: word.toLowerCase(), key, meaning: '', added: Date.now(), seen: 0 }); toast(`“${word.toLowerCase()}” added to your difficult words`); }
  save();
}
function reviewThenRead() {
  if (!S.words.length) return openReader();
  const pick = [...S.words].sort((a, b) => (a.seen || 0) - (b.seen || 0)).slice(0, 3); let i = 0;
  const draw = () => {
    const w = pick[i]; let shown = false; w.seen = Date.now(); save();
    const body = h('div', {});
    const drawBody = () => body.replaceChildren(shown ? (w.meaning ? h('p', { style: 'font-size:1.15rem' }, w.meaning) : h('p', { class: 'muted' }, 'No meaning saved yet. Add one in the Words tab.')) : h('button', { class: 'linkbtn', onclick: () => { shown = true; drawBody(); } }, 'Show my meaning'));
    drawBody();
    openSheet(h('div', { class: 'row between' }, h('h2', {}, `Quick review · ${i + 1} of ${pick.length}`), h('button', { class: 'linkbtn', id: 'rv-skip', onclick: () => { closeSheet(); ttsStop(); openReader(); } }, 'Skip')),
      h('div', { class: 'paper center' }, h('div', { class: 'text', lang: 'fr', style: 'min-height:0;font-size:2rem;font-weight:600' }, w.w), h('button', { class: 'round', 'aria-label': 'Hear the word', onclick: () => sayWord(w.w) }, icon('play', true))), body,
      h('button', { class: 'btn wide', id: 'rv-next', onclick: () => { i++; if (i < pick.length) draw(); else { closeSheet(); ttsStop(); openReader(); } } }, i + 1 < pick.length ? 'Next word' : 'Start reading'));
    sayWord(w.w);
  };
  draw();
}

/* ================= views ================= */
let tab = 'home';
const TABS = [['home', 'Home', 'home'], ['words', 'Words', 'star'], ['progress', 'Progress', 'chart'], ['settings', 'Settings', 'gear']];
function viewHome() {
  const out = [h('div', { class: 'hero' }, h('div', {}, h('h1', {}, 'Mon Petit Atelier'), h('p', { class: 'tag' }, 'Écouter, lire, dire. Un peu chaque jour.')), h('span', { html: PLANET, style: 'display:contents' }))];
  if (!B) {
    out.push(h('div', { class: 'paper' }, h('h2', {}, 'Load your book'), h('p', {}, 'Choose your own PDF of the book. The app reads the text on your phone and keeps it here, so you only do this once.'), filePicker('Choose my PDF'),
      h('p', { class: 'small muted' }, 'Nothing is uploaded. The PDF needs real text, not scanned pictures.')));
    return out;
  }
  const c = chap(), n = todayCount(), goal = S.settings.goal, sk = C.streak(S.days, TODAY);
  out.push(h('div', { class: 'paper' }, h('span', { class: 'small muted' }, c.title + ` · paragraph ${S.pos.p + 1} of ${c.passages.length}`),
    h('div', { class: 'text', lang: 'fr', style: 'min-height:0;font-size:1.15rem;line-height:1.5' }, passage().text.replace(/\n/g, ' ').slice(0, 90).replace(/\s\S*$/, '') + '…'),
    h('button', { class: 'btn wide', id: 'continue', onclick: reviewThenRead }, icon('book'), n || Object.keys(S.done).length ? 'Continue reading' : 'Start reading')));
  out.push(h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', {}, h('h2', {}, n >= goal ? 'Goal reached today' : `${n} of ${goal} paragraphs today`), h('p', { class: 'small muted' }, n >= goal ? 'Anything more is a bonus.' : 'A few minutes is enough.')),
    h('div', { class: 'stars', role: 'img', 'aria-label': `${Math.min(n, goal)} of ${goal}` }, Array.from({ length: Math.min(goal, 7) }, (x, k) => h('span', { class: k < n ? 'on' : '' }, icon('star', true))))),
    h('div', { class: 'row' }, h('span', { class: 'chip' }, sk ? `${plural(sk, 'day')} in a row` : 'Start your streak today'), S.words.length ? h('span', { class: 'chip' }, `${plural(S.words.length, 'difficult word')}`) : null)));
  if (!navigator.onLine) out.push(h('div', { class: 'note' }, 'You are offline. Reading and your saved text work. Checking your words needs internet; some voices do too.'));
  return out;
}
function viewWords() {
  const inp = h('input', { type: 'text', id: 'word-new', lang: 'fr', placeholder: 'Add a word, such as apprivoiser', maxlength: '40' });
  const add = () => { const v = inp.value.trim(); if (!v) return; if (!S.words.some(x => x.key === C.norm(v))) S.words.unshift({ w: v.toLowerCase(), key: C.norm(v), meaning: '', added: Date.now(), seen: 0 }); save(); render(); };
  inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  const out = [h('div', { class: 'hero' }, h('div', {}, h('h1', {}, 'Mots difficiles'), h('p', { class: 'tag' }, 'Hear them again and write what they mean to you.'))), h('div', { class: 'row' }, h('div', { class: 'grow' }, inp), h('button', { class: 'btn', 'aria-label': 'Add word', onclick: add }, icon('plus')))];
  if (!S.words.length) out.push(h('div', { class: 'note' }, 'No words yet. In the reader, switch to "Tap: word", tap a word and add it. Words you miss when reading aloud are suggested too.'));
  else out.push(h('div', { class: 'list' }, S.words.map((w, i) => h('div', { class: 'item' },
    h('div', { class: 'row between' }, h('span', { class: 'word', lang: 'fr' }, w.w), h('div', { class: 'row' }, h('button', { class: 'round sm', 'aria-label': 'Hear ' + w.w, onclick: () => sayWord(w.w) }, icon('play', true)), h('button', { class: 'iconbtn', 'aria-label': 'Remove ' + w.w, onclick: () => { S.words.splice(i, 1); save(); render(); } }, icon('trash')))),
    h('input', { type: 'text', id: 'm-' + w.key, 'aria-label': 'My meaning for ' + w.w, placeholder: 'My meaning', value: w.meaning || '', onchange: e => { w.meaning = e.target.value.trim(); save(); } })))));
  return out;
}
function viewProgress() {
  const out = [h('div', { class: 'hero' }, h('div', {}, h('h1', {}, 'Mon chemin'), h('p', { class: 'tag' }, 'Paragraph by paragraph.')))];
  if (!B) { out.push(h('div', { class: 'note' }, 'Load your book on the Home tab to see your progress.')); return out; }
  const total = totalPassages(), done = B.chapters.reduce((a, c) => a + doneCount(c), 0), sk = C.streak(S.days, TODAY);
  const days = h('div', { class: 'days', role: 'img', 'aria-label': 'Last 14 days' }, Array.from({ length: 14 }, (x, k) => { const key = C.addDays(TODAY, k - 13), d = S.days[key]; return h('i', { class: (d && d.n >= S.settings.goal ? 'goal' : d && d.n ? 'on' : '') + (key === TODAY ? ' today' : ''), title: key }); }));
  out.push(h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', {}, h('h2', {}, sk ? `${plural(sk, 'day')} in a row` : 'No streak yet'), h('p', { class: 'small muted' }, 'A day counts when you finish at least one paragraph. Gold days reached your goal.')), h('div', { class: 'score', style: 'color:var(--gold)' }, sk)), days));
  out.push(h('div', { class: 'card' }, h('h2', {}, `${done} of ${total} paragraphs`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(100 * done / Math.max(1, total))}%` }))));
  out.push(h('div', { class: 'list' }, B.chapters.map((c, ci) => { const d = doneCount(c); return h('button', { class: 'item', onclick: () => { const i = c.passages.findIndex(p => !S.done[p.id]); S.pos = { c: ci, p: i < 0 ? 0 : i }; save(); openReader(); } },
    h('div', { class: 'row between' }, h('b', { style: 'font-family:var(--serif)' }, c.title), h('span', { class: 'small muted num' }, `${d} / ${c.passages.length}`)), h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(100 * d / c.passages.length)}%` }))); })));
  return out;
}
function download(name, type, data) {
  try { const url = URL.createObjectURL(new Blob([data], { type })); const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); return true; }
  catch (e) { toast('The file could not be created on this device.'); return false; }
}
function viewSettings() {
  const st = S.settings, plan = micPlan();
  const sel = (id, label, opts, val, on) => h('div', { class: 'field' }, h('label', { for: id }, label), h('select', { id, onchange: e => { on(e.target.value); save(); render(); } }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l))));
  const incl = h('input', { type: 'checkbox', id: 'bk-text', checked: true, style: 'width:22px;height:22px;accent-color:var(--gold)' });
  const imp = h('input', { type: 'file', id: 'import-file', accept: 'application/json,.json', hidden: true, onchange: e => importBackup(e.target.files[0]) });
  const out = [h('div', { class: 'hero' }, h('div', {}, h('h1', {}, 'Réglages')))];
  out.push(h('div', { class: 'card' }, h('h2', {}, 'Daily habit'),
    sel('set-goal', 'Daily goal', [1, 2, 3, 4, 5, 7, 10].map(n => [n, plural(n, 'paragraph')]), st.goal, v => { st.goal = +v; }),
    h('div', { class: 'field' }, h('label', { for: 'set-rem' }, 'Daily reminder time'), h('input', { type: 'time', id: 'set-rem', value: st.reminder, onchange: e => { st.reminder = e.target.value || '20:00'; save(); } })),
    h('button', { class: 'btn wide sand', id: 'ics', onclick: () => { if (download('mon-petit-atelier.ics', 'text/calendar', C.reminderICS(st.reminder, 'Mon Petit Atelier : lecture'))) toast('Open the downloaded file to add the reminder to your calendar.', 5000); } }, 'Add a daily reminder to my calendar'),
    h('p', { class: 'small muted' }, 'This creates a calendar file. Open it and your phone offers to add a repeating daily event with an alert.')));
  out.push(h('div', { class: 'card' }, h('h2', {}, 'Microphone'),
    sel('set-mic', 'After I read aloud', [['auto', 'Automatic (recommended)'], ['check', 'Check my words'], ['record', 'Record me, I compare by ear']], st.micMode, v => { st.micMode = v; S.concurrentFail = false; }),
    h('div', { class: 'note' }, (plan.why || '') + (plan.none ? 'The microphone is not available in this browser.' : plan.check ? 'Right now: the app checks your words' + (plan.record ? ' and records you.' : '.') + (isIOS ? '' : ' Checking needs internet.') : 'Right now: the app records you, then you compare with the app voice and rate yourself.'))));
  out.push(h('div', { class: 'card' }, h('h2', {}, 'My book'), B ? h('p', { class: 'small muted' }, `${B.name} · ${plural(B.chapters.length, 'chapter')}, ${plural(totalPassages(), 'paragraph')}. Saved on this device.`) : h('p', { class: 'small muted' }, 'No book loaded yet.'),
    filePicker(B ? 'Replace with another PDF' : 'Choose my PDF', 'btn wide ghost'),
    B ? h('button', { class: 'linkbtn', onclick: () => openSheet(sheetHead('Remove the saved text?'), h('p', { class: 'muted' }, 'Your progress and words stay. You can load the PDF again later.'), h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn grow', onclick: () => { B = null; idb.del('book'); closeSheet(); render(); } }, 'Remove'))) }, 'Remove the saved text') : null));
  out.push(h('div', { class: 'card' }, h('h2', {}, 'Backup'), h('p', { class: 'small muted' }, 'Everything lives on this phone only. Export a backup now and then.'),
    h('label', { class: 'row', for: 'bk-text' }, incl, h('span', {}, 'Include my text and my paragraph fixes')),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', id: 'export', onclick: () => { if (download(`mon-petit-atelier-${TODAY}.json`, 'application/json', JSON.stringify({ app: 'mon-petit-atelier', v: 1, exported: new Date().toISOString(), state: S, book: incl.checked ? B : null }))) toast('Backup saved to your downloads.'); } }, 'Export'), h('button', { class: 'btn ghost grow', onclick: () => imp.click() }, 'Import'), imp)));
  out.push(h('div', { class: 'note' }, h('b', {}, 'What needs internet: '), 'checking your words with speech recognition (Chrome sends audio to Google to do it), the first download of a natural voice (63 MB, once), and any phone voice marked "needs internet". Everything else works offline: the app, your text, listening, recording yourself and your progress.'));
  return out;
}
async function importBackup(file) {
  if (!file) return;
  try {
    const o = JSON.parse(await file.text());
    if (o.app !== 'mon-petit-atelier' || !o.state) throw new Error('not a backup');
    const n = Object.keys(o.state.done || {}).filter(k => !k.includes(':')).length;
    openSheet(sheetHead('Replace what is on this phone?'), h('p', {}, `This backup from ${new Date(o.exported).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} has ${plural(n, 'finished paragraph')} and ${plural((o.state.words || []).length, 'word')}` + (o.book ? ', with the text.' : ', without the text.')),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn grow', id: 'imp-yes', onclick: async () => { S = migrate(o.state); if (o.book) { B = o.book; await saveBook(); } clampPos(); save(true); closeSheet(); render(); toast('Backup restored'); } }, 'Replace')));
  } catch (e) { toast('That file is not a Mon Petit Atelier backup.'); }
}

/* ================= shell ================= */
function render() {
  const now = C.dkey(new Date()); if (now !== TODAY) TODAY = now;
  if (B) clampPos();
  const view = { home: viewHome, words: viewWords, progress: viewProgress, settings: viewSettings }[tab] || viewHome;
  $('#app').replaceChildren(...view().flat(9).filter(Boolean));
  const nav = $('#tabs'); nav.hidden = false;
  nav.replaceChildren(...TABS.map(([k, l, ic]) => h('button', { 'aria-current': tab === k ? 'page' : null, onclick: () => { location.hash = k; } }, icon(ic), l)));
}
function route() { const k = location.hash.slice(1); tab = TABS.some(t => t[0] === k) ? k : 'home'; if ($('#overlay').hidden) { render(); window.scrollTo(0, 0); } }
async function boot() {
  try { S = migrate(await idb.get('state')); B = (await idb.get('book')) || null; } catch (e) { toast('Storage is not available in this browser, so nothing can be saved.', 6000); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => { if ($('#overlay').hidden) render(); else if (reader) { reader.micTick(); reader.voiceNote(); } });
  window.addEventListener('offline', () => { if ($('#overlay').hidden) render(); else if (reader) { reader.micTick(); reader.voiceNote(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(true); ttsStop(); } });
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
