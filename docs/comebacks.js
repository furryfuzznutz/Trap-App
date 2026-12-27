/* Down but never out: comebacks inside a week (replayed by NFL kickoff window) and across a season. */
const clock = t => { const [h, m] = t.split(':').map(Number); return `${(h + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };

// Replay one matchup. Returns the winner's view of each point where they trailed.
function replay(g) {
  const k = window.KICKS[g.y + '-' + g.w];
  if (!k || g.ap === g.bp) return null;
  const [m, o, pf, pa] = g.ap > g.bp ? [g.a, g.b, g.ap, g.bp] : [g.b, g.a, g.bp, g.ap];
  const starters = who => lineup(g.y, g.w, who).filter(e => e[2] >= 0).map(e => ({p: e[0], pts: e[1], slot: k.p[e[0]]}));
  const mine = starters(m), theirs = starters(o);
  // Skip the game if any points can't be placed in time.
  if ([...mine, ...theirs].some(e => e.slot === undefined && e.pts !== 0)) return null;
  const used = [...new Set([...mine, ...theirs].map(e => e.slot).filter(s => s !== undefined))].sort((a, b) => a - b);
  const upTo = (team, slot) => sum(team.filter(e => e.slot <= slot).map(e => e.pts));
  const left = (team, slot) => team.filter(e => e.slot > slot).length;
  const points = used.slice(0, -1).map(slot => ({
    slot, gap: upTo(theirs, slot) - upTo(mine, slot), mineLeft: left(mine, slot), theirsLeft: left(theirs, slot),
    day: k.slots[slot][0], time: k.slots[slot][1], date: k.slots[slot][2],
    hero: maxBy(mine.filter(e => e.slot > slot), e => e.pts)
  }));
  const lastDate = used.length ? k.slots[used.at(-1)][2] : null;
  const eve = points.filter(x => x.date < lastDate).at(-1);
  return {g, y: g.y, w: g.w, type: g.type, m, o, pf, pa, points, eve,
    side: sides.find(s => s.g === g && s.m === m), lastDay: eve ? k.slots[used.at(-1)][0] : null};
}
const replays = games.filter(g => g.type < 3).map(replay).filter(Boolean);
const skipped = games.filter(g => g.type < 3 && g.ap !== g.bp).length - replays.length;

// Behind with no more players left than the other side: no excuses, just a comeback.
const neverOut = replays.map(r => {
  const x = maxBy(r.points.filter(p => p.gap > 0 && p.mineLeft > 0 && p.mineLeft <= p.theirsLeft), p => p.gap);
  return x && {...r, ...x};
}).filter(Boolean).sort((a, b) => b.gap - a.gap);
const finalDay = replays.filter(r => r.eve && r.eve.gap > 0 && r.lastDay === 'Monday').map(r => ({...r, ...r.eve})).sort((a, b) => b.gap - a.gap);
const oneMan = replays.map(r => {
  const x = maxBy(r.points.filter(p => p.gap > 0 && p.mineLeft === 1), p => p.gap);
  return x && {...r, ...x};
}).filter(Boolean).sort((a, b) => b.gap - a.gap);

/* Season long: track every team's record and place after each regular season week. */
const journeys_ = years.flatMap(y => {
  const last = Math.max(...reg.filter(s => s.y === y).map(s => s.w));
  const weeks = Array.from({length: last}, (_, i) => i + 1).map(w => season(y).members.map(m => ({m, ...record(reg.filter(s => s.y === y && s.m === m && s.w <= w))}))
    .sort((a, b) => b.pct - a.pct || b.pf - a.pf));
  return season(y).members.map(m => {
    const path = weeks.map((rows, i) => ({wk: i + 1, place: rows.findIndex(r => r.m === m) + 1, ...rows.find(r => r.m === m)}));
    const later = path.filter(p => p.wk >= 3);
    return {m, y, path, end: path.at(-1),
      low: maxBy(later, p => p.place * 100 + p.wk), high: maxBy(later, p => -p.place * 100 + p.wk),
      under: Math.max(...path.map(p => p.l - p.w)),
      made: season(y).playoffTeams.includes(m), champ: season(y).champion === m};
  });
});
const escapes = journeys_.filter(j => j.made && j.low.place > season(j.y).playoffTeams.length).sort((a, b) => b.low.place - a.low.place || b.under - a.under);
const falls = journeys_.filter(j => !j.made && j.high.place <= 3).sort((a, b) => a.high.place - b.high.place || b.end.place - a.end.place);
const cinderellas = journeys_.filter(j => j.champ).sort((a, b) => b.end.place - a.end.place);

const cameBack = [{h: 'Trailed by', v: r => r.gap, f: r => `<b class="gold">${num(r.gap, 1)}</b>`}, mcol('Comeback by', r => r.m), mcol('Against', r => r.o),
  {h: 'As of', l: 1, f: r => `${r.day} ${clock(r.time)} games`}, {h: 'Players left', f: r => `${r.mineLeft} v ${r.theirsLeft}`},
  {h: 'Hero', l: 1, f: r => r.hero ? `${plink(r.hero.p)} <small>${num(r.hero.pts, 1)}</small>` : '–'},
  {h: 'Final', f: r => `${num(r.pf, 1)} to ${num(r.pa, 1)}`}, {h: 'When', l: 1, f: r => gameButton(r.side, `${r.y} wk ${r.w}`)}];
const lead1 = (r, kicker) => `<section class="lead">${face(r.m, 'lg')}<div><p class="kick">${kicker}</p><h3>Down ${num(r.gap, 1)}. Won anyway.</h3>
  <p>After the ${r.day} ${clock(r.time)} games in week ${r.w} of ${r.y}, ${mlink(r.m)} trailed ${mlink(r.o)} with ${r.mineLeft} player${r.mineLeft === 1 ? '' : 's'} left to their ${r.theirsLeft}. Final: ${num(r.pf, 2)} to ${num(r.pa, 2)}. ${gameButton(r.side, 'Box score')}</p></div></section>`;

views.comebacks = () => {
  state.cb ||= 'week';
  const bar_ = chips('cb', [['week', 'Never out'], ['night', 'Monday night miracles'], ['one', 'One man left'], ['season', 'Season resurrections']]);
  const who = `<div class="filters">${sel('cbm', 'Manager', mgrOpts())}${sel('cby', 'Season', yearOpts())}</div>`;
  const ok = r => is('cby', r.y) && (state.cbm === undefined || state.cbm === 'all' || [r.m, r.o].includes(+state.cbm));
  const how = `Matchups are replayed by NFL kickoff window, counting each player’s points once that window is over. ${skipped} game${skipped === 1 ? '' : 's'} couldn’t be replayed and ${skipped === 1 ? 'is' : 'are'} left out.`;
  if (state.cb === 'week') return bar_ + (neverOut[0] ? lead1(neverOut[0], 'The greatest comeback in league history') : '')
    + panel('Down but never out', `Behind, with no more players left than the other side, and still won. ${how}`, who + grid('cbw', cameBack, neverOut.filter(ok), {limit: 15}));
  if (state.cb === 'night') return bar_ + panel('Monday night miracles', `Losing when Monday’s games kicked off, and won anyway. Check the players left before you brag. ${how}`, who + grid('cbn', cameBack, finalDay.filter(ok), {limit: 15}));
  if (state.cb === 'one') return bar_ + panel('One man left, no problem', `Trailing with a single starter still to play. ${how}`, who + grid('cbo', cameBack, oneMan.filter(ok), {limit: 15}));
  const rec = p => `${p.text} <small>${ordinal(p.place)} after week ${p.wk}</small>`;
  return bar_
    + panel('Back from the dead', 'Made the playoffs after sitting outside the playoff places in week 3 or later.', grid('esc', [mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Low point', l: 1, f: r => rec(r.low)}, {h: 'Finished', l: 1, f: r => `${r.end.text} <small>${ordinal(r.end.place)}</small>`}, {h: '', f: r => r.champ ? '🏆 Won it all' : ''}], escapes, {limit: 12}))
    + panel('Champions from the back', 'Each title winner’s regular season, lowest seed first.', grid('cind', [mcol('Champion', r => r.m), {h: 'Season', f: r => r.y}, {h: 'Seed', f: r => r.end.place}, {h: 'Worst spot after week 3', l: 1, f: r => rec(r.low)}], cinderellas))
    + panel('The great collapses', 'Sat top three in week 3 or later, then missed the playoffs.', grid('fall', [mcol('Manager', r => r.m), {h: 'Season', f: r => r.y}, {h: 'High point', l: 1, f: r => rec(r.high)}, {h: 'Finished', l: 1, f: r => `${r.end.text} <small>${ordinal(r.end.place)}</small>`}], falls, {limit: 12}));
};
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

/* ---------- awards, headline, facts ---------- */
stats.forEach(s => {
  s.comebacks = finalDay.filter(r => r.m === s.m).length;
  s.blown = finalDay.filter(r => r.o === s.m).length;
  s.deepest = maxBy(neverOut.filter(r => r.m === s.m), r => r.gap) || null;
});
addAward('glory', 'Comeback kid', s => s.comebacks, v => v, 'Wins after trailing going into Monday night');
addAward('glory', 'Never say die', s => s.deepest ? s.deepest.gap : null, v => num(v, 1), 'Biggest deficit overcome with no extra players left', false, s => `week ${s.deepest.w}, ${s.deepest.y}`);
addAward('shame', 'Choke artist', s => s.blown, v => v, 'Losses after leading going into Monday night');

const olderNews = headlines;
headlines = () => {
  const out = olderNews(), r = neverOut[0];
  if (r) out.splice(1, 0, story('Down but never out', `${esc(name(r.m))} came back from ${num(r.gap, 1)} down`, `Week ${r.w} of ${r.y}, against ${mlink(r.o)}, with ${r.mineLeft} player${r.mineLeft === 1 ? '' : 's'} left to their ${r.theirsLeft}.`, '#comebacks', 'Every comeback'));
  return out;
};
neverOut.slice(0, 10).forEach(r => factPool.push(`${mlink(r.m)} trailed ${mlink(r.o)} by ${num(r.gap, 1)} in week ${r.w} of ${r.y} and still won.`));
for (let i = factPool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [factPool[i], factPool[j]] = [factPool[j], factPool[i]]; }
NAV.find(n => n[0] === 'History')[1].splice(1, 0, ['comebacks', 'Comebacks']);
