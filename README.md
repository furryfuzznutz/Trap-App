# Trap League

The league history website. Everything in `docs/` is the live site: change a file, push to `main`, and it updates in a minute or two.

To see it on your computer, open `docs/index.html`.

## Where things are

- `docs/index.html` - page and styles
- `docs/*.js` - the pages (`goat.js` is the GOAT points, `power.js` the Power awards)
- `docs/mobile.js`, `docs/mobile.css` - phone layout
- `docs/data.js`, `docs/kicks.js` - generated data, do not edit by hand

## Refreshing the data (Windows PowerShell)

    powershell -ExecutionPolicy Bypass -File fetch.ps1
    powershell -ExecutionPolicy Bypass -File build.ps1
    powershell -ExecutionPolicy Bypass -File comebacks.ps1

Then commit and push `docs/`. Do not commit the `raw/` folder.