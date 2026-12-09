// Loads unit packs and resolves exercise references ("refs") into concrete steps.
//
// Ref grammar (kept short because refs travel inside homework links):
//   u1.g1.5          grammar point g1, item 5
//   u1.w.3           word-work item 3
//   u1.r1            reading text r1 (all its questions in one step)
//   u1.wr.0          writing prompt 0
//   u1.sp.2          speaking sentence 2
//   u1.vf.0-3-5      vocab flashcards (word indexes)
//   u1.vm.0-3-5-8    vocab match (word ↔ meaning)
//   u1.vc.7          vocab meaning multiple-choice for word 7
//   u1.vs.7          vocab listen & spell word 7
//   u1.vt.0-3-5-8-9  vocab sort into categories
//   u1.c.<id>        teacher's own item (custom materials)
// Every ref starts with the unit key, e.g. "tg3:u1.g1.5".
import { store, rng, shuffle, hashStr } from './util.js';

// Courses (books) live in content/courses.json. Unit keys are "<course>:<unit>", e.g. "tg3:u1".
// Refs without a course prefix (old links) default to the first course.
let coursesP = null;
export function loadCourses() {
  coursesP ||= fetch('content/courses.json', { cache: 'no-cache' }).then((r) => r.json()).catch((e) => { coursesP = null; throw e; });
  return coursesP;
}
export async function getCourse(id) { const list = await loadCourses(); return list.find((c) => c.id === id) || list[0]; }
const cache = new Map();

/** Accepts "tg3:u1" or legacy "u1". */
export async function loadUnit(key) {
  const courses = await loadCourses();
  const [cid, uid] = key.includes(':') ? key.split(':') : [courses[0].id, key];
  const full = `${cid}:${uid}`;
  if (!cache.has(full)) {
    const course = courses.find((c) => c.id === cid);
    if (!course) throw new Error(`Course ${cid} not found`);
    cache.set(full, fetch(`${course.dir}/${uid}.json`, { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(`Unit ${full} not found`); return r.json(); })
      .then((p) => prepare(p, course))
      .catch((e) => { cache.delete(full); throw e; }));
  }
  return cache.get(full);
}
/** All units of one course (default: first course). */
export async function loadAll(courseId) {
  const course = await getCourse(courseId);
  const res = await Promise.allSettled(course.units.map((u) => loadUnit(`${course.id}:${u}`)));
  return res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
}

function prepare(p, course) {
  p.file = p.id;
  p.id = `${course.id}:${p.id}`; // globally unique key used in every ref
  p.course = course;
  p.young = course.type === 'young';
  if (p.young) {
    // picture-and-audio units: map to the shared shape so lists, mastery and the word wheel just work
    p.vocab = (p.words || []).map((w) => ({ ...w, meaning: w.ar, example: '', pos: '', set: 1 }));
    p.grammar = []; p.reading = []; p.writing = []; p.speaking = []; p.wordWork = { title: '', rule: '', items: [] };
    p.bigQuestion ||= p.goals?.[0] || '';
    p.label = p.unit === 0 ? 'Introduction' : `Unit ${p.unit} · ${p.title}`;
    p.custom = []; p.proper = new Set();
    return p;
  }
  p.label = p.unit === 0 || p.unit === 9 ? p.title : `Unit ${p.unit} · ${p.title}`;
  // Merge the teacher's custom vocab/questions for this unit.
  const mine = getMaterials()[p.id] || { vocab: [], items: [] };
  p.vocab = [...p.vocab, ...mine.vocab.map((v) => ({ ...v, custom: true, set: v.set || 1, cat: v.cat || 'My words', pos: v.pos || '', emoji: v.emoji || '⭐' }))];
  p.custom = mine.items || [];
  p.proper = properNouns(p);
  return p;
}

/** Words that appear capitalised mid-sentence → keep their capital letter in word-order chips. */
function properNouns(p) {
  const set = new Set(['I']);
  const texts = [
    ...p.reading.map((r) => r.text),
    ...p.grammar.flatMap((g) => [...g.examples, ...g.items.map((i) => [i.prompt, i.answer, i.sentence].flat().join(' '))]),
    ...p.vocab.map((v) => v.example),
  ];
  for (const t of texts) {
    // only words capitalised in the MIDDLE of a sentence (after a lowercase word or comma) count as names
    for (const m of String(t).matchAll(/[a-z,]\s+([A-Z][a-zA-Z]+)/g)) set.add(m[1]);
  }
  return set;
}

// ---------- teacher's custom materials ----------
export function getMaterials() { return store.get('materials', {}); }
export function setMaterials(m) { store.set('materials', m); for (const id of [...cache.keys()]) cache.delete(id); }

// ---------- ref resolution ----------
const KIND_LABEL = {
  mc: 'Choose', gap: 'Fill the gap', order: 'Order the words', transform: 'Rewrite', fix: 'Right or wrong?',
  reading: 'Reading', writing: 'Writing', speak: 'Say it', flash: 'Learn the words', match: 'Match',
  vmc: 'Word meaning', spell: 'Listen & spell', sort: 'Sort the words', rule: 'Grammar rules',
  // young learners (Grade 1)
  ylisten: 'Listen and tap', ypic: 'Look and choose', yletter: 'First letter', yname: 'Find the letter', ymatch: 'Big and small letters',
  ytrace: 'Trace the letter', ycount: 'Count', yphrase: 'Talk time', yflash: 'New words',
  ysound: 'Hear the first letter', yread: 'Read and tap', ymissing: 'Missing letter', ybuild: 'Spell the word', yintone: 'Question or not?', ycaps: 'Write it right',
};
export const kindLabel = (k) => KIND_LABEL[k] || k;

/**
 * Resolve one ref into a step: { ref, kind, unit, item, label, section }
 * `extra` holds custom items carried inside a homework link (x map).
 */
export function resolve(ref, packs, extra = {}) {
  const [uid, part, rest] = ref.split('.');
  const p = packs[uid];
  if (!p) return null;
  const base = { ref, unit: p };
  const words = (s) => s.split('-').map(Number).map((i) => p.vocab[i]).filter(Boolean);
  if (p.young) return resolveYoung(ref, p, part, rest, base);
  if (/^g\d+$/.test(part)) {
    const g = p.grammar.find((x) => x.id === part);
    const item = g && g.items[Number(rest)];
    return item && { ...base, kind: item.type, item, section: g.title };
  }
  switch (part) {
    case 'rule': { const g = p.grammar.find((x) => x.id === rest); return g && { ...base, kind: 'rule', item: g, section: g.title }; }
    case 'w': { const item = p.wordWork.items[Number(rest)]; return item && { ...base, kind: item.type, item, section: p.wordWork.title }; }
    case 'wr': { const item = p.writing[Number(rest)]; return item && { ...base, kind: 'writing', item, section: 'Writing' }; }
    case 'sp': { const s = p.speaking[Number(rest)]; return s && { ...base, kind: 'speak', item: { text: s }, section: 'Speaking' }; }
    case 'vf': return { ...base, kind: 'flash', item: { words: words(rest) }, section: 'Vocabulary' };
    case 'vm': return { ...base, kind: 'match', item: { words: words(rest) }, section: 'Vocabulary' };
    case 'vt': return { ...base, kind: 'sort', item: { words: words(rest) }, section: 'Vocabulary' };
    case 'vs': { const w = p.vocab[Number(rest)]; return w && { ...base, kind: 'spell', item: { word: w }, section: 'Vocabulary' }; }
    case 'vc': {
      const w = p.vocab[Number(rest)];
      if (!w) return null;
      const r = rng(hashStr(ref));
      const others = shuffle(p.vocab.filter((v) => v !== w && v.meaning !== w.meaning), r).slice(0, 3);
      const reverse = r() < 0.5; // half the time: show meaning, choose the word
      return { ...base, kind: 'vmc', section: 'Vocabulary', item: { word: w, reverse, options: shuffle([w, ...others], r) } };
    }
    case 'c': {
      const item = extra[rest] || p.custom.find((c) => c.id === rest);
      return item && { ...base, kind: item.type, item, section: 'Teacher’s questions' };
    }
  }
  if (/^r\d+$/.test(part)) {
    const r = p.reading.find((x) => x.id === part);
    return r && { ...base, kind: 'reading', item: r, section: 'Reading' };
  }
  return null;
}

/**
 * Young-learner refs:  lw.<w> listen & tap · pw.<w> picture → word · lt.<l> first letter · ln.<l> letter name
 * ul.<l-l-l> big/small match · tr.<l> trace · ct.<w> count · ph.<p> phrase answer · fl.<w-w-w> word cards
 * sd.<l> hear the first letter · rw.<w> read and tap · mw.<w> missing letter · bw.<w> spell the word
 * qs.<s> question or not (s = index in sentences()) · cp.<s> capital letter and full stop
 * Options are chosen deterministically from the ref, so a link always shows the same question.
 */
function resolveYoung(ref, p, part, rest, base) {
  const r = rng(hashStr(ref));
  const W = p.words || [], L = p.letters || [], P = p.phrases || [];
  const sec = { lw: 'Words', pw: 'Words', fl: 'Words', ct: 'Numbers', lt: 'Letters & sounds', ln: 'Letters & sounds', ul: 'Letters & sounds', tr: 'Tracing', ph: 'Talk time',
    sd: 'Letters & sounds', rw: 'Reading', mw: 'Spelling', bw: 'Spelling', qs: 'Talk time', cp: 'Writing' }[part];
  const pickOthers = (pool, item, n) => shuffle(pool.filter((x) => x !== item), r).slice(0, n);
  const i = Number(rest);
  switch (part) {
    case 'lw': case 'pw': {
      const w = W[i]; if (!w) return null;
      const same = W.filter((x) => x.cat === w.cat && x !== w);
      const others = (same.length >= 3 ? shuffle(same, r) : shuffle([...same, ...pickOthers(W.filter((x) => x.cat !== w.cat), w, 3)], r)).slice(0, 3);
      return { ...base, kind: part === 'lw' ? 'ylisten' : 'ypic', section: sec, item: { word: w, options: shuffle([w, ...others], r) } };
    }
    case 'fl': return { ...base, kind: 'yflash', section: sec, item: { words: rest.split('-').map(Number).map((k) => W[k]).filter(Boolean) } };
    case 'ct': {
      const w = W[i]; if (!w || !(w.count >= 1)) return null;
      const nums = W.filter((x) => x.count >= 1);
      const objects = ['🍎', '⭐', '🐪', '🎈', '🐟', '🌸', '🚗', '🐥'];
      return { ...base, kind: 'ycount', section: sec, item: { word: w, object: objects[Math.floor(r() * objects.length)], options: shuffle([w, ...pickOthers(nums, w, 3)], r) } };
    }
    case 'lt': case 'ln': case 'tr': {
      const l = L[i]; if (!l) return null;
      const pool = L.length >= 4 ? L : 'ABCDEFGHIJ'.split('').map((c) => ({ upper: c, lower: c.toLowerCase() }));
      const others = shuffle(pool.filter((x) => x.upper !== l.upper), r).slice(0, 2);
      return { ...base, kind: { lt: 'yletter', ln: 'yname', tr: 'ytrace' }[part], section: sec, item: { letter: l, mode: p.letterMode, options: shuffle([l, ...others], r) } };
    }
    case 'ul': return { ...base, kind: 'ymatch', section: sec, item: { letters: rest.split('-').map(Number).map((k) => L[k]).filter(Boolean) } };
    case 'ph': {
      const x = P[i]; if (!x || !x.a) return null;
      const others = shuffle(P.filter((y) => y !== x && y.a && y.a !== x.a), r).slice(0, 2);
      return { ...base, kind: 'yphrase', section: sec, item: { phrase: x, options: shuffle([x, ...others], r) } };
    }
    case 'sd': {
      const l = L[i]; if (!l) return null;
      const mk = (c) => L.find((x) => x.upper === c) || { upper: c, lower: c.toLowerCase() };
      const near = (CONFUSE[l.upper] || '').split('').filter(Boolean);
      const rest = shuffle('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((c) => c !== l.upper && !near.includes(c)), r);
      const others = [...near, ...rest].slice(0, 2).map(mk);
      return { ...base, kind: 'ysound', section: sec, item: { letter: l, mode: p.letterMode, options: shuffle([l, ...others], r) } };
    }
    case 'rw': {
      const w = W[i]; if (!w || !readable(w.word)) return null;
      const others = shuffle(W.filter((x) => x !== w && x.emoji !== w.emoji && readable(x.word)), r).slice(0, 3);
      return { ...base, kind: 'yread', section: sec, item: { word: w, options: shuffle([w, ...others], r) } };
    }
    case 'mw': {
      const w = W[i]; if (!w || !spellable(w.word)) return null;
      const pos = Math.floor(r() * w.word.length);
      const c = w.word[pos], lower = c === c.toLowerCase();
      const near = (CONFUSE[c.toUpperCase()] || '').split('').filter(Boolean);
      const pool = [...near, ...shuffle('ABCDEFGHIJKLMNOPRSTUVWY'.split(''), r)].filter((x, k, a) => x !== c.toUpperCase() && a.indexOf(x) === k).slice(0, 2);
      return { ...base, kind: 'ymissing', section: sec, item: { word: w, pos, options: shuffle([c, ...pool.map((x) => (lower ? x.toLowerCase() : x))], r) } };
    }
    case 'bw': {
      const w = W[i]; if (!w || !spellable(w.word)) return null;
      let t = shuffle([...w.word], r);
      for (let k = 0; k < 5 && t.join('') === w.word; k++) t = shuffle(t, r);
      return { ...base, kind: 'ybuild', section: sec, item: { word: w, tiles: t } };
    }
    case 'qs': {
      const text = sentences(p)[i]; if (!text) return null;
      return { ...base, kind: 'yintone', section: sec, item: { text } };
    }
    case 'cp': {
      const text = sentences(p)[i]; if (!text || !capsOk(text)) return null;
      const body = text.replace(/[.?!]\s*$/, ''), end = text.trim().slice(-1);
      const variants = [text[0].toLowerCase() + text.slice(1), body, body + (end === '?' ? '.' : '?')].filter((v) => v !== text);
      return { ...base, kind: 'ycaps', section: sec, item: { text, options: shuffle([text, ...shuffle(variants, r).slice(0, 2)], r) } };
    }
  }
  return null;
}

/** Letters children mix up (by look or sound): used for wrong choices. */
const CONFUSE = { B: 'PD', P: 'BQ', D: 'BP', F: 'VP', V: 'FW', M: 'NW', N: 'MH', C: 'KS', K: 'CG', G: 'JC', J: 'GI', S: 'ZC', Z: 'S', T: 'DF', E: 'IA', I: 'EL', A: 'EO', O: 'UQ', U: 'OV', W: 'VM', H: 'NK', L: 'IT', R: 'LP', Q: 'OP', X: 'KZ', Y: 'VI' };
/** Short single words that a Grade 1 child can spell from tiles. */
export const spellable = (word) => /^[A-Za-z]{2,6}$/.test(word);
/** A picture word to read (not a greeting or phrase like “Hi.” or “Thank you.”). */
export const readable = (word) => /^[A-Za-z][A-Za-z -]*$/.test(word) && word.split(' ').length <= 2;
/** Every sentence of a young unit (Talk Time questions and answers), in book order, without repeats. */
export function sentences(p) {
  if (p._sentences) return p._sentences;
  const out = [];
  for (const x of p.phrases || []) for (const s of [x.q, x.a]) if (s && /[.?!]\s*$/.test(s) && /[a-z]/i.test(s) && !out.includes(s)) out.push(s);
  return (p._sentences = out);
}
/** Good for the capital-letter / full-stop task: starts with a capital, ends with . or ?, not too long. */
export const capsOk = (s) => /^[A-Z]/.test(s) && /[.?]$/.test(s.trim()) && s.length <= 34 && s.split(' ').length >= 2;

/** Short one-line description of a step (for builder lists and result analysis). */
export function describe(step) {
  if (!step) return '(missing question)';
  const it = step.item;
  switch (step.kind) {
    case 'mc': return it.prompt;
    case 'gap': return it.prompt + (it.hint ? ` ${it.hint}` : '');
    case 'order': return it.answer;
    case 'transform': return `${it.instruction} ${it.prompt}`;
    case 'fix': return it.sentence;
    case 'reading': return `“${it.title}” (${it.questions.length} questions)`;
    case 'writing': return it.prompt;
    case 'speak': return it.text;
    case 'flash': case 'match': case 'sort': return it.words.map((w) => w.word).join(', ');
    case 'vmc': return `Meaning of “${it.word.word}”`;
    case 'rule': return `Read the rules: ${it.title}`;
    case 'ylisten': case 'ypic': return `${it.word.emoji} ${it.word.word}`;
    case 'ycount': return `Count: ${it.word.word}`;
    case 'yletter': return `${it.letter.word}: first letter ${it.letter.upper}`;
    case 'yname': return `Find the letter ${it.letter.upper}`;
    case 'ytrace': return `Trace ${it.mode === 'lower' ? it.letter.lower : it.letter.upper}`;
    case 'ymatch': return it.letters.map((l) => l.upper + l.lower).join(' ');
    case 'yphrase': return `${it.phrase.q} → ${it.phrase.a}`;
    case 'yflash': return it.words.map((w) => w.word).join(', ');
    case 'ysound': return `Hear “${it.letter.word}”: first letter ${it.letter.upper}`;
    case 'yread': return `Read “${it.word.word}”`;
    case 'ymissing': return `${it.word.word.slice(0, it.pos)}_${it.word.word.slice(it.pos + 1)} (${it.word.word})`;
    case 'ybuild': return `Spell “${it.word.word}”`;
    case 'yintone': return `${it.text} · question or not?`;
    case 'ycaps': return `Write it right: ${it.text}`;
    case 'spell': return `Spell “${it.word.word}”`;
    default: return step.ref;
  }
}

/** Is this step auto-marked? (writing and flashcards are not) */
export const isScored = (kind) => !['flash', 'writing', 'yflash', 'rule'].includes(kind);

/** Load every unit a list of refs needs. */
export async function packsFor(refs) {
  const ids = [...new Set(refs.map((r) => r.split('.')[0]))];
  const list = await Promise.all(ids.map(loadUnit));
  // index by both the requested id (maybe legacy "u1") and the full key
  return Object.fromEntries(ids.flatMap((id, i) => [[id, list[i]], [list[i].id, list[i]]]));
}
