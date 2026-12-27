/* Headlines, trade court and awards. Everything is computed from the same data as the other views. */
const mlink = m => `<a href="#manager-${m}">${esc(name(m))}</a>`;
const plink = p => `<a href="#player-${p}">${esc(pname(p))}</a>`;
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
const maxBy = (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0];
const signed = v => (v > 0 ? '+' : '') + num(v, 0);

// Points a player scored in one manager's starting lineup, from a given week to season's end.
function startedFor(p, m, y, from = 1) {
  let total = 0;
  for (let w = from; w <= season(y).lastWeek; w++) {
    const e = lineup(y, w, m).find(x => x[0] === p && x[2] >= 0);
    if (e) total += e[1];
  }
  return total;
}

const done = y => season(y).lastWeek >= season(y).playoffStart - 1;

/* ---------- trades ---------- */
const trades = D.moves.filter(mv => mv.t === 'trade').map(mv => {
  const parts = list(mv.teams).map(m => {
    const players = list(mv.adds).filter(x => x[1] === m).map(([p]) => ({p, pts: startedFor(p, m, mv.y, mv.w)}));
    const gotPicks = list(mv.picks).filter(x => x[3] === m).map(([y, round, , , orig]) => {
      const d = D.drafts.find(d => d[0] === y && d[2] === round && d[5] === orig);
      return {y, round, p: d ? d[4] : null, pts: d && d[3] === m ? startedFor(d[4], m, y) : 0, flipped: !!d && d[3] !== m};
    });
    const cash = sum(list(mv.cash).filter(x => x[1] === m).map(x => x[2]));
    return {m, players, picks: gotPicks, cash, pts: sum([...players, ...gotPicks].map(x => x.pts))};
  }).sort((a, b) => b.pts - a.pts);
  // A trade involving a pick from a draft that hasn't happened can't be graded yet.
  const pending = parts.some(s => s.picks.some(k => k.p === null));
  // Two managers trading a whole draft's worth of picks is a change of draft position, so it isn't a win or loss.
  const swap = parts.every(s => !s.players.length && s.picks.length >= 10);
  const graded = !swap && parts.length === 2 && !pending && parts.some(s => s.players.length || s.picks.length);
  return {y: mv.y, w: mv.w, time: mv.time, parts, pending, graded, swap, margin: parts.length === 2 ? parts[0].pts - parts[1].pts : 0};
});
const gradedTrades = trades.filter(t => t.graded).sort((a, b) => b.margin - a.margin);
const DECIDED = 25; // a smaller gap than this is called a wash
const traders = ids.map(m => {
  const mine = gradedTrades.filter(t => t.parts.some(s => s.m === m));
  const net = t => t.parts[0].m === m ? t.margin : -t.margin;
  return {m, n: trades.filter(t => t.parts.some(s => s.m === m)).length, won: mine.filter(t => net(t) >= DECIDED).length,
    lost: mine.filter(t => net(t) <= -DECIDED).length, net: sum(mine.map(net))};
});

const haul = s => [
  ...s.players.map(x => `${plink(x.p)} <small>${num(x.pts, 0)}</small>`),
  ...s.picks.map(k => `${k.y} round ${k.round} pick${k.p === null ? ' <small>not drafted yet</small>' : k.flipped ? ' <small>moved on before the draft</small>' : ` (${plink(k.p)} <small>${num(k.pts, 0)}</small>)`}`),
  ...(s.cash ? [`$${s.cash} waiver money`] : [])].join(', ') || 'nothing that shows up';
const tradeCard = (t, label) => `<article class="deal"><p class="kick">${label || `${t.y}, week ${t.w}`}</p>
  ${t.parts.map((s, i) => `<div class="${t.graded && i === 0 && t.margin >= DECIDED ? 'winner' : ''}"><span class="pts">${num(s.pts, 0)}</span>${face(s.m)}${mlink(s.m)}<p>got ${haul(s)}</p></div>`).join('')}</article>`;

/* ---------- waivers and drops ---------- */
const adds = D.moves.filter(mv => mv.t === 'waiver' || mv.t === 'free_agent').flatMap(mv =>
  list(mv.adds).map(([p, m]) => ({p, m, y: mv.y, w: mv.w, bid: mv.bid || 0, waiver: mv.t === 'waiver', pts: startedFor(p, m, mv.y, mv.w)})));
// One row per player, manager and season so a re-added kicker isn't counted twice.
const firstAdds = Object.values(adds.reduce((o, a) => { const k = `${a.p}-${a.m}-${a.y}`; if (!o[k] || a.w < o[k].w) o[k] = {...a, bid: Math.max(a.bid, o[k]?.bid || 0)}; else o[k].bid = Math.max(o[k].bid, a.bid); return o; }, {}));
const regrets = Object.values(D.moves.filter(mv => mv.t !== 'trade').flatMap(mv => list(mv.drops).map(([p, m]) => {
  const others = season(mv.y).members.filter(o => o !== m).map(o => ({o, pts: startedFor(p, o, mv.y, mv.w)}));
  return {p, m, y: mv.y, w: mv.w, pts: sum(others.map(x => x.pts)), to: maxBy(others, x => x.pts).o};
})).reduce((o, r) => { const k = `${r.p}-${r.m}-${r.y}`; if (!o[k] || r.pts > o[k].pts) o[k] = r; return o; }, {})).sort((a, b) => b.pts - a.pts);

// Games where a player you traded away started against you later that season.
const revenge = trades.filter(t => t.parts.length === 2).flatMap(t => t.parts.flatMap((s, i) => {
  const from = t.parts[1 - i].m;
  return sides.filter(g => g.y === t.y && g.w >= t.w && g.m === s.m && g.o === from).flatMap(g =>
    s.players.map(x => ({p: x.p, m: from, by: s.m, g, pts: (lineup(g.y, g.w, s.m).find(e => e[0] === x.p && e[2] >= 0) || [0, 0])[1]})));
})).filter(r => r.pts > 0).sort((a, b) => b.pts - a.pts);

/* ---------- schedules, rivalries, drafts ---------- */
const reg = sides.filter(s => s.type === 0);
const swaps = years.flatMap(y => season(y).members.flatMap(m => season(y).members.filter(o => o !== m).map(o => {
  let w = 0, l = 0;
  reg.filter(s => s.y === y && s.m === o).forEach(x => {
    const me = reg.find(s => s.y === y && s.w === x.w && s.m === m);
    // If the borrowed opponent that week is yourself, play the schedule's owner instead.
    const theirs = x.o === m ? x.pf : x.pa;
    if (me && me.pf > theirs) w++; else if (me && me.pf < theirs) l++;
  });
  const real = table[y].find(r => r.m === m);
  return {y, m, o, w, l, real, diff: w - real.w};
})));
const owners = ids.flatMap(m => ids.filter(o => o !== m).map(o => ({m, o, ...record(sides.filter(s => s.m === m && s.o === o && s.type < 3))})))
  .filter(r => r.g >= 6).sort((a, b) => b.pct - a.pct || b.g - a.g);
const loyal = Object.values(D.drafts.reduce((o, d) => { const k = d[3] + '-' + d[4]; (o[k] ||= {m: d[3], p: d[4], yrs: []}).yrs.push(d[0]); return o; }, {}))
  .sort((a, b) => b.yrs.length - a.yrs.length);
const busts = picks.filter(p => p.round <= 2 && done(p.y)).sort((a, b) => a.pts - b.pts);
// Draft value: each pick against the average of that round in that draft.
const roundAvg = {};
picks.forEach(p => (roundAvg[p.y + '-' + p.round] ||= []).push(p.pts));
const draftValue = m => sum(picks.filter(p => p.m === m && done(p.y)).map(p => p.pts - sum(roundAvg[p.y + '-' + p.round]) / roundAvg[p.y + '-' + p.round].length));

/* ---------- awards ---------- */
const stats = ids.map(m => {
  const c = career(m), mine = sides.filter(s => s.m === m && s.type < 3), r = reg.filter(s => s.m === m), po = sides.filter(s => s.m === m && s.type === 1);
  const wk = s => weekScores[s.y + '-' + s.w];
  const above = s => wk(s).filter(v => v > s.pf).length;
  const scores = r.map(s => s.pf), avg = sum(scores) / scores.length;
  const starters = r.flatMap(s => lineup(s.y, s.w, m).filter(e => e[2] >= 0).map(e => ({p: e[0], pts: e[1], share: e[1] / s.pf, s})));
  const posPg = pos => sum(starters.filter(e => ppos(e.p) === pos).map(e => e.pts)) / r.length;
  const winPct = rows => rows.length ? record(rows).pct : 0;
  const moves = D.moves.filter(mv => mv.t !== 'commissioner' && list(mv.teams).includes(m));
  const tr = traders.find(t => t.m === m);
  return {m, titles: c.titles, seconds: c.seconds, ppg: c.ppg,
    poPct: po.length >= 3 ? winPct(po) : null, poText: record(po).text,
    crowns: r.filter(s => above(s) === 0).length,
    duds: r.filter(s => s.pf === Math.min(...wk(s))).length,
    high: maxBy(mine, s => s.pf), low: maxBy(mine, s => -s.pf),
    robbed: r.filter(s => s.pf < s.pa && above(s) <= 2).length,
    gifted: r.filter(s => s.pf > s.pa && above(s) >= wk(s).length - 3).length,
    heartbreak: mine.filter(s => s.pa > s.pf && s.pa - s.pf < 3).length,
    clutch: record(mine.filter(s => Math.abs(s.pf - s.pa) < 5)),
    choked: mine.filter(s => s.pf < s.pa && s.best > s.pa).length,
    faced: c.pa / c.g,
    fade: winPct(r.filter(s => s.w <= 4)) - winPct(r.filter(s => s.w > 4)),
    swing: Math.sqrt(sum(scores.map(v => (v - avg) ** 2)) / scores.length),
    draft: draftValue(m), net: tr.net, trades: tr.n,
    moves: moves.length, spent: sum(moves.filter(mv => mv.t === 'waiver').map(mv => mv.bid || 0)),
    goose: starters.filter(e => e.pts <= 0).length,
    kick: posPg('K'), qb: posPg('QB'), def: posPg('DEF'),
    army: maxBy(starters, e => e.share),
    haunted: sum(revenge.filter(x => x.m === m).map(x => x.pts))};
});

const when = s => `week ${s.w}, ${s.y}`;
// [group, title, value (null = not eligible), format, explanation, lowest wins, extra line about the winner]
const AWARDS = [
  ['glory', 'Ring leader', s => s.titles, v => v, 'Championships won'],
  ['glory', 'Scoring machine', s => s.ppg, v => num(v), 'Points per regular season game'],
  ['glory', 'Big game hunter', s => s.poPct, v => pct(v), 'Playoff win rate (3 games minimum)', false, s => `${s.poText} in the playoffs`],
  ['glory', 'Weekly crown', s => s.crowns, v => v, 'Weeks as the top scorer'],
  ['glory', 'Nuclear week', s => s.high.pf, v => num(v, 2), 'Biggest single score', false, s => when(s.high)],
  ['glory', 'Ice in the veins', s => s.clutch.pct, v => pct(v), 'Win rate in games decided by under 5', false, s => `${s.clutch.text} in those games`],
  ['glory', 'Draft wizard', s => s.draft, signed, 'Points above the average pick in the same round'],
  ['glory', 'Fleece king', s => s.net, signed, 'Net starting points from trades'],
  ['glory', 'Quarterback whisperer', s => s.qb, v => num(v), 'Points per game from started QBs'],
  ['glory', 'Leg day legend', s => s.kick, v => num(v), 'Points per game from kickers. Someone had to'],
  ['glory', 'Brick wall', s => s.def, v => num(v), 'Points per game from team defenses'],
  ['shame', 'Always the bridesmaid', s => s.seconds, v => v, 'Title game losses'],
  ['shame', 'Playoff choker', s => s.poPct, v => pct(v), 'Worst playoff win rate (3 games minimum)', true, s => `${s.poText} in the playoffs`],
  ['shame', 'Basement dweller', s => s.duds, v => v, 'Weeks as the lowest scorer'],
  ['shame', 'Rock bottom', s => s.low.pf, v => num(v, 2), 'Lowest single score', true, s => when(s.low)],
  ['shame', 'Bench boss', s => s.choked, v => v, 'Losses a better lineup would have won'],
  ['shame', 'Draft dunce', s => s.draft, signed, 'Points below the average pick in the same round', true],
  ['shame', 'Charity of the year', s => s.net, signed, 'Net starting points given away in trades', true],
  ['shame', 'Goose egg farmer', s => s.goose, v => v, 'Starters who scored zero or less'],
  ['shame', 'September champion', s => s.fade, v => pct(v), 'Biggest win rate drop after week 4'],
  ['shame', 'Haunted by exes', s => s.haunted, v => num(v, 0), 'Points scored against them by players they traded away'],
  ['chaos', 'Most robbed', s => s.robbed, v => v, 'Losses with a top three score'],
  ['chaos', 'Horseshoe', s => s.gifted, v => v, 'Wins with a bottom three score'],
  ['chaos', 'Heartbreak hotel', s => s.heartbreak, v => v, 'Losses by less than 3 points'],
  ['chaos', 'Public enemy', s => s.faced, v => num(v), 'Points per game opponents throw at them'],
  ['chaos', 'Roller coaster', s => s.swing, v => '±' + num(v), 'Typical weekly scoring swing'],
  ['chaos', 'Metronome', s => s.swing, v => '±' + num(v), 'Smallest weekly scoring swing', true],
  ['chaos', 'One man army', s => s.army.share, v => pct(v), 'Biggest share of a team score from one player', false, s => `${pname(s.army.p)}, ${when(s.army.s)}`],
  ['chaos', 'Trade addict', s => s.trades, v => v, 'Trades made'],
  ['chaos', 'Big spender', s => s.spent, v => '$' + v, 'Waiver money spent'],
  ['chaos', 'Can’t sit still', s => s.moves, v => v, 'Roster moves'],
  ['chaos', 'Set it and forget it', s => s.moves, v => v, 'Fewest roster moves', true]
].map(([group, title, val, fmt, why, low, extra]) => {
  const rank = stats.filter(s => val(s) !== null).sort((a, b) => low ? val(a) - val(b) : val(b) - val(a));
  return {group, title, val, fmt, why, extra, rank, winners: rank.filter(s => val(s) === val(rank[0]))};
});

const awardCard = a => {
  const w = a.winners[0];
  return `<article class="story award row ${a.group}"><h3>${a.title}</h3>
    <div>${a.winners.map(s => face(s.m, 'lg')).join(' ')}</div>
    <div class="who">${a.winners.map(s => mlink(s.m)).join(' & ')}</div>
    <div class="big">${a.fmt(a.val(w))}</div>
    <p>${a.why}${a.extra && a.winners.length === 1 ? `<br>${esc(a.extra(w))}` : ''}</p>
    <details><summary>Where everyone ranks</summary><ol>${a.rank.map((s, i) => `<li>${i + 1}.&nbsp; ${face(s.m)}${mlink(s.m)}<b>${a.fmt(a.val(s))}</b></li>`).join('')}</ol></details></article>`;
};

/* ---------- did you know ---------- */
function facts() {
  const f = [];
  stats.forEach(s => {
    const m = mlink(s.m);
    f.push(`${m} has been the week’s top scorer ${times(s.crowns)} and dead last ${times(s.duds)}.`);
    if (s.robbed) f.push(`${m} has put up a top three score and still lost ${times(s.robbed)}.`);
    if (s.gifted) f.push(`${m} has won with a bottom three score ${times(s.gifted)}. Sometimes you just get lucky.`);
    if (s.heartbreak) f.push(`${m} has lost by less than 3 points ${times(s.heartbreak)}.`);
    f.push(`${m} has left a winning lineup on the bench ${times(s.choked)}.`);
    f.push(`${m} has started a player who scored zero or less ${times(s.goose)}.`);
    f.push(`${m}’s best week ever: ${num(s.high.pf, 2)}. The worst: ${num(s.low.pf, 2)}.`);
    f.push(`${plink(s.army.p)} once scored ${pct(s.army.share)} of ${m}’s entire team total (${when(s.army.s)}).`);
    const sw = maxBy(swaps.filter(x => x.m === s.m && season(x.y).complete), x => x.diff);
    if (sw.diff > 1) f.push(`Swap schedules with ${mlink(sw.o)} and ${m} goes ${sw.w}-${sw.l} in ${sw.y}, up from ${sw.real.text}.`);
  });
  owners.slice(0, 12).forEach(r => f.push(`${mlink(r.m)} is ${r.text} all time against ${mlink(r.o)}.`));
  loyal.slice(0, 10).forEach(l => f.push(`${mlink(l.m)} has drafted ${plink(l.p)} ${times(l.yrs.length)}. Get a room.`));
  regrets.slice(1, 12).forEach(r => f.push(`${mlink(r.m)} dropped ${plink(r.p)} in ${r.y}. Other teams got ${num(r.pts, 0)} points out of it.`));
  busts.slice(1, 10).forEach(b => f.push(`${mlink(b.m)} burned a round ${b.round} pick in ${b.y} on ${plink(b.p)}: ${num(b.pts, 0)} points.`));
  revenge.slice(0, 8).forEach(r => f.push(`Revenge game: ${mlink(r.m)} traded ${plink(r.p)}, who then hung ${num(r.pts)} on them for ${mlink(r.by)} in ${when(r.g)}.`));
  firstAdds.filter(a => a.waiver && a.bid >= 40 && a.pts < 5).slice(0, 8).forEach(a => f.push(`${mlink(a.m)} paid $${a.bid} for ${plink(a.p)} in ${a.y} and got ${num(a.pts, 0)} points.`));
  return f;
}
const factPool = facts().map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
let factAt = 0;
function nextFact() {
  factAt = (factAt + 1) % factPool.length;
  $('fact').outerHTML = `<p id="fact">${factPool[factAt]}</p>`;
  $('factno').textContent = `${factAt + 1} of ${factPool.length}`;
}

/* ---------- headlines ---------- */
const story = (kicker, head, text, href, more, who) => ({kicker, head, text, href, more, who});
const storyBody = s => `<p class="kick">${s.kicker}</p><h3>${s.head}</h3><p>${s.text}</p>${s.href ? `<p><a href="${s.href}">${s.more} →</a></p>` : ''}`;

function headlines() {
  const out = [];
  const now = years.at(-1), champs = D.seasons.filter(s => s.champion !== null), reigning = champs.at(-1);
  const winless = table[now].find(r => r.w === 0 && r.g >= 8);
  if (winless) out.push(story(`${now} season`, reigning.champion === winless.m ? `From the throne to 0-${winless.l}` : `0-${winless.l}. Not a misprint.`,
    `${mlink(winless.m)} ${reigning.champion === winless.m ? `won the ${reigning.year} title, then ` : ''}lost all ${winless.l} regular season games in ${now}.`, `#manager-${winless.m}`, 'Relive the collapse', winless.m));
  else out.push(story(`${reigning.year} season`, `${esc(name(reigning.champion))} takes the crown`, `${mlink(reigning.champion)} beat ${mlink(reigning.runnerUp)} for the title.`, `#manager-${reigning.champion}`, 'See the champion', reigning.champion));
  const rob = gradedTrades[0];
  if (rob) {
    const [w, l] = rob.parts;
    out.push(story('Trade court', `Grand larceny in ${rob.y}`, `${mlink(w.m)} got ${num(w.pts, 0)} starting points out of a week ${rob.w} deal. ${mlink(l.m)} got ${num(l.pts, 0)}.`, '#court', 'See the evidence'));
  }
  const king = maxBy(traders, t => t.net), mark = maxBy(traders, t => -t.net);
  out.push(story('Trade court', `${esc(name(king.m))} is the fleece king`, `Up ${num(king.net, 0)} points across every graded trade. ${mlink(mark.m)} is down ${num(-mark.net, 0)} and should stop answering the phone.`, '#court', 'Trade rankings'));
  const nearly = ids.map(m => career(m)).filter(c => !c.titles).sort((a, b) => b.seconds - a.seconds || b.playoffs - a.playoffs)[0];
  if (nearly) out.push(story('Ringless', `${nearly.playoffs} playoff trips. Zero rings.`, `${mlink(nearly.m)} is ${nearly.text} in the regular season with ${nearly.seconds} runner-up finish${nearly.seconds === 1 ? '' : 'es'}. Still waiting.`, `#manager-${nearly.m}`, 'Feel the pain'));
  const sw = maxBy(swaps.filter(s => season(s.y).complete), s => s.diff);
  out.push(story('Schedule screw job', `${sw.real.text} could have been ${sw.w}-${sw.l}`, `Give ${mlink(sw.m)} the schedule ${mlink(sw.o)} had in ${sw.y} and ${sw.diff} more wins appear.`, '#awards', 'More bad luck'));
  const own = owners[0];
  out.push(story('Ownership papers', `${esc(name(own.m))} owns ${esc(name(own.o))}`, `${own.text} all time. Less a rivalry, more a subscription.`, '#rivalries', 'Check your matchups'));
  const oops = regrets[0];
  out.push(story('Instant regret', `${esc(name(oops.m))} let ${esc(pname(oops.p))} walk`, `Dropped in week ${oops.w} of ${oops.y}. Other lineups got ${num(oops.pts, 0)} points out of it, mostly ${mlink(oops.to)}’s.`, '#court', 'More regrets'));
  const rev = revenge[0];
  if (rev) out.push(story('Revenge game', `${esc(pname(rev.p))} remembers`, `${mlink(rev.m)} traded ${plink(rev.p)} to ${mlink(rev.by)}, then gave up ${num(rev.pts)} points to that player in ${when(rev.g)}.`));
  const swapped = trades.find(t => t.swap && !t.pending);
  if (swapped) {
    const [a, b] = swapped.parts;
    out.push(story('Blockbuster', 'They traded entire drafts', `${mlink(a.m)} and ${mlink(b.m)} swapped all ${a.picks.length} of their ${swapped.y} picks. One side produced ${num(a.pts, 0)} starting points, the other ${num(b.pts, 0)}.`, '#court', 'Look it up'));
  }
  const bench = sides.filter(s => s.type === 1 && s.pf < s.pa && s.best > s.pa);
  const worst = maxBy(bench, s => s.y * 100 + s.w);
  if (worst) out.push(story('Playoff self-sabotage', 'The winning lineup was on the bench', `${mlink(worst.m)} lost a ${worst.y} playoff game ${num(worst.pf)} to ${num(worst.pa)}. Their best lineup scored ${num(worst.best)}. ${gameButton(worst, 'Box score')}.`));
  const bust = busts[0];
  out.push(story('Draft disaster', `Round ${bust.round}. ${num(bust.pts, 0)} points.`, `${mlink(bust.m)} spent pick ${bust.no} of the ${bust.y} draft on ${plink(bust.p)}.`, '#drafts', 'Every draft'));
  return out;
}

views.news = () => {
  const [lead, ...rest] = headlines();
  const shown = state.allNews ? rest : rest.slice(0, 4);
  return `<div class="fact" id="factcard" role="button" tabindex="0" aria-label="Show another fact">
      <div class="meta"><span>Did you know?</span><span id="factno">${factAt + 1} of ${factPool.length}</span></div>
      <p id="fact">${factPool[factAt]}</p><div class="meta"><span></span><span>Tap for another →</span></div></div>
    <section class="lead">${lead.who !== undefined ? face(lead.who, 'lg') : ''}<div>${storyBody(lead)}</div></section>
    <div class="stories">${shown.map(s => `<article class="story">${storyBody(s)}</article>`).join('')}</div>
    <button class="btn more" data-chip="allNews:${state.allNews ? '' : '1'}">${state.allNews ? 'Fewer headlines' : `More headlines (${rest.length - 4})`}</button>`;
};

views.awards = () => {
  state.aw ||= 'brain';
  const bar = chips('aw', [['brain', 'Ball knowledge'], ['glory', 'Trophy case'], ['shame', 'Wall of shame'], ['chaos', 'Pure chaos'], ['luck', 'Luck and rivalries']]);
  if (state.aw !== 'luck') return bar + `<div class="stories">${AWARDS.filter(a => a.group === state.aw).map(awardCard).join('')}</div>`;
  const seen = new Set();
  const screwed = swaps.filter(s => season(s.y).complete).sort((a, b) => b.diff - a.diff).filter(s => !seen.has(s.y + '-' + s.m) && seen.add(s.y + '-' + s.m)).slice(0, 8);
  return bar
    + panel('Schedule screw jobs', 'Same team, same scores, someone else’s schedule.', grid('screw', [{h: 'Season', f: r => r.y}, mcol('Victim', r => r.m), {h: 'Actual', f: r => r.real.text}, mcol('With the schedule of', r => r.o), {h: 'Would be', f: r => `${r.w}-${r.l}`}], screwed))
    + '<div class="two">'
    + panel('Ownership papers', 'Most one-sided rivalries with at least 6 games.', grid('own', [mcol('Owner', r => r.m), mcol('Property', r => r.o), {h: 'Record', f: r => r.text}], owners.slice(0, 8)))
    + panel('Can’t quit them', 'Same player, same manager, drafted again and again.', grid('loyal', [mcol('Manager', r => r.m), {h: 'Player', l: 1, f: r => plink(r.p)}, {h: 'Drafts', f: r => r.yrs.length}], loyal.slice(0, 8)))
    + '</div>';
};

views.court = () => {
  state.ct ||= 'rank';
  const bar = chips('ct', [['rank', 'Rankings'], ['rob', 'Biggest robberies'], ['all', 'Every trade'], ['wire', 'Waiver wire']]);
  if (state.ct === 'rank') return bar + panel('Trade rankings', `Judged on the points each side’s new players scored in that manager’s starting lineup for the rest of the season. A pick counts what its player started for you that year. Gaps under ${DECIDED} are a wash. Three-team deals, whole-draft swaps and undrafted picks aren’t graded.`,
    grid('kings', [mcol('Trader', r => r.m), {h: 'Net points', v: r => r.net, f: r => `<b style="color:var(${r.net >= 0 ? '--green' : '--warm'})">${signed(r.net)}</b>`}, {h: 'Won', v: r => r.won}, {h: 'Lost', v: r => r.lost}, {h: 'Trades', v: r => r.n}], traders, {sort: 1}));
  if (state.ct === 'rob') return bar + panel('The biggest robberies', 'The number beside each side is what the new players scored for them.', `<div class="deals">${gradedTrades.slice(0, 6).map((t, i) => tradeCard(t, `No. ${i + 1}: ${num(t.margin, 0)} point swing, ${t.y} week ${t.w}`)).join('')}</div>`);
  if (state.ct === 'all') {
    const filters = `<div class="filters">${sel('cm', 'Manager', mgrOpts())}${sel('cy', 'Season', yearOpts())}</div>`;
    const all = trades.filter(t => is('cy', t.y) && (state.cm === 'all' || t.parts.some(s => s.m === +state.cm))).sort((a, b) => b.time - a.time);
    const shown = state.cm === 'all' && state.cy === 'all' ? all.slice(0, 8) : all;
    return bar + panel('Every trade', 'Latest 8 shown until you pick a manager or season.', filters + `<div class="deals">${shown.map(t => tradeCard(t)).join('') || '<p class="note">No trades match. Try another manager or season.</p>'}</div>`);
  }
  const cols = [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Manager', r => r.m), {h: 'When', l: 1, f: r => `${r.y} wk ${r.w}`}];
  const flops = firstAdds.filter(a => a.waiver && a.bid >= 20).sort((a, b) => a.pts / a.bid - b.pts / b.bid || b.bid - a.bid);
  return bar + '<div class="two">'
    + panel('Best pickups ever', 'Points started after the add, that season.', grid('gems', [...cols, {h: 'Points', f: r => num(r.pts, 0)}], firstAdds.slice().sort((a, b) => b.pts - a.pts).slice(0, 10)))
    + panel('Money set on fire', 'Bids of $20 or more with the fewest points per dollar.', grid('flops', [...cols, {h: 'Paid', f: r => '$' + r.bid}, {h: 'Points', f: r => num(r.pts, 0)}], flops.slice(0, 10)))
    + '</div>' + panel('Dropped too soon', 'Points scored in other lineups after the drop, that season.', grid('regret', [{h: 'Player', l: 1, f: r => plink(r.p)}, mcol('Dropped by', r => r.m), {h: 'When', l: 1, f: r => `${r.y} wk ${r.w}`}, mcol('Mostly helped', r => r.to), {h: 'Points', f: r => num(r.pts, 0)}], regrets.slice(0, 10)));
};

// Manager pages get a face picker and the awards that manager holds.
const profile = views.manager;
views.manager = arg => {
  const body = profile(arg), m = Number(state.who);
  const held = AWARDS.filter(a => a.winners.some(s => s.m === m));
  return `<nav class="faces" aria-label="Managers">${ids.map(i => `<a href="#manager-${i}" ${i === m ? 'aria-current="page"' : ''}>${face(i)}<span>${esc(name(i))}</span></a>`).join('')}</nav>
    ` + body.replace('</section>', `</section><section><h2>Hardware and baggage</h2><div class="badges">${held.map(a => `<span class="badge ${a.group}">${a.title}: ${a.fmt(a.val(a.winners[0]))}</span>`).join('') || '<span class="note">No awards. Impressively average.</span>'}</div></section>`);
};

document.addEventListener('click', e => { if (e.target.closest('#factcard') && !e.target.closest('a')) nextFact(); });
document.addEventListener('keydown', e => { if (e.target.id === 'factcard' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); nextFact(); } });
