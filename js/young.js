// Young-learner (Grade 1) activities: picture + audio first, English instruction with Arabic help.
// Same renderer contract as js/exercises.js: (step, ctx) → { el, ready(), check(), key?, silent? }
import { h, shuffle, rng, hashStr } from './util.js';
import { speak } from './tts.js';

const INSTR = {
  ylisten: ['Listen and tap the picture.', 'استمع ثم اضغط على الصورة'],
  ypic: ['Look and listen.', 'انظر واستمع ثم اختر الكلمة'],
  yletter: ['Tap the first letter.', 'اضغط على الحرف الأول من الكلمة'],
  yname: ['Which letter?', 'أي حرف تسمع؟'],
  ymatch: ['Match the big and small letters.', 'صِل الحرف الكبير بالحرف الصغير'],
  ytrace: ['Trace the letter.', 'تتبّع الحرف بإصبعك'],
  ycount: ['How many?', 'كم عددها؟'],
  yphrase: ['Listen and choose the answer.', 'استمع واختر الإجابة الصحيحة'],
  yflash: ['Let’s learn new words.', 'لنتعلم كلمات جديدة'],
  ysound: ['Listen. Which letter does it start with?', 'استمع: بأي حرف تبدأ الكلمة؟'],
  yread: ['Read and tap the picture.', 'اقرأ الكلمة ثم اضغط على الصورة'],
  ymissing: ['Find the missing letter.', 'اختر الحرف الناقص'],
  ybuild: ['Spell the word.', 'رتّب الحروف لتكتب الكلمة'],
  yintone: ['Listen. Is it a question?', 'استمع: هل هذه الجملة سؤال؟'],
  ycaps: ['Which one is written correctly?', 'أي جملة مكتوبة بشكل صحيح؟'],
};
const LETTER = (l, mode) => (mode === 'lower' ? l.lower : mode === 'both' ? l.upper + l.lower : l.upper);

function say(text, label = 'Listen') {
  return h('button', { class: 'say', type: 'button', title: label, 'aria-label': label, onclick: (e) => { e.stopPropagation(); speak(text); } }, '🔊');
}
function head(step, kind = step.kind) {
  const [en, ar] = INSTR[kind];
  return h('div', { class: 'y-head' },
    h('div', { class: 'y-instr' }, say(en, 'Hear the instruction'), h('span', null, en)),
    h('div', { class: 'y-ar', dir: 'rtl', lang: 'ar' }, ar));
}
/** Little success / try-again sounds (no files needed). */
export function chime(good) {
  try {
    const a = new AudioContext(); const g = a.createGain(); g.connect(a.destination); g.gain.value = 0.08;
    const notes = good ? [660, 880, 1320] : [330, 262];
    notes.forEach((f, k) => { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(a.currentTime + k * 0.09); o.stop(a.currentTime + k * 0.09 + 0.14); });
    setTimeout(() => a.close(), 700);
  } catch { /* no audio */ }
}

/** Generic "tap one of these big tiles" activity. */
function tiles({ step, ctx, prompt, options, correct, tile, expected, autoplay, cols = 2 }) {
  let chosen = -1;
  const btns = options.map((o, i) => h('button', { class: 'y-tile', type: 'button', onclick: () => { if (chosen !== -1) return; chosen = i; ctx.submit(); } }, tile(o)));
  const el = h('div', { class: 'step young' }, head(step), prompt, h('div', { class: `y-tiles c${cols}` }, btns));
  if (autoplay) setTimeout(() => speak(autoplay), 350);
  return {
    el, ready: () => chosen !== -1,
    check() {
      const ok = options[chosen] === correct;
      btns.forEach((b, i) => { b.disabled = true; if (options[i] === correct) b.classList.add('right'); else if (i === chosen) b.classList.add('wrong'); });
      chime(ok);
      return { score: ok ? 1 : 0, given: String(given(options[chosen])), expected, explanation: '' };
    },
    key(k) { const i = '1234'.indexOf(k); if (i > -1 && btns[i]) btns[i].click(); },
  };
  function given(o) { return o.word || o.upper || o.a || o; }
}

function ylisten(step, ctx) {
  const { word, options } = step.item;
  return tiles({
    step, ctx, autoplay: word.word, correct: word, options, expected: `${word.emoji} ${word.word}`,
    prompt: h('div', { class: 'y-prompt' }, h('button', { class: 'y-play', type: 'button', onclick: () => speak(word.word), 'aria-label': 'Listen again' }, '🔊'), h('span', { class: 'muted' }, 'Listen again')),
    tile: (w) => h('span', { class: 'y-emoji' }, w.emoji),
  });
}
function ypic(step, ctx) {
  const { word, options } = step.item;
  return tiles({
    step, ctx, correct: word, options, expected: `${word.emoji} ${word.word}`, cols: 1,
    prompt: h('div', { class: 'y-prompt' }, h('div', { class: 'y-big' }, word.emoji)),
    tile: (w) => h('span', { class: 'y-word' }, say(w.word), h('b', null, w.word)),
  });
}
function yletter(step, ctx) {
  const { letter, options, mode } = step.item;
  return tiles({
    step, ctx, autoplay: letter.word, correct: letter, options, cols: 3, expected: `${letter.upper} is for ${letter.word}`,
    prompt: h('div', { class: 'y-prompt' }, h('div', { class: 'y-big' }, letter.emoji), h('button', { class: 'y-play sm', type: 'button', onclick: () => speak(letter.word) }, '🔊'), h('b', { style: { fontSize: '1.4rem' } }, '_' + letter.word.slice(1))),
    tile: (l) => h('span', { class: 'y-letter' }, LETTER(l, mode === 'lower' ? 'lower' : 'upper')),
  });
}
function yname(step, ctx) {
  const { letter, options, mode } = step.item;
  return tiles({
    step, ctx, autoplay: letter.upper, correct: letter, options, cols: 3, expected: LETTER(letter, 'both'),
    prompt: h('div', { class: 'y-prompt' }, h('button', { class: 'y-play', type: 'button', onclick: () => speak(letter.upper) }, '🔊'), h('span', { class: 'muted' }, 'Listen again')),
    tile: (l) => h('span', { class: 'y-letter' }, LETTER(l, mode === 'lower' ? 'lower' : mode === 'both' ? 'both' : 'upper')),
  });
}
function ycount(step, ctx) {
  const { word, object, options } = step.item;
  return tiles({
    step, ctx, autoplay: 'How many?', correct: word, options, cols: 2, expected: `${word.count} · ${word.word}`,
    prompt: h('div', { class: 'y-count' }, Array.from({ length: word.count }, () => h('span', null, object))),
    tile: (w) => h('span', { class: 'y-num' }, h('b', null, String(w.count)), h('small', null, w.word)),
  });
}
function yphrase(step, ctx) {
  const { phrase, options } = step.item;
  return tiles({
    step, ctx, autoplay: phrase.q, correct: phrase, options, cols: 1, expected: `${phrase.q} → ${phrase.a}`,
    prompt: h('div', { class: 'y-prompt' }, h('div', { class: 'y-bubble q' }, h('span', { style: { fontSize: '1.6rem' } }, phrase.emoji), say(phrase.q), h('b', null, phrase.q))),
    tile: (x) => h('span', { class: 'y-word' }, say(x.a), h('span', null, x.a)),
  });
}

function ymatch(step, ctx) {
  const letters = step.item.letters;
  const right = shuffle(letters, rng(hashStr(step.ref)));
  let sel = null, mistakes = 0, done = 0;
  const L = letters.map((l) => h('button', { class: 'y-tile sm', type: 'button', onclick: () => { sel = l; L.forEach((b, k) => b.classList.toggle('sel', letters[k] === l)); speak(l.upper); } }, h('span', { class: 'y-letter' }, l.upper)));
  const R = right.map((l) => h('button', { class: 'y-tile sm', type: 'button', onclick: (e) => {
    if (!sel) return;
    const b = e.currentTarget;
    if (sel === l) { b.classList.add('right'); L[letters.indexOf(l)].classList.add('right'); L[letters.indexOf(l)].classList.remove('sel'); b.disabled = L[letters.indexOf(l)].disabled = true; sel = null; done++; chime(true); if (done === letters.length) ctx.submit(); }
    else { mistakes++; chime(false); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  } }, h('span', { class: 'y-letter' }, l.lower)));
  const el = h('div', { class: 'step young' }, head(step), h('div', { class: 'y-match' }, h('div', null, L), h('div', null, R)));
  return { el, ready: () => done === letters.length, check: () => ({ score: Math.max(0, (letters.length - mistakes) / letters.length), given: `${mistakes} wrong tries`, expected: letters.map((l) => l.upper + l.lower).join(' '), explanation: '' }) };
}

function yflash(step, ctx) {
  const words = step.item.words;
  let i = 0; const seen = new Set([0]);
  const card = h('div', { class: 'y-card' });
  const paint = () => {
    const w = words[i];
    card.replaceChildren(h('div', { class: 'y-big' }, w.emoji), h('div', { class: 'y-cardword' }, w.word), h('div', { class: 'y-ar', dir: 'rtl', lang: 'ar' }, w.ar), h('button', { class: 'y-play', type: 'button', onclick: () => speak(w.word) }, '🔊'));
    speak(w.word); ctx.changed();
  };
  const go = (d) => { i = (i + d + words.length) % words.length; seen.add(i); paint(); };
  const el = h('div', { class: 'step young' }, head(step), card,
    h('div', { class: 'row between', style: { marginTop: '12px' } }, h('button', { class: 'btn big', type: 'button', onclick: () => go(-1) }, '◀'), h('button', { class: 'btn big primary', type: 'button', onclick: () => go(1) }, '▶')));
  setTimeout(paint, 250);
  return { el, silent: true, ready: () => seen.size >= words.length, notReadyHint: 'See every picture ▶', readyLabel: 'I know them! ⭐', check: () => ({ score: null, given: 'viewed', expected: '', explanation: '' }), key(k) { if (k === 'ArrowRight') go(1); if (k === 'ArrowLeft') go(-1); } };
}

// ---------------------------------------------------------------- tracing
function ytrace(step, ctx) {
  const { letter, mode } = step.item;
  const ch = mode === 'lower' ? letter.lower : letter.upper;
  const S = 300;
  const wrap = h('div', { class: 'y-trace' });
  const guide = h('canvas', { width: S, height: S, 'aria-hidden': 'true' });
  const ink = h('canvas', { width: S, height: S, 'aria-label': `Trace the letter ${ch}` });
  wrap.append(guide, ink);
  const font = `600 ${ch === ch.toLowerCase() ? 230 : 250}px Lexend, Arial, sans-serif`;
  const drawGuide = () => {
    const g = guide.getContext('2d'); g.clearRect(0, 0, S, S);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(120, 110, 200, .18)'; g.fillText(ch, S / 2, S / 2 + 8);
    g.setLineDash([6, 8]); g.lineWidth = 3; g.strokeStyle = 'rgba(108, 92, 231, .55)'; g.strokeText(ch, S / 2, S / 2 + 8);
  };
  (document.fonts?.ready || Promise.resolve()).then(drawGuide);
  const c = ink.getContext('2d');
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--unit').trim() || '#6c5ce7';
  let drawing = false, any = false, last = null, tries = 0;
  const pos = (e) => { const r = ink.getBoundingClientRect(); return [(e.clientX - r.left) * (S / r.width), (e.clientY - r.top) * (S / r.height)]; };
  ink.addEventListener('pointerdown', (e) => { drawing = true; last = pos(e); ink.setPointerCapture(e.pointerId); c.beginPath(); c.arc(last[0], last[1], 1, 0, 7); c.stroke(); any = true; ctx.changed(); });
  ink.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); c.beginPath(); c.moveTo(...last); c.lineTo(...p); c.stroke(); last = p; });
  const end = () => { drawing = false; };
  ink.addEventListener('pointerup', end); ink.addEventListener('pointercancel', end);
  const clear = () => { c.clearRect(0, 0, S, S); any = false; ctx.changed(); };
  const el = h('div', { class: 'step young' }, head(step),
    h('div', { class: 'y-prompt' }, h('span', { class: 'y-big sm' }, letter.emoji), h('button', { class: 'y-play sm', type: 'button', onclick: () => speak(`${letter.upper} is for ${letter.word}.`) }, '🔊'), h('b', null, `${letter.upper} ${letter.lower} · ${letter.word}`)),
    wrap, h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: clear }, '↺ Clear')));
  setTimeout(() => speak(`${letter.upper} is for ${letter.word}.`), 300);
  return {
    el, ready: () => any,
    check() {
      // compare the child's ink with the letter shape (with a generous margin)
      const m = document.createElement('canvas'); m.width = m.height = S;
      const mc = m.getContext('2d'); mc.font = font; mc.textAlign = 'center'; mc.textBaseline = 'middle';
      mc.fillText(ch, S / 2, S / 2 + 8);
      const shape = mc.getImageData(0, 0, S, S).data;
      mc.lineWidth = 34; mc.strokeText(ch, S / 2, S / 2 + 8);
      const near = mc.getImageData(0, 0, S, S).data;
      const drawn = c.getImageData(0, 0, S, S).data;
      let inShape = 0, covered = 0, inkN = 0, outside = 0;
      for (let k = 3; k < drawn.length; k += 16) { // sample every 4th pixel
        const s = shape[k] > 60, d = drawn[k] > 60;
        if (s) { inShape++; if (d) covered++; }
        if (d) { inkN++; if (near[k] < 60) outside++; }
      }
      const cover = inShape ? covered / inShape : 0, out = inkN ? outside / inkN : 1;
      tries++;
      const score = cover >= 0.5 && out <= 0.4 ? 1 : cover >= 0.3 && out <= 0.6 ? 0.5 : 0;
      chime(score > 0);
      if (score === 0 && tries === 1) { clear(); speak('Try again.'); return { almost: true, message: 'Try again! Follow the dotted line slowly. · حاول مرة أخرى' }; }
      return { score, given: `${Math.round(cover * 100)}% traced`, expected: `${ch} (${letter.word})`, explanation: score === 1 ? 'Beautiful letter!' : 'Follow the dotted line slowly.' };
    },
  };
}

// ---------------------------------------------------------------- reading, spelling and writing (Ministry goals 3, 5, 7, 24–26, 30, 34, 35)
/** Hear a word (no picture), tap its first letter. Wrong choices are look-alike / sound-alike letters (b/p, f/v…). */
function ysound(step, ctx) {
  const { letter, options, mode } = step.item;
  let shown = false;
  const pic = h('div', { class: 'y-big', style: { visibility: 'hidden' } }, letter.emoji);
  const t = tiles({
    step, ctx, autoplay: letter.word, correct: options.find((o) => o.upper === letter.upper), options, cols: 3, expected: `${letter.upper} · ${letter.word}`,
    prompt: h('div', { class: 'y-prompt' }, h('button', { class: 'y-play', type: 'button', onclick: () => speak(letter.word), 'aria-label': 'Listen again' }, '🔊'), pic),
    tile: (l) => h('span', { class: 'y-letter' }, LETTER(l, mode === 'lower' ? 'lower' : 'upper')),
  });
  const check = t.check;
  t.check = () => { if (!shown) { pic.style.visibility = 'visible'; shown = true; } return check(); };
  return t;
}
/** Read a word (no sound), tap its picture. */
function yread(step, ctx) {
  const { word, options } = step.item;
  return tiles({
    step, ctx, correct: word, options, expected: `${word.word} = ${word.emoji}`,
    prompt: h('div', { class: 'y-prompt' }, h('div', { class: 'y-readword' }, word.word)),
    tile: (w) => h('span', { class: 'y-emoji' }, w.emoji),
  });
}
/** A word with one letter missing: choose it. */
function ymissing(step, ctx) {
  const { word, pos, options } = step.item;
  const shown = word.word.slice(0, pos) + '_' + word.word.slice(pos + 1);
  return tiles({
    step, ctx, autoplay: word.word, correct: word.word[pos], options, cols: 3, expected: word.word,
    prompt: h('div', { class: 'y-prompt' }, h('div', { class: 'y-big sm' }, word.emoji), h('button', { class: 'y-play sm', type: 'button', onclick: () => speak(word.word) }, '🔊'), h('b', { class: 'y-gapword' }, shown)),
    tile: (c) => h('span', { class: 'y-letter' }, c),
  });
}
/** Spell a word from letter tiles (picture + sound help). One retry if wrong. */
function ybuild(step, ctx) {
  const { word, tiles: letters } = step.item;
  const target = word.word;
  let placed = [], tries = 0;
  const slots = h('div', { class: 'y-slots' });
  const bank = h('div', { class: 'y-bank' });
  const paint = () => {
    slots.replaceChildren(...[...target].map((_, k) => h('button', { type: 'button', class: 'y-slot' + (placed[k] != null ? ' full' : ''), onclick: () => { if (placed[k] == null) return; placed.splice(k, 1); paint(); } }, placed[k] != null ? letters[placed[k]] : '')));
    bank.replaceChildren(...letters.map((c, i) => h('button', { type: 'button', class: 'y-tile sm', disabled: placed.includes(i), onclick: () => { if (placed.length < target.length) { placed.push(i); speak(c.toUpperCase()); paint(); } } }, h('span', { class: 'y-letter' }, c))));
    ctx.changed();
  };
  const el = h('div', { class: 'step young' }, head(step),
    h('div', { class: 'y-prompt' }, h('div', { class: 'y-big sm' }, word.emoji), h('button', { class: 'y-play sm', type: 'button', onclick: () => speak(word.word) }, '🔊')),
    slots, bank);
  paint(); setTimeout(() => speak(word.word), 350);
  return {
    el, ready: () => placed.length === target.length,
    check() {
      const given = placed.map((i) => letters[i]).join('');
      const ok = given === target;
      tries++;
      chime(ok);
      if (!ok && tries === 1) { placed = []; paint(); speak('Try again.'); return { almost: true, message: 'Almost! Listen again and try. · حاول مرة أخرى' }; }
      slots.querySelectorAll('.y-slot').forEach((s) => s.classList.add(ok ? 'right' : 'wrong'));
      return { score: ok ? 1 : 0, given, expected: target, explanation: ok ? 'Great spelling!' : `It’s “${target}”.` };
    },
  };
}
/** Hear a sentence: is it a question or telling? (rising / falling voice) */
function yintone(step, ctx) {
  const { text } = step.item;
  const isQ = /\?\s*$/.test(text);
  const opts = [{ v: true, label: 'Asking', ar: 'سؤال', icon: '❓' }, { v: false, label: 'Telling', ar: 'ليس سؤالاً', icon: '💬' }];
  const reveal = h('div', { class: 'y-bubble q', style: { visibility: 'hidden' } }, h('b', null, text));
  const t = tiles({
    step, ctx, autoplay: text, correct: opts.find((o) => o.v === isQ), options: opts, cols: 2, expected: `${text} (${isQ ? 'a question' : 'not a question'})`,
    prompt: h('div', { class: 'y-prompt', style: { flexDirection: 'column' } }, h('button', { class: 'y-play', type: 'button', onclick: () => speak(text), 'aria-label': 'Listen again' }, '🔊'), reveal),
    tile: (o) => h('span', { class: 'y-word', style: { flexDirection: 'column' } }, h('span', { style: { fontSize: '2rem' } }, o.icon), h('b', null, o.label), h('span', { class: 'y-ar small', dir: 'rtl', lang: 'ar' }, o.ar)),
  });
  const check = t.check;
  t.check = () => { reveal.style.visibility = 'visible'; const r = check(); const saidQ = r.score ? isQ : !isQ; return { ...r, given: saidQ ? 'question' : 'not a question' }; };
  return t;
}
/** Capital letter at the start, full stop or question mark at the end. */
function ycaps(step, ctx) {
  const { text, options } = step.item;
  return tiles({
    step, ctx, autoplay: text, correct: text, options, cols: 1, expected: text,
    prompt: h('div', { class: 'y-prompt' }, h('button', { class: 'y-play sm', type: 'button', onclick: () => speak(text) }, '🔊'), h('span', { class: 'muted' }, 'Capital letter? Full stop or question mark?')),
    tile: (o) => h('span', { class: 'y-word' }, h('b', { style: { fontSize: '1.3rem', letterSpacing: '.02em' } }, o)),
  });
}

export const YOUNG = { ylisten, ypic, yletter, yname, ymatch, ytrace, ycount, yphrase, yflash, ysound, yread, ymissing, ybuild, yintone, ycaps };

/** Answer text for reviews and reports. */
export function youngAnswer(step) {
  const it = step.item;
  switch (step.kind) {
    case 'ylisten': case 'ypic': return `${it.word.emoji} ${it.word.word}`;
    case 'ycount': return `${it.word.count} (${it.word.word})`;
    case 'yletter': return `${it.letter.upper}: ${it.letter.word}`;
    case 'yname': case 'ytrace': return `${it.letter.upper} ${it.letter.lower}`;
    case 'ymatch': return it.letters.map((l) => l.upper + l.lower).join('  ');
    case 'yphrase': return `${it.phrase.q} → ${it.phrase.a}`;
    case 'ysound': return `${it.letter.upper}: ${it.letter.word}`;
    case 'yread': return `${it.word.word} = ${it.word.emoji}`;
    case 'ymissing': case 'ybuild': return `${it.word.emoji} ${it.word.word}`;
    case 'yintone': return `${it.text} (${/\?\s*$/.test(it.text) ? 'question' : 'not a question'})`;
    case 'ycaps': return it.text;
    default: return '';
  }
}
