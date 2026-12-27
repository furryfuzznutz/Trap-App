/* The GOAT debate. One rule: everything is worth points, add them up. */
const GOAT_RULES = [
  // key, what it is, one item, many items, points, choices
  ['title', 'Championship', 'title', 'titles', 100, [0, 50, 100, 150, 200, 300]],
  ['second', 'Runner-up', 'runner-up', 'runner-ups', 50, [0, 25, 50, 75, 100]],
  ['third', 'Third place', 'third place', 'third places', 25, [0, 10, 25, 50]],
  ['playoffs', 'Making the playoffs', 'playoff trip', 'playoff trips', 20, [0, 10, 20, 40, 60]],
  ['scoring', 'Most points in a regular season', 'scoring title', 'scoring titles', 40, [0, 20, 40, 75, 100]],
  ['wins', 'Regular season win', 'win', 'wins', 3, [0, 1, 2, 3, 5, 10]],
  ['lasts', 'Finishing last', 'last place', 'last places', -30, [0, -15, -30, -60, -100]]
];
const goatCounts = ids.map(m => {
  const c = career(m), count = f => years.filter(y => f(season(y))).length;
  return {m, title: c.titles, second: c.seconds, third: count(s => s.third === m), playoffs: c.playoffs,
    scoring: years.filter(y => maxBy(table[y], r => r.pf).m === m).length, wins: c.w, lasts: c.lasts, c};
});
// Ties go to more titles, then more wins.
const goatRank = points => goatCounts.map(r => ({...r, total: sum(GOAT_RULES.map(([k]) => r[k] * points[k]))}))
  .sort((a, b) => b.total - a.total || b.title - a.title || b.wins - a.wins)
  .map((r, i) => ({...r, place: i + 1}));
const official = Object.fromEntries(GOAT_RULES.map(r => [r[0], r[4]]));
const goats = goatRank(official);

const pts = v => (v < 0 ? '−' : '') + num(Math.abs(v), 0);
const goatLines = (r, points) => GOAT_RULES.filter(([k]) => r[k] && points[k]).map(([k, , one, many]) =>
  `<tr><td class="l">${r[k]} ${r[k] === 1 ? one : many}</td><td>× ${pts(points[k])}</td><td><b>${pts(r[k] * points[k])}</b></td></tr>`).join('');
const goatSum = (r, points) => `<div class="scroll"><table class="math"><tbody>${goatLines(r, points)}<tr class="total"><td class="l">Total</td><td></td><td><b>${pts(r.total)}</b></td></tr></tbody></table></div>`;

function goatBoard(rows, points) {
  const most = Math.max(...rows.map(r => r.total), 1);
  return `<ol class="index">${rows.map(r => `<li><span class="rank">${r.place}</span>${face(r.m, 'lg')}<div><b><a href="#manager-${r.m}">${esc(name(r.m))}</a></b>
    <div class="meter"><i style="width:${Math.max(r.total, 0) / most * 100}%"></i></div>
    <details data-keep="${r.m}" ${state.open?.has(String(r.m)) ? 'open' : ''}><summary>Show the math</summary>${goatSum(r, points)}</details></div><strong>${pts(r.total)}</strong></li>`).join('')}</ol>`;
}
// Keep opened breakdowns open when the page redraws.
document.addEventListener('toggle', e => {
  const k = e.target.dataset?.keep;
  if (k === undefined) return;
  state.open ||= new Set();
  e.target.open ? state.open.add(k) : state.open.delete(k);
}, true);

function secondOpinions() {
  const winner = v => { const hi = Math.max(...goatCounts.map(v)); return [goatCounts.filter(r => v(r) === hi).map(r => r.m), hi]; };
  const ways = [
    ['Only rings count', r => r.title, v => `${v} ${v === 1 ? 'title' : 'titles'}`],
    ['Best record', r => r.c.pct, v => `${pct(v)} of games won`],
    ['Highest scoring', r => r.c.ppg, v => `${num(v)} points a game`],
    ['Would beat anyone', r => r.c.expected / r.c.g, v => `${pct(v)} beat everyone rate`],
    ['Most playoff wins', r => r.c.po.w, v => `${v} playoff wins`],
    ['Best single season', r => rated.find(t => t.m === r.m).rating, v => `team rated ${num(v)}`]
  ];
  return `<div class="stories small">${ways.map(([label, v, say]) => {
    const [who, best] = winner(v);
    return `<article class="story"><p class="kick">${label}</p><h3>${who.map(m => `${face(m)}${esc(name(m))}`).join('<br>')}</h3><p>${say(best)}</p></article>`;
  }).join('')}</div>`;
}

views.goat = () => {
  state.goatTab ||= 'rank';
  const tabs = chips('goatTab', [['rank', 'The rankings'], ['table', 'Side by side'], ['mine', 'Change the rules']]);
  const rules = `<div class="scroll"><table class="math rules"><tbody>${GOAT_RULES.map(([, label, , , p]) =>
    `<tr><td class="l">${label}</td><td><b>${p > 0 ? '+' : ''}${pts(p)}</b></td></tr>`).join('')}</tbody></table></div>`;
  const unfinished = D.seasons.filter(s => s.champion === null).map(s => s.year);
  const pending = unfinished.length ? ` ${unfinished.join(', ')} playoffs are not finished, so no title, runner-up or third place points for that season yet.` : '';

  if (state.goatTab === 'table') {
    const cols = [mcol('Manager', r => r.m), {h: 'Total', v: r => r.total, f: r => `<b>${pts(r.total)}</b>`},
      ...GOAT_RULES.map(([k, , , many, p]) => ({h: `${many[0].toUpperCase() + many.slice(1)}<br>${pts(p)} each`, v: r => r[k]}))];
    return tabs + panel('Side by side', 'How many of each thing every manager has. Multiply by the points at the top of the column, then add across. Tap a column to sort.', grid('goattable', cols, goats, {sort: 1}));
  }

  if (state.goatTab === 'mine') {
    const picksG = `<div class="filters">${GOAT_RULES.map(([k, label, , , p, options]) => sel('g_' + k, label, options.map(v => [v, (v > 0 ? '+' : '') + pts(v)]), p)).join('')}</div>`;
    const points = Object.fromEntries(GOAT_RULES.map(([k]) => [k, Number(state['g_' + k])]));
    const rows = goatRank(points), changed = GOAT_RULES.some(([k]) => points[k] !== official[k]);
    const verdict = rows[0].total === rows[1].total && rows[0].total === 0 ? 'Turn something on to crown a GOAT.'
      : `Under your rules the GOAT is <b>${esc(name(rows[0].m))}</b>${rows[0].m === goats[0].m ? ', same as the official formula.' : '.'}`;
    const reset = changed ? '<p><button class="btn" id="goat-reset">Back to official points</button></p>' : '';
    return tabs + panel('Think the points are wrong?', 'Change what anything is worth and the ranking updates. The official ranking stays as it is.', picksG + `<p>${verdict}</p>` + reset + goatBoard(rows, points));
  }

  const [a, b] = goats, gap = a.total - b.total;
  const lead = `<section class="lead">${face(a.m, 'lg')}<div><p class="kick">The GOAT of the Trap League</p><h3>${esc(name(a.m))}</h3>
    <p><b>${pts(a.total)} points.</b> ${gap ? `${pts(gap)} ahead of ${esc(name(b.m))}.` : `Level on points with ${esc(name(b.m))}, ahead on tiebreak.`}</p></div></section>`;
  return tabs + lead
    + panel('How the points work', 'Every manager gets points for what they have done since ' + years[0] + '. Add them up. Most points is the GOAT. Ties go to more titles, then more wins.' + pending, rules)
    + panel('The GOAT rankings', 'Tap “Show the math” under any name to check it.', goatBoard(goats, official))
    + panel('Second opinions', 'Who would win if you judged it just one way. These do not count toward the points.', secondOpinions());
};
document.addEventListener('click', e => {
  if (e.target.id !== 'goat-reset') return;
  GOAT_RULES.forEach(([k]) => delete state['g_' + k]);
  render(false);
});

NAV.splice(1, 0, ['GOAT', [['goat', 'GOAT']]]);
const newsBeforeGoat = headlines;
headlines = () => {
  const out = newsBeforeGoat();
  out.splice(1, 0, story('The GOAT debate', `${esc(name(goats[0].m))} is the GOAT`, `${pts(goats[0].total)} points, with ${esc(name(goats[1].m))} next on ${pts(goats[1].total)}. Check the math yourself.`, '#goat', 'See the rankings'));
  return out;
};
factPool.push(...goats.slice(0, 3).map(r => `On the GOAT scoreboard, <a href="#goat">number ${r.place} is ${esc(name(r.m))}</a> with ${pts(r.total)} points.`));
