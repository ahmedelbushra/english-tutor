// Homework builder: pick a student + units + skills → generated set → tweak → copy a message for the lesson chat.
import { h, store, uid, toast } from '../util.js';
import { loadAll, loadCourses, resolve, describe, kindLabel, isScored } from '../content.js';
import { generate, alternative, unitParts, PRESETS as PRESETS_STD, PRESETS_YOUNG, YOUNG_COUNTERS } from '../generator.js';
import { saveHomework, settings } from '../api.js';
import { getStudents, getStudent, resultsFor, homeworksFor, mastery, encodeResult } from '../students.js';

const COUNTERS = [
  ['vocab', '🔤 Vocabulary games', 0, 12], ['grammar', '🧩 Grammar questions', 0, 30], ['wordWork', '🔧 Word work', 0, 6],
  ['reading', '📖 Reading texts', 0, 3], ['writing', '✍️ Writing task', 0, 1],
];

export async function builderView(root, unitId, studentId) {
  root.replaceChildren(h('div', { class: 'empty' }, 'Loading…'));
  const placement = unitId === 'placement';
  const examMode = unitId === 'exam';
  if (placement || examMode) unitId = '';
  const students = getStudents();
  let student = (studentId && getStudent(studentId)) || null;
  const last = store.get('builderPrefs', {});
  const courses = await loadCourses();
  const courseId = student?.course || (unitId && unitId.includes(':') ? unitId.split(':')[0] : '') || last.course || courses[0].id;
  const course = courses.find((c) => c.id === courseId) || courses[0];
  const young = course.type === 'young';
  const PRESETS = young ? PRESETS_YOUNG : PRESETS_STD;
  const CTRS = young ? YOUNG_COUNTERS : COUNTERS;
  const all = await loadAll(course.id);
  const byId = Object.fromEntries(all.map((u) => [u.id, u]));
  const sameCourse = last.course === course.id || (!last.course && !young);
  // default unit: the requested one, else the student's least-mastered started unit, else last used
  let suggested = null;
  if (!unitId && student) {
    const m = mastery(resultsFor(student.id));
    suggested = all.filter((u) => m.unit[u.id]).sort((a, b) => m.unit[a.id].pct - m.unit[b.id].pct)[0]?.id || all.find((u) => u.unit === 1)?.id;
  }
  const state = {
    units: new Set(unitId && byId[unitId] ? [unitId] : suggested ? [suggested] : (last.units || []).filter((u) => byId[u])),
    parts: null, // null = the whole unit; else a Set of unitParts() keys
    partLabel: '',
    preset: sameCourse && PRESETS[last.preset] ? last.preset : 'full',
    counts: { ...PRESETS[sameCourse && PRESETS[last.preset] ? last.preset : 'full'], ...(sameCourse ? last.counts || {} : {}) },
    bank: last.bank ?? true, retry: last.retry ?? true,
    refs: [], title: '', exam: false,
  };
  if (!state.units.size) state.units.add(all[1]?.id || all[0].id);
  // placement check: a short sample of every unit, to find where a new student should start
  const setPlacement = () => {
    const core = all.filter((u) => u.unit > 0 && u.unit < 9);
    state.units = new Set(core.map((u) => u.id));
    state.parts = null; state.partLabel = ''; state.preset = '';
    state.counts = young ? { phrases: 3, words: 5, counting: 1, letters: 5, reading: 3, tracing: 1, spelling: 3, flash: false }
      : { vocab: 4, grammar: core.reduce((a, u) => a + u.grammar.length, 0), reading: 1, wordWork: 0, writing: 0, flash: false };
    state.title = 'Placement check'; state.titleTouched = true;
  };
  if (placement) setPlacement();
  // level exam: a mixed test with no help (no word bank, no try-again round, no rule cards) to measure progress
  let examPicked = false;
  const setExam = () => {
    let units;
    if (young) units = all;
    else {
      const ticked = all.filter((u) => state.units.has(u.id));
      // from the student page: up to the furthest unit the student has worked on; from the builder: up to the ticked unit
      const reached = examMode && student ? Math.max(0, ...[...Object.keys(mastery(resultsFor(student.id)).unit), ...homeworksFor(student.id).flatMap((x) => x.units || [])].map((k) => byId[k]?.unit ?? 0).filter((n) => n < 9)) : null;
      const upTo = reached != null && !examPicked ? Math.max(1, reached) : ticked.length === 1 ? Math.max(1, Math.min(8, ticked[0].unit)) : 0;
      units = upTo ? all.filter((u) => u.unit <= upTo) : ticked;
    }
    state.units = new Set(units.map((u) => u.id));
    state.parts = null; state.partLabel = ''; state.preset = ''; state.exam = true;
    state.bank = false; state.retry = false;
    const n = units.length, g = units.reduce((a, u) => a + u.grammar.length, 0);
    state.counts = young ? { phrases: 4, words: 6, counting: 2, letters: 6, reading: 3, tracing: 2, spelling: 3, flash: false, rules: false }
      : { vocab: Math.min(12, 2 * n + 2), grammar: Math.min(20, 2 * g), wordWork: Math.min(3, n), reading: 1, writing: 1, flash: false, rules: false };
    const nums = units.map((u) => u.unit);
    state.title = young ? `Level exam · ${course.title}` : `Level exam · ${n > 1 ? `Units ${Math.min(...nums) === 0 ? 'Welcome' : Math.min(...nums)}–${Math.max(...nums)}` : units[0].label}`;
    state.titleTouched = true;
  };
  if (examMode) setExam();

  const left = h('div', { class: 'stack' });
  const right = h('div', { class: 'stack' });
  root.replaceChildren(h('div', { class: 'page' },
    h('p', { class: 'eyebrow' }, 'Homework'), h('h1', null, 'Build a homework mission'), h('p', { class: 'lead' }, 'Choose who it’s for, the units and the skills. Swap any question you don’t like, then copy the message into your lesson chat.'),
    h('div', { class: 'card', style: { margin: '18px 0' } }, h('h3', null, 'For'),
      h('div', { class: 'who-pick' },
        students.map((st) => h('button', { type: 'button', class: student?.id === st.id ? 'on' : '', onclick: () => { location.hash = `#/t/build/${[...state.units][0] ? encodeURIComponent([...state.units][0]) : ''}/${st.id}`; } }, h('span', { class: 'avatar' }, st.emoji), st.name)),
        h('button', { type: 'button', class: student ? '' : 'on', onclick: () => { location.hash = '#/t/build'; } }, h('span', { class: 'avatar' }, '🌐'), 'Any student'),
        !students.length ? h('span', { class: 'muted small' }, 'Tip: add students in the Studio to personalise homework and track their progress.') : null),
      !student && courses.length > 1 ? h('div', { class: 'tabs', style: { marginTop: '12px' } }, h('span', { class: 'muted small', style: { alignSelf: 'center' } }, 'Book:'),
        courses.map((c) => h('a', { class: 'tab' + (c.id === course.id ? ' on' : ''), href: `#/t/build/${encodeURIComponent(c.id + ':' + c.units[1])}`, style: { textDecoration: 'none' } }, `${c.emoji} ${c.title}`))) : null),
    h('div', { class: 'builder' }, left, right)));

  const packs = () => [...state.units].map((u) => byId[u]);
  const packMap = () => Object.fromEntries(packs().map((p) => [p.id, p]));

  function paintLeft() {
    left.replaceChildren(
      h('div', { class: 'card' }, h('h3', null, 'Units'),
        h('div', { class: 'unit-pick' }, all.map((u) => h('label', { class: state.units.has(u.id) ? 'on' : '', style: { '--unit': u.color } },
          h('input', { type: 'checkbox', checked: state.units.has(u.id), onchange: (e) => { e.target.checked ? state.units.add(u.id) : state.units.delete(u.id); if (!state.units.size) state.units.add(u.id); state.parts = null; state.partLabel = ''; if (state.exam) { state.title = 'Level exam · ' + (young ? course.title : `Units ${[...state.units].map((x) => byId[x].unit).sort((a, b) => a - b).join(', ')}`); } paintLeft(); regenerate(); } }),
          h('span', null, u.emoji), h('span', null, u.young ? (u.unit === 0 ? 'Intro' : `${u.unit}. ${u.title}`) : u.unit === 0 || u.unit === 9 ? u.title : `${u.unit}. ${u.title}`))))),
      partsCard(),
      h('div', { class: 'card' }, h('h3', null, 'What to practise'),
        h('div', { class: 'row', style: { margin: '6px 0 2px', gap: '6px' } },
          h('button', { class: 'btn small', title: 'One or two questions from every unit: shows which units your student already knows', onclick: () => { state.exam = false; setPlacement(); paintLeft(); regenerate(); } }, '🧭 Placement check (all units)'),
          h('button', { class: 'btn small' + (state.exam ? ' primary' : ''), title: young ? 'A mixed test of the whole book, with no help: shows how much your student has improved' : 'A mixed test with no help. Tick the last unit you taught first: the exam covers Welcome up to that unit', onclick: () => { examPicked = true; setExam(); paintLeft(); regenerate(); } }, '📝 Level exam')),
        state.exam ? h('div', { class: 'notice info small', style: { margin: '6px 0' } }, `📝 Exam mode: ${young ? 'the whole book' : 'Welcome up to the last unit you ticked'}, no word bank, no try-again round. The student page compares it with the results before.`) : null,
        h('div', { class: 'tabs', style: { margin: '8px 0 10px' } }, Object.entries(PRESETS).map(([k, p]) => h('button', { class: 'tab' + (state.preset === k ? ' on' : ''), title: p.note, onclick: () => { state.preset = k; state.exam = false; state.counts = { ...p }; if (state.parts) syncCounts(false); paintLeft(); regenerate(); } }, p.label))),
        CTRS.map(([k, label, min, max]) => h('div', { class: 'counter' }, h('span', { style: { fontWeight: 700 } }, label),
          h('div', { class: 'ctl' }, h('button', { class: 'btn icon small', 'aria-label': 'less', onclick: () => { state.counts[k] = Math.max(min, (state.counts[k] || 0) - 1); state.preset = ''; paintLeft(); regenerate(); } }, '−'),
            h('b', null, state.counts[k] || 0),
            h('button', { class: 'btn icon small', 'aria-label': 'more', onclick: () => { state.counts[k] = Math.min(max, (state.counts[k] || 0) + 1); state.preset = ''; paintLeft(); regenerate(); } }, '+')))),
        h('div', { class: 'stack', style: { marginTop: '10px' } },
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!state.counts.flash, onchange: (e) => { state.counts.flash = e.target.checked; regenerate(); } }), young ? 'Start with picture cards' : 'Start with vocabulary flashcards'),
          young ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!state.counts.rules, onchange: (e) => { state.counts.rules = e.target.checked; regenerate(); } }), 'Show the grammar rules before each grammar point'),
          young ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.bank, onchange: (e) => { state.bank = e.target.checked; } }), 'Easier gap-fills (word bank instead of typing)'),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.retry, onchange: (e) => { state.retry = e.target.checked; } }), '“Try again” round for wrong answers'))),
    );
  }


  // ---- which part of the unit (book order) ----
  const DEFAULTS = young ? { phrases: 3, words: 5, counting: 2, letters: 4, reading: 2, tracing: 2, spelling: 2 } : { vocab: 5, grammar: 10, wordWork: 3, reading: 1, writing: 1 };
  const isOn = (key) => !state.parts || state.parts.has(key);
  const allKeys = () => packs().flatMap((p) => unitParts(p).map((r) => r.key));
  /** Which counters have something to draw from with the current parts. */
  function available() {
    const on = packs().flatMap((p) => unitParts(p).filter((r) => isOn(r.key)).map((r) => ({ ...r, p })));
    const has = (kind) => on.some((r) => r.kind === kind);
    if (young) {
      const cats = on.filter((r) => r.kind === 'cat').map((r) => r.p.words.filter((w) => w.cat === r.label));
      return { words: cats.some((ws) => ws.some((w) => !(w.count >= 1))), counting: cats.some((ws) => ws.some((w) => w.count >= 1)),
        letters: has('letter'), tracing: has('letter'), phrases: has('talk'), reading: cats.length > 0 || has('talk'),
        spelling: cats.some((ws) => ws.some((w) => /^[A-Za-z]{2,6}$/.test(w.word))) };
    }
    return { vocab: has('v'), grammar: has('g') || has('custom'), wordWork: has('ww'), reading: has('read'), writing: has('wr') };
  }
  /** Turn counters on/off to match the chosen parts (force = reset to defaults). */
  function syncCounts(force) {
    const av = available();
    for (const [k] of CTRS) {
      if (!av[k]) state.counts[k] = 0;
      else if (force || !state.counts[k]) state.counts[k] = DEFAULTS[k];
    }
    if (young ? !av.words && !av.counting : !av.vocab) state.counts.flash = false;
  }
  function setParts(keys, label) {
    state.parts = keys ? new Set(keys) : null; state.partLabel = label || ''; state.preset = '';
    if (keys) syncCounts(true); else state.counts = { ...PRESETS.full }, state.preset = 'full';
    paintLeft(); regenerate();
  }
  function toggle(key, on) {
    state.parts ||= new Set(allKeys());
    on ? state.parts.add(key) : state.parts.delete(key);
    if (state.parts.size === allKeys().length) state.parts = null;
    state.partLabel = ''; state.preset = '';
    syncCounts(false); paintLeft(); regenerate();
  }
  /** One-tap lessons, following the book. */
  function lessons(p) {
    const rows = unitParts(p), k = (kind) => rows.filter((r) => r.kind === kind).map((r) => r.key);
    if (young) return [['💬 Talk Time', k('talk')], ['🖼️ Words', k('cat')], ['🔠 Letters', k('letter')]].filter(([, ks]) => ks.length);
    const v = k('v'), g = rows.filter((r) => r.kind === 'g');
    const out = [];
    if (v.length === 2 && g.length === 2) out.push([`Lesson 1: Words 1 + ${g[0].label}`, [v[0], g[0].key]], [`Lesson 2: Words 2 + ${g[1].label}`, [v[1], g[1].key]]);
    out.push(['Vocabulary only', v], ['Grammar only', g.map((r) => r.key)], ['Reading, Word Work & Writing', [...k('read'), ...k('ww'), ...k('wr')]]);
    return out.filter(([, ks]) => ks.length);
  }
  function partsCard() {
    const ps = packs();
    const one = ps.length === 1;
    const row = (r) => h('label', { class: 'check part-row' }, h('input', { type: 'checkbox', checked: isOn(r.key), onchange: (e) => toggle(r.key, e.target.checked) }),
      h('span', null, h('span', { class: 'part-ic' }, r.icon), ' ', r.label, r.note ? h('span', { class: 'muted small part-note' }, r.note) : null));
    const unitBlock = (p) => {
      const rows = unitParts(p);
      const letters = rows.filter((r) => r.kind === 'letter');
      const reads = rows.filter((r) => r.kind === 'read');
      const blocks = [];
      let readDone = false;
      for (const r of rows) {
        if (r.kind === 'letter') continue;
        if (r.kind === 'read') {
          if (readDone) continue; readDone = true;
          blocks.push(h('div', { class: 'part-group' }, h('div', { class: 'muted small' }, '📖 Reading (tick the texts you want)'), reads.map(row)));
          continue;
        }
        blocks.push(row(r));
      }
      if (letters.length) blocks.push(h('div', { class: 'part-group' },
        h('div', { class: 'row between' }, h('span', { class: 'muted small' }, '🔠 Letters (tap to choose)'),
          h('span', { class: 'row', style: { gap: '4px' } },
            h('button', { class: 'btn small ghost', onclick: () => { state.parts ||= new Set(allKeys()); letters.forEach((r) => state.parts.add(r.key)); toggle(letters[0].key, true); } }, 'All'),
            h('button', { class: 'btn small ghost', onclick: () => { state.parts ||= new Set(allKeys()); letters.forEach((r) => state.parts.delete(r.key)); toggle(letters[0].key, false); } }, 'None'))),
        h('div', { class: 'letter-pick' }, letters.map((r) => h('button', { type: 'button', class: 'tab' + (isOn(r.key) ? ' on' : ''), title: r.note, onclick: () => toggle(r.key, !isOn(r.key)) }, r.label)))));
      return h('div', { class: 'stack', style: { gap: '6px' } }, one ? null : h('div', { style: { fontWeight: 700, marginTop: '8px' } }, `${p.emoji} ${p.label}`), blocks);
    };
    return h('div', { class: 'card' }, h('h3', null, one ? 'Which part of the unit?' : 'Which parts?'),
      h('p', { class: 'muted small', style: { margin: '2px 0 8px' } }, 'In the same order as the book. Untick anything you haven’t taught yet.'),
      h('div', { class: 'tabs', style: { marginBottom: '10px' } },
        h('button', { class: 'tab' + (!state.parts ? ' on' : ''), onclick: () => setParts(null) }, 'Whole unit'),
        one ? lessons(ps[0]).map(([label, keys]) => h('button', { class: 'tab' + (state.partLabel === label ? ' on' : ''), onclick: () => setParts(keys, label) }, label)) : null),
      ps.map(unitBlock));
  }
  /** "Vocabulary 1 + Present Passive" for the title. */
  function partsSummary() {
    if (!state.parts) return '';
    if (state.partLabel) return state.partLabel.replace(/^[^\w]+\s*/u, '');
    const on = packs().flatMap((p) => unitParts(p)).filter((r) => isOn(r.key));
    const names = [];
    const letters = on.filter((r) => r.kind === 'letter').map((r) => r.label);
    for (const r of on) {
      const n = r.kind === 'read' ? 'Reading' : r.kind === 'ww' ? 'Word Work' : r.kind === 'letter' ? `Letters ${letters.join(' ')}` : r.label;
      if (!names.includes(n)) names.push(n);
    }
    return names.join(' + ');
  }

  function regenerate() {
    state.refs = generate({ packs: packs(), parts: state.parts, counts: state.counts, seed: uid() });
    if (!state.titleTouched) state.title = autoTitle();
    paintRight();
  }
  const autoTitle = () => {
    const ps = packs();
    const part = partsSummary();
    return ps.length === 1 ? ps[0].label.replace(' · ', ': ') + (part ? ` · ${part}` : state.preset ? ` · ${PRESETS[state.preset].label}` : '') : `${young ? course.title + ' · ' : ''}Review: Units ${ps.map((p) => p.unit).join(', ')}`;
  };

  function paintRight() {
    const pm = packMap();
    const steps = state.refs.map((r) => resolve(r, pm));
    const scored = steps.filter((s) => s && isScored(s.kind)).length;
    const title = h('input', { type: 'text', value: state.title, oninput: (e) => { state.title = e.target.value; state.titleTouched = true; } });
    right.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, `Questions (${steps.length})`),
          h('div', { class: 'row' }, h('span', { class: 'muted small' }, `${scored} auto-marked · ~${Math.max(5, Math.round(steps.length * 1.1))} min`),
            h('button', { class: 'btn small', onclick: regenerate }, '🎲 New mix'))),
        steps.length ? h('div', { class: 'step-list', style: { marginTop: '12px' } }, steps.map((s, i) => stepRow(s, i))) : h('div', { class: 'empty' }, 'Choose at least one skill on the left.')),
      h('div', { class: 'card stack' }, h('h3', null, 'Details'),
        h('label', { class: 'field' }, h('span', null, 'Title the student sees'), title),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: async () => { const w = window.open('', '_blank'); const url = await link(true); if (w) w.location = url; else location.href = url; } }, '👀 Preview'),
          h('button', { class: 'btn primary big', onclick: create, disabled: !steps.length }, student ? `✨ Create ${student.name.split(' ')[0]}’s homework` : '✨ Create homework'))),
      h('div', { id: 'share' }));
  }

  function stepRow(s, i) {
    if (!s) return h('div', { class: 'step-row' }, 'Missing question');
    const move = (d) => { const j = i + d; if (j < 0 || j >= state.refs.length) return; [state.refs[i], state.refs[j]] = [state.refs[j], state.refs[i]]; paintRight(); };
    return h('div', { class: 'step-row', style: { '--unit': s.unit.color } },
      h('span', { class: 'n' }, i + 1),
      h('div', { class: 'txt' }, h('div', { class: 'row', style: { gap: '6px' } }, h('span', { class: 'badge' }, kindLabel(s.kind)), h('span', { class: 'muted small' }, s.section)), h('div', { class: 'd', title: describe(s) }, describe(s))),
      h('div', { class: 'acts' },
        h('button', { class: 'btn icon small ghost move', title: 'Move up', onclick: () => move(-1) }, '↑'),
        h('button', { class: 'btn icon small ghost move', title: 'Move down', onclick: () => move(1) }, '↓'),
        h('button', { class: 'btn icon small ghost', title: 'Swap for another question', onclick: () => { const alt = alternative(s.ref, packMap(), new Set(state.refs), state.parts); if (alt) { state.refs[i] = alt; paintRight(); } else toast('No other question of this kind'); } }, '🔄'),
        h('button', { class: 'btn icon small ghost', title: 'Remove', onclick: () => { state.refs.splice(i, 1); paintRight(); } }, '✕')));
  }

  function config(preview) {
    const pm = packMap();
    const x = {};
    for (const r of state.refs) if (r.includes('.c.')) { const s = resolve(r, pm); if (s) x[r.split('.')[2]] = s.item; }
    return {
      v: 1, id: preview ? 'preview' : (state.id ||= uid(8)), t: state.title.trim() || autoTitle(), s: student?.id, n: student?.name,
      e: preview ? undefined : settings().endpoint || undefined, i: state.refs, x: Object.keys(x).length ? x : undefined, o: { bank: state.bank ? 1 : 0, retry: state.retry ? 1 : 0 }, ex: state.exam ? 1 : undefined,
    };
  }
  const base = () => location.href.split('#')[0];
  // compressed (deflate) so the link pasted in the chat stays short
  const link = async (preview) => `${base()}#/hw/${await encodeResult(config(preview))}`;

  async function create() {
    state.id = uid(8);
    const cfg = config(false);
    const url = await link(false);
    if (!state.exam) store.set('builderPrefs', { course: course.id, units: [...state.units], preset: state.preset, counts: state.counts, bank: state.bank, retry: state.retry });
    // a printable rules sheet for the grammar points in this homework
    const gp = {};
    for (const r of cfg.i) { const [u, part] = r.split('.'); if (/^g[\da-z]$/.test(part)) (gp[u] ||= new Set()).add(part); }
    const rulesLinks = state.exam ? [] : Object.entries(gp).map(([u, s]) => `${base()}#/rules/${encodeURIComponent(u)}/${[...s].join(',')}${student ? '/' + encodeURIComponent(student.name.split(' ')[0]) : ''}`);
    const hw = { id: cfg.id, title: cfg.t, studentId: student?.id || '', studentName: student?.name || '', created: new Date().toISOString(), refs: cfg.i, units: [...state.units], link: url, rulesLinks, exam: state.exam || undefined };
    try { await saveHomework(hw); } catch (e) { toast('Saved here, but not to Google Sheets: ' + e.message, 'bad'); }
    shareBox(document.getElementById('share'), hw);
    document.getElementById('share').scrollIntoView({ behavior: 'smooth' });
  }

  paintLeft();
  regenerate();
}

export function shareBox(host, hw) {
  const first = (hw.studentName || '').split(' ')[0];
  const msg = `${first ? `Hi ${first}! ` : ''}${hw.exam ? '📝 Your English level exam' : '📚 Your English homework'}: ${hw.title}
👉 ${hw.link}
${(hw.rulesLinks || []).length ? `\n📘 Grammar rules (read first, you can print them):\n${hw.rulesLinks.join('\n')}\n` : ''}
${hw.exam ? 'Do it on your own, without help or the book, so we can see how much you have improved. Good luck! 🍀\n' : ''}When you finish, tap “Copy my result” and paste it here in our chat 😊`;
  const qr = h('div', { class: 'qr' });
  host.replaceChildren(h('div', { class: 'card stack', style: { borderColor: 'color-mix(in srgb, var(--good) 50%, transparent)' } },
    h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, '✅ Ready to send'), hw.studentId ? h('a', { class: 'small', href: `#/t/s/${hw.studentId}` }, `Open ${first || 'student'}’s page`) : null),
    h('div', { class: 'share-box' },
      h('div', { class: 'stack' },
        h('div', { class: 'msg-preview' }, msg),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', onclick: () => copy(msg, 'Message copied. Paste it in the Preply chat') }, '📋 Copy message for the chat'),
          h('button', { class: 'btn', onclick: () => copy(hw.link, 'Link copied') }, '🔗 Copy link only'),
          h('a', { class: 'btn ghost', href: hw.link, target: '_blank', rel: 'noopener' }, '👀 Open')),
        h('p', { class: 'muted small', style: { margin: 0 } }, 'Paste the message into your Preply lesson chat. The student opens the link on any phone or computer; no account needed.')),
      h('div', { class: 'center' }, qr, h('div', { class: 'muted small', style: { marginTop: '6px' } }, 'or scan on a phone')))));
  makeQR(qr, hw.link);
}

async function copy(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg, 'good'); }
  catch { prompt('Copy this:', text); }
}

let qrLib;
function makeQR(el, text) {
  qrLib ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
  qrLib.then(() => { el.replaceChildren(); new window.QRCode(el, { text, width: 130, height: 130, correctLevel: window.QRCode.CorrectLevel.L }); })
    .catch(() => { el.replaceChildren('QR unavailable offline'); });
}

