/* The deep end: draft room, yearbooks, team names, rap sheets, side-by-side comparisons and extra awards. */
const teamName = (m, y) => D.managers[m].teams[y] || '';
const nameOr = (m, y) => teamName(m, y) ? esc(teamName(m, y)) : '<small>never named it</small>';
const doneYears = years.filter(done);
const donePicks = picks.filter(p => done(p.y));
donePicks.forEach(p => { const a = roundAvg[p.y + '-' + p.round]; p.value = p.pts - sum(a) / a.length; });
const byValue = donePicks.slice().sort((a, b) => a.value - b.value);

const longest = (m, r) => {
  let best = {n: 0}, run = null;
  reg.filter(s => s.m === m).sort((a, b) => a.y - b.y || a.w - b.w).forEach(s => {
    if (result(s) !== r) { run = null; return; }
    run ||= {n: 0, from: s};
    run.n++; run.to = s;
    if (run.n > best.n) best = {...run};
  });
  return best;
};
const span = s => s.n ? `week ${s.from.w}, ${s.from.y} to week ${s.to.w}, ${s.to.y}` : '';

/* ---------- extra awards ---------- */
function addAward(group, title, val, fmt, why, low, extra) {
  const rank = stats.filter(s => val(s) !== null).sort((a, b) => low ? val(a) - val(b) : val(b) - val(a));
  if (rank.length) AWARDS.push({group, title, val, fmt, why, extra, rank, winners: rank.filter(s => val(s) === val(rank[0]))});
}
stats.forEach(s => {
  const mine = sides.filter(x => x.m === s.m && x.type < 3);
  s.big = mine.filter(x => x.pf >= 150).length;
  s.tiny = mine.filter(x => x.pf < 90).length;
  s.smash = mine.filter(x => x.pf - x.pa >= 40).length;
  s.smashed = mine.filter(x => x.pa - x.pf >= 40).length;
  s.win = longest(s.m, 1); s.skid = longest(s.m, 0);
  s.lasts = years.filter(y => lastPlace(y) === s.m);
  s.players = Object.values(usage).filter(u => Object.values(u).some(x => x.m === s.m)).length;
  s.kicker = D.drafts.filter(d => d[3] === s.m && ['K', 'DEF'].includes(ppos(d[4]))).sort((a, b) => a[2] - b[2] || a[1] - b[1])[0];
});
addAward('glory', '150 club', s => s.big, v => v, 'Games with 150 points or more');
addAward('glory', 'Steamroller', s => s.smash, v => v, 'Wins by 40 or more');
addAward('glory', 'Heater', s => s.win.n, v => v, 'Longest winning streak', false, s => span(s.win));
addAward('shame', 'Sub-90 society', s => s.tiny, v => v, 'Games under 90 points');
addAward('shame', 'Human doormat', s => s.smashed, v => v, 'Losses by 40 or more');
addAward('shame', 'The long winter', s => s.skid.n, v => v, 'Longest losing streak', false, s => span(s.skid));
addAward('shame', 'Cellar lease', s => s.lasts.length, v => v, 'Last place finishes', false, s => s.lasts.join(', '));
addAward('chaos', 'Revolving door', s => s.players, v => v, 'Different players rostered');
addAward('chaos', 'Kicker reach', s => s.kicker ? s.kicker[2] : null, v => 'Rd ' + v, 'Earliest round spent on a kicker or defense', true, s => `${pname(s.kicker[4])}, ${s.kicker[0]}`);

/* ---------- draft room ---------- */
const grades = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'D-', 'F', 'F', 'F'];
const reportCards = doneYears.flatMap(y => season(y).members.map(m => {
  const mine = donePicks.filter(p => p.y === y && p.m === m).sort((a, b) => a.value - b.value);
  return mine.length ? {y, m, value: sum(mine.map(p => p.value)), best: mine.at(-1), worst: mine[0]} : null;
}).filter(Boolean).sort((a, b) => b.value - a.value).map((r, i) => ({...r, rank: i, grade: grades[i]})));
const pickCols = [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m), {h: 'Pick', f: r => `${r.y}, round ${r.round} (#${r.no})`}, {h: 'Points', v: r => r.pts, f: r => num(r.pts, 0)}, {h: 'Vs. round', v: r => r.value, f: r => signed(r.value)}];
const playerCell = r => plink(r.p) + ` <small>${num(r.pts, 0)}</small>`;

function board(y) {
  const rows = D.drafts.filter(d => d[0] === y).sort((a, b) => a[1] - b[1]);
  const slots = rows.filter(d => d[2] === 1).map(d => d[5]);
  const rounds = [...new Set(rows.map(d => d[2]))];
  return `<div class="scroll"><table class="board"><thead><tr><th>Rd</th>${slots.map(m => `<th>${face(m)}<br>${esc(name(m))}</th>`).join('')}</tr></thead><tbody>${rounds.map(r => `<tr><td>${r}</td>${slots.map(slot => {
    const d = rows.find(x => x[2] === r && x[5] === slot);
    if (!d) return '<td></td>';
    const p = picks.find(x => x.y === y && x.no === d[1]), v = p.value;
    const tint = v === undefined ? '' : `style="background:color-mix(in srgb,var(${v >= 0 ? '--accent' : '--warm'}) ${Math.round(Math.min(Math.abs(v) / 150, 1) * 45)}%,transparent)"`;
    return `<td ${tint}>${plink(d[4])}<small>${esc(ppos(d[4]))} · ${num(p.pts, 0)}${d[3] !== slot ? ' · ' + esc(name(d[3])) : ''}</small></td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

views.draftroom = () => {
  state.dt ||= 'worst';
  const bar = chips('dt', [['worst', 'Worst picks'], ['best', 'Best picks'], ['cards', 'Report cards'], ['boards', 'Draft boards'], ['first', 'First rounders']]);
  const who = () => `<div class="filters">${sel('wm', 'Manager', mgrOpts())}${sel('wy', 'Season', [['all', 'All seasons'], ...doneYears.slice().reverse().map(y => [y, y])])}</div>`;
  const mine = r => is('wm', r.m) && is('wy', r.y);
  const note = 'Points count every week the player was on a roster that season. “Vs. round” compares with the average pick in the same round of the same draft. Injuries are not an excuse here.';
  if (state.dt === 'worst' || state.dt === 'best') {
    const filters = who(), worst = state.dt === 'worst';
    const rows = (worst ? byValue : byValue.slice().reverse()).filter(mine);
    const kickers = D.drafts.map(([y, no, round, m, p]) => ({y, no, round, m, p})).filter(r => ['K', 'DEF'].includes(ppos(r.p)) && mine(r)).sort((a, b) => a.round - b.round || a.no - b.no).slice(0, 10);
    return bar + panel(worst ? 'The hall of busts' : 'Daylight robbery at the draft', note, filters + grid(worst ? 'worstp' : 'bestp', pickCols, rows, {limit: 25}))
      + (worst ? panel('First two rounds, total disasters', 'Fewest raw points from a round 1 or 2 pick.', grid('early', pickCols, donePicks.filter(p => p.round <= 2 && mine(p)).sort((a, b) => a.pts - b.pts), {limit: 15}))
        + panel('Took a kicker or defense when?', 'The earliest ones.', grid('reach', [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Round', f: r => r.round}], kickers)) : '');
  }
  if (state.dt === 'cards') {
    state.gy2 ||= doneYears.at(-1);
    const total = ids.map(m => { const c = reportCards.filter(r => r.m === m); return {m, value: sum(c.map(r => r.value)), a: c.filter(r => r.grade.startsWith('A')).length, f: c.filter(r => r.grade === 'F').length}; });
    return bar + panel('Draft report card', 'Graded on a curve: each class against the others that year.', chips('gy2', doneYears.map(y => [y, y])) + grid('cards', [{h: 'Grade', f: r => `<b class="grade">${r.grade}</b>`}, mcol('Manager', r => r.m), {h: 'Vs. round', f: r => signed(r.value)}, {h: 'Best pick', l: 1, f: r => playerCell(r.best)}, {h: 'Worst pick', l: 1, f: r => playerCell(r.worst)}], reportCards.filter(r => String(r.y) === String(state.gy2))))
      + panel('Career draft record', '', grid('dcareer', [mcol('Manager', r => r.m), {h: 'Total vs. round', v: r => r.value, f: r => signed(r.value)}, {h: 'A grades', v: r => r.a}, {h: 'F grades', v: r => r.f}], total, {sort: 1}));
  }
  if (state.dt === 'boards') {
    state.by ||= years.at(-1);
    return bar + panel('Draft boards', 'Each column is a draft slot. Blue beat the round average and red fell short. A second name means the pick was traded. Scroll sideways.', chips('by', years.map(y => [y, y])) + board(Number(state.by)));
  }
  return bar + panel('Every first round pick', '', grid('firsts', [{h: 'Season', v: r => r.y}, {h: 'Pick', v: r => r.no}, mcol('Manager', r => r.m), {h: 'Player', l: 1, f: r => plink(r.p)}, {h: 'Pos', f: r => esc(ppos(r.p))}, {h: 'Points', v: r => r.pts, f: r => num(r.pts, 0)}], picks.filter(p => p.round === 1).sort((a, b) => b.y - a.y || a.no - b.no), {limit: 24}));
};

/* ---------- yearbook ---------- */
views.yearbook = arg => {
  if (arg !== undefined) state.yb = arg;
  state.yb ||= years.at(-1);
  const y = Number(state.yb), s = season(y), t = table[y];
  const games_ = sides.filter(x => x.y === y && x.type < 3);
  const card = (kicker, head, text, m) => `<article class="story">${m === undefined ? '' : face(m)}<p class="kick">${kicker}</p><h3>${head}</h3><p>${text}</p></article>`;
  const hi = maxBy(games_, x => x.pf), lo = maxBy(games_, x => -x.pf), blow = maxBy(games_, x => x.pf - x.pa);
  const scorer = maxBy(t, r => r.pf);
  const started = Object.entries(usage).map(([p, u]) => ({p: +p, rows: Object.values(u).filter(x => x.y === y)})).filter(x => x.rows.length).map(x => ({p: x.p, pts: sum(x.rows.map(r => r.started)), m: maxBy(x.rows, r => r.started).m}));
  const mvp = maxBy(started, x => x.pts);
  const dp = donePicks.filter(p => p.y === y), gem = maxBy(firstAdds.filter(a => a.y === y), a => a.pts), deal = gradedTrades.find(x => x.y === y);
  const cards = [
    card('Scoring title', esc(name(scorer.m)), `${num(scorer.pf, 0)} points.`, scorer.m),
    card('Last place', esc(name(t.at(-1).m)), `${t.at(-1).text}, as “${nameOr(t.at(-1).m, y)}”.`, t.at(-1).m),
    card('Best week', num(hi.pf, 2), `${mlink(hi.m)}, week ${hi.w}. ${gameButton(hi, 'Box score')}`),
    card('Worst week', num(lo.pf, 2), `${mlink(lo.m)}, week ${lo.w}. ${gameButton(lo, 'Box score')}`),
    card('Biggest beatdown', `by ${num(blow.pf - blow.pa, 1)}`, `${mlink(blow.m)} over ${mlink(blow.o)}. ${gameButton(blow, 'Box score')}`),
    mvp && card('League MVP', esc(pname(mvp.p)), `${num(mvp.pts, 0)} starting points, mostly for ${mlink(mvp.m)}.`),
    dp.length && card('Steal of the draft', esc(pname(maxBy(dp, p => p.value).p)), `${mlink(maxBy(dp, p => p.value).m)}, round ${maxBy(dp, p => p.value).round}.`),
    dp.length && card('Bust of the draft', esc(pname(maxBy(dp, p => -p.value).p)), `${mlink(maxBy(dp, p => -p.value).m)}, round ${maxBy(dp, p => -p.value).round}. ${num(maxBy(dp, p => -p.value).pts, 0)} points.`),
    gem && card('Pickup of the year', esc(pname(gem.p)), `${mlink(gem.m)}, ${num(gem.pts, 0)} points.`),
    deal && card('Trade of the year', `${num(deal.margin, 0)} point swing`, `${mlink(deal.parts[0].m)} over ${mlink(deal.parts[1].m)}, week ${deal.w}.`)
  ].filter(Boolean).join('');
  const champ = s.champion === null
    ? panel(`${y}: not decided yet`, 'The playoffs were still running when this data was pulled.', '')
    : `<section class="lead">${face(s.champion, 'lg')}<div><p class="kick">${y} champion</p><h3>${nameOr(s.champion, y)}</h3><p>${mlink(s.champion)} beat ${mlink(s.runnerUp)}.</p></div></section>`;
  return chips('yb', years.map(v => [v, v])) + champ + `<div class="stories small">${cards}</div>`
    + panel('Final standings', 'Regular season.', grid('ybt', [{h: '#', f: r => r.rank}, mcol('Manager', r => r.m), {h: 'Team name', l: 1, f: r => nameOr(r.m, y)}, {h: 'Record', f: r => r.text}, {h: 'Points', f: r => num(r.pf, 0)}, {h: 'Against', f: r => num(r.pa, 0)}], t))
    + panel('Playoff games', '', grid('ybp', [{h: 'Week', f: x => x.w}, mcol('Winner', x => x.m), {h: 'Score', f: x => `${num(x.pf, 2)} to ${num(x.pa, 2)}`}, mcol('Loser', x => x.o), {h: '', f: x => gameButton(x, 'Box score')}], games_.filter(x => x.type === 1 && x.pf >= x.pa).sort((a, b) => a.w - b.w)));
};

/* ---------- team name museum ---------- */
const nameRows = years.flatMap(y => table[y].map(r => ({...r, y, team: teamName(r.m, y)})));
views.names = () => {
  const named = nameRows.filter(r => r.team);
  const cols = [{h: 'Team name', l: 1, c: 'wrapcell', v: r => r.team, f: r => esc(r.team)}, mcol('Manager', r => r.m), {h: 'Season', v: r => r.y}, {h: 'Record', v: r => r.pct, f: r => r.text}];
  const wall = `<div class="scroll"><table class="board"><thead><tr><th class="l">Manager</th>${years.map(y => `<th>${y}</th>`).join('')}</tr></thead><tbody>${ids.map(m => `<tr><td class="l">${face(m)}${esc(name(m))}</td>${years.map(y => {
    const r = nameRows.find(x => x.m === m && x.y === y);
    return r ? `<td>${nameOr(m, y)}<small>${r.text}${season(y).champion === m ? ' 🏆' : ''}${lastPlace(y) === m ? ' 🚽' : ''}</small></td>` : '<td></td>';
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
  return panel('Every team name ever', 'Sleeper keeps one name per season, so mid-season changes are gone. 🏆 won the title. 🚽 finished last.', wall)
    + '<div class="two">'
    + panel('Names that delivered', 'Best records.', grid('goodn', cols, named.slice().sort((a, b) => b.pct - a.pct || b.pf - a.pf).slice(0, 8)))
    + panel('Names that did not', 'Worst records.', grid('badn', cols, named.slice().sort((a, b) => a.pct - b.pct || a.pf - b.pf).slice(0, 8)))
    + '</div>' + panel('Search the archive', '', grid('alln', cols, named, {sort: 2, limit: 20}));
};

/* ---------- rap sheets ---------- */
function sheet(m) {
  const s = stats.find(x => x.m === m), mine = sides.filter(x => x.m === m && x.type < 3);
  const mp = byValue.filter(p => p.m === m), rivals = ids.filter(o => o !== m).map(o => ({o, ...record(mine.filter(x => x.o === o))})).filter(r => r.g >= 4).sort((a, b) => b.pct - a.pct || b.g - a.g);
  const deals = gradedTrades.map(t => ({t, me: t.parts.findIndex(p => p.m === m)})).filter(x => x.me >= 0).map(x => ({...x.t, net: x.me === 0 ? x.t.margin : -x.t.margin, other: x.t.parts[1 - x.me].m}));
  const good = maxBy(deals, d => d.net), bad = maxBy(deals, d => -d.net);
  const win = maxBy(mine, x => x.pf - x.pa), loss = maxBy(mine, x => x.pa - x.pf), hi = maxBy(mine, x => x.pf), lo = maxBy(mine, x => -x.pf);
  const gem = maxBy(firstAdds.filter(a => a.m === m), a => a.pts), oops = regrets.find(r => r.m === m);
  const flop = firstAdds.filter(a => a.m === m && a.waiver && a.bid > 0).sort((a, b) => a.pts / a.bid - b.pts / b.bid || b.bid - a.bid)[0];
  const li = (label, text) => `<li><span>${label}</span>${text}</li>`;
  const brag = [
    mp.length && li('Best pick', `${plink(mp.at(-1).p)}, round ${mp.at(-1).round} in ${mp.at(-1).y}: ${num(mp.at(-1).pts, 0)} points`),
    li('Best week', `${num(hi.pf, 2)}, week ${hi.w} of ${hi.y}. ${gameButton(hi, 'Box score')}`),
    li('Biggest beatdown', `by ${num(win.pf - win.pa, 1)} over ${mlink(win.o)} in ${win.y}`),
    s.win.n && li('Longest heater', `${s.win.n} straight, ${span(s.win)}`),
    rivals.length && li('Favorite victim', `${mlink(rivals[0].o)}, ${rivals[0].text}`),
    good && good.net > 0 && li('Best trade', `+${num(good.net, 0)} against ${mlink(good.other)} in ${good.y}`),
    gem && li('Best pickup', `${plink(gem.p)} in ${gem.y}: ${num(gem.pts, 0)} points`)
  ].filter(Boolean).join('');
  const roast = [
    mp.length && li('Worst pick', `${plink(mp[0].p)}, round ${mp[0].round} in ${mp[0].y}: ${num(mp[0].pts, 0)} points`),
    li('Worst week', `${num(lo.pf, 2)}, week ${lo.w} of ${lo.y}. ${gameButton(lo, 'Box score')}`),
    li('Worst beating', `by ${num(loss.pa - loss.pf, 1)} from ${mlink(loss.o)} in ${loss.y}`),
    s.skid.n && li('Longest skid', `${s.skid.n} straight, ${span(s.skid)}`),
    rivals.length && li('Owned by', `${mlink(rivals.at(-1).o)}, ${rivals.at(-1).text}`),
    bad && bad.net < 0 && li('Worst trade', `${num(bad.net, 0)} against ${mlink(bad.other)} in ${bad.y}`),
    oops && li('Dropped too soon', `${plink(oops.p)} in ${oops.y}: ${num(oops.pts, 0)} points for other teams`),
    flop && li('Worst waiver bid', `$${flop.bid} on ${plink(flop.p)} in ${flop.y}: ${num(flop.pts, 0)} points`)
  ].filter(Boolean).join('');
  const names = years.filter(y => season(y).members.includes(m)).map(y => `<span class="badge chaos">${y}: ${nameOr(m, y)}</span>`).join('');
  return `<div class="two"><section class="sheet brag"><h2>Brag sheet</h2><ul>${brag}</ul></section><section class="sheet roast"><h2>Roast sheet</h2><ul>${roast}</ul></section></div>
    <section><h2>Former identities</h2><div class="badges">${names}</div></section>`;
}
const profile2 = views.manager;
views.manager = arg => {
  const body = profile2(arg);
  return body.replace('<section><h2>Season by season', sheet(Number(state.who)) + '<section><h2>Season by season');
};

/* ---------- tale of the tape ---------- */
function tape(a, b) {
  const s = m => stats.find(x => x.m === m), c = {[a]: career(a), [b]: career(b)};
  const rows = [['Titles', m => c[m].titles], ['Playoff trips', m => c[m].playoffs], ['Win rate', m => c[m].pct, pct], ['Points per game', m => c[m].ppg, v => num(v)],
    ['Best week', m => s(m).high.pf, v => num(v, 2)], ['Weeks as top scorer', m => s(m).crowns], ['150 point games', m => s(m).big], ['Longest win streak', m => s(m).win.n],
    ['Draft value', m => s(m).draft, signed], ['Trade value', m => s(m).net, signed], ['Last places', m => s(m).lasts.length, v => v, true], ['Weeks as worst scorer', m => s(m).duds, v => v, true],
    ['Games under 90', m => s(m).tiny, v => v, true], ['Losses a better lineup wins', m => s(m).choked, v => v, true]];
  let wa = 0, wb = 0;
  const body = rows.map(([label, f, fmt = v => v, low]) => {
    const x = f(a), y = f(b), aw = x !== y && (low ? x < y : x > y), bw = x !== y && !aw;
    wa += aw; wb += bw;
    return `<tr><td class="${aw ? 'won' : ''}">${fmt(x)}</td><th>${label}</th><td class="l ${bw ? 'won' : ''}">${fmt(y)}</td></tr>`;
  }).join('');
  return `<section><h2>Tale of the tape</h2><table class="tape"><thead><tr><td>${face(a, 'lg')}<br>${mlink(a)}</td><th><span class="score">${wa} – ${wb}</span><br>categories</th><td class="l">${face(b, 'lg')}<br>${mlink(b)}</td></tr></thead><tbody>${body}</tbody></table></section>`;
}
const duel = views.rivalries;
views.rivalries = () => {
  const body = duel(), a = Number(state.ha), b = Number(state.hb);
  return body + (a === b ? '' : tape(a, b));
};

/* ---------- players worth arguing about ---------- */
const stints = Object.entries(usage).flatMap(([p, u]) => {
  const by = {};
  Object.values(u).forEach(x => { const t = by[x.m] ||= {p: +p, m: x.m, starts: 0, pts: 0, yrs: 0}; t.starts += x.starts; t.pts += x.started; t.yrs++; });
  return Object.values(by);
});
const journeys = Object.entries(usage).map(([p, u]) => ({p: +p, n: new Set(Object.values(u).map(x => x.m)).size})).sort((a, b) => b.n - a.n);
const find = views.player;
views.player = arg => {
  const body = find(arg);
  if (arg !== undefined) return body;
  const seasons = Object.entries(usage).flatMap(([p, u]) => Object.values(u).map(x => ({...x, p: +p})));
  return body + '<div class="two">'
    + panel('Ride or die', 'Most starts for one manager.', grid('ride', [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m), {h: 'Starts', f: r => r.starts}, {h: 'Points', f: r => num(r.pts, 0)}], stints.slice().sort((a, b) => b.starts - a.starts).slice(0, 12)))
    + panel('Best player seasons', 'Most points started for one manager in a year.', grid('pseason', [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Points', f: r => num(r.started, 0)}], seasons.sort((a, b) => b.started - a.started).slice(0, 12)))
    + '</div>' + panel('Journeymen', 'Passed around the most managers.', grid('journey', [{h: 'Player', l: 1, f: r => plink(r.p)}, {h: 'Managers', f: r => r.n}], journeys.slice(0, 12)));
};

/* ---------- more ammunition for the fact card ---------- */
stats.forEach(s => {
  const m = mlink(s.m), mp = byValue.filter(p => p.m === s.m);
  mp.slice(0, 3).forEach(p => factPool.push(`${m} spent a round ${p.round} pick in ${p.y} on ${plink(p.p)} and got ${num(p.pts, 0)} points.`));
  if (s.skid.n > 2) factPool.push(`${m} once lost ${s.skid.n} straight, from ${span(s.skid)}.`);
  if (s.tiny) factPool.push(`${m} has failed to reach 90 points ${times(s.tiny)}.`);
  if (s.smashed) factPool.push(`${m} has been beaten by 40 or more ${times(s.smashed)}.`);
  years.filter(y => lastPlace(y) === s.m && teamName(s.m, y)).forEach(y => factPool.push(`In ${y}, “${esc(teamName(s.m, y))}” finished dead last. That was ${m}.`));
});
for (let i = factPool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [factPool[i], factPool[j]] = [factPool[j], factPool[i]]; }
