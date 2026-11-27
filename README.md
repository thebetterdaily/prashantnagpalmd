# prashantnagpalmd.com

Static site for Prashant Nagpal, MD. Hosted on GitHub Pages; domain at Cloudflare.

- `data/` holds everything the pages are built from: `profile.json` (roles, honors, grants, service), `publications.json`, `talks.json`, `betterdaily.json`.
- `scripts/build_site.py` writes `index.html` and `better-daily.html`; `scripts/build_cv.py` writes `Prashant-Nagpal-CV.pdf`.
- `scripts/update.py` runs every Monday via GitHub Actions. It adds new PubMed papers and refreshes podcast, video and newsletter lists, then the pages and CV are rebuilt and committed.

No co-author or trainee names are stored or shown. To add a talk, award or role, edit the JSON in `data/` and run the two build scripts (or ask Claude).
