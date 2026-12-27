# Trap League site

Live at https://furryfuzznutz.github.io/Trap-App/ (GitHub Pages, serves `docs/` on `main`). This repo is public: never commit secrets, emails or `raw/`.

## Before changing anything
`git pull --rebase` first. More than one person pushes here.

## Layout
- `docs/` is the site: plain JS files sharing one global scope, loaded in the order in `docs/index.html`. Later files wrap or extend views from earlier ones.
- Do not reuse a `state.*` key or a top-level `const` name across files; it has caused bugs.
- Phone layout lives in `docs/mobile.css` and `docs/mobile.js` (700px and under). Check new pages at 390px wide.
- `docs/data.js` and `docs/kicks.js` are generated.

## Refreshing data (Windows PowerShell)
`fetch.ps1`, then `build.ps1`, then `comebacks.ps1`. `comebacks.ps1` reuses cached files in `raw/nfl`; delete them to get fresh schedules.