// Ability report: what a student can do, what to practise, how they're progressing, and a parent summary.
import { h, fmtDate, fmtTime, toast } from '../util.js';
import { resolve } from '../content.js';
import { skillsFor, SKILL_AR, skillOf, homeworksFor, parseMark } from '../students.js';
import { outcomesLine, outcomesCard } from './outcomes.js';

const LEVELS = [
  [0.9, 'Excellent', 'ممتاز', '🏆'], [0.75, 'Secure', 'متمكّن', '🌟'], [0.5, 'Developing', 'في تقدّم', '📈'], [0, 'Beginning', 'في البداية', '🌱'],
];
export const levelOf = (p) => LEVELS.find(([min]) => p >= min);
const band = (p) => (p >= 0.75 ? 'hi' : p >= 0.5 ? 'mid' : 'lo');

/**
 * results: newest first. units: the student's course units (loaded packs).
 * Uses each question's most recent answer, like the mastery rings.
 */
export function computeReport(st, results, units) {
  const packs = Object.fromEntries(units.flatMap((u) => [[u.id, u], [u.file, u]]));
  const latest = new Map();
  for (const r of results) for (const d of r.details || []) {
    if (d.s == null || latest.has(d.r)) continue;
    if (/\.r\d+$/.test(d.r) && (r.details || []).some((x) => x.r.startsWith(d.r + '.q'))) continue;
    latest.set(d.r, Number(d.s));
  }
  // topics: grammar point / word group / reading, per unit
  const topics = {};
  for (const [ref, s] of latest) {
    const base = ref.replace(/\.q\d+$/, '');
    const step = resolve(base, packs);
    if (!step) continue;
    const u = step.unit;
    const k = skillOf(base);
    const name = k === 'grammar' ? step.section : k === 'reading' ? `Reading · ${u.title}` : `${step.section || 'Words'} · ${u.title}`;
    (topics[name] ||= { name, skill: k, unit: u, scores: [] }).scores.push(s);
  }
  const topicList = Object.values(topics).map((t) => ({ ...t, pct: t.scores.reduce((a, b) => a + b, 0) / t.scores.length, n: t.scores.length }))
    .sort((a, b) => a.pct - b.pct);
  // skills
  const bySkill = {};
  for (const [ref, s] of latest) (bySkill[skillOf(ref)] ||= []).push(s);
  for (const r of results) { const m = parseMark(r.mark); if (m != null) (bySkill.writing ||= []).push(m); }
  const type = units[0]?.course?.type || 'standard';
  const skills = skillsFor(type).map(([k, label, icon]) => {
    const a = bySkill[k] || [];
    return { k, label, icon, pct: a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, n: a.length };
  });
  const all = [...latest.values()];
  const overall = all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
  // progress over time (oldest → newest)
  const trend = [...results].reverse().slice(-12).map((r) => ({ at: r.submittedAt, pct: Number(r.percent) / 100, title: r.homeworkTitle }));
  const recent = trend.slice(-3), before = trend.slice(-6, -3);
  const avgOf = (a) => a.reduce((x, y) => x + y.pct, 0) / a.length;
  const direction = recent.length && before.length ? (avgOf(recent) - avgOf(before) > 0.05 ? 'up' : avgOf(recent) - avgOf(before) < -0.05 ? 'down' : 'steady') : null;
  // habits
  const sent = homeworksFor(st.id).length;
  const doneIds = new Set(results.map((r) => r.homeworkId));
  const gains = results.filter((r) => r.retryPercent != null).map((r) => Number(r.retryPercent) - Number(r.percent));
  const habits = {
    done: doneIds.size, sent: Math.max(sent, doneIds.size),
    avgTime: results.length ? results.reduce((a, r) => a + Number(r.timeSec || 0), 0) / results.length : null,
    retryGain: gains.length ? gains.reduce((a, b) => a + b, 0) / gains.length : null,
  };
  const strengths = topicList.filter((t) => t.n >= 2 && t.pct >= 0.8).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const needs = topicList.filter((t) => t.n >= 2 && t.pct < 0.65).slice(0, 4);
  return { overall, level: overall == null ? null : levelOf(overall), skills, topics: topicList, strengths, needs, trend, direction, habits, answered: latest.size, type };
}

// ---------------------------------------------------------------- UI pieces
export function reportCard(st, rep, onParent) {
  if (rep.overall == null) {
    return h('div', { class: 'card' }, h('h3', null, '🧭 Ability report'),
      h('p', { class: 'muted' }, 'The report fills in automatically as homework results come back.'),
      h('p', { class: 'small' }, 'Tip: start with a ', h('a', { href: `#/t/build/placement/${st.id}` }, '🧭 placement check'), ' to see which units your student already knows.'));
  }
  const [, lvl, , icon] = rep.level;
  return h('div', { class: 'card stack' },
    h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, '🧭 Ability report'), h('button', { class: 'btn small', onclick: onParent }, '📄 Parent report')),
    h('div', { class: 'level-row' },
      h('div', { class: `level-badge ${band(rep.overall)}` }, h('span', { class: 'ic' }, icon), h('b', null, lvl), h('span', null, `${Math.round(rep.overall * 100)}%`)),
      h('div', { class: 'small muted' }, `Based on ${rep.answered} answers in ${rep.habits.done} homework${rep.habits.done === 1 ? '' : 's'}.`,
        rep.direction ? h('div', { style: { marginTop: '4px', fontWeight: 600, color: rep.direction === 'up' ? 'var(--good)' : rep.direction === 'down' ? 'var(--bad)' : 'var(--muted)' } },
          { up: '↗ Improving lately', down: '↘ Lower lately, worth a review', steady: '→ Steady' }[rep.direction]) : null)),
    h('div', null, rep.skills.map((s) => {
      const p = s.pct == null ? null : Math.round(s.pct * 100);
      return h('div', { class: 'skill' }, h('span', null, s.icon),
        h('div', null, h('div', { class: 'nm' }, s.label), h('div', { class: 'bar' + (p == null ? '' : p < 50 ? ' bad' : p < 75 ? ' mid' : '') }, h('i', { style: { width: `${p ?? 0}%` } }))),
        h('span', { class: p == null ? 'muted small' : `pct ${band(s.pct)}` }, p == null ? '–' : `${p}%`));
    })),
    rep.trend.length >= 2 ? h('div', null, h('div', { class: 'small muted', style: { marginBottom: '6px' } }, 'Homework scores over time'), sparkBars(rep.trend)) : null,
    rep.needs.length ? h('div', null, h('div', { class: 'small', style: { fontWeight: 600, marginBottom: '6px' } }, '🎯 Practise next'),
      h('div', { class: 'chips' }, rep.needs.map((t) => h('a', { class: 'chip topic lo', href: `#/t/teach/${encodeURIComponent(t.unit.id)}/${st.id}`, title: `Teach ${t.unit.label}` }, `${t.name} · ${Math.round(t.pct * 100)}%`)))) : null,
    rep.strengths.length ? h('div', null, h('div', { class: 'small', style: { fontWeight: 600, marginBottom: '6px' } }, '💪 Strong at'),
      h('div', { class: 'chips' }, rep.strengths.map((t) => h('span', { class: 'chip topic hi' }, `${t.name} · ${Math.round(t.pct * 100)}%`)))) : null,
    h('div', { class: 'habits' },
      habit('📬', `${rep.habits.done}/${rep.habits.sent}`, 'homework done'),
      habit('⏱', rep.habits.avgTime != null ? fmtTime(rep.habits.avgTime) : '–', 'average time'),
      habit('↺', rep.habits.retryGain != null ? `+${Math.max(0, Math.round(rep.habits.retryGain))}%` : '–', 'fixed in try-again')),
    h('details', { class: 'fold' }, h('summary', { class: 'small' }, `All topics (${rep.topics.length})`),
      h('table', { class: 'tbl', style: { marginTop: '8px' } }, h('tbody', null, [...rep.topics].reverse().map((t) => h('tr', null, h('td', null, t.name), h('td', { class: 'muted small' }, `${t.n} answers`), h('td', null, h('span', { class: `pct ${band(t.pct)}` }, `${Math.round(t.pct * 100)}%`))))))));
}
const habit = (ic, v, l) => h('div', { class: 'habit' }, h('span', null, ic), h('b', null, v), h('small', null, l));

function sparkBars(trend) {
  const W = 300, H = 70, gap = 4, bw = Math.max(6, (W - gap * (trend.length - 1)) / trend.length);
  const color = (p) => (p >= 0.75 ? 'var(--good)' : p >= 0.5 ? 'var(--warn)' : 'var(--bad)');
  const bars = trend.map((t, i) => `<rect x="${i * (bw + gap)}" y="${H - Math.max(3, t.pct * H)}" width="${bw}" height="${Math.max(3, t.pct * H)}" rx="3" fill="${color(t.pct)}"><title>${fmtDate(t.at)} · ${Math.round(t.pct * 100)}% · ${String(t.title).replace(/[<&]/g, '')}</title></rect>`).join('');
  return h('div', { class: 'spark', html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Homework scores over time">${bars}</svg>` });
}

// ---------------------------------------------------------------- parent report
export function parentText(st, rep, lang) {
  const first = st.name.split(' ')[0];
  const date = new Date().toLocaleDateString(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const pct = (p) => `${Math.round(p * 100)}%`;
  const skills = rep.skills.filter((s) => s.pct != null);
  const top = rep.strengths.map((t) => t.name), weak = rep.needs.map((t) => t.name);
  if (lang === 'ar') {
    return [
      `📋 تقرير مستوى ${first} في اللغة الإنجليزية (${st.level || ''}) – ${date}`,
      rep.level ? `المستوى العام: ${rep.level[2]} (${pct(rep.overall)})` : '',
      skills.length ? `المهارات: ${skills.map((s) => `${SKILL_AR[s.k]} ${pct(s.pct)}`).join('، ')}` : '',
      top.length ? `نقاط القوة: ${top.join('، ')}` : '',
      weak.length ? `نعمل على تحسين: ${weak.join('، ')}` : '',
      outcomesLine(rep.outcomes, 'ar'),
      `الواجبات: أنجز ${rep.habits.done} من ${rep.habits.sent}`,
      rep.direction === 'up' ? 'الأداء يتحسّن في الفترة الأخيرة 👏' : '',
      weak.length ? `في الدروس القادمة سنركّز على: ${weak[0]}.` : 'سنواصل التقدّم إلى الوحدة التالية.',
      `أحسنت يا ${first}! ⭐`,
    ].filter(Boolean).join('\n');
  }
  return [
    `📋 English progress report: ${st.name} (${st.level || ''}) · ${date}`,
    rep.level ? `Overall level: ${rep.level[1]} (${pct(rep.overall)})` : '',
    skills.length ? `Skills: ${skills.map((s) => `${s.label} ${pct(s.pct)}`).join(', ')}` : '',
    top.length ? `Strong at: ${top.join(', ')}` : '',
    weak.length ? `Working on: ${weak.join(', ')}` : '',
    outcomesLine(rep.outcomes, 'en'),
    `Homework: ${rep.habits.done} of ${rep.habits.sent} done`,
    rep.direction === 'up' ? 'Scores are improving lately 👏' : '',
    weak.length ? `Next lessons: we will focus on ${weak[0]}.` : 'Next lessons: we will move on to the next unit.',
    `Well done, ${first}! ⭐`,
  ].filter(Boolean).join('\n');
}

export function parentModal(st, rep) {
  let lang = 'en';
  const box = h('div', { class: 'msg-preview', style: { maxHeight: '320px' } });
  const paint = () => { box.textContent = parentText(st, rep, lang); box.dir = lang === 'ar' ? 'rtl' : 'ltr'; tabs.forEach((t) => t.classList.toggle('on', t.dataset.l === lang)); };
  const tabs = [['en', 'English'], ['ar', 'العربية']].map(([l, label]) => h('button', { class: 'tab', 'data-l': l, onclick: () => { lang = l; paint(); } }, label));
  const close = () => m.remove();
  const m = h('div', { class: 'modal', onclick: (e) => { if (e.target === m) close(); } },
    h('div', { class: 'modal-card stack' },
      h('div', { class: 'row between' }, h('h2', { style: { margin: 0 } }, '📄 Parent report'), h('button', { class: 'btn icon ghost', onclick: close, 'aria-label': 'Close' }, '✕')),
      h('p', { class: 'muted small', style: { margin: 0 } }, 'A short summary you can paste into the Preply chat for the student’s parents.'),
      h('div', { class: 'tabs' }, tabs), box,
      h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => { close(); location.hash = `#/t/s/${st.id}/print`; } }, '🖨 Printable page'),
        h('button', { class: 'btn primary', onclick: async () => { try { await navigator.clipboard.writeText(box.textContent); toast('Copied. Paste it in the chat', 'good'); } catch { toast('Select the text and copy it', 'bad'); } } }, '📋 Copy'))));
  document.body.append(m);
  paint();
}

/** Clean printable page (#/t/s/<id>/print). */
export function printView(root, st, rep) {
  root.replaceChildren(h('div', { class: 'page narrow print-report' },
    h('div', { class: 'row between no-print' }, h('a', { href: `#/t/s/${st.id}` }, '← Back'), h('button', { class: 'btn primary', onclick: () => print() }, '🖨 Print / Save as PDF')),
    h('div', { class: 'card stack', style: { marginTop: '14px' } },
      h('div', { class: 'row', style: { gap: '16px' } }, h('span', { class: 'avatar xl', style: { margin: 0, width: '72px', height: '72px', fontSize: '2.2rem' } }, st.emoji),
        h('div', null, h('p', { class: 'eyebrow' }, 'English progress report'), h('h1', { style: { margin: 0 } }, st.name), h('p', { class: 'muted', style: { margin: 0 } }, `${st.level || ''} · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`))),
      reportCard(st, rep, () => {}),
      h('div', { class: 'grid two' },
        h('div', { class: 'msg-preview', style: { maxHeight: 'none' } }, parentText(st, rep, 'en')),
        h('div', { class: 'msg-preview', dir: 'rtl', style: { maxHeight: 'none' } }, parentText(st, rep, 'ar')))),
    rep.outcomes ? h('div', { style: { marginTop: '14px' } }, outcomesCard(st, rep.outcomes, { readOnly: true })) : null));
}
