/* Phones: a bottom tab bar, a full menu, and tables that fit. Loads last. */
const phone = matchMedia('(max-width:700px)');

const tabbar = document.createElement('nav');
tabbar.className = 'tabbar';
tabbar.setAttribute('aria-label', 'Sections');
const menu = document.createElement('dialog');
menu.className = 'menu';
menu.setAttribute('aria-label', 'All pages');
document.body.append(tabbar, menu);

const TABS = [['news', 'Home', '🏠'], ['goat', 'GOAT', '🐐'], ['manager', 'Managers', '👥'], ['awards', 'Awards', '🏆']];
function drawTabs() {
  const {tab} = route(), here = NAV.find(n => n[1].some(p => p[0] === tab));
  const current = TABS.find(t => here[1].some(p => p[0] === t[0]));
  tabbar.innerHTML = TABS.map(([k, label, icon]) => `<a href="#${k}" ${current?.[0] === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${label}</a>`).join('')
    + `<button type="button" id="open-menu" ${current ? '' : 'aria-current="page"'}><span aria-hidden="true">☰</span>More</button>`;
}
function openMenu() {
  const {tab} = route();
  menu.innerHTML = '<form method="dialog"><button class="btn">Close</button></form>' + NAV.filter(n => n[1].length > 1).map(([group, pages]) =>
    `<h3>${group}</h3><div class="pages">${pages.map(([k, t]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`).join('');
  menu.showModal();
}
// Tap a link, the backdrop, or the tab you are already on.
menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a')) menu.close(); });
tabbar.addEventListener('click', e => {
  if (e.target.closest('#open-menu')) openMenu();
  else if (e.target.closest('a')?.hash === location.hash) scrollTo({top: 0, behavior: 'smooth'});
});

// One dropdown in place of a row of column headings.
function addSorter(table, heads, labels) {
  table.parentElement.querySelector('.sorter')?.remove();
  const cols = heads.map((th, i) => ({i, button: th.querySelector('button'), text: th.textContent})).filter(c => c.button);
  if (cols.length < 2) return;
  const active = cols.find(c => /[▲▼]/.test(c.text));
  const bar = document.createElement('div');
  bar.className = 'sorter';
  bar.innerHTML = `<select aria-label="Sort by">${active ? '' : '<option value="">Sort by…</option>'}${cols.map(c => `<option value="${c.i}" ${c === active ? 'selected' : ''}>Sort: ${esc(labels[c.i])}</option>`).join('')}</select>`
    + (active ? `<button type="button" class="btn" aria-label="Reverse order">${active.text.includes('▼') ? '↓' : '↑'}</button>` : '');
  // Pressing the hidden heading keeps the sorting in one place.
  bar.querySelector('select').addEventListener('change', e => heads[e.target.value]?.querySelector('button').click());
  bar.querySelector('button')?.addEventListener('click', () => active.button.click());
  table.before(bar);
}

// Label each cell so a row still makes sense once the columns are gone.
function toList(table) {
  const heads = [...table.querySelectorAll('thead th')];
  const labels = heads.map(th => th.innerHTML.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]*>|[▲▼]/g, '').trim());
  // Two columns can share a heading; say which one it belongs to.
  labels.forEach((label, i) => { if (i && labels.indexOf(label) < i) labels[i] = labels[i - 1] + ' ' + label.toLowerCase(); });
  addSorter(table, heads, labels);
  const isRank = label => /^(#|rank|new seed)$/i.test(label);
  table.querySelectorAll('tbody tr').forEach(tr => {
    const cells = [...tr.children];
    const lead = cells.find((td, i) => td.classList.contains('l') && !td.classList.contains('wrapcell') && td.querySelector('a, .face') && !isRank(labels[i]));
    cells.forEach((td, i) => {
      if (labels[i]) td.dataset.label = labels[i];
      td.classList.toggle('lead-cell', td === lead);
      td.classList.toggle('rank-cell', isRank(labels[i]));
    });
  });
}
function fitTables() {
  document.querySelectorAll('main .swipe, main .sorter').forEach(n => n.remove());
  document.querySelectorAll('main .scroll').forEach(wrap => {
    const table = wrap.querySelector('table');
    if (!table || table.matches('.math')) return;
    wrap.classList.remove('stack', 'pinned');
    if (!phone.matches || wrap.scrollWidth <= wrap.clientWidth + 1) return;
    // Cross tables only make sense as grids.
    if (table.matches('.board') || table.querySelector('td.c')) {
      wrap.classList.add('pinned');
      wrap.insertAdjacentHTML('beforebegin', '<p class="swipe">Swipe sideways for more →</p>');
    } else {
      toList(table);
      wrap.classList.add('stack');
    }
  });
}

// Pages redraw themselves in several places, so watch for it rather than hooking each one.
const watch = new MutationObserver(() => { watch.disconnect(); fitTables(); observe(); });
const observe = () => watch.observe($('main'), {childList: true, subtree: true});
addEventListener('hashchange', () => { if (menu.open) menu.close(); drawTabs(); });
addEventListener('resize', () => { watch.disconnect(); fitTables(); observe(); });
document.addEventListener('DOMContentLoaded', () => { drawTabs(); fitTables(); observe(); document.fonts.ready.then(() => { watch.disconnect(); fitTables(); observe(); }); });
