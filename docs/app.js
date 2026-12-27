const D = window.DATA;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list = v => v == null ? [] : v;
const num = (v, d = 1) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const pct = v => isNaN(v) ? '–' : (v * 100).toFixed(1) + '%';
const sum = a => a.reduce((s, v) => s + v, 0);
const name = m => D.managers[m].name;
const pname = p => D.players[p][0], ppos = p => D.players[p][1];
const years = D.seasons.map(s => s.year);
const season = y => D.seasons.find(s => s.year === y);
const ids = D.managers.map((_, i) => i).sort((a, b) => name(a).localeCompare(name(b)));
const face = (m, size = '') => D.managers[m].img ? `<img class="face ${size}" src="${D.managers[m].img}" alt="">` : `<span class="face ${size}" aria-hidden="true">${esc(name(m)[0].toUpperCase())}</span>`;
const TYPES =['Regular season', 'Playoffs', 'Placement game', 'Consolation'];

/* ---------- derived data ---------- */
const games = D.games.map(g => ({y: g[0], w: g[1], type: g[2], a: g[3], ap: g[4], b: g[5], bp: g[6]}));
// Each game seen from both sides.
const sides = games.flatMap(g => [
  {g, y: g.y, w: g.w, type: g.type, m: g.a, pf: g.ap, o: g.b, pa: g.bp},
  {g, y: g.y, w: g.w, type: g.type, m: g.b, pf: g.bp, o: g.a, pa: g.ap}]);
const lineup = (y, w, m) => list(D.lineups[`${y}-${w}-${m}`]);

const FLEX = ['RB', 'WR', 'TE'];
function optimal(y, w, m) {
  const slots = season(y).slots, pool = lineup(y, w, m).slice().sort((a, b) => b[1] - a[1]), used = new Set();
  let total = 0;
  const take = ok => { const e = pool.find(x => !used.has(x) && ok(ppos(x[0]))); if (e) { used.add(e); total += e[1]; } };
  slots.filter(s => !s.includes('FLEX')).forEach(s => take(p => p === s));
  slots.filter(s => s.includes('FLEX')).forEach(s => take(p => FLEX.includes(p) || (s === 'SUPER_FLEX' && p === 'QB')));
  return total;
}
sides.forEach(s => { s.best = Math.max(optimal(s.y, s.w, s.m), s.pf); });

// All-play: each regular-season score against every other score that week.
const weekScores = {};
sides.filter(s => s.type === 0).forEach(s => (weekScores[s.y + '-' + s.w] ||= []).push(s.pf));
sides.filter(s => s.type === 0).forEach(s => {
  const others = weekScores[s.y + '-' + s.w];
  s.expected = (others.filter(v => v < s.pf).length + (others.filter(v => v === s.pf).length - 1) / 2) / (others.length - 1);
});

const result = s => s.pf > s.pa ? 1 : s.pf < s.pa ? 0 : .5;
function record(rows) {
  const w = rows.filter(s => s.pf > s.pa).length, l = rows.filter(s => s.pf < s.pa).length, t = rows.length - w - l;
  return {w, l, t, g: rows.length, pct: (w + t / 2) / rows.length, pf: sum(rows.map(s => s.pf)), pa: sum(rows.map(s => s.pa)), text: `${w}-${l}${t ? '-' + t : ''}`};
}
function standings(y) {
  return season(y).members.map(m => ({m, ...record(sides.filter(s => s.y === y && s.m === m && s.type === 0))}))
    .sort((a, b) => b.pct - a.pct || b.pf - a.pf).map((r, i) => ({...r, rank: i + 1}));
}
const table = Object.fromEntries(years.map(y => [y, standings(y)]));
const lastPlace = y => season(y).complete || season(y).lastWeek >= season(y).playoffStart ? table[y].at(-1).m : null;

function career(m, yrs = years) {
  const rows = sides.filter(s => s.m === m && yrs.includes(s.y)), reg = rows.filter(s => s.type === 0), po = rows.filter(s => s.type === 1);
  const r = record(reg), expected = sum(reg.map(s => s.expected));
  const count = f => yrs.filter(y => f(season(y))).length;
  return {m, ...r, ppg: r.pf / r.g, po: record(po), expected, luck: r.w + r.t / 2 - expected,
    titles: count(s => s.champion === m), seconds: count(s => s.runnerUp === m),
    playoffs: count(s => s.playoffTeams.includes(m)), lasts: yrs.filter(y => lastPlace(y) === m).length,
    eff: sum(reg.map(s => s.pf)) / sum(reg.map(s => s.best))};
}

/* ---------- UI helpers ---------- */
// Sortable table with optional "show more". cols: {h, v: sort value, f: cell html, l: left align, c: css class}
const tables = {};
function grid(key, cols, rows, opts = {}) {
  // A table whose columns changed starts over with its default sort.
  if (tables[key] && tables[key].cols.length !== cols.length) delete tables[key];
  const t = tables[key] ||= {sort: opts.sort ?? null, dir: opts.dir ?? -1, limit: opts.limit || 1e9};
  Object.assign(t, {cols, rows, opts});
  return `<div class="scroll" id="t-${key}">${inner(key)}</div>`;
}
function inner(key) {
  const t = tables[key];
  let rows = t.rows;
  if (t.sort !== null && t.cols[t.sort]) {
    const v = t.cols[t.sort].v;
    rows = rows.slice().sort((a, b) => { const x = v(a), y = v(b); return t.dir * (typeof x === 'string' ? x.localeCompare(y) : x - y); });
  }
  if (!rows.length) return '<p class="note">Nothing matches these filters. Try a different season or manager.</p>';
  const cls = c => [c.l ? 'l' : '', c.c || ''].join(' ');
  return `<table><thead><tr>${t.cols.map((c, i) => `<th class="${cls(c)}">${c.v ? `<button data-sort="${key}:${i}">${c.h}${t.sort === i ? (t.dir < 0 ? ' ▼' : ' ▲') : ''}</button>` : c.h}</th>`).join('')}</tr></thead>
  <tbody>${rows.slice(0, t.limit).map((r, n) => `<tr>${t.cols.map(c => `<td class="${cls(c)}">${c.f ? c.f(r, n) : c.v(r)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  ${rows.length > t.limit ? `<p><button class="btn" data-more="${key}">Show more (${rows.length - t.limit} left)</button></p>` : ''}`;
}
const mcol = (h, get) => ({h, l: 1, v: r => name(get(r)), f: r => `${face(get(r))}<a href="#manager-${get(r)}">${esc(name(get(r)))}</a>`});
const chips = (key, options) => `<div class="chips">${options.map(([v, t]) => `<button data-chip="${key}:${v}" aria-pressed="${String(state[key]) === String(v)}">${t}</button>`).join('')}</div>`;
const panel = (title, note, body) => `<section><h2>${title}</h2>${note ? `<p class="note">${note}</p>` : ''}${body}</section>`;

const state = {};
const sel = (key, label, options, fallback) => {
  if (state[key] === undefined) state[key] = fallback ?? options[0][0];
  return `<label>${label}<select id="f-${key}" data-f="${key}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(state[key]) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
};
const search = (key, label) => `<label>${label}<input id="f-${key}" data-f="${key}" type="search" value="${esc(state[key] || '')}"></label>`;
const yearOpts = () => [['all', 'All seasons'], ...years.slice().reverse().map(y => [y, y])];
const mgrOpts = (any = 'Anyone') => [['all', any], ...ids.map(m => [m, name(m)])];
const is = (key, v) => state[key] === undefined || state[key] === 'all' || String(state[key]) === String(v);
const gameButton = (s, text) => `<button class="link" data-game="${games.indexOf(s.g)}">${text}</button>`;
const bar = (label, v, max, text) => `<div class="bar"><span>${label}</span><div class="track"><i class="${v >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(v) / max * 50}%"></i></div><span>${text}</span></div>`;

/* ---------- views ---------- */
const views = {};

views.league = () => {
  const champs = D.seasons.slice().reverse().filter(s => s.champion !== null).map(s => `<div class="champ"><span class="yr">${s.year}</span>${face(s.champion, 'lg')}<b>${esc(name(s.champion))}</b><small>beat ${esc(name(s.runnerUp))}</small></div>`).join('');
  const all = ids.map(m => career(m));
  const all_ = grid('alltime', [
    {...mcol('Manager', r => r.m), core: 1},
    {h: 'Titles', core: 1, v: r => r.titles, f: r => r.titles ? `<span class="gold">${r.titles}</span>` : 0},
    {h: 'Runner-up', v: r => r.seconds}, {h: 'Playoffs', core: 1, v: r => r.playoffs},
    {h: 'Record', core: 1, v: r => r.pct, f: r => r.text}, {h: 'Win %', core: 1, v: r => r.pct, f: r => pct(r.pct)},
    {h: 'Playoff record', v: r => r.po.w, f: r => r.po.text},
    {h: 'Points', v: r => r.pf, f: r => num(r.pf, 0)}, {h: 'Per game', core: 1, v: r => r.ppg, f: r => num(r.ppg)},
    {h: 'Against', v: r => r.pa, f: r => num(r.pa, 0)},
    {h: 'Luck (wins)', core: 1, v: r => r.luck, f: r => (r.luck > 0 ? '+' : '') + num(r.luck)},
    {h: 'Lineup efficiency', v: r => r.eff, f: r => pct(r.eff)},
    {h: 'Last places', v: r => r.lasts}].filter(c => state.lg === 'full' || c.core), all, {sort: state.lg === 'full' ? 5 : 4});
  const finish = `<div class="scroll"><table><thead><tr><th class="l">Manager</th>${years.map(y => `<th>${y}</th>`).join('')}<th>Average</th></tr></thead><tbody>${ids.map(m => {
    const ranks = years.map(y => table[y].find(r => r.m === m));
    const have = ranks.filter(Boolean);
    return {m, ranks, avg: sum(have.map(r => r.rank)) / have.length};
  }).sort((a, b) => a.avg - b.avg).map(r => `<tr><td class="l"><a href="#manager-${r.m}">${esc(name(r.m))}</a></td>${r.ranks.map((x, i) => {
    if (!x) return '<td class="c">–</td>';
    const n = table[years[i]].length, strength = Math.round((n - x.rank) / (n - 1) * 55);
    return `<td class="c" style="background:color-mix(in srgb,var(--accent) ${strength}%,transparent)" title="${esc(name(r.m))} ${years[i]}: ${x.text}, ${num(x.pf, 0)} points">${x.rank}${season(years[i]).champion === r.m ? ' <span aria-label="champion">🏆</span>' : ''}</td>`;
  }).join('')}<td>${num(r.avg)}</td></tr>`).join('')}</tbody></table></div>`;
  return panel('Champions', '', `<div class="champs">${champs}</div>`)
    + panel('All-time table', 'Records and points are regular season only. Luck is actual wins minus the wins expected if you had played everyone every week. Lineup efficiency is points started out of the most you could have started. Tap a column to sort.', `<p><button class="btn" data-chip="lg:${state.lg === 'full' ? '' : 'full'}">${state.lg === 'full' ? 'Show fewer stats' : 'Show all stats'}</button></p>` + all_)
    + panel('Regular season finish by year', 'Darker is higher. The trophy marks who won the playoffs.', finish);
};

views.manager = arg => {
  if (arg !== undefined) state.who = arg;
  if (state.who === undefined) state.who = ids[0];
  const m = Number(state.who), c = career(m), mine = sides.filter(s => s.m === m);
  const rivals = ids.filter(o => o !== m).map(o => ({o, ...record(mine.filter(s => s.o === o && s.type < 3))})).filter(r => r.g);
  const best = rivals.slice().sort((a, b) => b.pct - a.pct), hi = mine.slice().sort((a, b) => b.pf - a.pf)[0];
  const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const totals = {};
  mine.forEach(s => lineup(s.y, s.w, m).forEach(([p, pts, slot]) => {
    if (slot < 0) return;
    const t = totals[p] ||= {p, pts: 0, starts: 0, yrs: new Set()};
    t.pts += pts; t.starts++; t.yrs.add(s.y);
  }));
  const rows = years.map(y => ({y, r: table[y].find(r => r.m === m)})).filter(x => x.r).map(({y, r}) => {
    const lg = table[y], avg = sum(lg.map(x => x.pf)) / sum(lg.map(x => x.g)), s = season(y);
    return {y, ...r, diff: r.pf / r.g - avg, team: D.managers[m].teams[y] || '',
      end: s.champion === m ? 'Champion' : s.runnerUp === m ? 'Runner-up' : s.third === m ? 'Third' : s.playoffTeams.includes(m) ? (s.complete ? 'Playoffs' : 'In playoffs') : 'Missed playoffs'};
  });
  const max = Math.max(...rows.map(r => Math.abs(r.diff)), 1);
  return `<section><div class="who-head">${face(m, 'lg')}<h2>${esc(name(m))}</h2></div><div class="stats">${stat(c.titles, 'Titles')}${stat(c.text, 'Regular season')}${stat(c.po.text, 'Playoffs')}${stat(num(c.ppg), 'Points per game')}${stat(num(hi.pf, 2), `Best week (${hi.y}, week ${hi.w})`)}</div>
    <p class="note">Best matchup: ${esc(name(best[0].o))} (${best[0].text}). Toughest: ${esc(name(best.at(-1).o))} (${best.at(-1).text}).</p></section>`
    + panel('Season by season', '', grid('mseasons', [
      {h: 'Season', v: r => r.y}, {h: 'Team name', l: 1, v: r => r.team, f: r => esc(r.team || '–')},
      {h: 'Record', core: 1, v: r => r.pct, f: r => r.text}, {h: 'Finish', v: r => r.rank}, {h: 'Points', v: r => r.pf, f: r => num(r.pf, 0)},
      {h: 'Ended', l: 1, v: r => r.end}], rows))
    + `<div class="two">${panel('Scoring against league average', 'Points per game above or below that season’s average.', rows.map(r => bar(r.y, r.diff, max, (r.diff > 0 ? '+' : '') + num(r.diff))).join(''))}
    ${panel('Most points from', 'Players in this manager’s starting lineups, all seasons.', grid('mplayers', [
      {h: 'Player', l: 1, v: r => pname(r.p), f: r => `<a href="#player-${r.p}">${esc(pname(r.p))}</a>`}, {h: 'Pos', v: r => ppos(r.p)},
      {h: 'Starts', v: r => r.starts}, {h: 'Seasons', v: r => r.yrs.size}, {h: 'Points', v: r => r.pts, f: r => num(r.pts)}],
      Object.values(totals), {sort: 4, limit: 10}))}</div>`;
};

views.rivalries = () => {
  const po = sides.filter(s => s.type < 3);
  const matrix = `<div class="scroll"><table><thead><tr><th class="l">Manager</th>${ids.map(o => `<th title="${esc(name(o))}">${esc(name(o).slice(0, 5))}</th>`).join('')}</tr></thead><tbody>${ids.map(m => `<tr><td class="l">${esc(name(m))}</td>${ids.map(o => {
    if (m === o) return '<td class="c">·</td>';
    const r = record(po.filter(s => s.m === m && s.o === o));
    if (!r.g) return '<td class="c">–</td>';
    const k = Math.round(Math.min(Math.abs(r.pct - .5) * 2, 1) * 55);
    return `<td class="c"><button class="cell" data-pair="${m},${o}" style="background:color-mix(in srgb,var(${r.pct >= .5 ? '--accent' : '--warm'}) ${k}%,var(--mid))" title="${esc(name(m))} vs ${esc(name(o))}: ${r.text}">${r.text}</button></td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const pickers = `<div class="filters">${sel('ha', 'Manager', ids.map(m => [m, name(m)]), ids[0])}${sel('hb', 'Opponent', ids.map(m => [m, name(m)]), ids[1])}</div>`;
  const a = Number(state.ha), b = Number(state.hb), met = po.filter(s => s.m === a && s.o === b).sort((x, y) => y.y - x.y || y.w - x.w);
  let detail = '<p class="note">Choose two different managers who have played each other.</p>';
  if (met.length) {
    const r = record(met);
    detail = `<div class="stats"><div><b>${r.text}</b><span>${esc(name(a))} against ${esc(name(b))}</span></div><div><b>${num(r.pf / r.g)} – ${num(r.pa / r.g)}</b><span>Average score</span></div><div><b>${met.filter(s => s.type === 1).length}</b><span>Playoff meetings</span></div></div>`
      + grid('h2h', [{h: 'Season', v: s => s.y}, {h: 'Week', v: s => s.w}, {h: 'Game', l: 1, v: s => TYPES[s.type]},
        {h: esc(name(a)), v: s => s.pf, f: s => num(s.pf, 2)}, {h: esc(name(b)), v: s => s.pa, f: s => num(s.pa, 2)},
        {h: 'Winner', l: 1, v: s => s.pf > s.pa ? name(a) : name(b), f: s => esc(s.pf === s.pa ? 'Tie' : name(s.pf > s.pa ? a : b))},
        {h: '', f: s => gameButton(s, 'Box score')}], met);
  }
  return panel('Head to head', 'Regular season, playoff and placement games.', pickers + detail)
    + panel('Every rivalry', 'Read across: the row manager’s record against the column manager. Blue is winning, red is losing. Tap a cell to see those games above.', matrix);
};

views.games = () => {
  const filters = `<div class="filters">${sel('gy', 'Season', yearOpts())}${sel('gm', 'Manager', mgrOpts())}${sel('go', 'Opponent', mgrOpts())}${sel('gt', 'Type of game', [['all', 'All games'], ...TYPES.map((t, i) => [i, t])])}${sel('gr', 'Result', [['all', 'Any'], ['w', 'Manager won'], ['l', 'Manager lost']])}</div>`;
  const any = state.gm === 'all';
  const source = any ? games.map(g => sides.find(s => s.g === g && s.pf >= s.pa)) : sides.filter(s => is('gm', s.m));
  const rows = source.filter(s => is('gy', s.y) && (state.go === 'all' || (any ? [s.m, s.o].includes(+state.go) : s.o === +state.go)) && is('gt', s.type)
    && (state.gr === 'all' || any || (state.gr === 'w' ? s.pf > s.pa : s.pf < s.pa))).sort((a, b) => b.y - a.y || b.w - a.w);
  return panel('Every game', 'With no manager chosen, the winner is listed first. The result filter needs a manager.', filters + `<p class="note">${rows.length} games</p>` + grid('games', [
    {h: 'Season', v: s => s.y}, {h: 'Week', v: s => s.w}, mcol(any ? 'Winner' : 'Manager', s => s.m), {h: 'Score', v: s => s.pf, f: s => num(s.pf, 2)},
    {h: 'Opp. score', v: s => s.pa, f: s => num(s.pa, 2)}, mcol('Opponent', s => s.o), {h: 'Margin', v: s => s.pf - s.pa, f: s => num(s.pf - s.pa, 2)},
    {h: 'Game', l: 1, v: s => TYPES[s.type]}, {h: '', f: s => gameButton(s, 'Box score')}], rows, {limit: 50}));
};

views.records = () => {
  const filters = `<div class="filters">${sel('ry', 'Season', yearOpts())}${sel('rm', 'Manager', mgrOpts())}</div>`;
  const pool = sides.filter(s => is('ry', s.y) && s.type < 3), mine = pool.filter(s => is('rm', s.m));
  const top = (key, title, rows, label, val, fmt = v => num(v, 2), note = '') => panel(title, note, grid(key, [
    {h: '#', f: (r, n) => n + 1}, mcol('Manager', s => s.m), {h: label, f: s => fmt(val(s))},
    mcol('Opponent', s => s.o), {h: 'When', l: 1, f: s => gameButton(s, `${s.y} wk ${s.w}`)}], rows.slice(0, 10)));
  const by = (rows, f) => rows.slice().sort((a, b) => f(b) - f(a));
  const margin = s => s.pf - s.pa;
  const wins = mine.filter(s => margin(s) > 0), losses = mine.filter(s => margin(s) < 0);
  const streaks = [];
  ids.filter(m => is('rm', m)).forEach(m => {
    let run = null;
    pool.filter(s => s.m === m && s.type === 0).sort((a, b) => a.y - b.y || a.w - b.w).forEach(s => {
      const r = result(s);
      if (!run || run.r !== r) streaks.push(run = {m, r, n: 0, from: `${s.y} wk ${s.w}`});
      run.n++; run.to = `${s.y} wk ${s.w}`;
    });
  });
  const streak = (key, title, r) => panel(title, 'Regular season, carrying over between seasons.', grid(key, [mcol('Manager', s => s.m), {h: 'Games', v: s => s.n}, {h: 'From', l: 1, v: s => s.from}, {h: 'To', l: 1, v: s => s.to}],
    streaks.filter(s => s.r === r).sort((a, b) => b.n - a.n).slice(0, 8)));
  const perf = [];
  games.filter(g => is('ry', g.y) && g.type < 3).forEach(g => [g.a, g.b].filter(m => is('rm', m)).forEach(m =>
    lineup(g.y, g.w, m).forEach(([p, pts, slot]) => perf.push({y: g.y, w: g.w, m, p, pts, slot}))));
  const players = (key, title, rows) => panel(title, '', grid(key, [{h: 'Player', l: 1, f: r => `<a href="#player-${r.p}">${esc(pname(r.p))}</a>`}, {h: 'Points', f: r => num(r.pts, 2)}, mcol('Manager', r => r.m), {h: 'When', l: 1, f: r => `${r.y} wk ${r.w}`}], rows.sort((a, b) => b.pts - a.pts).slice(0, 10)));
  state.rc ||= 'scores';
  const groups = {
    scores: () => top('r1', 'Highest scores', by(mine, s => s.pf), 'Score', s => s.pf) + top('r2', 'Lowest scores', by(mine, s => -s.pf), 'Score', s => s.pf) + top('r5', 'Most points in a loss', by(losses, s => s.pf), 'Score', s => s.pf) + top('r6', 'Fewest points in a win', by(wins, s => -s.pf), 'Score', s => s.pf),
    margins: () => top('r3', 'Biggest blowouts', by(wins, margin), 'Margin', margin) + top('r4', 'Narrowest wins', by(wins, s => -margin(s)), 'Margin', margin) + streak('r9', 'Longest winning streaks', 1) + streak('r10', 'Longest losing streaks', 0),
    bench: () => top('r7', 'Most points left on the bench', by(mine, s => s.best - s.pf), 'Missed', s => s.best - s.pf) + top('r8', 'Lost with a winning lineup on the bench', by(losses.filter(s => s.best > s.pa), s => s.best - s.pf), 'Could have scored', s => s.best),
    players: () => players('r11', 'Best player weeks started', perf.filter(r => r.slot >= 0)) + players('r12', 'Best player weeks left on the bench', perf.filter(r => r.slot < 0))
  };
  return chips('rc', [['scores', 'Scores'], ['margins', 'Margins and streaks'], ['bench', 'Bench pain'], ['players', 'Players']]) + `<section><h2>Record book</h2><p class="note">Includes playoff and placement games. Consolation games do not count.</p>${filters}</section><div class="two">` + groups[state.rc]() + '</div>';
};

// Per player, per season, per manager totals.
const usage = {};
Object.entries(D.lineups).forEach(([key, entries]) => {
  const [y, , m] = key.split('-').map(Number);
  list(entries).forEach(([p, pts, slot]) => {
    const u = ((usage[p] ||= {})[y + '-' + m] ||= {y, m, weeks: 0, starts: 0, pts: 0, started: 0});
    u.weeks++; u.pts += pts;
    if (slot >= 0) { u.starts++; u.started += pts; }
  });
});
const moveText = mv => [...list(mv.adds).map(([p, m]) => `${esc(name(m))} added ${esc(pname(p))}`), ...list(mv.drops).map(([p, m]) => `${esc(name(m))} dropped ${esc(pname(p))}`)].join(', ');

views.player = arg => {
  if (arg !== undefined) { state.pid = Number(arg); state.pq = ''; }
  const q = (state.pq || '').toLowerCase().trim();
  const all = Object.keys(usage).map(Number).map(p => { const u = Object.values(usage[p]); return {p, pts: sum(u.map(x => x.started)), starts: sum(u.map(x => x.starts)), mgrs: new Set(u.map(x => x.m)).size}; });
  const found = all.filter(r => pname(r.p).toLowerCase().includes(q));
  let detail = '';
  if (state.pid !== undefined && usage[state.pid]) {
    const p = state.pid;
    detail = panel(`${esc(pname(p))} <span class="note">${esc(ppos(p))}</span>`, '', grid('pstint', [
      {h: 'Season', v: r => r.y}, mcol('Manager', r => r.m), {h: 'Weeks rostered', v: r => r.weeks}, {h: 'Starts', v: r => r.starts},
      {h: 'Points as starter', v: r => r.started, f: r => num(r.started)}, {h: 'All points while rostered', v: r => r.pts, f: r => num(r.pts)}],
      Object.values(usage[p]), {sort: 0})
      + '<h2>Drafted</h2>' + grid('pdraft', [{h: 'Season', v: r => r[0]}, mcol('Manager', r => r[3]), {h: 'Round', v: r => r[2]}, {h: 'Overall pick', v: r => r[1]}], D.drafts.filter(d => d[4] === p))
      + '<h2>Trades, adds and drops</h2>' + grid('pmoves', [{h: 'Season', v: r => r.y}, {h: 'Week', v: r => r.w}, {h: 'Type', l: 1, v: r => r.t.replace('_', ' ')}, {h: 'What happened', l: 1, c: 'wrapcell', f: moveText}],
        D.moves.filter(mv => [...list(mv.adds), ...list(mv.drops)].some(x => x[0] === p)).sort((a, b) => b.time - a.time), {limit: 15}));
  }
  return panel('Find a player', 'Every player who has been on a roster in this league. Choose a name to see who had them and when.', `<div class="filters">${search('pq', 'Player name')}</div>` + grid('players', [
    {h: 'Player', l: 1, v: r => pname(r.p), f: r => `<a href="#player-${r.p}">${esc(pname(r.p))}</a>`}, {h: 'Pos', v: r => ppos(r.p)},
    {h: 'Points as starter', v: r => r.pts, f: r => num(r.pts)}, {h: 'Starts', v: r => r.starts}, {h: 'Managers', v: r => r.mgrs}], found, {sort: 2, limit: q ? 25 : 10})) + detail;
};

const picks = D.drafts.map(([y, no, round, m, p]) => {
  const u = Object.values(usage[p] || {}).filter(x => x.y === y);
  return {y, no, round, m, p, pts: sum(u.map(x => x.pts))};
});
years.forEach(y => {
  const seen = {};
  picks.filter(x => x.y === y).sort((a, b) => b.pts - a.pts).forEach(x => x.posRank = seen[ppos(x.p)] = (seen[ppos(x.p)] || 0) + 1);
});

views.drafts = () => {
  const rounds = Math.max(...picks.map(p => p.round));
  const filters = `<div class="filters">${sel('dy', 'Season', yearOpts(), years.at(-1))}${sel('dm', 'Manager', mgrOpts())}${sel('dr', 'Round', [['all', 'All rounds'], ...Array.from({length: rounds}, (_, i) => [i + 1, 'Round ' + (i + 1)])])}${search('dq', 'Player name')}</div>`;
  const q = (state.dq || '').toLowerCase();
  const rows = picks.filter(p => is('dy', p.y) && is('dm', p.m) && is('dr', p.round) && pname(p.p).toLowerCase().includes(q)).sort((a, b) => b.y - a.y || a.no - b.no);
  const cols = [{h: 'Season', v: r => r.y}, {h: 'Pick', v: r => r.no}, {h: 'Round', v: r => r.round}, mcol('Manager', r => r.m),
    {h: 'Player', l: 1, v: r => pname(r.p), f: r => `<a href="#player-${r.p}">${esc(pname(r.p))}</a>`},
    {h: 'Pos', v: r => ppos(r.p)}, {h: 'Points that season', v: r => r.pts, f: r => num(r.pts)}, {h: 'Rank at position', v: r => r.posRank, f: r => `${esc(ppos(r.p))}${r.posRank}`}];
  const steals = picks.filter(p => is('dy', p.y) && is('dm', p.m) && p.round >= 8).sort((a, b) => b.pts - a.pts).slice(0, 10);
  return panel('Draft history', 'Points count every week the player was on any roster that season, so players who sat unclaimed score lower here. Rank at position compares drafted players only.', filters + grid('drafts', cols, rows, {limit: 36}))
    + panel('Best late picks', 'Round 8 or later, following the season and manager filters above.', grid('steals', cols.map(c => ({...c, v: undefined, f: c.f || c.v})), steals));
};

views.moves = () => {
  const filters = `<div class="filters">${sel('ty', 'Season', yearOpts())}${sel('tm', 'Manager', mgrOpts())}${search('tq', 'Player name')}</div>`;
  const q = (state.tq || '').toLowerCase();
  const match = mv => is('ty', mv.y) && (state.tm === 'all' || list(mv.teams).includes(+state.tm))
    && (!q || [...list(mv.adds), ...list(mv.drops)].some(x => pname(x[0]).toLowerCase().includes(q)));
  const trades = D.moves.filter(mv => mv.t === 'trade' && match(mv)).sort((a, b) => b.time - a.time);
  const got = mv => list(mv.teams).map(m => {
    const items = [...list(mv.adds).filter(x => x[1] === m).map(x => esc(pname(x[0]))),
      ...list(mv.picks).filter(x => x[3] === m).map(x => `${x[0]} round ${x[1]} pick (${esc(name(x[4]))}’s)`),
      ...list(mv.cash).filter(x => x[1] === m).map(x => `$${x[2]} waiver budget`)];
    return `<b>${esc(name(m))}</b> got ${items.join(', ') || 'nothing listed'}`;
  }).join('<br>');
  const counts = ids.map(m => { const own = D.moves.filter(mv => is('ty', mv.y) && list(mv.teams).includes(m)); const claims = own.filter(mv => mv.t === 'waiver');
    return {m, trades: own.filter(mv => mv.t === 'trade').length, claims: claims.length, free: own.filter(mv => mv.t === 'free_agent').length, spent: sum(claims.map(c => c.bid || 0))}; });
  const bids = D.moves.filter(mv => mv.t === 'waiver' && mv.bid > 0 && match(mv)).sort((a, b) => b.bid - a.bid);
  return `<section><h2>Trades and waivers</h2>${filters}</section>`
    + panel('Activity', 'Follows the season filter.', grid('counts', [mcol('Manager', r => r.m), {h: 'Trades', v: r => r.trades}, {h: 'Waiver claims won', v: r => r.claims}, {h: 'Free agent moves', v: r => r.free}, {h: 'Waiver money spent', v: r => r.spent, f: r => '$' + r.spent}], counts, {sort: 1}))
    + panel(`Trades (${trades.length})`, '', grid('trades', [{h: 'Season', v: r => r.y}, {h: 'Week', v: r => r.w}, {h: 'Deal', l: 1, c: 'wrapcell', f: got}], trades, {limit: 20}))
    + panel('Biggest waiver bids', '', grid('bids', [{h: 'Bid', v: r => r.bid, f: r => '$' + r.bid}, {h: 'Claim', l: 1, c: 'wrapcell', f: moveText}, {h: 'Season', v: r => r.y}, {h: 'Week', v: r => r.w}], bids, {sort: 0, limit: 15}));
};

/* ---------- box score ---------- */
function openGame(i) {
  const g = games[i], slots = season(g.y).slots;
  const side = (m, pts) => {
    const rows = lineup(g.y, g.w, m).slice().sort((a, b) => (a[2] < 0) - (b[2] < 0) || a[2] - b[2] || b[1] - a[1]);
    return `<div><h2>${esc(name(m))} <span class="${pts >= Math.max(g.ap, g.bp) ? 'gold' : ''}">${num(pts, 2)}</span></h2><p class="note">${esc(D.managers[m].teams[g.y] || '')}</p><div class="scroll"><table><tbody>${rows.map(([p, v, s]) =>
      `<tr class="${s < 0 ? 'bench' : ''}"><td class="l">${s < 0 ? 'Bench' : esc(slots[s])}</td><td class="l">${esc(pname(p))}</td><td>${num(v, 2)}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  $('boxbody').innerHTML = `<p class="note">${g.y}, week ${g.w}, ${TYPES[g.type].toLowerCase()}</p><div class="two" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))">${side(g.a, g.ap)}${side(g.b, g.bp)}</div>`;
  $('box').showModal();
}

/* ---------- routing and events ---------- */
// Top-level sections; the ones with several pages show a second row of pills.
const NAV = [
  ['Home', [['news', 'Home']]],
  ['Ball knowers', [['knowers', 'Ball knowledge'], ['bombs', 'Player games']]],
  ['Awards', [['awards', 'Awards']]],
  ['Trades', [['court', 'Trade court'], ['moves', 'Transaction log']]],
  ['Drafts', [['draftroom', 'Draft room'], ['drafts', 'Search picks']]],
  ['History', [['yearbook', 'Yearbooks'], ['names', 'Team names'], ['league', 'All-time'], ['records', 'Record book']]],
  ['Managers', [['manager', 'Profiles'], ['rivalries', 'Head to head']]],
  ['Search', [['games', 'Games'], ['player', 'Players']]]
];
function route() {
  const [tab, arg] = location.hash.slice(1).split('-');
  return {tab: views[tab] ? tab : 'news', arg};
}
function render(useArg) {
  const {tab, arg} = route();
  const focus = document.activeElement, id = focus && focus.id, caret = id && focus.selectionStart;
  const here = NAV.find(([, pages]) => pages.some(p => p[0] === tab));
  $('nav').innerHTML = NAV.map(([t, pages]) => `<a href="#${pages[0][0]}" ${t === here[0] ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  const subnav = here[1].length > 1 ? `<div class="chips">${here[1].map(([k, t]) => `<button data-go="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>` : '';
  $('main').innerHTML = subnav + views[tab](useArg ? arg : undefined);
  if (id && $(id)) { $(id).focus(); if (caret != null) $(id).setSelectionRange(caret, caret); }
}
document.addEventListener('input', e => {
  const key = e.target.dataset.f;
  if (!key) return;
  state[key] = e.target.value;
  Object.keys(tables).forEach(k => delete tables[k].limitTouched);
  render(false);
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sort],[data-more],[data-game],[data-pair],[data-chip],[data-go]');
  if (!t) return;
  if (t.dataset.go) location.hash = t.dataset.go;
  else if (t.dataset.chip) {
    const [key, v] = t.dataset.chip.split(':');
    state[key] = v; render(false);
  } else if (t.dataset.sort) {
    const [key, i] = t.dataset.sort.split(':'), tb = tables[key];
    tb.dir = tb.sort === +i ? -tb.dir : -1; tb.sort = +i;
    $('t-' + key).innerHTML = inner(key);
  } else if (t.dataset.more) {
    tables[t.dataset.more].limit += 50;
    $('t-' + t.dataset.more).innerHTML = inner(t.dataset.more);
  } else if (t.dataset.game) openGame(+t.dataset.game);
  else {
    [state.ha, state.hb] = t.dataset.pair.split(',');
    render(false); window.scrollTo(0, 0);
  }
});
$('close').onclick = () => $('box').close();
window.addEventListener('hashchange', () => { render(true); window.scrollTo(0, 0); });

$('title').textContent = 'Trap League';
$('sub').textContent = `${years[0]} to ${years.at(-1)}, ${games.length} games. Data from Sleeper as of ${D.built}.`;
// fun.js adds more views, so wait for it before the first draw.
document.addEventListener('DOMContentLoaded', () => render(true));
