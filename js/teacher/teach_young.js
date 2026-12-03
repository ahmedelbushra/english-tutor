// Teach-mode slides for young learners (Grade 1): pictures, sounds, letters, talk time, chant.
import { h, shuffle } from '../util.js';
import { speak, stopSpeaking } from '../tts.js';
import { chime } from '../young.js';
import { loadOutcomes, unitOutcomes } from './outcomes.js';

const say = (text) => h('button', { class: 'say', type: 'button', 'aria-label': 'Listen', onclick: (e) => { e.stopPropagation(); speak(text); } }, '🔊');
const ar = (text, style) => h('div', { class: 'y-ar', dir: 'rtl', lang: 'ar', style }, text);

export function buildYoungSlides(u, studentId, extra) {
  const S = [];
  const cats = [...new Set(u.words.map((w) => w.cat))];
  S.push({ name: 'Title', render: () => h('div', { class: 'center' },
    h('div', { class: 'huge' }, u.emoji),
    h('h1', { style: { color: 'var(--unit)', marginTop: '16px' } }, u.title), ar(u.titleAr, { fontSize: '1.6rem' }),
    h('p', { class: 'lead muted' }, u.label)) });

  S.push({ name: 'Goals', render: () => [
    h('h2', null, '🎯 Today I can…'),
    h('div', { class: 'ex-list' }, u.goals.map((g, i) => h('div', null, h('span', null, '⭐'), h('div', null, h('div', null, g), ar(u.goalsAr[i], { fontSize: '1rem' }))))),
    u.teacherTips?.length ? h('details', { class: 'card fold', style: { marginTop: '18px' } }, h('summary', null, '🧑‍🏫 Tips for you'), h('ul', null, u.teacherTips.map((t) => h('li', null, t)))) : null,
    ministryGoals(u),
  ] });

  // Same order as every We Can! unit: Talk Time → Rhythms and Sounds (chant) → Words → Phonics
  if (u.phrases?.length) S.push({ name: 'Talk time', render: () => talk(u.phrases) });
  if (u.chant?.lines?.length) S.push({ name: 'Chant', render: () => chant(u.chant) });

  for (const c of cats) {
    const words = u.words.filter((w) => w.cat === c);
    S.push({ name: c, render: () => [
      h('div', { class: 'row between' }, h('h2', null, `🖼️ ${c}`), h('button', { class: 'btn', onclick: () => sayAll(words.map((w) => w.word)) }, '🔊 Say them all')),
      h('p', { class: 'lead muted' }, 'Tap a picture to hear it. Ask: “What’s this?”'),
      h('div', { class: 'vgrid' }, words.map((w) => h('div', { class: 'vcard', role: 'button', tabindex: 0, onclick: () => zoom(w, words) }, h('div', { class: 'em', style: { fontSize: '3.4rem' } }, w.emoji), h('div', { class: 'w' }, w.word)))),
    ] });
    if (words.length >= 3) S.push({ name: `${c}: listen and point`, render: () => listenPoint(words, c) });
  }

  const nums = u.words.filter((w) => w.count >= 1);
  if (nums.length >= 3) S.push({ name: 'Counting', render: () => countGame(nums) });

  if (u.letters?.length) S.push({ name: 'Letters', render: () => [
    h('div', { class: 'row between' }, h('h2', null, '🔠 Letters and sounds'), h('button', { class: 'btn', onclick: () => sayAll(u.letters.map((l) => `${l.upper} is for ${l.word}.`)) }, '🔊 All letters')),
    h('div', { class: 'y-letterwall' }, u.letters.map((l) => h('button', { class: 'vcard', onclick: () => { speak(`${l.upper} is for ${l.word}.`); } },
      h('div', { class: 'y-letter', style: { fontSize: '2.4rem' } }, u.letterMode === 'lower' ? l.lower : u.letterMode === 'upper' ? l.upper : l.upper + l.lower),
      h('div', { style: { fontSize: '1.8rem' } }, l.emoji), h('div', { class: 'small' }, l.word)))),
  ] });

  if (extra) S.push(...extra);
  S.push({ name: 'Finish', render: () => h('div', { class: 'center' }, h('div', { class: 'huge' }, '🌟'), h('h1', null, 'Great job!'), ar('أحسنت! عمل رائع', { fontSize: '1.6rem' }),
    h('a', { class: 'btn primary big', style: { marginTop: '18px' }, href: `#/t/build/${encodeURIComponent(u.id)}/${studentId || ''}` }, '＋ Homework for this unit')) });
  return S;
}

function sayAll(texts) {
  let k = 0;
  const next = () => { if (k < texts.length) speak(texts[k++], { onend: () => setTimeout(next, 350) }); };
  next();
}

function zoom(w, words) {
  document.querySelector('.zoom')?.remove();
  const i = words.indexOf(w);
  const z = h('div', { class: 'zoom', onclick: (e) => { if (e.target === z) z.remove(); } },
    h('div', { class: 'zoom-card' }, h('div', { class: 'em' }, w.emoji), h('div', { class: 'w' }, w.word), ar(w.ar, { fontSize: '1.5rem', marginTop: '6px' }),
      h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '18px' } },
        h('button', { class: 'btn', onclick: () => zoom(words[(i - 1 + words.length) % words.length], words) }, '←'),
        h('button', { class: 'btn primary big', onclick: () => speak(w.word) }, '🔊 Say it'),
        h('button', { class: 'btn', onclick: () => zoom(words[(i + 1) % words.length], words) }, '→'),
        h('button', { class: 'btn ghost', onclick: () => z.remove() }, 'Close'))));
  document.body.append(z);
  speak(w.word);
}

/** Game: the app says a word, the child points to the picture; reveal shows which one. */
function listenPoint(words, cat) {
  const box = h('div');
  let target;
  const round = () => {
    const opts = shuffle(words).slice(0, Math.min(4, words.length));
    target = opts[Math.floor(Math.random() * opts.length)];
    const tiles = opts.map((w) => h('button', { class: 'y-tile', onclick: (e) => { const ok = w === target; chime(ok); e.currentTarget.classList.add(ok ? 'right' : 'wrong'); if (ok) speak(w.word); } }, h('span', { class: 'y-emoji' }, w.emoji)));
    box.replaceChildren(h('div', { class: `y-tiles c${Math.min(4, opts.length)}`, style: { maxWidth: '900px' } }, tiles),
      h('div', { class: 'row', style: { marginTop: '18px' } },
        h('button', { class: 'btn big', onclick: () => speak(target.word) }, '🔊 Again'),
        h('button', { class: 'btn big', 'data-reveal': '', onclick: () => tiles[opts.indexOf(target)].classList.add('right') }, '👀 Show (R)'),
        h('button', { class: 'btn primary big', 'data-next': '', onclick: round }, 'Next (N) →')));
    setTimeout(() => speak(target.word), 300);
  };
  round();
  return [h('h2', null, `👂 Listen and point: ${cat}`), ar('استمع ثم أشر إلى الصورة', { fontSize: '1.2rem', marginBottom: '12px' }), box];
}

function countGame(nums) {
  const box = h('div');
  const objects = ['🍎', '⭐', '🐪', '🎈', '🐟', '🌸'];
  const round = () => {
    const w = nums[Math.floor(Math.random() * nums.length)];
    const o = objects[Math.floor(Math.random() * objects.length)];
    const ans = h('div', { class: 'reveal hidden' }, `${w.count} · ${w.word}`);
    box.replaceChildren(h('div', { class: 'y-count', style: { fontSize: '3.4rem' } }, Array.from({ length: w.count }, () => h('span', null, o))), ans,
      h('div', { class: 'row', style: { marginTop: '18px' } },
        h('button', { class: 'btn big', 'data-reveal': '', onclick: () => { ans.classList.remove('hidden'); speak(w.word); } }, '👀 Show (R)'),
        h('button', { class: 'btn primary big', 'data-next': '', onclick: round }, 'Next (N) →')));
    speak('How many?');
  };
  round();
  return [h('h2', null, '🔢 How many?'), ar('كم عددها؟', { fontSize: '1.2rem', marginBottom: '12px' }), box];
}

function talk(phrases) {
  return [h('h2', null, '💬 Talk time'), h('p', { class: 'lead muted' }, 'Say the question, your student answers. Then swap!'),
    h('div', { class: 'stack' }, phrases.map((p) => h('div', { class: 'y-dialog' },
      h('div', { class: 'y-bubble q' }, h('span', { style: { fontSize: '1.8rem' } }, p.emoji), say(p.q), h('b', null, p.q)),
      p.a ? h('div', { class: 'y-bubble a' }, say(p.a), h('span', null, p.a)) : null,
      ar(p.ar, { fontSize: '1rem' }))))];
}

function chant(c) {
  const lines = c.lines.map((t) => h('div', { class: 'y-chantline', onclick: () => speak(t) }, say(t), h('span', null, t)));
  const play = () => {
    let k = 0;
    const next = () => {
      lines.forEach((l, j) => l.classList.toggle('on', j === k));
      if (k >= c.lines.length) return;
      speak(c.lines[k++], { onend: () => setTimeout(next, 250) });
    };
    next();
  };
  return [h('div', { class: 'row between' }, h('h2', null, '🎵 ', c.title), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: play }, '▶ Chant together'), h('button', { class: 'btn', onclick: () => { stopSpeaking(); lines.forEach((l) => l.classList.remove('on')); } }, '■ Stop'))),
    h('p', { class: 'lead muted' }, 'Clap and do the actions while you chant.'), h('div', { class: 'stack' }, lines)];
}

/** The Ministry end-of-year outcomes this unit works on (filled in once the list loads). */
function ministryGoals(u) {
  const box = h('details', { class: 'card fold', style: { marginTop: '12px' } });
  loadOutcomes(u.course).then((data) => {
    const list = unitOutcomes(data, u.file);
    if (!list.length) return box.remove();
    box.replaceChildren(h('summary', null, `🏛️ Ministry goals in this unit (${list.length})`),
      h('ul', null, list.map((it) => h('li', null, h('b', null, it.code), ' ', it.text, it.min ? h('span', { class: 'oc-min' }, 'الحد الأدنى') : null))));
  });
  return box;
}
