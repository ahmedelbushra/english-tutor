// Grammar rules sheet: #/rules/<unitId>/<g1,g2,...>  (student-friendly, printable / save as PDF)
import { h } from '../util.js';
import { loadUnit } from '../content.js';
import { speak } from '../tts.js';

/** One block of rules (a tense): use, form, clue words, examples, tips, or a comparison table. */
export function ruleBlock(n) {
  const say = (t) => h('button', { class: 'say', type: 'button', 'aria-label': 'Listen', onclick: () => speak(t) }, '🔊');
  return h('section', { class: 'rule-block', style: { '--rc': n.color || 'var(--brand)' } },
    h('h2', null, h('span', { class: 'rule-em' }, n.emoji || '📘'), n.title),
    n.table ? h('div', { class: 'rule-table-wrap' }, h('table', { class: 'rule-table' }, n.table.map((row, i) => h('tr', null, row.map((c, j) =>
      h(i === 0 || j === 0 ? 'th' : 'td', null, ...String(c).split('\n').flatMap((line, k) => (k ? [h('br'), h('span', { class: 'muted small' }, line)] : [line])))))))) : null,
    n.use ? h('div', { class: 'rule-part' }, h('h3', null, 'When do we use it?'), h('ul', null, n.use.map((u) => h('li', null, u)))) : null,
    n.form ? h('div', { class: 'rule-part' }, h('h3', null, 'How do we make it?'),
      h('div', { class: 'rule-form' }, n.form.map(([k, v]) => h('div', null, h('b', null, k), h('span', null, v))))) : null,
    n.words ? h('div', { class: 'rule-part' }, h('h3', null, 'Clue words'), h('div', { class: 'rule-words' }, n.words.map((w) => h('span', null, w)))) : null,
    n.examples ? h('div', { class: 'rule-part' }, h('h3', null, 'Examples'), h('div', { class: 'ex-list' }, n.examples.map((e) => h('div', null, say(e), h('span', null, e))))) : null,
    n.tips ? h('div', { class: 'rule-part rule-tips' }, h('h3', null, '⚠️ Watch out'), h('ul', null, n.tips.map((t) => h('li', null, t)))) : null);
}

/** The rule blocks of a grammar point (falls back to its one-line rule). */
export function ruleBlocks(g) {
  return (g.notes?.length ? g.notes : [{ title: g.title, emoji: '📘', use: [g.rule], form: g.form ? g.form.split(' | ').map((f) => ['✏️', f]) : null, examples: g.examples }]).map(ruleBlock);
}

export async function rulesView(root, unitId, gids, who) {
  root.replaceChildren(h('div', { class: 'empty' }, 'Loading…'));
  const u = await loadUnit(unitId);
  const want = (gids || '').split(',').filter(Boolean);
  const points = want.length ? want.map((id) => u.grammar.find((g) => g.id === id)).filter(Boolean) : u.grammar;
  document.documentElement.style.setProperty('--unit', u.color);
  document.title = `Grammar rules · ${points.map((g) => g.title).join(', ')}`;
  root.replaceChildren(h('div', { class: 'page narrow rules-sheet' },
    h('div', { class: 'row between no-print', style: { marginBottom: '10px' } }, h('span', { class: 'muted small' }, u.course.title + ' · ' + u.label),
      h('button', { class: 'btn primary', onclick: () => print() }, '🖨 Print / Save as PDF')),
    h('div', { class: 'card stack' },
      h('p', { class: 'eyebrow' }, 'Grammar rules'),
      h('h1', { style: { margin: 0 } }, points.map((g) => g.title).join(' · ')),
      who ? h('p', { class: 'lead', style: { margin: 0 } }, `For ${who}`) : null,
      h('p', { class: 'muted', style: { margin: 0 } }, 'Read the rules and the examples (tap 🔊 to listen). Then do your homework!')),
    points.map((g) => h('div', { class: 'stack', style: { marginTop: '16px' } }, ruleBlocks(g)))));
}
