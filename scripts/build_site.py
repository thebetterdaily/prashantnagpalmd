"""Render index.html, better-daily.html and tools.html from /data. Run after data changes (the weekly GitHub Action does this)."""
import json, html, os, re, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda f: json.load(open(os.path.join(ROOT, 'data', f), encoding='utf-8'))
P, PUB, TALK, BD = D('profile.json'), D('publications.json'), D('talks.json'), D('betterdaily.json')
e = lambda s: html.escape(str(s), quote=True)
pubs = PUB['publications']
UPDATED = PUB.get('updated', '')
def nice_date(s):
    import datetime
    try: d = datetime.date.fromisoformat(s); return f'{d.day} {d.strftime("%B %Y")}'
    except Exception: return s

# merge structural + congenital for the public topic list
for p in pubs:
    p['topics'] = sorted({('Structural & congenital heart' if t in ('Structural heart & devices', 'Congenital heart') else t) for t in p['topics']})
TOPIC_ORDER = ['Coronary CT & plaque', 'Photon-counting & AI reconstruction', 'Cardiac MRI', 'Structural & congenital heart', 'Aorta & vascular', 'Lung & heart–lung', 'Other imaging']
count = lambda t: sum(t in p['topics'] for p in pubs)
n_pubs = len(pubs)
M = P['metrics']

BEACON = '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token": "de5530ea38b2450eb26c0a184c4d3aa2"}\'></script>'
ICON_DL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v8.2m0 0L4.8 6.6M8 9.7l3.2-3.1M2 11.5v2.5h12v-2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
ICON_MAIL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.8 3.5h12.4v9H1.8zM2 4l6 4.6L14 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'

def head(title, desc, path, extra='', body=''):
    url = 'https://prashantnagpalmd.com' + path
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="profile">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="https://prashantnagpalmd.com/assets/card-heart.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Prashant Nagpal, MD, cardiovascular radiologist, with a stippled illustration of the heart">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@pnagpalMD">
<meta name="theme-color" content="#0E1A24">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/schibsted-grotesk-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/site.css">
{extra}
</head>
<body{body}>
<a class="skip" href="#main">Skip to content</a>
'''

def header(active):
    items = [('index.html#work', 'Research', 'work'), ('index.html#industry', 'Advisory work', 'industry'), ('index.html#publications', 'Publications', 'pubs'),
             ('index.html#talks', 'Teaching', 'talks'), ('tools.html', 'Tools', 'tools'), ('better-daily.html', 'The Better Daily', 'bd')]
    cur = ' aria-current="page"'
    nav = ''.join(f'<a href="{h}"{cur if k == active else ""}>{t}</a>' for h, t, k in items)
    return f'''<header class="site-head"><div class="wrap">
<a class="brand" href="index.html">Prashant Nagpal<small>MD</small></a>
<nav class="nav" aria-label="Main">{nav}</nav>
<a class="btn btn-dark head-cv" href="Prashant-Nagpal-CV.pdf" download>{ICON_DL}CV</a>
</div></header>'''

def footer():
    L = P['links']
    return f'''<footer class="site-foot" id="contact"><div class="wrap">
<div><h2>Get in touch</h2>
<p>For speaking invitations, research collaborations or questions about my work, email <a href="mailto:{P['email']}">{P['email']}</a>. I usually reply within a few days.</p></div>
<div><ul>
<li><a href="{L['scholar']}" rel="me">Google Scholar</a></li><li><a href="{L['orcid']}" rel="me">ORCID</a></li>
<li><a href="{L['pubmed']}">PubMed</a></li><li><a href="{L['linkedin']}" rel="me">LinkedIn</a></li><li><a href="{L['x']}" rel="me">X (@pnagpalMD)</a></li></ul></div>
<div><ul><li><a href="Prashant-Nagpal-CV.pdf" download>Download CV (PDF)</a></li><li><a href="tools.html">Cardiac imaging tools</a></li><li><a href="better-daily.html">The Better Daily</a></li>
<li><a href="{L['youtube']}">YouTube</a></li></ul></div>
<p class="fine">This is a personal website. Views here are my own and do not represent the University of Wisconsin–Madison. The publication list and CV refresh weekly from PubMed; last refreshed {e(nice_date(UPDATED))}.</p>
</div></footer>
<nav class="dock" aria-label="Quick links"><a href="index.html#work">Research</a><a href="index.html#publications">Papers</a><a href="tools.html">Tools</a><a href="better-daily.html">Better Daily</a><a class="cv" href="Prashant-Nagpal-CV.pdf" download>CV</a></nav>
'''

def role_cls(r): return {'First author': 'first', 'Senior author': 'senior'}.get(r, 'co')
def pub_link(p):
    if p['pmid']: return f'https://pubmed.ncbi.nlm.nih.gov/{p["pmid"]}/'
    if p['doi']: return f'https://doi.org/{p["doi"]}'
    return None

# ---------------- index ----------------
areas = [
    ('Coronary CT & plaque', 'Coronary CT and plaque', 'AI-based plaque quantification, CT-FFR and calcium scoring, and whether they change what we do for patients. Site co-investigator for the CONFIRM2 and DECIDE registries.'),
    ('Photon-counting & AI reconstruction', 'Photon-counting CT and image reconstruction', 'Clinical evaluation of deep-silicon photon-counting CT and deep learning reconstruction: what they resolve that older scanners cannot, and where they still fall short.'),
    ('Cardiac MRI', 'Cardiac MRI', 'Faster cine imaging, T1 and T2 mapping reference values, imaging patients with implanted devices, and tissue characterization in cardiomyopathy.'),
    ('Structural & congenital heart', 'Structural and congenital heart', 'Planning and follow-up imaging for valve and appendage devices, metal artifact reduction, and 3D and virtual reality models for congenital heart surgery.'),
    ('Aorta & vascular', 'Aorta and vascular imaging', 'CT and MR angiography from head to toe, acute aortic syndromes, and protocols that use less contrast without losing diagnostic quality.'),
    ('Lung & heart–lung', 'Heart and lung', 'Quantitative CT in COPD and emphysema with the SPIROMICS and MESA Lung studies, pulmonary vascular disease, and the effects of vaping.'),
]
ROLE_ORDER = {'First author': 0, 'Senior author': 0, 'Co-author': 1}
def area_paper(p, i):
    link = pub_link(p)
    t = f'<a href="{link}">{e(p["title"])}</a>' if link else e(p['title'])
    return (f'<li{" class=\"extra\"" if i >= 6 else ""}>{t}<span class="meta"><em>{e(p["journal"])}</em>, {p["year"]}'
            f' <span class="role {role_cls(p["role"])}">{e(p["role"])}</span></span></li>')
def area_papers(t):
    ps = sorted([p for p in pubs if t in p['topics']], key=lambda p: (-p['year'], ROLE_ORDER.get(p['role'], 1)))
    return ''.join(area_paper(p, i) for i, p in enumerate(ps)), len(ps)
tabs_html = ''.join(f'<button type="button" role="tab" id="rx-t{i}" aria-controls="rx-p{i}" aria-selected="{"true" if i == 0 else "false"}"{"" if i == 0 else " tabindex=\"-1\""}>'
                    f'<span>{e(h)}</span><span class="n">{count(t)}</span></button>' for i, (t, h, d) in enumerate(areas))
panels = []
for i, (t, h, d) in enumerate(areas):
    lis, n = area_papers(t)
    more = f'<button type="button" class="rx-more" data-n="{n}">Show all {n} papers</button>' if n > 6 else ''
    panels.append(f'''<div role="tabpanel" id="rx-p{i}" aria-labelledby="rx-t{i}" data-topic="{e(t)}"{"" if i == 0 else " hidden"}>
<h3>{e(h)}</h3><p class="rx-desc">{e(d)}</p>
<ol class="rx-papers">{lis}</ol>{more}</div>''')
panels_html = ''.join(panels)

sel = [p for p in pubs if p.get('selected')]
sel_html = ''.join(f'''<li><a class="t" href="{pub_link(p)}">{e(p['title'])}</a>
<div class="meta"><em>{e(p['journal'])}</em>, {p['year']} &nbsp;<span class="role {role_cls(p['role'])}">{e(p['role'])}</span></div></li>''' for p in sel)

types = sorted({p['type'] for p in pubs}, key=lambda t: ['Original research', 'Review', 'Guideline / consensus', 'Editorial / commentary', 'Case report', 'Preprint'].index(t) if t in ['Original research', 'Review', 'Guideline / consensus', 'Editorial / commentary', 'Case report', 'Preprint'] else 9)
type_opts = ''.join(f'<option value="{e(t)}">{e(t)}</option>' for t in types)
topic_opts = ''.join(f'<option value="{e(t)}">{e(t)}</option>' for t in TOPIC_ORDER if count(t))

groups = {}
for p in pubs: groups.setdefault(p['year'], []).append(p)
yr_counts = {y: len(v) for y, v in groups.items()}
yr_max = max(yr_counts.values())
yr_html = ''.join(f'<button type="button" data-year="{y}" aria-pressed="false" aria-label="{yr_counts.get(y, 0)} papers in {y}"{"" if yr_counts.get(y) else " disabled"}>'
                  f'<span class="n">{yr_counts.get(y, "")}</span><span class="bar" style="height:{max(2, round(yr_counts.get(y, 0) / yr_max * 100))}%"></span><span class="y">{str(y)[2:]}</span></button>'
                  for y in range(min(yr_counts), max(yr_counts) + 1))
def pub_li(p):
    link = pub_link(p)
    t = f'<a href="{link}">{e(p["title"])}</a>' if link else e(p['title'])
    links = []
    if p['pmid']: links.append(f'<a href="https://pubmed.ncbi.nlm.nih.gov/{p["pmid"]}/">PubMed</a>')
    if p['doi']: links.append(f'<a href="https://doi.org/{e(p["doi"])}">DOI</a>')
    team = ' <span class="muted">multicenter group</span>' if p.get('large_team') and p['role'] == 'Co-author' else ''
    return (f'<li data-year="{p["year"]}" data-role="{e(p["role"])}" data-type="{e(p["type"])}" data-topics="{e("|".join(p["topics"]))}">'
            f'<div class="t">{t}</div><div class="meta"><em>{e(p["journal"])}</em><span class="role {role_cls(p["role"])}">{e(p["role"])}</span>'
            f'<span>{e(p["type"])}</span>{team}<span class="links">{" ".join(links)}</span></div></li>')
list_html = ''.join(f'<div class="year-group"><h4>{y}</h4><ul class="pubs">{"".join(pub_li(p) for p in groups[y])}</ul></div>' for y in sorted(groups, reverse=True))

def short_li(p):
    link = pub_link(p)
    t = f'<a href="{link}">{e(p["title"])}</a>' if link else e(p['title'])
    return f'<li><span class="y">{p["year"]}</span> {t}<br><span class="muted">{e(p["journal"])}</span></li>'
gl_html = ''.join(short_li(p) for p in sorted([p for p in pubs if p.get('guideline')], key=lambda p: -p['year']))
gl_roles_html = ''.join(f'<li>{e(r)}</li>' for r in P['research_roles'] if 'guideline' in r.lower() or 'consensus' in r.lower() or 'Appropriateness' in r)
invp_html = ''.join(short_li(p) for p in sorted([p for p in pubs if p.get('invited')], key=lambda p: -p['year']))
books_html = ''.join(f'<li><span class="y">{b["year"]}</span> <b>{e(b["title"])}</b><br><span class="muted">{e(b["role"])}, {e(b["series"])}</span></li>' for b in PUB['books'])
ch_html = ''.join(f'<li><span class="y">{c["year"]}</span> {e(c["title"])}<br><span class="muted">In: {e(c["book"])}</span></li>' for c in PUB['chapters'])

def talk_li(t):
    up = '<span class="tag-up">Upcoming</span>' if t.get('upcoming') else ''
    place = f', {e(t["place"])}' if t.get('place') else ''
    return f'<li><span class="y">{t["year"]}</span><div><div class="ti">{e(t["title"])}{up}</div><div class="ve">{e(t["venue"])}{place}</div></div></li>'
TOP_YEAR = max(t['year'] for t in TALK['invited'] if not t.get('upcoming'))
inv_recent = [t for t in TALK['invited'] if t['year'] >= TOP_YEAR]
inv_older = [t for t in TALK['invited'] if t['year'] < TOP_YEAR]
# ---- where the in-person talks were (dotted map) ----
PLACES = {'Madison, WI': (43.07, -89.40), 'Ahmedabad, India': (23.03, 72.58), 'Boston, MA': (42.36, -71.06), 'Iowa City, IA': (41.66, -91.53),
          'Chicago, IL': (41.88, -87.63), 'San Diego, CA': (32.72, -117.16), 'Baltimore, MD': (39.29, -76.61), 'Grapevine, TX': (32.93, -97.08),
          'New Delhi, India': (28.61, 77.21), 'Denver, CO': (39.74, -104.99), 'Valencia, Spain': (39.47, -0.38), 'Madrid, Spain': (40.42, -3.70),
          'Dubai, UAE': (25.20, 55.27), 'Minneapolis, MN': (44.98, -93.27), 'Montreal, Canada': (45.50, -73.57), 'Las Vegas, NV': (36.17, -115.14),
          'Davenport, IA': (41.52, -90.58), 'Orlando, FL': (28.54, -81.38), 'Uppsala, Sweden': (59.86, 17.64)}
LABELS = {'Madison, WI': ('Madison', 'ne'), 'Montreal, Canada': ('Montreal', 'n'), 'San Diego, CA': ('San Diego', 's'), 'Madrid, Spain': ('Madrid', 'w'),
          'Valencia, Spain': ('Valencia', 'e'), 'Uppsala, Sweden': ('Uppsala', 'e'), 'Dubai, UAE': ('Dubai', 'w'), 'New Delhi, India': ('New Delhi', 'n'), 'Ahmedabad, India': ('Ahmedabad', 's')}
def talk_map():
    try: LD = D('landdots.json')
    except Exception: return ''
    import math
    W, H = LD['w'], LD['h']; kx = W / (LD['lon'][1] - LD['lon'][0]); ky = kx / math.cos(math.radians(LD['lat0']))
    path = []
    for x0, y, cols in LD['rows']:
        if not cols: continue
        prev = None
        for c in cols:
            path.append(f'M{x0 + c * LD["step"]:g} {y:g}h0' if prev is None else f'm{(c - prev) * LD["step"]:g} 0h0')
            prev = c
    open(os.path.join(ROOT, 'assets', 'world-dots.svg'), 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path d="{"".join(path)}" fill="none" stroke="#B4C0C9" stroke-width="3.6" stroke-linecap="round"/></svg>')
    counts = {}
    for t in TALK['invited']:
        if t.get('place') in PLACES and not t.get('upcoming'): counts[t['place']] = counts.get(t['place'], 0) + 1
    pins, labels = [], []
    for place, n in sorted(counts.items(), key=lambda kv: -kv[1]):
        lat, lon = PLACES[place]; x = (lon - LD['lon'][0]) * kx; y = (LD['lat'][1] - lat) * ky; r = 4.6 + 1.7 * math.sqrt(n - 1)
        pins.append(f'<g><circle class="halo" cx="{x:.1f}" cy="{y:.1f}" r="{r + 5:.1f}"/><circle class="pin" cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}"/><title>{e(place)}: {n} talk{"s" if n > 1 else ""}</title></g>')
        if place in LABELS:
            name, side = LABELS[place]; dx, dy, anchor = {'n': (0, -r - 7, 'middle'), 's': (0, r + 17, 'middle'), 'e': (r + 7, 4.5, 'start'), 'w': (-r - 7, 4.5, 'end'), 'ne': (r + 3, -r - 4, 'start')}[side]
            labels.append(f'<text x="{x + dx:.1f}" y="{y + dy:.1f}" text-anchor="{anchor}">{e(name)}</text>')
    soon = {}
    for t in TALK['invited']:
        if t.get('upcoming') and t.get('place') in PLACES and t['place'] not in counts: soon[t['place']] = t['year']
    for place, yr in soon.items():
        lat, lon = PLACES[place]; x = (lon - LD['lon'][0]) * kx; y = (LD['lat'][1] - lat) * ky; r = 5.2
        pins.append(f'<g><circle class="pin soon" cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}"/><title>{e(place)}: scheduled for {yr}</title></g>')
        if place in LABELS:
            name, side = LABELS[place]; dx, dy, anchor = {'n': (0, -r - 7, 'middle'), 's': (0, r + 17, 'middle'), 'e': (r + 7, 4.5, 'start'), 'w': (-r - 7, 4.5, 'end'), 'ne': (r + 3, -r - 4, 'start')}[side]
            labels.append(f'<text x="{x + dx:.1f}" y="{y + dy:.1f}" text-anchor="{anchor}">{e(name)}</text>')
    soon_txt = ''
    if soon:
        names = [p.split(', ')[0] for p in soon]
        soon_txt = f' The open circle{"s" if len(names) > 1 else ""} mark{"" if len(names) > 1 else "s"} {" and ".join(names)}, scheduled for {min(soon.values())}.'
    n_in = sum(counts.values()); n_virtual = sum(1 for t in TALK['invited'] if t.get('place') == 'Virtual' and not t.get('upcoming'))
    countries = {('United States' if len(p.split(', ')[-1]) == 2 else p.split(', ')[-1]) for p in counts}
    since = min(t['year'] for t in TALK['invited'])
    return f'''<figure class="talkmap">
 <div class="map"><img src="assets/world-dots.svg" alt="" width="{W}" height="{H}">
 <svg viewBox="0 0 {W} {H}" role="img" aria-label="Map of the {len(counts)} cities where I have given invited talks in person">{"".join(pins)}{"".join(labels)}</svg></div>
 <figcaption>{n_in} invited talks in person since {since}, in {len(counts)} cities across {len(countries)} countries. Another {n_virtual} were given online.{soon_txt}</figcaption>
</figure>'''
talkmap_html = talk_map()
inv_html = ''.join(talk_li(t) for t in inv_recent)
inv_old_html = ''.join(talk_li(t) for t in inv_older)
abs_sorted = sorted(TALK['abstracts'], key=lambda a: -(a['year'] or 0))
abs_html = ''.join(f'<li><span class="y">{a["year"] or ""}</span><div><div class="ti">{e(a["title"])}</div><div class="ve">{e(a["venue"])}</div></div></li>' for a in abs_sorted)

hon_html = ''.join(f'<li><span class="y">{h["year"]}</span>{e(h["title"])}</li>' for h in P['honors'])
ed_html = ''.join(f'<li><span class="y">{e(x["years"])}</span> {e(x["title"])}</li>' for x in P['editorial'])
soc_html = ''.join(f'<li><span class="y">{e(x["years"])}</span> {e(x["title"])}</li>' for x in P['societies'])
rev_html = ''.join(f'<li>{e(x)}</li>' for x in P['reviewer_for'])
crev_html = ''.join(f'<li><span class="y">{e(x["years"])}</span> {e(x["title"])}</li>' for x in P.get('conference_review', []))
grant_html = ''.join(f'<li><span class="y">{e(g["years"])}</span> <b>{e(g["title"])}</b><br><span class="muted">{e(g["sponsor"])}. {e(g["role"])}.</span></li>' for g in P['grants'])

teach_html = ''.join(f'<li><span class="y">{e(t["years"])}</span> <b>{e(t["title"])}</b><br><span class="muted">{e(t["org"])}</span></li>' for t in P.get('teaching', []))
L = P['links']
jsonld = json.dumps({
    "@context": "https://schema.org", "@type": "Person", "name": "Prashant Nagpal", "honorificSuffix": "MD, FSCCT",
    "jobTitle": "Professor of Radiology; Section Chief, Cardiovascular Imaging", "worksFor": {"@type": "CollegeOrUniversity", "name": "University of Wisconsin–Madison"},
    "url": "https://prashantnagpalmd.com", "email": "mailto:" + P['email'], "image": "https://prashantnagpalmd.com/assets/headshot.jpg",
    "address": {"@type": "PostalAddress", "addressLocality": "Madison", "addressRegion": "WI", "addressCountry": "US"},
    "alumniOf": [{"@type": "Organization", "name": "Brigham and Women's Hospital, Harvard Medical School"}, {"@type": "CollegeOrUniversity", "name": "University of Iowa"}],
    "memberOf": [{"@type": "Organization", "name": "Society of Cardiovascular Computed Tomography"}, {"@type": "Organization", "name": "North American Society for Cardiovascular Imaging"}],
    "sameAs": [L['scholar'], L['orcid'], L['linkedin'], L['x'], L['youtube']],
    "knowsAbout": ["Cardiac CT", "Cardiac MRI", "Photon-counting CT", "Coronary plaque analysis", "CT-FFR", "MR angiography"]}, ensure_ascii=False)

index = head('Prashant Nagpal, MD | Cardiovascular radiologist',
             'Cardiovascular radiologist at UW–Madison working on cardiac CT and MRI, photon-counting CT and AI. Publications, talks, CV and The Better Daily.',
             '/', f'<script type="application/ld+json">{jsonld}</script>', ' class="dark-top"') + header('') + f'''
<main id="main">
<section class="hero"><div class="wrap">
 <figure class="heart" role="img" tabindex="0" aria-label="A three-dimensional heart drawn in fine dots, with contrast flowing into the coronary arteries. Drag, or use the left and right arrow keys, to turn it.">
  <canvas aria-hidden="true"></canvas>
  <span class="heart-hint" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M3.5 10a6.5 3 0 1 0 6.5-3M10 4.4 12.6 7 10 9.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>Drag to turn</span>
 </figure>
 <div class="hero-copy">
  <img class="avatar" src="assets/headshot.jpg" alt="Portrait of Prashant Nagpal" width="84" height="84">
  <h1>Prashant Nagpal</h1>
  <p class="creds">MD, FSCCT. Cardiovascular radiologist in Madison, Wisconsin.</p>
  <p class="lede">I read cardiac CT and MRI for a living. The rest of my time goes to making those scans better, testing new scanner technology before it reaches patients, and teaching other doctors to read the heart well.</p>
  <p class="lede aside">Away from the scanner, I make <a href="better-daily.html">The Better Daily</a>, a short podcast and newsletter about getting a little better each day.</p>
  <div class="actions">
   <a class="btn btn-amber" href="Prashant-Nagpal-CV.pdf" download>{ICON_DL}Download CV</a>
   <a class="btn btn-ghost" href="#work">See the research</a>
  </div>
  <p class="metric-line">{n_pubs} papers in <a href="{L['pubmed']}">PubMed</a>, {M['citations']:,} citations on <a href="{L['scholar']}">Google Scholar</a>, h&#8209;index {M['h_index']}.</p>
 </div>
 <dl class="facts">
  <div><dt>Currently</dt><dd>Professor of Radiology and Section Chief, Cardiovascular Imaging, University of Wisconsin–Madison</dd></div>
  <div><dt>Previously</dt><dd>Director of Cardiac Imaging, University of Iowa</dd></div>
  <div><dt>Trained</dt><dd>Cardiovascular imaging fellowship, Brigham and Women's Hospital, Harvard Medical School</dd></div>
  <div><dt>Editor</dt><dd>Associate Editor, Journal of Cardiovascular Computed Tomography</dd></div>
 </dl>
</div></section>

<section class="band" id="work"><div class="wrap">
 <h2>What I work on</h2>
 <p class="sec-intro">Most of my research asks a practical question: can we see the heart more clearly, with less radiation and contrast, and then act on what we see? It falls into six areas. Pick one to see its papers.</p>
 <div class="rx">
  <div class="rx-tabs" role="tablist" aria-label="Research areas" data-nohash>{tabs_html}</div>
  <div class="rx-panels">{panels_html}</div>
 </div>
</div></section>

<section class="band film" id="industry"><div class="wrap offer">
 <div>
  <h2>Industry and advisory work</h2>
  <p class="sec-intro">Alongside my university work I have advised imaging companies and AI developers on new technology. These relationships are disclosed to UW–Madison under its outside activities policy and listed in the disclosures on my papers and talks.</p>
  <div class="actions"><a class="btn btn-ghost" href="Prashant-Nagpal-CV.pdf" download>{ICON_DL}Download CV</a></div>
 </div>
 <ul class="offer-list">
  <li><strong>Reader studies and image quality evaluations</strong><span>Blinded reader studies of new CT and MRI technology, including photon-counting CT and deep learning reconstruction.</span></li>
  <li><strong>Clinical advisory input</strong><span>Feedback from the reading room on scanners, reconstruction methods and AI software during development.</span></li>
  <li><strong>Protocol development</strong><span>Cardiac CT and MRI protocols covering contrast, dose, gating and workflow.</span></li>
  <li><strong>Education</strong><span>Lectures, case reviews and hands-on teaching for radiologists, cardiologists and technologists.</span></li>
  <li><strong>Trials and registries</strong><span>Imaging protocols and site leadership for multicenter studies.</span></li>
 </ul>
</div></section>

<section class="band" id="publications"><div class="wrap">
 <div class="sec-head"><div><h2>Publications</h2><p class="sec-intro">A few papers I would point a new collaborator to first, then everything else. Co-author names are left off here; each paper links to its full record.</p></div></div>
 <ul class="selected">{sel_html}</ul>

 <div class="two" style="margin-top:64px">
  <div><h3>Guidelines and consensus</h3><ul class="plain clip" data-clip="5">{gl_roles_html}{gl_html}</ul></div>
  <div><h3>Invited reviews and commentaries</h3><ul class="plain clip" data-clip="5">{invp_html}</ul></div>
 </div>

 <div class="all-head" id="all-papers">
  <h3>All papers</h3>
  <div class="yearbars" role="group" aria-label="Papers by year. Select a year to filter the list.">{yr_html}</div>
 </div>
 <div class="tools" role="search">
  <label class="visually-hidden" for="pub-q" hidden>Search papers</label>
  <input id="pub-q" type="search" placeholder="Search titles and journals" aria-label="Search titles and journals">
  <div class="seg" role="group" aria-label="My role">
   <button type="button" data-role-filter="all" aria-pressed="true">All</button>
   <button type="button" data-role-filter="First author" aria-pressed="false">First author</button>
   <button type="button" data-role-filter="Senior author" aria-pressed="false">Senior author</button>
  </div>
  <select id="pub-topic" aria-label="Topic"><option value="">All topics</option>{topic_opts}</select>
  <select id="pub-type" aria-label="Type"><option value="">All types</option>{type_opts}</select>
 </div>
 <p class="count-line" id="pub-count" aria-live="polite"></p>
 <div id="pub-list">{list_html}</div>
 <p class="show-all" id="pub-more" hidden><button type="button" class="btn btn-line">Show all {n_pubs} papers</button></p>
 <p class="empty" id="pub-empty" hidden>No papers match those filters. <button type="button" class="btn btn-line" id="pub-reset" style="margin-left:8px;padding:8px 14px">Clear filters</button></p>

 <div class="two" style="margin-top:64px">
  <div><h3>Books</h3><ul class="plain">{books_html}</ul></div>
  <div><h3>Book chapters</h3><ul class="plain">{ch_html}</ul></div>
 </div>
</div></section>

<section class="band alt" id="talks"><div class="wrap">
 <h2>Teaching and talks</h2>
 <p class="sec-intro">The fellowships and courses I direct, then invited lectures and sessions I have chaired. To ask me to speak, <a href="mailto:{P['email']}?subject=Speaking%20invitation">email me</a>.</p>
 <h3>Fellowships and courses</h3>
 <ul class="plain teach">{teach_html}</ul>
 <h3 class="sub">Invited talks</h3>
 {talkmap_html}
 <ul class="talks cols">{inv_html}</ul>
 <details class="more"><summary>Show {len(inv_older)} earlier invited talks ({min(t['year'] for t in inv_older)}–{max(t['year'] for t in inv_older)})</summary><ul class="talks">{inv_old_html}</ul></details>
 <details class="more"><summary>Show all {len(abs_sorted)} conference presentations</summary><ul class="talks">{abs_html}</ul></details>
</div></section>

<section class="band alt" id="recognition"><div class="wrap two">
 <div><h2>Recognition</h2><ul class="timeline">{hon_html}</ul></div>
 <div class="service"><h2>Service</h2>
  <h3>Editorial</h3><ul class="plain">{ed_html}</ul>
  <h3 style="margin-top:30px">Societies</h3><ul class="plain">{soc_html}</ul>
  <h3 style="margin-top:30px">Peer review</h3><p class="muted" style="margin:0 0 12px">{e(P.get('review_summary',''))}</p><ul class="chips">{rev_html}</ul>
  <h3 style="margin-top:30px">Meeting and grant review</h3><ul class="plain">{crev_html}</ul>
 </div>
</div></section>

<section class="band alt" id="funding"><div class="wrap">
 <h2>Research funding</h2>
 <p class="sec-intro">Grants I have led or worked on as an investigator.</p>
 <ul class="plain">{grant_html}</ul>
</div></section>

<section class="band" id="better-daily"><div class="wrap bd-teaser">
 <div><p class="quote">Outside the reading room I write and record The Better Daily, a weekly ten-minute reflection on attention, habits and mindset.</p>
 <div class="bd-links"><a class="btn btn-dark" href="better-daily.html#podcast">Listen to the podcast</a><a class="btn btn-line" href="better-daily.html#newsletter">Read the newsletter</a><a class="btn btn-line" href="better-daily.html#videos">Watch the videos</a></div></div>
 <div><p class="muted">It started as notes for my kids. Each episode takes one idea from philosophy or behavioral science and turns it into one thing to try this week.</p></div>
</div></section>
</main>
''' + footer() + '<script src="assets/heart.js" defer></script><script src="assets/site.js" defer></script>' + BEACON + '\n</body></html>\n'

# ---------------- better daily ----------------
S = BD['show']; LK = S['links']
plat = ''.join(f'<a class="btn btn-line" href="{u}">{n}</a>' for n, u in [('Apple Podcasts', LK['apple']), ('Spotify', LK['spotify']), ('Amazon Music', LK['amazon']), ('YouTube', LK['youtube']), ('RSS', LK['rss'])])
eps = ''.join(f'<li><span class="n">{x["n"]}</span><a href="{x["url"]}">{e(x["title"])}</a></li>' for x in BD['episodes'])
iss = ''.join(f'<li><a href="{x["url"]}">{e(x["title"])}</a></li>' for x in BD['newsletter']['issues'])
vids = ''.join(f'''<div class="vid"><button type="button" data-id="{v["id"]}" data-title="{e(v["title"])}" aria-label="Play: {e(v["title"])}">
<img src="https://i.ytimg.com/vi/{v["id"]}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="play"><svg viewBox="0 0 16 16"><path d="M3 1.5v13l11-6.5z"/></svg></span></button><p>{e(v["title"])}</p></div>''' for v in BD['youtube']['videos'])
bd = head('The Better Daily | Prashant Nagpal, MD', 'The Better Daily: a weekly ten-minute podcast, newsletter and video series on attention, habits and mindset, by Prashant Nagpal, MD.', '/better-daily.html') + header('bd') + f'''
<main id="main"><div class="wrap">
<section class="bd-hero">
 <h1>The Better Daily</h1>
 <p class="tag">{e(S['tagline'])}</p>
 <p>A weekly ten-minute reflection on attention, habits and mindset. It started as notes I wrote for my kids. Each week takes one idea from Stoic and Indian philosophy or from behavioral science and turns it into one thing to try.</p>
 <div class="actions" style="margin-top:22px"><a class="btn btn-dark" href="{BD['newsletter']['subscribe']}">Subscribe free</a><a class="btn btn-line" href="#podcast" data-tab-link>Listen</a></div>
 <div class="tabs" role="tablist" aria-label="The Better Daily">
  <button role="tab" id="tab-podcast" aria-controls="podcast" aria-selected="true">Podcast</button>
  <button role="tab" id="tab-newsletter" aria-controls="newsletter" aria-selected="false" tabindex="-1">Newsletter</button>
  <button role="tab" id="tab-videos" aria-controls="videos" aria-selected="false" tabindex="-1">Videos</button>
 </div>
</section>
<section role="tabpanel" id="podcast" aria-labelledby="tab-podcast">
 <div class="platforms">{plat}</div>
 <div id="buzzsprout-large-player"></div>
 <script src="https://www.buzzsprout.com/{S['buzzsprout_id']}.js?container_id=buzzsprout-large-player&amp;player=large" defer></script>
 <h3 style="margin-top:36px">Latest episodes</h3>
 <ul class="episodes">{eps}</ul>
 <p style="margin-top:18px"><a href="{LK['buzzsprout']}">All episodes</a></p>
</section>
<section role="tabpanel" id="newsletter" aria-labelledby="tab-newsletter" hidden>
 <p style="max-width:38em">The newsletter carries each week's idea in writing, with a short section for kids at the end. It lands in your inbox once a week and is free.</p>
 <div class="subscribe"><a class="btn btn-dark" href="{BD['newsletter']['subscribe']}">Subscribe free</a><a class="btn btn-line" href="{BD['newsletter']['home']}">Read on beehiiv</a></div>
 <h3>Recent issues</h3>
 <ul class="plain">{iss}</ul>
</section>
<section role="tabpanel" id="videos" aria-labelledby="tab-videos" hidden>
 <p style="max-width:38em">Short videos from the show on YouTube. New ones go up every week.</p>
 <div class="vgrid">{vids}</div>
 <p style="margin-top:28px"><a class="btn btn-line" href="{LK['youtube']}">See all videos on YouTube</a></p>
</section>
</div></main>
''' + footer() + '<script src="assets/site.js" defer></script>' + BEACON + '\n</body></html>\n'

open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(index)
open(os.path.join(ROOT, 'better-daily.html'), 'w', encoding='utf-8').write(bd)
# imaging tools: the page body lives in scripts/tools_body.html, the code in assets/cadrads.js, ecv.js and tools.js.
# No analytics here, and the policy below stops the page from sending anything anywhere.
CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; font-src \'self\'; img-src \'self\' data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">'
TOOLS_LIVE = False  # True once testing is done: lets search engines list the page
tl = head('CAD-RADS 2.0, Z-score and ECV calculators | Prashant Nagpal, MD', 'Paste coronary CT findings to get a CAD-RADS 2.0 score with plaque burden and modifiers, calculate aortic and pulmonary artery Z-scores in children, or calculate ECV with published normal values.', '/tools.html', CSP + ('' if TOOLS_LIVE else '\n<meta name="robots" content="noindex">') + '\n<link rel="stylesheet" href="assets/tools.css">') + header('tools') + '\n' + open(os.path.join(ROOT, 'scripts', 'tools_body.html'), encoding='utf-8').read() + footer() + '<script src="assets/site.js" defer></script><script src="assets/cadrads.js" defer></script><script src="assets/ecv.js" defer></script><script src="assets/zscore.js" defer></script><script src="assets/tools.js" defer></script><script src="assets/ztool.js" defer></script>\n</body></html>\n'
# version tags, so a browser never mixes a new page with old code
import hashlib
tl = re.sub(r'(assets/(?:(?:cadrads|ecv|zscore|ztool|tools)\.(?:js|css)|measure-\w+\.svg))"', lambda m: m.group(1) + '?v=' + hashlib.md5(open(os.path.join(ROOT, m.group(1)), 'rb').read()).hexdigest()[:8] + '"', tl)
open(os.path.join(ROOT, 'tools.html'), 'w', encoding='utf-8').write(tl)
# 404 page and sitemap
nf = head('Page not found | Prashant Nagpal, MD', 'This page does not exist.', '/404.html', '<meta name="robots" content="noindex">') + header('') + '''
<main id="main" class="notfound"><div class="wrap">
 <h1>This page isn't here</h1>
 <p>The link may be old, or the address may have a typo. Everything on the site is reachable from the home page.</p>
 <div class="actions"><a class="btn btn-dark" href="index.html">Go to the home page</a><a class="btn btn-line" href="index.html#publications">Browse publications</a></div>
</div></main>
''' + footer() + '<script src="assets/site.js" defer></script>' + BEACON + '\n</body></html>\n'
nf = re.sub(r'(href|src)="(?!https?:|mailto:|#|/)', r'\1="/', nf)
open(os.path.join(ROOT, '404.html'), 'w', encoding='utf-8').write(nf)
lm = UPDATED or __import__('datetime').date.today().isoformat()
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u, pr in [('/', '1.0'), ('/better-daily.html', '0.6')] + ([('/tools.html', '0.8')] if TOOLS_LIVE else []) + [('/Prashant-Nagpal-CV.pdf', '0.8')]:
    sm.append(f'  <url><loc>https://prashantnagpalmd.com{u}</loc><lastmod>{lm}</lastmod><priority>{pr}</priority></url>')
sm.append('</urlset>')
open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8').write('\n'.join(sm) + '\n')
print('built', len(index) // 1024, 'KB index;', n_pubs, 'papers')
