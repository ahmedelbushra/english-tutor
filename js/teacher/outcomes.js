// Goals checklists: Grade 1 Ministry end-of-year outcomes (7/4, We Can! 1 p. 58) and Grade 6 end-of-unit "I can…" goals (Top Goal 3 workbook).
// Each outcome is filled in from homework answers where the app can test it, and the tutor can tick it by hand.
import { h } from '../util.js';
import { saveStudent, parseMark } from '../students.js';

const cache = {};
/** The outcomes list of a course, or null if the course has none. */
export async function loadOutcomes(course) {
  if (!course?.outcomes) return null;
  const url = `${course.dir}/${course.outcomes}`;
  cache[url] ||= fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return cache[url];
}

const STATUS = {
  yes: ['✅', 'Achieved', 'تحقّق', 'hi'],
  working: ['🔄', 'Working on it', 'قيد التعلّم', 'mid'],
  no: ['⚠️', 'Needs work', 'يحتاج دعماً', 'lo'],
  none: ['⏳', 'Not checked yet', 'لم يُقيَّم بعد', ''],
  later: ['📅', 'Later in the year', 'لاحقاً في العام', ''],
};

/** results: newest first. units: the course's unit packs. */
export function computeOutcomes(st, results, units, data) {
  if (!data) return null;
  const latest = new Map();
  for (const r of results) for (const d of r.details || []) if (d.s != null && !latest.has(d.r)) latest.set(d.r, Number(d.s));
  const packOf = (key) => units.find((u) => u.id === key || u.file === key);
  // what each answered ref is: unit, part, word groups and letters it touches
  const facts = [...latest].map(([ref, s]) => {
    const [uKey, part, idx = ''] = ref.split('.');
    const p = packOf(uKey);
    const unit = uKey.includes(':') ? uKey.split(':')[1] : uKey;
    const ids = idx.split('-').map(Number).filter((n) => !Number.isNaN(n));
    const cats = ['lw', 'pw', 'ct', 'fl', 'rw', 'mw', 'bw'].includes(part) ? ids.map((i) => p?.words?.[i]?.cat).filter(Boolean) : [];
    const letters = ['lt', 'ln', 'ul', 'tr', 'sd'].includes(part) ? ids.map((i) => p?.letters?.[i]?.upper).filter(Boolean) : [];
    return { part, unit, cats, letters, s };
  });
  // marked writing counts as evidence for writing goals (latest mark per piece of writing)
  const markSeen = new Set();
  for (const r of results) {
    const m = parseMark(r.mark); if (m == null) continue;
    for (const d of r.details || []) {
      if (!/\.wr\.\d+$/.test(d.r) || markSeen.has(d.r)) continue;
      markSeen.add(d.r);
      const uKey = d.r.split('.')[0];
      facts.push({ part: 'wr', unit: uKey.includes(':') ? uKey.split(':')[1] : uKey, cats: [], letters: [], s: m });
    }
  }
  const partOk = (want, part) => want === part || (want === 'g*' && /^g[\da-z]$/.test(part)) || (want === 'r*' && /^r\d+$/.test(part));
  const matches = (f, e) => e.parts.some((w) => partOk(w, f.part)) && (!e.units || e.units.includes(f.unit))
    && (!e.cats || f.cats.some((c) => e.cats.includes(c))) && (!e.letters || f.letters.some((l) => e.letters.includes(l)));
  const manual = st.outcomes || {};
  const rows = data.items.map((it) => {
    const sc = it.ev ? facts.filter((f) => it.ev.some((e) => matches(f, e))).map((f) => f.s) : [];
    const n = sc.length, pct = n ? sc.reduce((a, b) => a + b, 0) / n : null;
    const auto = n >= 3 && pct >= 0.75 ? 'yes' : n && pct >= 0.5 ? 'working' : n ? 'no' : it.part1 === false ? 'later' : 'none';
    return { ...it, n, pct, auto, manual: manual[it.code] || null, status: manual[it.code] || auto };
  });
  const hasMin = rows.some((r) => r.min);
  const min = hasMin ? rows.filter((r) => r.min) : rows;
  return { data, rows, hasMin, minMet: min.filter((r) => r.status === 'yes').length, minTotal: min.length, met: rows.filter((r) => r.status === 'yes').length, total: rows.length };
}

/** Full checklist card. readOnly for the printable report. */
export function outcomesCard(st, oc, { readOnly = false, onChange } = {}) {
  const host = h('div', { class: 'card outcomes' });
  let filter = 'all';
  const paint = () => {
    const pctMin = oc.minTotal ? oc.minMet / oc.minTotal : 0;
    const shown = oc.rows.filter((r) => filter === 'all' || (filter === 'min' ? r.min : r.status !== 'yes' && r.status !== 'later'));
    const byArea = Object.keys(oc.data.areas).map((a) => [a, shown.filter((r) => r.area === a)]).filter(([, l]) => l.length);
    host.replaceChildren(...[
      h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, '🎯 ', oc.data.heading || 'Goals'), h('span', { class: 'y-ar small', dir: 'rtl', lang: 'ar' }, oc.data.titleAr)),
      h('p', { class: 'muted small', style: { margin: '4px 0 10px' } }, oc.data.title, ' ', h('span', null, `(${oc.data.source})`)),
      h('div', { class: 'oc-sum' },
        h('div', null, h('b', { class: 'oc-big' }, `${oc.minMet} / ${oc.minTotal}`), h('div', { class: 'muted small' }, oc.hasMin ? 'minimum goals achieved (الحد الأدنى)' : 'goals achieved')),
        h('div', { class: 'bar', style: { flex: 1 } }, h('i', { style: { width: `${Math.round(pctMin * 100)}%` } })),
        oc.hasMin ? h('div', { class: 'muted small' }, `${oc.met} of ${oc.total} goals in all`) : null),
      readOnly ? null : h('div', { class: 'tabs', style: { margin: '10px 0 4px' } },
        [['all', 'All goals'], oc.hasMin ? ['min', 'Minimum only'] : null, ['todo', 'Not achieved yet']].filter(Boolean).map(([k, label]) => h('button', { class: 'tab' + (filter === k ? ' on' : ''), onclick: () => { filter = k; paint(); } }, label))),
      readOnly ? null : h('p', { class: 'muted small', style: { margin: '6px 0' } }, oc.data.help || 'Goals with a 📊 fill in from homework. For the others, check in your lesson and tap ✅ 🔄 or ⚠️. Tap it again to go back to automatic.'),
      byArea.map(([a, list]) => h('details', { class: 'oc-area', open: !oc.data.collapse || filter !== 'all' || list.some((r) => r.n || r.manual) },
        h('summary', null, h('b', null, oc.data.areas[a][0]), ' ', oc.data.areas[a][1] ? h('span', { class: 'y-ar small', dir: 'rtl', lang: 'ar' }, oc.data.areas[a][1]) : null,
          h('span', { class: 'muted small' }, ` · ${list.filter((r) => r.status === 'yes').length}/${list.length}`)),
        list.map((r) => row(r))))].flat().filter(Boolean));
  };
  const row = (r) => {
    const [ic, label, , band] = STATUS[r.status];
    const evid = r.ev ? (r.n ? `📊 Homework: ${Math.round(r.pct * 100)}% · ${r.n} ${r.kind === 'writing' ? 'marked writing' : 'answer' + (r.n > 1 ? 's' : '')}` : r.kind === 'writing' ? '📊 Shows up when you mark this unit’s writing' : '📊 Shows up after homework with these activities') : '👩‍🏫 Check in the lesson';
    const set = (k) => { st.outcomes ||= {}; if (st.outcomes[r.code] === k) delete st.outcomes[r.code]; else st.outcomes[r.code] = k; saveStudent(st); onChange?.(); };
    return h('div', { class: `oc-row ${band}` },
      h('span', { class: 'oc-code' }, r.code),
      h('div', { class: 'oc-txt' },
        h('div', null, r.text, r.min ? h('span', { class: 'oc-min', title: 'Minimum requirement' }, 'الحد الأدنى') : null),
        h('div', { class: 'muted small' }, `${ic} ${label}${r.manual ? ' (your check)' : ''}`, ' · ', evid, r.part1 === false && !r.manual ? ' · not in Part 1 of the book' : '', r.page ? ` · workbook p. ${r.page}` : '')),
      readOnly ? h('span', { class: 'oc-ic' }, ic) : h('div', { class: 'oc-btns' },
        [['yes', '✅', 'Achieved'], ['working', '🔄', 'Working on it'], ['no', '⚠️', 'Needs work']].map(([k, e, t]) =>
          h('button', { class: 'btn icon small' + (r.manual === k ? ' on' : r.status === k ? ' auto' : ''), title: t, 'aria-label': t, onclick: () => set(k) }, e))));
  };
  paint();
  return host;
}

/** One line for the parent report. */
export function outcomesLine(oc, lang) {
  if (!oc) return '';
  if (!oc.hasMin) {
    const started = oc.rows.filter((r) => r.status === 'yes' || r.n || r.manual).map((r) => r.area);
    const units = [...new Set(started)].length;
    return lang === 'ar'
      ? `أهداف الوحدات («أستطيع أن…»): تحقّق ${oc.met} من ${oc.total}${units ? ` · عدد الوحدات التي بدأناها: ${units}` : ''}`
      : `Unit goals (“I can…”): ${oc.met} of ${oc.total} achieved${units ? ` (${units} unit${units > 1 ? 's' : ''} started)` : ''}`;
  }
  return lang === 'ar'
    ? `أهداف الوزارة لنهاية العام: تحقّق ${oc.minMet} من ${oc.minTotal} من أهداف الحد الأدنى`
    : `Ministry end-of-year goals: ${oc.minMet} of ${oc.minTotal} minimum goals achieved`;
}

/** Codes + short text of the outcomes a unit works on (for the Teach goals slide). */
export function unitOutcomes(data, unitFile) {
  return (data?.items || []).filter((it) => (it.units || []).includes(unitFile));
}
