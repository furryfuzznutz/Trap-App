/* Power Top, Power Middle and Power Bottom: judged on how often you would beat everyone, so no schedule luck. */
const offMiddle = v => Math.round(Math.abs(v - .5) * 1e6) / 1e6;
const POWER = [
  {group: 'glory', title: 'Power Top', val: s => s.allplay, low: false, fmt: pct, why: 'Would beat the rest of the league more often than anyone. Always on top.'},
  {group: 'chaos', title: 'Power Middle', val: s => offMiddle(s.allplay), low: true, fmt: v => '±' + pct(v), why: 'Closest to a dead even 50%. Takes it from both sides.', extra: s => `Wins ${pct(s.allplay)} of the time`},
  {group: 'shame', title: 'Power Bottom', val: s => s.allplay, low: true, fmt: pct, why: 'Would lose to the rest of the league more often than anyone. Just takes it.'}
];
POWER.forEach(p => addAward(p.group, p.title, p.val, p.fmt, p.why, p.low, p.extra));
const powerCards = () => POWER.map(p => awardCard(AWARDS.find(a => a.title === p.title))).join('');

// The same three, handed out one season at a time.
const powerYears = years.slice().reverse().map(y => {
  const rows = season(y).members.map(m => {
    const played = reg.filter(s => s.y === y && s.m === m);
    return {m, rate: sum(played.map(s => s.expected)) / played.length};
  });
  const pick = score => { const best = Math.min(...rows.map(score)); return rows.filter(r => score(r) === best); };
  return {y, top: pick(r => -r.rate), middle: pick(r => offMiddle(r.rate)), bottom: pick(r => r.rate)};
});
const powerCell = winners => winners.map(r => `${face(r.m)}<a href="#manager-${r.m}">${esc(name(r.m))}</a> <small>${pct(r.rate)}</small>`).join('<br>');

const awardsBeforePower = views.awards;
state.aw = 'power';
views.awards = () => {
  const chosen = state.aw;
  if (chosen === 'power') state.aw = 'brain'; // borrow the usual page for its row of chips
  const page = offscreen(awardsBeforePower());
  state.aw = chosen;
  const bar_ = page.querySelector('.chips');
  bar_.insertAdjacentHTML('afterbegin', '<button data-chip="aw:power" aria-pressed="false">Power rankings</button>');
  if (chosen !== 'power') return markup(page);
  bar_.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.chip === 'aw:power'));
  const history = `<div class="deals">${powerYears.map(r => `<article class="deal"><h3 class="power-year">${r.y}</h3>${[['Power Top', r.top], ['Power Middle', r.middle], ['Power Bottom', r.bottom]]
    .map(([title, winners]) => `<div><small>${title}</small><p>${powerCell(winners)}</p></div>`).join('')}</article>`).join('')}</div>`;
  return bar_.outerHTML + `<div class="stories">${powerCards()}</div>`
    + panel('Season by season', 'The percentage is how often that team would have beaten everyone else in regular season weeks. Schedule luck does not count.', history);
};

const newsBeforePower = headlines;
headlines = () => {
  const out = newsBeforePower(), winner = i => AWARDS.find(a => a.title === POWER[i].title).winners[0].m;
  out.splice(2, 0, story('Power rankings', `${esc(name(winner(0)))} is the Power Top`, `${esc(name(winner(1)))} is the Power Middle and ${esc(name(winner(2)))} is the Power Bottom.`, '#awards', 'See every season'));
  return out;
};
