/* The best (and worst) teams in league history. */
const edges = teamSeasons.map(t => t.edge), loEdge = Math.min(...edges), hiEdge = Math.max(...edges);
const finishOf = t => {
  const s = season(t.y);
  if (s.champion === t.m) return ['Champion', 100];
  if (s.runnerUp === t.m) return ['Runner-up', 60];
  if (s.third === t.m) return ['Third place', 40];
  if (s.playoffTeams.includes(t.m)) return [s.champion === null ? 'In the playoffs' : 'Playoffs', 20];
  return ['Missed playoffs', 0];
};
const rated = teamSeasons.map(t => {
  const rows = reg.filter(s => s.y === t.y && s.m === t.m), allplay = sum(rows.map(s => s.expected)) / rows.length;
  const [finish, bonus] = finishOf(t);
  const rating = 40 * allplay + 30 * (t.edge - loEdge) / (hiEdge - loEdge) + 15 * t.pct + 15 * bonus / 100;
  return {...t, allplay, finish, rating, ppg: t.pf / t.g};
}).sort((a, b) => b.rating - a.rating).map((t, i) => ({...t, place: i + 1}));
const core = t => playerSeasons.filter(p => p.y === t.y && p.m === t.m).sort((a, b) => b.pts - a.pts).slice(0, 6);

const teamCard = (t, label) => `<article class="story team"><div class="team-top"><span class="team-rank">${label}</span>${face(t.m, 'lg')}
    <div><h3>${nameOr(t.m, t.y)}</h3><p>${mlink(t.m)}, <a href="#yearbook-${t.y}">${t.y}</a></p></div><strong>${num(t.rating, 1)}</strong></div>
  <div class="stats"><div><b>${t.text}</b><span>Record</span></div><div><b>${num(t.ppg)}</b><span>Per game</span></div><div><b>${(t.edge > 0 ? '+' : '') + num(t.edge)}</b><span>Vs. average</span></div><div><b>${pct(t.allplay)}</b><span>Beat everyone rate</span></div></div>
  <p class="${t.finish === 'Champion' ? 'gold' : ''}">${t.finish === 'Champion' ? '🏆 ' : ''}${t.finish}</p>
  <ul class="core">${core(t).map(p => `<li>${plink(p.p)} <small>${esc(ppos(p.p))}</small><b>${num(p.pts, 0)}</b></li>`).join('')}</ul></article>`;

const teamCols = [{h: '#', v: t => t.place}, mcol('Manager', t => t.m), {h: 'Season', v: t => t.y}, {h: 'Team name', l: 1, c: 'wrapcell', f: t => nameOr(t.m, t.y)},
  {h: 'Rating', v: t => t.rating, f: t => `<b>${num(t.rating, 1)}</b>`}, {h: 'Record', v: t => t.pct, f: t => t.text}, {h: 'Per game', v: t => t.ppg, f: t => num(t.ppg)}, {h: 'Finish', l: 1, f: t => t.finish}];

views.teams = () => {
  state.tt ||= 'best';
  const bar_ = chips('tt', [['best', 'Best ever'], ['worst', 'Worst ever'], ['robbed', 'Should have won it'], ['champs', 'Champions ranked'], ['all', 'Every team']]);
  const how = `The rating is out of 100: 40% how often the team would have beaten everyone, 30% scoring against that season’s average, 15% real record and 15% playoff finish.`;
  const cards = (rows, label) => `<div class="deals">${rows.map((t, i) => teamCard(t, label(t, i))).join('')}</div>`;
  if (state.tt === 'best') return bar_ + panel('The greatest teams ever assembled', how, '') + cards(rated.slice(0, 6), (t, i) => i + 1) + panel('The rest of the top 20', '', grid('tbest', teamCols, rated.slice(6, 20)));
  if (state.tt === 'worst') { const low = rated.slice().reverse(); return bar_ + panel('The dumpster fires', how, '') + cards(low.slice(0, 3), t => t.place) + panel('More of the worst', '', grid('tworst', teamCols, low.slice(3, 15))); }
  if (state.tt === 'robbed') return bar_ + panel('Should have won it all', 'The highest rated teams that did not take the title, from finished seasons.', '') + cards(rated.filter(t => t.finish !== 'Champion' && season(t.y).champion !== null).slice(0, 6), t => t.place);
  if (state.tt === 'champs') return bar_ + panel('Champions ranked', 'From juggernaut to paper champion. ' + how, grid('tchamp', teamCols, rated.filter(t => t.champ)));
  const who = `<div class="filters">${sel('tm2', 'Manager', mgrOpts())}${sel('ty2', 'Season', yearOpts())}</div>`;
  return bar_ + panel(`All ${rated.length} teams`, 'Seasons still in the playoffs can gain rating once they finish. Tap a column to sort.', who + grid('tall', teamCols, rated.filter(t => is('tm2', t.m) && is('ty2', t.y)), {limit: 25}));
};

// The older list under Ball knowledge now lives here.
const knowersWithTeams = views.knowers;
views.knowers = () => knowersWithTeams().replace(/<button data-chip="kt:teams"[^>]*>Greatest teams<\/button>/, '');
NAV.find(n => n[0] === 'History')[1].splice(1, 0, ['teams', 'Best teams']);

const newsSoFar = headlines;
headlines = () => {
  const out = newsSoFar(), t = rated[0];
  out.splice(1, 0, story('Greatest team ever', `${nameOr(t.m, t.y)}, ${t.y}`, `${mlink(t.m)} went ${t.text} at ${num(t.ppg)} a game. ${t.finish}.`, '#teams', 'See the all-time rankings'));
  return out;
};
factPool.push(...rated.slice(0, 5).map(t => `The No. ${t.place} team of all time is ${mlink(t.m)}’s ${t.y} squad, “${nameOr(t.m, t.y)}”.`));
