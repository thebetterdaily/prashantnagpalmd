"""Weekly refresh, run by GitHub Actions (.github/workflows/weekly-update.yml).

1. Finds new PubMed papers for Prashant Nagpal (filters out the unrelated Prashant Nagpal in materials science).
2. Refreshes the latest podcast episodes, YouTube videos and newsletter issues.
3. The workflow then rebuilds the HTML pages and the CV PDF.

Nothing here stores co-author names. Curated fields (selected papers, topics) are kept for existing papers.
"""
import json, re, sys, os, datetime, urllib.request, urllib.parse, xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
UA = {'User-Agent': 'prashantnagpalmd.com weekly update (contact: hello@prashantnagpalmd.com)'}

def get(url, data=None):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

# ---------------- PubMed ----------------
QUERY = ('Nagpal Prashant[FAU] OR (Nagpal P[au] AND (Wisconsin[ad] OR Iowa[ad] OR Brigham[ad] OR Harvard[ad] OR '
         'Maulana[ad] OR "University College of Medical Sciences"[ad] OR Westchester[ad]))')
MINE_AFF = re.compile(r'Wisconsin|Iowa|Brigham|Harvard|Maulana|Delhi|Westchester|Madison|New York Medical|Radiology|Cardiovascular Imaging', re.I)
NOT_MINE = re.compile(r'Sachi|Colorado|Boulder|ARC Labs|Louisville, CO|Minnesota|Chemical|Mechanical Engineering', re.I)
MINE_JOURNAL = re.compile(r'Imaging|Radiol|Cardio|IEEE Trans Med|medRxiv|Magn Reson|Heart|Thorac|Chest|Tomogr|Circ|JACC|Med Phys', re.I)
TYPES = ['Original research', 'Review', 'Guideline / consensus', 'Editorial / commentary', 'Case report', 'Preprint']
TOPICS = [
    ('Coronary CT & plaque', r'coronar|plaque|calcium|ffr|confirm2|chest pain|ccta|atheroscl'),
    ('Photon-counting & AI reconstruction', r'photon|deep learning|deep-learning|reconstruction|artificial intelligence|\bai\b|ai-|radiomic|monoenerg|super-resolution|machine-learning|machine learning'),
    ('Cardiac MRI', r'magnetic resonance|\bmri\b|cine|mapping|extracellular|strain|manifold|storm|deblur|dynamic imaging'),
    ('Structural & congenital heart', r'appendage|watchman|valve|mitral|transcatheter|device|occlusion|lvad|pseudoaneurysm|heart transplant|congenital|pediatric|children|double-outlet|transposition|tetralogy|baffle'),
    ('Aorta & vascular', r'aort|\bmra\b|mr angiography|peripheral|extremity|embolism|aneurysm|vein|venous|fistula|takayasu|(?<!cardio)(?<!micro)vascul|mesenteric|renal|splanchnic|epigastric|perforator|claudication|cerebrovascular'),
    ('Lung & heart–lung', r'emphysema|copd|lung|airway|covid|vaping|e-cigarette|spiromics|pulmonary blood|pulmonary hypertension|ph-hfpef|ground-glass'),
]
def ptype(types, title):
    t, ti = ';'.join(types), title.lower()
    if 'Preprint' in t: return 'Preprint'
    if 'Practice Guideline' in t or 'Consensus' in t or 'appropriateness criteria' in ti or 'guideline' in ti: return 'Guideline / consensus'
    if 'Editorial' in t or 'Comment' in t or 'Letter' in t or 'commentary' in ti or ti.startswith('reply'): return 'Editorial / commentary'
    if 'Case Reports' in t: return 'Case report'
    if 'Review' in t or 'year in review' in ti: return 'Review'
    return 'Original research'
def topics(title):
    tl = title.lower()
    return [n for n, rx in TOPICS if re.search(rx, tl)] or ['Other imaging']

def text(el):
    return ''.join(el.itertext()).strip() if el is not None else ''

def pubmed_new(existing_ids, existing_titles):
    q = urllib.parse.urlencode({'db': 'pubmed', 'retmode': 'json', 'retmax': 1000, 'term': QUERY})
    ids = json.loads(get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?' + q))['esearchresult']['idlist']
    todo = [i for i in ids if i not in existing_ids]
    if not todo: return []
    xml = get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi', urllib.parse.urlencode({'db': 'pubmed', 'retmode': 'xml', 'id': ','.join(todo)}).encode())
    root = ET.fromstring(xml)
    out = []
    for a in root.iter('PubmedArticle'):
        pmid = text(a.find('MedlineCitation/PMID'))
        auths = a.findall('.//AuthorList/Author'); pos, aff = -1, ''
        for i, au in enumerate(auths):
            if text(au.find('LastName')) == 'Nagpal' and text(au.find('ForeName')).startswith('P'):
                pos = i; aff = ' | '.join(text(x) for x in au.findall('AffiliationInfo/Affiliation')); break
        journal = text(a.find('.//Journal/ISOAbbreviation')) or text(a.find('.//Journal/Title'))
        title = text(a.find('.//ArticleTitle')).rstrip('.')
        title = re.sub(r'^Letter by .*? et al,? Regarding Article,?\s*', 'Letter regarding ', title)  # keep names off the site
        if pos < 0 or NOT_MINE.search(aff): continue
        if not (MINE_AFF.search(aff) or MINE_JOURNAL.search(journal)): continue
        key = re.sub(r'\W', '', title.lower())[:70]
        if key in existing_titles: continue   # co-published copy or preprint of a paper we already list
        n = len(auths)
        role = 'First author' if pos == 0 else ('Senior author' if pos == n - 1 and n > 1 else 'Co-author')
        y = text(a.find('.//PubDate/Year')) or text(a.find('.//PubDate/MedlineDate'))[:4] or text(a.find('.//ArticleDate/Year'))
        year = min(int(y), datetime.date.today().year) if y.isdigit() else datetime.date.today().year
        doi = next((text(x) for x in a.findall('.//ArticleIdList/ArticleId') if x.get('IdType') == 'doi'), None)
        types = [text(x) for x in a.findall('.//PublicationTypeList/PublicationType')]
        out.append(dict(pmid=pmid, doi=doi, year=year, journal=journal, title=title, role=role, type=ptype(types, title),
                        topics=topics(title), large_team=n >= 15, selected=False, added=str(datetime.date.today())))
    return out

# ---------------- Better Daily ----------------
def podcast(bd):
    root = ET.fromstring(get(bd['show']['links']['rss']))
    eps = []
    for it in root.iter('item'):
        t = text(it.find('title')); link = text(it.find('link'))
        n = text(it.find('{http://www.itunes.com/dtds/podcast-1.0.dtd}episode'))
        m = re.match(r'^(\d+)\.\s*(.*)', t)
        if m: n, t = n or m.group(1), m.group(2)
        eps.append(dict(n=int(n) if str(n).isdigit() else '', title=t, url=link))
        if len(eps) == 6: break
    return eps or bd['episodes']

def youtube(bd):
    ns = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
    root = ET.fromstring(get('https://www.youtube.com/feeds/videos.xml?channel_id=' + bd['youtube']['channel_id']))
    vids = []
    for en in root.findall('a:entry', ns):
        vid = text(en.find('yt:videoId', ns)); t = text(en.find('a:title', ns))
        t = re.sub(r'\s*\|.*$', '', t); t = re.sub(r'\s*#\w+', '', t).strip(' !')
        vids.append(dict(id=vid, title=t))
        if len(vids) == 9: break
    return vids or bd['youtube']['videos']

def newsletter(bd):
    home = bd['newsletter']['home'].rstrip('/')
    sm = get(home + '/sitemap.xml').decode('utf-8', 'ignore')
    urls = [u for u in re.findall(r'<loc>([^<]+/p/[^<]+)</loc>', sm)]
    # beehiiv lists posts newest first; its lastmod dates change on edits, so keep the sitemap order
    known = {i['url']: i['title'] for i in bd['newsletter']['issues']}
    issues = []
    for u in urls[:13]:
        t = known.get(u)
        if not t:
            try:
                page = get(u).decode('utf-8', 'ignore')
                m = re.search(r'<meta property="og:title" content="([^"]+)"', page)
                t = (m.group(1) if m else u.rsplit('/', 1)[-1]).replace('&amp;', '&').replace('&#39;', "'")
            except Exception:
                continue
        issues.append(dict(title=t, url=u))
    return issues or bd['newsletter']['issues']

def main():
    today = str(datetime.date.today())
    pf = os.path.join(DATA, 'publications.json'); pub = json.load(open(pf, encoding='utf-8'))
    ids = {p['pmid'] for p in pub['publications'] if p.get('pmid')}
    titles = {re.sub(r'\W', '', p['title'].lower())[:70] for p in pub['publications']}
    try:
        new = pubmed_new(ids, titles)
        if new:
            print('New papers:', *[f"  {p['pmid']} {p['title'][:80]}" for p in new], sep='\n')
            pub['publications'] = sorted(pub['publications'] + new, key=lambda p: (-(p['year'] or 0), p['title']))
        pub['updated'] = today
        json.dump(pub, open(pf, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    except Exception as e:
        print('PubMed step skipped:', e)

    bf = os.path.join(DATA, 'betterdaily.json'); bd = json.load(open(bf, encoding='utf-8'))
    for name, fn, setter in [('podcast', podcast, lambda v: bd.__setitem__('episodes', v)),
                             ('youtube', youtube, lambda v: bd['youtube'].__setitem__('videos', v)),
                             ('newsletter', newsletter, lambda v: bd['newsletter'].__setitem__('issues', v))]:
        try: setter(fn(bd))
        except Exception as e: print(f'{name} step skipped:', e)
    bd['updated'] = today
    json.dump(bd, open(bf, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

if __name__ == '__main__':
    main()
