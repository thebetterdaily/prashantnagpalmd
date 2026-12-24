# prashantnagpalmd.com

Static site for Prashant Nagpal, MD. Hosted on GitHub Pages; domain at Cloudflare.

- `data/` holds everything the pages are built from: `profile.json` (roles, honors, grants, service), `publications.json`, `talks.json`, `betterdaily.json`.
- `scripts/build_site.py` writes `index.html` and `better-daily.html`; `scripts/build_cv.py` writes `Prashant-Nagpal-CV.pdf`.
- `scripts/update.py` runs every Monday via GitHub Actions. It adds new PubMed papers and refreshes podcast, video and newsletter lists, then the pages and CV are rebuilt and committed.

- `tools.html` (CAD-RADS 2.0 and ECV) is built from `scripts/tools_body.html`; its code is `assets/cadrads.js`, `assets/ecv.js` and `assets/tools.js`. It runs in the visitor's browser and sends nothing. The Z-score tab is `assets/zscore.js` (equations and reader) and `assets/ztool.js` (page). After any change, run `node scripts/test_cadrads.js` and `node scripts/test_zscore.js`. While testing, the page is hidden from search engines; set `TOOLS_LIVE = True` in `scripts/build_site.py` to change that.

No co-author or trainee names are stored or shown. To add a talk, award or role, edit the JSON in `data/` and run the two build scripts (or ask Claude).

The heart on the home page is a 3D point cloud. `scripts/heart_model.js` builds it (`node scripts/heart_model.js 0.1 assets/heart.bin`) and `assets/heart.js` draws it with WebGL. It only needs rebuilding if the anatomy is changed. The dotted map under Talks is drawn from `data/landdots.json` (Natural Earth land outline) plus the cities in `data/talks.json`; a new city needs its latitude and longitude added to `PLACES` in `scripts/build_site.py`.
