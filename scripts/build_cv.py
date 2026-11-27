"""Public CV PDF built from the site data. Co-author and trainee names are deliberately left out."""
import json, os, sys, datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, KeepTogether, Table, TableStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.enums import TA_LEFT
from xml.sax.saxutils import escape as x

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')
for n in ['SS-Regular', 'SS-Italic', 'SS-Semibold', 'SG-Regular', 'SG-Medium', 'SG-Bold']:
    pdfmetrics.registerFont(TTFont(n, os.path.join(FONTS, n + '.ttf')))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily('SS', normal='SS-Regular', bold='SS-Semibold', italic='SS-Italic', boldItalic='SS-Semibold')

D = lambda f: json.load(open(os.path.join(ROOT, 'data', f), encoding='utf-8'))
P, PUB, TALK = D('profile.json'), D('publications.json'), D('talks.json')
INK, GREY, RULE = HexColor('#16212B'), HexColor('#5D6C77'), HexColor('#C9D2D8')

body = ParagraphStyle('b', fontName='SS-Regular', fontSize=9.6, leading=12.6, textColor=INK, alignment=TA_LEFT)
small = ParagraphStyle('s', parent=body, fontSize=8.6, leading=11, textColor=GREY)
h1 = ParagraphStyle('h1', fontName='SG-Bold', fontSize=22, leading=25, textColor=INK)
sub = ParagraphStyle('sub', fontName='SG-Regular', fontSize=10, leading=13.5, textColor=GREY)
h2 = ParagraphStyle('h2', fontName='SG-Bold', fontSize=11.5, leading=14, textColor=INK, spaceBefore=13, spaceAfter=5)
h3 = ParagraphStyle('h3', fontName='SG-Medium', fontSize=9.6, leading=12, textColor=GREY, spaceBefore=6, spaceAfter=3)
item = ParagraphStyle('i', parent=body, leftIndent=0, spaceAfter=3.2)

def rule():
    t = Table([['']], colWidths=[7.0 * inch], rowHeights=[2])
    t.setStyle(TableStyle([('LINEBELOW', (0, 0), (-1, -1), .6, RULE)]))
    return t

def dated(rows, w=1.05):
    data = [[Paragraph(x(str(a)), small), Paragraph(b, item)] for a, b in rows]
    t = Table(data, colWidths=[w * inch, 7.0 * inch - w * inch])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 6),
                           ('TOPPADDING', (0, 0), (-1, -1), 1.2), ('BOTTOMPADDING', (0, 0), (-1, -1), 1.2)]))
    return t

def section(title, flow):
    out = [KeepTogether([Paragraph(title, h2), rule(), Spacer(1, 4)] + (flow[:1] if flow else []))]
    return out + flow[1:]

today = datetime.date.today()
story = []
story += [Paragraph(f"{x(P['name'])}, {x(P['credentials'])}", h1), Spacer(1, 3),
          Paragraph('Professor of Radiology and Section Chief, Cardiovascular Imaging, University of Wisconsin–Madison', sub),
          Paragraph(f"{x(P['email'])} &nbsp;&nbsp; prashantnagpalmd.com &nbsp;&nbsp; ORCID 0000-0003-2347-034X", sub), Spacer(1, 6)]
pubs = PUB['publications']
n_first = sum(p['role'] == 'First author' for p in pubs); n_senior = sum(p['role'] == 'Senior author' for p in pubs)
M = P['metrics']
story.append(Paragraph(f"{len(pubs)} peer-reviewed papers indexed in PubMed ({n_first} as first author, {n_senior} as senior author). "
                       f"{M['citations']:,} citations and h-index {M['h_index']} on Google Scholar ({M['as_of']}).", small))

story += section('Appointments', [dated([(a['years'], f"<b>{x(a['title'])}</b>, {x(a['org'])}") for a in P['appointments']])])
if P.get('teaching'): story += section('Teaching and course leadership', [dated([(a['years'], f"<b>{x(a['title'])}</b>, {x(a['org'])}") for a in P['teaching'] if a['title'] not in {q['title'] for q in P['appointments']}])])
story += section('Education and training', [dated([(a['years'], f"<b>{x(a['title'])}</b>, {x(a['org'])}") for a in P['training']])])
story += section('Board certification', [Paragraph(x(c), item) for c in P['certifications']])
story += section('Honors and awards', [dated([(h['year'], x(h['title'])) for h in P['honors']], .55)])
story += section('Research funding', [dated([(g['years'], f"<b>{x(g['title'])}</b>. {x(g['sponsor'])}. {x(g['role'])}.") for g in P['grants']])])
story += section('Registry and guideline roles', [Paragraph(x(r), item) for r in P['research_roles']])
story += section('Editorial roles', [dated([(e['years'], x(e['title'])) for e in P['editorial']])] +
                 [Spacer(1, 3), Paragraph('<b>Peer review:</b> ' + x(P.get('review_summary','')) + ' Journals: ' + x(', '.join(P['reviewer_for'])) + '.', item)] +
                 [Spacer(1, 3), dated([(r['years'], x(r['title'])) for r in P.get('conference_review', [])])])
story += section('Professional society service', [dated([(e['years'], x(e['title'])) for e in P['societies']])] +
                 [Spacer(1, 3), Paragraph('<b>Member:</b> ' + x(', '.join(P['memberships'])), item)])

# publications
flow = [Paragraph('Co-author names are omitted from this public version. Each entry gives my role; full author lists are on PubMed.', small), Spacer(1, 4)]
for i, p in enumerate(pubs, 1):
    pm = f" PMID {p['pmid']}." if p['pmid'] else ''
    flow.append(Paragraph(f"{i}. {x(p['title'])}. <i>{x(p['journal'])}</i>. {p['year']}. [{x(p['role'])}]{pm}", item))
story += section(f'Peer-reviewed publications ({len(pubs)})', flow)
story += section('Books (editor)', [Paragraph(f"{b['year']}. <b>{x(b['title'])}</b>. {x(b['series'])}. {x(b['role'])}.", item) for b in PUB['books']])
story += section('Book chapters', [Paragraph(f"{c['year']}. {x(c['title'])}. In: <i>{x(c['book'])}</i>.", item) for c in PUB['chapters']])
story += section('Invited lectures, courses and sessions', [dated([(t['year'], f"{x(t['title'])}. {x(t['venue'])}{', ' + x(t['place']) if t.get('place') else ''}.") for t in TALK['invited']], .55)])
ab = sorted(TALK['abstracts'], key=lambda a: -(a['year'] or 0))
story += section(f'Conference presentations and abstracts ({len(ab)})', [dated([(a['year'] or '', f"{x(a['title'])}. {x(a['venue'])}.") for a in ab], .55)])

def deco(c, d):
    c.saveState(); c.setFont('SG-Regular', 7.6); c.setFillColor(GREY)
    c.drawString(.75 * inch, .5 * inch, f"Prashant Nagpal, MD, FSCCT. Curriculum vitae (public version), {today.strftime('%B %Y')}.")
    c.drawRightString(7.75 * inch, .5 * inch, f"{d.page}")
    c.restoreState()

out = os.path.join(ROOT, 'Prashant-Nagpal-CV.pdf')
doc = BaseDocTemplate(out, pagesize=letter, leftMargin=.75 * inch, rightMargin=.75 * inch, topMargin=.7 * inch, bottomMargin=.8 * inch,
                      title='Prashant Nagpal, MD, FSCCT: Curriculum vitae', author='Prashant Nagpal', subject='Curriculum vitae')
doc.addPageTemplates([PageTemplate(frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='f', leftPadding=0, rightPadding=0)], onPage=deco)])
doc.build(story)
print('CV written', out)
