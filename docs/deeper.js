/* What-ifs, season-by-season ball knowledge, the player lab and more awards. */
const tally = (w, l, t = 0) => ({w, l, t, pct: (w + t / 2) / (w + l + t), text: `${w}-${l}${t ? '-' + t : ''}`});
const middle = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const medians = Object.fromEntries(Object.entries(weekScores).map(([k, v]) => [k, middle(v)]));
const sideOf = new Map(sides.map(s => [s.g.y + '|' + s.g.w + '|' + s.m, s]));
reg.forEach(s => {
  s.vsMed = Math.sign(s.pf - medians[s.y + '-' + s.w]);
  s.oppBest = sideOf.get(s.y + '|' + s.w + '|' + s.o).best;
});
const seed = rows => rows.sort((a, b) => b.pct - a.pct || b.pf - a.pf).map((r, i) => ({...r, seed: i + 1}));
const realSeed = (y, m) => table[y].find(r => r.m === m).rank;
const tint = (v, max) => `style="background:color-mix(in srgb,var(${v >= 0 ? '--accent' : '--warm'}) ${Math.round(Math.min(Math.abs(v) / max, 1) * 50)}%,transparent)"`;

/* ---------- league median ---------- */
const medianTable = Object.fromEntries(years.map(y => [y, seed(season(y).members.map(m => {
  const rows = reg.filter(s => s.y === y && s.m === m), real = record(rows);
  const over = rows.filter(s => s.vsMed > 0).length, under = rows.filter(s => s.vsMed < 0).length;
  return {m, y, real, over, under, pf: real.pf, ...tally(real.w + over, real.l + under, real.t + rows.length - over - under)};
})).map(r => ({...r, realSeed: realSeed(y, r.m), was: season(y).playoffTeams.includes(r.m), now: r.seed <= season(y).playoffTeams.length}))]));
const medianRows = years.flatMap(y => medianTable[y]);
const medianCareer = ids.map(m => {
  const rows = medianRows.filter(r => r.m === m), total = key => sum(rows.map(r => key(r)));
  const real = tally(total(r => r.real.w), total(r => r.real.l), total(r => r.real.t));
  const med = tally(total(r => r.w), total(r => r.l), total(r => r.t));
  return {m, real, med, change: med.pct - real.pct, over: total(r => r.over), trips: rows.filter(r => r.was).length, newTrips: rows.filter(r => r.now).length};
});
const gotIn = medianRows.filter(r => !r.was && r.now), bumped = medianRows.filter(r => r.was && !r.now);
const lostRings = bumped.filter(r => season(r.y).champion === r.m);
const moved = r => r.realSeed === r.seed ? '–' : r.realSeed > r.seed ? `<b style="color:var(--green)">▲ ${r.realSeed - r.seed}</b>` : `<b style="color:var(--warm)">▼ ${r.seed - r.realSeed}</b>`;
const verdict = r => r.was ? (r.now ? 'Still in' : '<b style="color:var(--warm)">Knocked out</b>') : r.now ? '<b style="color:var(--green)">Gets in</b>' : '<small>Still out</small>';

views.median = () => {
  state.mw ||= 'all';
  const bar_ = chips('mw', [['all', 'All time'], ...years.map(y => [y, y])]);
  const how = 'With a league median, every team plays a second game each week against the middle score of the league. Beat it for a win, miss it for a loss. Seeds use record, then points. The playoffs themselves are not replayed.';
  if (state.mw !== 'all') {
    const rows = medianTable[state.mw];
    return bar_ + panel(`${state.mw} with a league median`, how, grid('medy', [{h: 'New seed', f: r => r.seed}, mcol('Manager', r => r.m), {h: 'Real record', f: r => r.real.text}, {h: 'With median', f: r => `<b>${r.text}</b>`}, {h: 'Real seed', f: r => r.realSeed}, {h: 'Moved', f: moved}, {h: 'Playoffs', l: 1, f: verdict}], rows));
  }
  const names = rows => rows.map(r => `${mlink(r.m)} ${r.y}`).join(', ') || 'Nobody';
  return bar_
    + `<div class="stories">
      <article class="story"><p class="kick">Robbed of a playoff spot</p><h3>${gotIn.length} team${gotIn.length === 1 ? '' : 's'} would get in</h3><p>${names(gotIn)}</p></article>
      <article class="story"><p class="kick">Snuck in</p><h3>${bumped.length} team${bumped.length === 1 ? '' : 's'} would be bumped</h3><p>${names(bumped)}</p></article>
      <article class="story"><p class="kick">Rings in question</p><h3>${lostRings.length ? `${lostRings.length} champion${lostRings.length === 1 ? '' : 's'} miss${lostRings.length === 1 ? 'es' : ''} out` : 'Every champion still gets in'}</h3><p>${lostRings.length ? names(lostRings) : 'No title gets an asterisk.'}</p></article></div>`
    + panel('All-time with a league median', how, grid('medall', [mcol('Manager', r => r.m), {h: 'Real record', v: r => r.real.pct, f: r => r.real.text}, {h: 'Real win %', v: r => r.real.pct, f: r => pct(r.real.pct)}, {h: 'With median', v: r => r.med.pct, f: r => `<b>${r.med.text}</b>`}, {h: 'Median win %', v: r => r.med.pct, f: r => pct(r.med.pct)}, {h: 'Change', v: r => r.change, f: r => `<b style="color:var(${r.change >= 0 ? '--green' : '--warm'})">${r.change > 0 ? '+' : ''}${(r.change * 100).toFixed(1)}</b>`}, {h: 'Playoffs', v: r => r.trips, f: r => r.trips}, {h: 'With median', v: r => r.newTrips, f: r => r.newTrips}], medianCareer, {sort: 4}))
    + panel('Seed movement by season', 'Places gained or lost in the standings.', `<div class="scroll"><table><thead><tr><th class="l">Manager</th>${years.map(y => `<th>${y}</th>`).join('')}</tr></thead><tbody>${ids.map(m => `<tr><td class="l">${face(m)}${esc(name(m))}</td>${years.map(y => { const r = medianTable[y].find(x => x.m === m); if (!r) return '<td class="c">–</td>'; const d = r.realSeed - r.seed; return `<td class="c" ${tint(d, 4)}>${d > 0 ? '+' + d : d}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`);
};

/* ---------- other what-ifs ---------- */
const seasonPick = key => { state[key] ||= years.at(-1); return chips(key, years.map(y => [y, y])); };
views.perfect = () => {
  const bar_ = seasonPick('pw'), y = Number(state.pw);
  const rows = seed(season(y).members.map(m => {
    const mine = reg.filter(s => s.y === y && s.m === m);
    const count = f => mine.filter(f).length;
    const all = tally(count(s => s.best > s.oppBest), count(s => s.best < s.oppBest), count(s => s.best === s.oppBest));
    const solo = tally(count(s => s.best > s.pa), count(s => s.best < s.pa), count(s => s.best === s.pa));
    return {m, real: record(mine), solo, ...all, pf: sum(mine.map(s => s.best))};
  })).map(r => ({...r, realSeed: realSeed(y, r.m)}));
  return bar_ + panel('If nobody ever blew a lineup', 'Every team starts its best possible lineup every week. “Only you” gives one manager perfect hindsight while everyone else stays the same.', grid('perfy', [{h: 'New seed', f: r => r.seed}, mcol('Manager', r => r.m), {h: 'Real record', f: r => r.real.text}, {h: 'Everyone perfect', f: r => `<b>${r.text}</b>`}, {h: 'Moved', f: moved}, {h: 'Only you perfect', f: r => r.solo.text}, {h: 'Best possible points', f: r => num(r.pf, 0)}], rows));
};
views.allplay = () => {
  state.apw ||= 'all';
  const bar_ = chips('apw', [['all', 'All time'], ...years.map(y => [y, y])]);
  const rows = ids.map(m => {
    const mine = reg.filter(s => s.m === m && is('apw', s.y));
    if (!mine.length) return null;
    let w = 0, l = 0, t = 0;
    mine.forEach(s => { const all = weekScores[s.y + '-' + s.w]; w += all.filter(v => v < s.pf).length; l += all.filter(v => v > s.pf).length; t += all.filter(v => v === s.pf).length - 1; });
    return {m, ...tally(w, l, t), real: record(mine)};
  }).filter(Boolean).sort((a, b) => b.pct - a.pct);
  return bar_ + panel('If you played everyone every week', 'The fairest power ranking there is. No schedule, no luck.', grid('apt' + rows.length, [{h: 'Rank', f: (r, n) => n + 1}, mcol('Manager', r => r.m), {h: 'Record', f: r => r.text}, {h: 'Win %', f: r => pct(r.pct)}, {h: 'Real win %', f: r => pct(r.real.pct)}], rows));
};
views.swap = () => {
  const bar_ = seasonPick('sw'), y = Number(state.sw), who = season(y).members.slice().sort((a, b) => name(a).localeCompare(name(b)));
  return bar_ + panel('Schedule swap machine', 'Read across: the row manager’s scores played against the column manager’s schedule. Blue is better than what really happened, red is worse.', `<div class="scroll"><table><thead><tr><th class="l">Manager</th><th>Real</th>${who.map(o => `<th title="${esc(name(o))}">${face(o)}<br>${esc(name(o).slice(0, 5))}</th>`).join('')}</tr></thead><tbody>${who.map(m => {
    const real = table[y].find(r => r.m === m);
    return `<tr><td class="l">${esc(name(m))}</td><td><b>${real.text}</b></td>${who.map(o => {
      if (m === o) return '<td class="c">·</td>';
      const x = swaps.find(s => s.y === y && s.m === m && s.o === o);
      return `<td class="c" ${tint(x.diff, 6)}>${x.w}-${x.l}</td>`;
    }).join('')}</tr>`;
  }).join('')}</tbody></table></div>`);
};

/* ---------- ball knowledge, season by season ---------- */
const seasonBK = years.flatMap(y => {
  const rows = season(y).members.map(m => {
    const mine = reg.filter(s => s.y === y && s.m === m);
    return {m, y,
      Scoring: sum(mine.map(s => s.expected)) / mine.length,
      Lineups: sum(mine.map(s => s.pf)) / sum(mine.map(s => s.best)),
      Drafting: sum(donePicks.filter(p => p.y === y && p.m === m).map(p => p.value)),
      Waivers: sum(firstAdds.filter(a => a.y === y && a.m === m).map(a => a.pts)),
      Trading: sum(gradedTrades.filter(t => t.y === y).map(t => t.parts[0].m === m ? t.margin : t.parts[1].m === m ? -t.margin : 0))};
  });
  rows.forEach(r => { r.index = sum(SKILLS.map(([k]) => (rows.filter(o => o[k] < r[k]).length + (rows.filter(o => o[k] === r[k]).length - 1) / 2) / (rows.length - 1) * 100)) / SKILLS.length; });
  return rows.sort((a, b) => b.index - a.index).map((r, i) => ({...r, rank: i + 1}));
});

/* ---------- talent radar ---------- */
const ELITE = {QB: 6, RB: 12, WR: 12, TE: 6};
const elite = new Set();
years.forEach(y => {
  const totals = Object.entries(usage).map(([p, u]) => ({p: +p, pts: sum(Object.values(u).filter(x => x.y === y).map(x => x.pts))}));
  Object.entries(ELITE).forEach(([pos, n]) => totals.filter(x => ppos(x.p) === pos).sort((a, b) => b.pts - a.pts).slice(0, n).forEach(x => elite.add(y + '-' + x.p)));
});
const elitePicks = donePicks.filter(p => elite.has(p.y + '-' + p.p));

const olderKnowers = views.knowers;
views.knowers = () => {
  state.kt ||= 'index';
  const base = [['index', 'The index'], ['calls', 'Genius moves'], ['teams', 'Greatest teams']];
  const bar_ = chips('kt', [...base, ['years', 'By season'], ['radar', 'Talent radar'], ['mine', 'Your own formula']]);
  if (state.kt === 'years') {
    const best = years.map(y => seasonBK.find(r => r.y === y));
    return bar_ + panel('Ball knower of the year', 'The same five skills, graded one season at a time.', `<div class="champs">${best.map(r => `<div class="champ"><span class="yr">${r.y}</span>${face(r.m, 'lg')}<b>${esc(name(r.m))}</b><small>${num(r.index, 0)} out of 100</small></div>`).join('')}</div>`)
      + panel('Every season’s grades', 'Blue is above 50 and red is below.', `<div class="scroll"><table><thead><tr><th class="l">Manager</th>${years.map(y => `<th>${y}</th>`).join('')}</tr></thead><tbody>${ids.map(m => `<tr><td class="l">${face(m)}${esc(name(m))}</td>${years.map(y => { const r = seasonBK.find(x => x.y === y && x.m === m); return r ? `<td class="c" ${tint(r.index - 50, 35)}>${num(r.index, 0)}</td>` : '<td class="c">–</td>'; }).join('')}</tr>`).join('')}</tbody></table></div>`);
  }
  if (state.kt === 'radar') {
    const counts = ids.map(m => ({m, all: elitePicks.filter(p => p.m === m).length, late: elitePicks.filter(p => p.m === m && p.round >= 8).length}));
    return bar_ + panel('Who drafts the stars', 'An elite season means a top 6 QB or TE, or a top 12 RB or WR, among players rostered that year.', grid('radarc', [mcol('Manager', r => r.m), {h: 'Elite players drafted', v: r => r.all}, {h: 'Found in round 8 or later', v: r => r.late}], counts, {sort: 1}))
      + panel('Saw it coming', 'Elite seasons taken in round 8 or later.', grid('radarl', pickCols.slice(0, 4), elitePicks.filter(p => p.round >= 8).sort((a, b) => b.pts - a.pts), {limit: 15}));
  }
  if (state.kt === 'mine') {
    const picksW = `<div class="filters">${SKILLS.map(([label]) => sel('w' + label, label, [[0, 'Ignore'], [1, 'Normal'], [2, 'Double'], [3, 'Triple']], 1)).join('')}</div>`;
    const weights = SKILLS.map(([label]) => [label, Number(state['w' + label])]), total = sum(weights.map(w => w[1]));
    const rows = total ? stats.map(s => ({m: s.m, score: sum(weights.map(([k, w]) => s.skill[k] * w)) / total})).sort((a, b) => b.score - a.score) : [];
    return bar_ + panel('Settle the argument', 'Change how much each skill counts. The awards and headlines keep the equal-weight version.', picksW + (total ? `<ol class="index">${rows.map((r, i) => `<li><span class="rank">${i + 1}</span>${face(r.m, 'lg')}<div><b>${mlink(r.m)}</b><div class="meter"><i style="width:${r.score}%"></i></div></div><strong>${num(r.score, 1)}</strong></li>`).join('')}</ol>` : '<p class="note">Turn on at least one skill.</p>'));
  }
  return olderKnowers().replace(chips('kt', base), bar_);
};

/* ---------- player lab ---------- */
const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
const playerSeasons = Object.entries(usage).flatMap(([p, u]) => Object.values(u).map(x => ({p: +p, m: x.m, y: x.y, pts: x.started, starts: x.starts})));
function bestLineup(pool) {
  const used = new Set(), slots = season(years.at(-1)).slots;
  return slots.map(slot => {
    const r = pool.find(x => !used.has(x.p) && (slot === 'FLEX' ? FLEX.includes(ppos(x.p)) : ppos(x.p) === slot));
    if (r) used.add(r.p);
    return r && {...r, slot};
  }).filter(Boolean);
}
const bySeats = list_ => list_.slice().sort((a, b) => b.pts - a.pts);
const boomers = Object.values(starts.reduce((o, e) => { (o[e.p] ||= {p: e.p, all: []}).all.push(e.pts); return o; }, {})).map(r => {
  const n = r.all.length, avg = sum(r.all) / n;
  return {p: r.p, n, avg, thirty: r.all.filter(v => v >= 30).length, solid: r.all.filter(v => v >= 15).length / n, swing: Math.sqrt(sum(r.all.map(v => (v - avg) ** 2)) / n)};
});
const duos = sides.filter(s => s.type < 3).map(s => {
  const [a, b] = lineup(s.y, s.w, s.m).filter(e => e[2] >= 0).sort((x, y) => y[1] - x[1]);
  return {m: s.m, s, a: a[0], b: b[0], ap: a[1], bp: b[1], total: a[1] + b[1]};
}).sort((a, b) => b.total - a.total);
const whenBtn = s => gameButton(s, `${s.y} wk ${s.w}`);

views.lab = () => {
  state.lt ||= 'franchise';
  const bar_ = chips('lt', [['franchise', 'Franchise teams'], ['pos', 'Position records'], ['boom', 'Boom machines'], ['duos', 'Duos and carry jobs']]);
  const player = {h: 'Player', l: 1, f: r => `${plink(r.p)} <small>${esc(ppos(r.p))}</small>`};
  if (state.lt === 'franchise') {
    const picker = `<div class="filters">${sel('lm', 'Manager', ids.map(m => [m, name(m)]), ids[0])}</div>`, m = Number(state.lm);
    const squad = bestLineup(bySeats(stints.filter(r => r.m === m)));
    const dream = bestLineup(bombs);
    const cols = [{h: 'Slot', l: 1, f: r => r.slot}, {h: 'Player', l: 1, f: r => plink(r.p)}];
    return bar_ + panel('All-time franchise team', 'The players who scored the most in each manager’s starting lineups.', picker + grid('fran', [...cols, {h: 'Starts', f: r => r.starts}, {h: 'Points', f: r => num(r.pts, 0)}], squad) + `<p class="note">${num(sum(squad.map(r => r.pts)), 0)} points from this group.</p>`)
      + panel('The greatest lineup ever', `The best single week at every spot, all on one team: ${num(sum(dream.map(r => r.pts)), 1)} points.`, grid('dream', [...cols, {h: 'Points', f: r => num(r.pts, 2)}, mcol('Manager', r => r.m), {h: 'When', l: 1, f: r => whenBtn(r.s)}], dream));
  }
  if (state.lt === 'pos') {
    const perGame = ids.map(m => { const games_ = reg.filter(s => s.m === m).length, mine = starts.filter(e => e.m === m && e.s.type === 0); return {m, v: Object.fromEntries(POS.map(p => [p, sum(mine.filter(e => ppos(e.p) === p).map(e => e.pts)) / games_]))}; });
    const stat_ = p => { const all = perGame.map(r => r.v[p]), avg = sum(all) / all.length; return {avg, max: Math.max(...all.map(v => Math.abs(v - avg)))}; };
    const s = Object.fromEntries(POS.map(p => [p, stat_(p)]));
    const heat = `<div class="scroll"><table><thead><tr><th class="l">Manager</th>${POS.map(p => `<th>${p}</th>`).join('')}</tr></thead><tbody>${perGame.map(r => `<tr><td class="l">${face(r.m)}${esc(name(r.m))}</td>${POS.map(p => `<td class="c" ${tint(r.v[p] - s[p].avg, s[p].max)}>${num(r.v[p])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    state.lp ||= 'QB';
    return bar_ + panel('Where the points come from', 'Points per regular season game by position. Blue is above the league and red is below.', heat)
      + chips('lp', POS.map(p => [p, p]))
      + '<div class="two">' + panel(`Best ${state.lp} weeks`, '', grid('posw', [player, {h: 'Points', f: r => num(r.pts, 2)}, mcol('Manager', r => r.m), {h: 'When', l: 1, f: r => whenBtn(r.s)}], bombs.filter(e => ppos(e.p) === state.lp).slice(0, 10)))
      + panel(`Best ${state.lp} seasons`, '', grid('poss', [player, {h: 'Points', f: r => num(r.pts, 0)}, mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}], bySeats(playerSeasons.filter(r => ppos(r.p) === state.lp)).slice(0, 10))) + '</div>';
  }
  if (state.lt === 'boom') {
    const table_ = (key, title, note, rows, label, f) => panel(title, note, grid(key, [player, {h: label, f}, {h: 'Starts', f: r => r.n}], rows.slice(0, 10)));
    const regular = boomers.filter(r => r.n >= 30);
    return bar_ + '<div class="two">'
      + table_('b30', '30-point machines', 'Most starts of 30 or more.', boomers.slice().sort((a, b) => b.thirty - a.thirty || b.avg - a.avg), '30+ weeks', r => r.thirty)
      + table_('bavg', 'Highest average', 'At least 20 starts.', boomers.filter(r => r.n >= 20).sort((a, b) => b.avg - a.avg), 'Average', r => num(r.avg))
      + table_('bsol', 'Set and forget', 'Share of starts with 15 or more. At least 30 starts.', regular.slice().sort((a, b) => b.solid - a.solid), '15+ rate', r => pct(r.solid))
      + table_('bsw', 'Heart attack players', 'Biggest week-to-week swing. At least 30 starts.', regular.slice().sort((a, b) => b.swing - a.swing), 'Swing', r => '±' + num(r.swing)) + '</div>';
  }
  const gameCols_ = [player, {h: 'Points', f: r => num(r.pts, 2)}, mcol('Manager', r => r.m), {h: 'Final', f: r => `${num(r.s.pf, 1)} to ${num(r.s.pa, 1)}`}, {h: 'When', l: 1, f: r => whenBtn(r.s)}];
  return bar_
    + panel('Dynamic duos', 'The two best starters in one lineup, one week.', grid('duo', [mcol('Manager', r => r.m), {h: 'Duo', l: 1, c: 'wrapcell', f: r => `${plink(r.a)} <small>${num(r.ap, 1)}</small> and ${plink(r.b)} <small>${num(r.bp, 1)}</small>`}, {h: 'Together', f: r => `<b>${num(r.total, 2)}</b>`}, {h: 'When', l: 1, f: r => whenBtn(r.s)}], duos.slice(0, 15)))
    + panel('Carry jobs', 'Wins where one player scored the biggest share of the team.', grid('carry', gameCols_, bombs.filter(e => e.s.pf > e.s.pa && e.pts > e.s.pf - e.s.pa).sort((a, b) => b.pts / b.s.pf - a.pts / a.s.pf).slice(0, 12)))
    + panel('Wasted masterpieces', 'Monster games in a loss.', grid('waste', gameCols_, bombs.filter(e => e.s.pf < e.s.pa).slice(0, 12)));
};

/* ---------- more awards ---------- */
const DK = ['K', 'DEF'];
const winRate = rows => rows.length ? record(rows).pct : 0;
stats.forEach(s => {
  const mine = sides.filter(x => x.m === s.m && x.type < 3), regular = mine.filter(x => x.type === 0), po = mine.filter(x => x.type === 1);
  const cards = mine.map(x => { const all = lineup(x.y, x.w, x.m); return {x, all, st: all.filter(e => e[2] >= 0)}; });
  const count = f => cards.filter(f).length;
  const best = a => a.reduce((t, e) => e[1] > t[1] ? e : t);
  s.double = count(c => c.st.filter(e => e[1] >= 25).length >= 2);
  s.solidWeeks = count(c => c.st.length === season(c.x.y).slots.length && c.st.every(e => e[1] >= 8));
  s.noShow = count(c => c.st.filter(e => !DK.includes(ppos(e[0])) && e[1] < 5).length >= 3);
  s.kickMvp = count(c => DK.includes(ppos(best(c.st)[0])));
  s.benchMvp = count(c => best(c.all)[2] < 0);
  s.wasted = count(c => c.x.pf < c.x.pa && c.st.some(e => e[1] >= 35));
  const avg = rows => sum(rows.map(x => x.pf)) / rows.length;
  s.riser = po.length >= 3 ? avg(po) - avg(regular) : null;
  s.champKills = mine.filter(x => x.pf > x.pa && season(x.y).champion === x.o).length;
  const topHalf = x => realSeed(x.y, x.o) <= 6;
  s.vsTop = winRate(regular.filter(topHalf));
  s.bully = winRate(regular.filter(x => !topHalf(x))) - s.vsTop;
  s.dropPts = sum(regrets.filter(r => r.m === s.m).map(r => r.pts));
  const paid = firstAdds.filter(a => a.m === s.m && a.waiver && a.bid > 0), spent = sum(paid.map(a => a.bid));
  s.perDollar = spent >= 50 ? sum(paid.map(a => a.pts)) / spent : null;
  const byPos = p => sum(cards.filter(c => c.x.type === 0).flatMap(c => c.st.filter(e => ppos(e[0]) === p).map(e => e[1]))) / regular.length;
  s.rb = byPos('RB'); s.wr = byPos('WR'); s.te = byPos('TE');
  s.elite = elitePicks.filter(p => p.m === s.m).length;
  s.breakout = elitePicks.filter(p => p.m === s.m && p.round >= 8).length;
  s.koy = seasonBK.filter(r => r.m === s.m && r.rank === 1).length;
  s.above = regular.filter(x => x.vsMed > 0).length / regular.length;
  s.medChange = medianCareer.find(r => r.m === s.m).change * 100;
});
addAward('brain', 'Knower of the year', s => s.koy, v => v, 'Seasons topping the Ball Knowledge grades');
addAward('brain', 'Talent magnet', s => s.elite, v => v, 'Elite player seasons drafted');
addAward('brain', 'Breakout caller', s => s.breakout, v => v, 'Elite player seasons found in round 8 or later');
addAward('brain', 'Above the line', s => s.above, v => pct(v), 'Weeks scoring above the league median');
addAward('brain', 'Backfield boss', s => s.rb, v => num(v), 'Points per game from running backs');
addAward('brain', 'Wideout university', s => s.wr, v => num(v), 'Points per game from receivers');
addAward('brain', 'Tight end truther', s => s.te, v => num(v), 'Points per game from tight ends');
addAward('brain', 'Bargain hunter', s => s.perDollar, v => num(v), 'Points per waiver dollar ($50 spent minimum)');
addAward('glory', 'Giant slayer', s => s.vsTop, v => pct(v), 'Win rate against top six teams');
addAward('glory', 'Champion killer', s => s.champKills, v => v, 'Wins over that season’s champion');
addAward('glory', 'Double trouble', s => s.double, v => v, 'Weeks with two starters at 25 or more');
addAward('glory', 'No weak links', s => s.solidWeeks, v => v, 'Weeks where every starter scored 8 or more');
addAward('glory', 'Playoff riser', s => s.riser, v => (v > 0 ? '+' : '') + num(v), 'Scoring change in the playoffs');
addAward('shame', 'Vanishing act', s => s.riser, v => (v > 0 ? '+' : '') + num(v), 'Scoring change in the playoffs', true);
addAward('shame', 'Cursed', s => s.luck, v => num(v), 'Most wins below what their scoring earned', true);
addAward('shame', 'Gift giver', s => s.dropPts, v => num(v, 0), 'Points other teams got from players they dropped');
addAward('shame', 'Team no-show', s => s.noShow, v => v, 'Weeks with three or more skill starters under 5');
addAward('shame', 'Money pit', s => s.perDollar, v => num(v), 'Fewest points per waiver dollar', true);
addAward('shame', 'Schedule merchant', s => s.medChange, v => num(v), 'Win rate points lost with a league median', true);
addAward('chaos', 'Median martyr', s => s.medChange, v => '+' + num(v), 'Win rate points gained with a league median');
addAward('chaos', 'Kicker is the MVP', s => s.kickMvp, v => v, 'Weeks a kicker or defense led the team');
addAward('chaos', 'Best player, on the bench', s => s.benchMvp, v => v, 'Weeks the top scorer on the roster sat');
addAward('chaos', 'Wasted masterpiece', s => s.wasted, v => v, 'Losses despite a starter scoring 35 or more');
addAward('chaos', 'Flat track bully', s => s.bully, v => pct(v), 'Extra win rate against bottom six teams');

/* ---------- hardware count ---------- */
const olderAwards = views.awards;
views.awards = () => {
  state.aw ||= 'brain';
  const base = [['brain', 'Ball knowledge'], ['glory', 'Trophy case'], ['shame', 'Wall of shame'], ['chaos', 'Pure chaos'], ['luck', 'Luck and rivalries']];
  const bar_ = chips('aw', [...base, ['count', 'Who has the most']]);
  if (state.aw !== 'count') return olderAwards().replace(chips('aw', base), bar_);
  const rows = ids.map(m => {
    const held = g => AWARDS.filter(a => g.includes(a.group) && a.winners.some(s => s.m === m)).length;
    return {m, good: held(['brain', 'glory']), bad: held(['shame']), odd: held(['chaos'])};
  });
  return bar_ + panel('Hardware count', `${AWARDS.length} awards and counting. Ties count for everyone. Open a profile to see which ones.`, grid('hardware', [mcol('Manager', r => r.m), {h: 'Trophies', v: r => r.good}, {h: 'Shames', v: r => r.bad}, {h: 'Chaos', v: r => r.odd}, {h: 'Trophies minus shames', v: r => r.good - r.bad, f: r => (r.good > r.bad ? '+' : '') + (r.good - r.bad)}], rows, {sort: 4}));
};

/* ---------- navigation, headlines, facts ---------- */
NAV.find(n => n[0] === 'Ball knowers')[1].push(['lab', 'Player lab']);
NAV.splice(2, 0, ['What if', [['median', 'League median'], ['perfect', 'Perfect lineups'], ['allplay', 'Play everyone'], ['swap', 'Schedule swap']]]);

const headlinesBefore = headlines;
headlines = () => {
  const out = headlinesBefore(), ring = lostRings[0];
  out.splice(3, 0, ring
    ? story('What if', `No median, no ring?`, `With a league median, ${mlink(ring.m)} misses the ${ring.y} playoffs, and that was a title year.`, '#median', 'See what else changes')
    : story('What if', `${gotIn.length} playoff spots flip`, `A league median would have changed who made the playoffs ${times(gotIn.length)}.`, '#median', 'See who benefits'));
  return out;
};

gotIn.forEach(r => factPool.push(`With a league median, ${mlink(r.m)} makes the ${r.y} playoffs.`));
bumped.forEach(r => factPool.push(`With a league median, ${mlink(r.m)} misses the ${r.y} playoffs.`));
duos.slice(0, 6).forEach(d => factPool.push(`${plink(d.a)} and ${plink(d.b)} combined for ${num(d.total, 1)} in one week for ${mlink(d.m)}.`));
stats.forEach(s => {
  if (s.champKills) factPool.push(`${mlink(s.m)} has beaten that season’s eventual champion ${times(s.champKills)}.`);
  if (s.benchMvp) factPool.push(`${mlink(s.m)} has left their highest scorer on the bench ${times(s.benchMvp)}.`);
});
for (let i = factPool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [factPool[i], factPool[j]] = [factPool[j], factPool[i]]; }
