/* The tidy-up: one clear menu, shorter pages. Loads last and rearranges what the other files draw. */
NAV.splice(0, NAV.length,
  ['Home', [['news', 'Home']]],
  ['Managers', [['manager', 'Profiles'], ['rivalries', 'Head to head'], ['knowers', 'Ball knowledge']]],
  ['Awards', [['awards', 'Awards']]],
  ['History', [['yearbook', 'Yearbooks'], ['league', 'All-time'], ['records', 'Record book'], ['names', 'Team names'], ['games', 'Every game']]],
  ['Players', [['bombs', 'Big games'], ['lab', 'Player lab'], ['player', 'Find a player']]],
  ['Front office', [['court', 'Trade court'], ['draftroom', 'Draft room'], ['moves', 'Transactions'], ['drafts', 'All picks']]],
  ['What if', [['median', 'League median'], ['perfect', 'Perfect lineups'], ['allplay', 'Play everyone'], ['swap', 'Schedule swap']]]
);

// Draw a view off screen so parts of it can be moved or held back.
const offscreen = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
const markup = frag => { const d = document.createElement('div'); d.append(frag); return d.innerHTML; };

/* Home: lead story, one fact, the champions, a few headlines. */
const busyHome = views.news;
views.news = () => {
  const page = offscreen(busyHome());
  const fact = page.querySelector('#factcard'), lead = page.querySelector('.lead');
  const champs = D.seasons.filter(s => s.champion !== null).reverse().map(s => `<div class="champ"><span class="yr">${s.year}</span>${face(s.champion, 'lg')}<b>${esc(name(s.champion))}</b></div>`).join('');
  page.prepend(lead, fact, offscreen(panel('The ring wall', '', `<div class="champs">${champs}</div>`)));
  page.querySelector('.stories').classList.add('pair');
  return markup(page);
};

/* Awards: the first nine of each kind, the rest on request. */
const SHOWN = 9;
const busyAwards = views.awards;
views.awards = () => {
  const page = offscreen(busyAwards());
  const cards = [...page.querySelectorAll('.award')];
  if (cards.length > SHOWN) {
    if (!state.allAwards) cards.slice(SHOWN).forEach(c => c.remove());
    page.append(offscreen(`<button class="btn more" data-chip="allAwards:${state.allAwards ? '' : '1'}">${state.allAwards ? 'Show fewer' : `Show all ${cards.length}`}</button>`));
  }
  return markup(page);
};

/* Profiles: three short tabs instead of one long scroll. */
const longProfile = views.manager;
views.manager = arg => {
  const page = offscreen(longProfile(arg));
  state.pf ||= 'sheet';
  const sections = [...page.querySelectorAll('section')];
  const titled = text => sections.find(s => s.querySelector('h2')?.textContent === text);
  const header = sections.find(s => s.querySelector('.who-head'));
  const parts = {
    sheet: [page.querySelector('.sheet')?.parentElement, titled('Hardware and baggage')],
    seasons: [titled('Season by season'), titled('Scoring against league average'), titled('Former identities')],
    players: [titled('Most points from')]
  };
  const out = document.createDocumentFragment();
  out.append(page.querySelector('.faces'), header, offscreen(chips('pf', [['sheet', 'Brag and roast'], ['seasons', 'Seasons'], ['players', 'Players']])), ...parts[state.pf].filter(Boolean));
  return markup(out);
};
