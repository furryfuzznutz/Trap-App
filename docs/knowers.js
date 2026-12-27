/* Ball knowledge: who actually knows what they're doing, and the biggest player games. */
const starts = sides.filter(s => s.type < 3).flatMap(s => lineup(s.y, s.w, s.m).filter(e => e[2] >= 0).map(e => ({p: e[0], pts: e[1], m: s.m, y: s.y, w: s.w, s})));
const bombs = starts.slice().sort((a, b) => b.pts - a.pts);
const startedThen = a => lineup(a.y, a.w, a.m).find(e => e[0] === a.p && e[2] >= 0);
const calls = adds.map(a => ({...a, day: startedThen(a)?.[1] ?? 0})).filter(a => a.day >= 18).sort((a, b) => b.day - a.day);
const draftedThatYear = new Set(D.drafts.map(d => d[0] + '-' + d[4]));
const finds = firstAdds.filter(a => !draftedThatYear.has(a.y + '-' + a.p) && a.pts >= 80).sort((a, b) => b.pts - a.pts);
const lateGems = donePicks.filter(p => p.round >= 10).sort((a, b) => b.pts - a.pts);
const perfect = sides.filter(s => s.type < 3 && s.best - s.pf < 0.005);

// One row per team per season, measured against that season's scoring average.
const teamSeasons = years.flatMap(y => {
  const avg = sum(table[y].map(r => r.pf)) / sum(table[y].map(r => r.g));
  const byPoints = table[y].slice().sort((a, b) => b.pf - a.pf).map(r => r.m);
  return table[y].map(r => ({...r, y, edge: r.pf / r.g - avg, ptsRank: byPoints.indexOf(r.m) + 1, champ: season(y).champion === r.m}));
});
const finals = D.seasons.filter(s => s.champion !== null).map(s => {
  const game = sides.filter(x => x.y === s.year && x.type === 1 && x.m === s.champion && x.o === s.runnerUp).sort((a, b) => b.w - a.w)[0];
  return game && {y: s.year, m: s.champion, game, hero: maxBy(starts.filter(e => e.s === game), e => e.pts)};
}).filter(Boolean).reverse();

const run = (m, inPlayoffs) => {
  let best = 0, n = 0;
  years.forEach(y => { n = season(y).playoffTeams.includes(m) === inPlayoffs ? n + 1 : 0; best = Math.max(best, n); });
  return best;
};

stats.forEach(s => {
  const c = career(s.m), mine = sides.filter(x => x.m === s.m && x.type < 3), own = starts.filter(x => x.m === s.m);
  const total = sum(own.map(x => x.pts));
  const homegrown = sum(own.filter(x => D.drafts.some(d => d[0] === x.y && d[3] === s.m && d[4] === x.p)).map(x => x.pts));
  s.eff = c.eff; s.allplay = c.expected / c.g; s.luck = c.luck;
  s.waiverPts = sum(firstAdds.filter(a => a.m === s.m).map(a => a.pts));
  s.late = sum(lateGems.filter(p => p.m === s.m).map(p => p.pts));
  s.perfect = perfect.filter(x => x.m === s.m).length;
  s.calls = calls.filter(a => a.m === s.m).length;
  s.finds = finds.filter(a => a.m === s.m).length;
  s.forty = own.filter(x => x.pts >= 35).length;
  s.homegrown = homegrown / total;
  s.benched = sum(mine.map(x => x.best - x.pf)) / mine.length;
  s.streak = run(s.m, true); s.drought = run(s.m, false);
  s.peak = maxBy(teamSeasons.filter(t => t.m === s.m), t => t.edge);
});

/* ---------- Ball Knowledge Index ---------- */
const SKILLS = [
  ['Scoring', 'allplay', 'How often your score would beat a random team that week'],
  ['Lineups', 'eff', 'Points started out of the most you could have'],
  ['Drafting', 'draft', 'Points above the average pick in each round'],
  ['Waivers', 'waiverPts', 'Starting points from your pickups'],
  ['Trading', 'net', 'Net starting points from trades']
];
stats.forEach(s => {
  s.skill = Object.fromEntries(SKILLS.map(([label, key]) => [label, Math.round(stats.filter(o => o[key] < s[key]).length / (stats.length - 1) * 100)]));
  s.bki = sum(Object.values(s.skill)) / SKILLS.length;
});
const knowers = stats.slice().sort((a, b) => b.bki - a.bki);

addAward('brain', 'Ball knower supreme', s => s.bki, v => num(v, 1), 'Top Ball Knowledge Index, out of 100');
addAward('brain', 'Perfect card', s => s.perfect, v => v, 'Weeks with the best possible lineup');
addAward('brain', 'Waiver wizard', s => s.waiverPts, v => num(v, 0), 'Starting points from pickups');
addAward('brain', 'Same week genius', s => s.calls, v => v, 'Added a player and got 18+ from them that very week');
addAward('brain', 'The scout', s => s.finds, v => v, 'Undrafted players found who gave 80+ starting points');
addAward('brain', 'Late round sniper', s => s.late, v => num(v, 0), 'Points from picks in round 10 or later');
addAward('brain', 'Boom hunter', s => s.forty, v => v, 'Starters who scored 35 or more');
addAward('brain', 'Homegrown', s => s.homegrown, v => pct(v), 'Share of points from players they drafted');
addAward('glory', 'Juggernaut', s => s.peak.edge, v => '+' + num(v), 'Best single season, points per game above average', false, s => `${s.peak.y}, ${s.peak.text}`);
addAward('glory', 'Dynasty mode', s => s.streak, v => v, 'Most playoff trips in a row');
addAward('shame', 'The drought', s => s.drought, v => v, 'Most seasons in a row without playoffs');
addAward('shame', 'Start/sit disaster', s => s.benched, v => num(v), 'Points left on the bench per game');
addAward('shame', 'Fraud watch', s => s.luck, v => '+' + num(v), 'Most wins above what their scoring earned');
addAward('chaos', 'The mercenary', s => s.homegrown, v => pct(v), 'Smallest share of points from their own draft picks', true);

/* ---------- pages ---------- */
const gameCols = [{h: 'Player', l: 1, f: r => `${plink(r.p)} <small>${esc(ppos(r.p))}</small>`}, {h: 'Points', f: r => `<b>${num(r.pts, 2)}</b>`}, mcol('Manager', r => r.m), {h: 'When', l: 1, f: r => gameButton(r.s, `${r.y} wk ${r.w}`)}];

views.knowers = () => {
  state.kt ||= 'index';
  const bar = chips('kt', [['index', 'The index'], ['calls', 'Genius moves'], ['teams', 'Greatest teams']]);
  if (state.kt === 'index') {
    const rows = knowers.map((s, i) => `<li><span class="rank">${i + 1}</span>${face(s.m, 'lg')}<div><b>${mlink(s.m)}</b>
      <div class="meter"><i style="width:${s.bki}%"></i></div>
      <div class="skills">${SKILLS.map(([label]) => `<span>${label} <b>${s.skill[label]}</b></span>`).join('')}</div></div><strong>${num(s.bki, 1)}</strong></li>`).join('');
    return bar + panel('The Ball Knowledge Index', 'Five skills, each scored 0 to 100 against the rest of the league across every season, then averaged. Titles and luck don’t count.', `<ol class="index">${rows}</ol><p class="note">${SKILLS.map(([l, , why]) => `<b>${l}:</b> ${why.toLowerCase()}.`).join(' ')}</p>`);
  }
  const who = `<div class="filters">${sel('km', 'Manager', mgrOpts())}</div>`;
  const mine = r => is('km', r.m);
  const move = [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m)];
  if (state.kt === 'calls') return bar + who
    + panel('Called it', 'Picked the player up and started them the same week.', grid('calls', [...move, {h: 'That week', f: r => `<b>${num(r.day, 1)}</b>`}, {h: 'When', f: r => `${r.y} wk ${r.w}`}], calls.filter(mine), {limit: 12}))
    + '<div class="two">'
    + panel('Found them first', 'Nobody drafted these players that year.', grid('finds', [...move, {h: 'Points', f: r => num(r.pts, 0)}, {h: 'Season', f: r => r.y}], finds.filter(mine), {limit: 10}))
    + panel('Late round lottery winners', 'Round 10 or later.', grid('gemsl', [...move, {h: 'Round', f: r => r.round}, {h: 'Points', f: r => num(r.pts, 0)}, {h: 'Season', f: r => r.y}], lateGems.filter(mine), {limit: 10}))
    + '</div>' + panel('Perfect lineups', 'Not one point left on the bench.', grid('perf', [mcol('Manager', s => s.m), {h: 'Score', v: s => s.pf, f: s => num(s.pf, 2)}, mcol('Opponent', s => s.o), {h: 'When', l: 1, f: s => gameButton(s, `${s.y} wk ${s.w}`)}], perfect.filter(mine).sort((a, b) => b.pf - a.pf), {limit: 10}));
  const cols = [mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Team name', l: 1, c: 'wrapcell', f: r => nameOr(r.m, r.y)}, {h: 'Record', f: r => r.text}, {h: 'Per game vs. average', f: r => (r.edge > 0 ? '+' : '') + num(r.edge)}, {h: '', f: r => r.champ ? '🏆' : ''}];
  return bar
    + panel('Greatest teams ever assembled', 'Scoring compared with the rest of that season.', grid('goat', cols, teamSeasons.slice().sort((a, b) => b.edge - a.edge).slice(0, 12)))
    + panel('Should have won it all', 'The best teams with no ring to show.', grid('robbedt', cols.slice(0, 5), teamSeasons.filter(t => !t.champ && season(t.y).champion !== null).sort((a, b) => b.edge - a.edge).slice(0, 8)))
    + panel('Paper champions?', 'Where each champion actually ranked.', grid('paper', [mcol('Champion', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Seed by record', f: r => r.rank}, {h: 'Rank in points', f: r => r.ptsRank}], teamSeasons.filter(t => t.champ).sort((a, b) => b.ptsRank - a.ptsRank)))
    + panel('The all-time dumpster fires', 'Lowest scoring against the rest of that season.', grid('worstt', cols.slice(0, 5), teamSeasons.slice().sort((a, b) => a.edge - b.edge).slice(0, 8)));
};

views.bombs = () => {
  state.pt ||= 'big';
  const bar = chips('pt', [['big', 'Monster games'], ['clutch', 'Playoff heroes'], ['duds', 'Stinkers']]);
  const filters = `<div class="filters">${sel('bm', 'Manager', mgrOpts())}${sel('by2', 'Season', yearOpts())}${sel('bp', 'Position', [['all', 'All positions'], ...['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(p => [p, p])])}</div>`;
  const ok = r => is('bm', r.m) && is('by2', r.y) && is('bp', ppos(r.p));
  if (state.pt === 'big') {
    const rows = bombs.filter(ok);
    const podium = rows.slice(0, 3).map((r, i) => `<article class="story award">${face(r.m, 'lg')}<p class="kick">No. ${i + 1}</p><div class="big">${num(r.pts, 1)}</div><h3>${esc(pname(r.p))}</h3><p>${mlink(r.m)}, week ${r.w} of ${r.y}. ${gameButton(r.s, 'Box score')}</p></article>`).join('');
    return bar + panel('Monster games', 'Biggest single weeks by a started player.', filters) + `<div class="stories">${podium}</div>` + panel('The rest of the top 50', '', grid('bombs', gameCols, rows.slice(3, 50), {limit: 12}));
  }
  if (state.pt === 'clutch') return bar
    + panel('Title game heroes', 'The champion’s best starter in each final.', grid('finals', [{h: 'Season', f: r => r.y}, mcol('Champion', r => r.m), {h: 'Hero', l: 1, f: r => plink(r.hero.p)}, {h: 'Points', f: r => num(r.hero.pts, 2)}, {h: 'Final', l: 1, f: r => gameButton(r.game, `${num(r.game.pf, 1)} to ${num(r.game.pa, 1)}`)}], finals))
    + panel('Biggest playoff games', '', filters + grid('pobombs', gameCols, bombs.filter(r => r.s.type === 1 && ok(r)), {limit: 15}));
  const duds = bombs.filter(r => !['K', 'DEF'].includes(ppos(r.p)) && r.pts <= 1 && ok(r)).sort((a, b) => a.pts - b.pts || (b.s.type - a.s.type) || b.y - a.y);
  return bar + panel('Stinkers', 'Started, then scored 1 point or less. Kickers and defenses are spared.', filters + grid('duds', gameCols, duds, {limit: 15}))
    + panel('Left on the bench', 'The biggest games nobody got credit for.', grid('benchb', [{h: 'Player', l: 1, f: r => plink(r.p)}, {h: 'Points', f: r => num(r.pts, 2)}, mcol('Manager', r => r.m), {h: 'When', f: r => `${r.y} wk ${r.w}`}],
      sides.filter(s => s.type < 3).flatMap(s => lineup(s.y, s.w, s.m).filter(e => e[2] < 0 && e[1] >= 30).map(e => ({p: e[0], pts: e[1], m: s.m, y: s.y, w: s.w}))).filter(ok).sort((a, b) => b.pts - a.pts), {limit: 12}));
};

/* ---------- headlines and facts ---------- */
const olderHeadlines = headlines;
headlines = () => {
  const out = olderHeadlines(), k = knowers[0], b = bombs[0];
  out.splice(1, 0,
    story('Ball knowledge', `${esc(name(k.m))} knows ball`, `Number one on the Ball Knowledge Index at ${num(k.bki, 1)} out of 100. ${mlink(knowers.at(-1).m)} is last at ${num(knowers.at(-1).bki, 1)}.`, '#knowers', 'See where you rank'),
    story('Monster game', `${esc(pname(b.p))} went for ${num(b.pts, 1)}`, `The biggest week any starter has had in this league. ${mlink(b.m)} got to enjoy it in week ${b.w} of ${b.y}.`, '#bombs', 'More monster games'));
  return out;
};

knowers.forEach((s, i) => {
  const m = mlink(s.m);
  factPool.push(`${m} ranks number ${i + 1} on the Ball Knowledge Index.`);
  if (s.perfect) factPool.push(`${m} has set a flawless lineup ${times(s.perfect)}.`);
  if (s.forty) factPool.push(`${m} has had a starter drop 35 or more ${times(s.forty)}.`);
});
calls.slice(0, 10).forEach(a => factPool.push(`${mlink(a.m)} grabbed ${plink(a.p)} and got ${num(a.day, 1)} points that same week in ${a.y}. Ball knowledge.`));
bombs.slice(0, 10).forEach(b => factPool.push(`${plink(b.p)} dropped ${num(b.pts, 1)} for ${mlink(b.m)} in week ${b.w} of ${b.y}.`));
finals.forEach(f => factPool.push(`${plink(f.hero.p)} scored ${num(f.hero.pts, 1)} in the ${f.y} final to help ${mlink(f.m)} get the ring.`));
for (let i = factPool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [factPool[i], factPool[j]] = [factPool[j], factPool[i]]; }
