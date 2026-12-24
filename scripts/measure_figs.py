"""Draws the 'where to measure' figures for the Z-score tab into assets/measure-*.svg.
Every measuring line is computed perpendicular to the vessel centerline, inner edge to inner edge."""
import math, os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets')
INK, RED, BLUE = '#16212B', ('#A9423B', '#E79A8E', '#F6C9BF'), ('#3B6C99', '#8DB6D8', '#C6DDEE')
GHOST = ('#C3A9A4', '#EFE3E0', '#F8F1EF')
WALL = 4.5

def spline(pts, n=40):
    """Centripetal-free Catmull-Rom through (x, y, r) points."""
    P = [tuple(2 * a - b for a, b in zip(pts[0], pts[1]))] + pts + [tuple(2 * a - b for a, b in zip(pts[-1], pts[-2]))]
    out = []
    for i in range(1, len(P) - 2):
        for j in range(n):
            t = j / n
            out.append(tuple(.5 * (2 * P[i][k] + (P[i + 1][k] - P[i - 1][k]) * t + (2 * P[i - 1][k] - 5 * P[i][k] + 4 * P[i + 1][k] - P[i + 2][k]) * t * t + (3 * P[i][k] - P[i - 1][k] - 3 * P[i + 1][k] + P[i + 2][k]) * t ** 3) for k in range(3)))
    return out + [pts[-1]]

class Tube:
    def __init__(s, pts, col=RED, n=40):
        s.c, s.col, s.n = spline(pts, n), col, n
        c = s.c; s.t = []
        for i in range(len(c)):
            a, b = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            s.t.append(((b[0] - a[0]) / L, (b[1] - a[1]) / L))
    def edge(s, side, f=1, inset=0, shift=0):
        k = [i for i in range(len(s.c)) if i % 5 == 0 or i == len(s.c) - 1]
        return [(x - ty * (side * (r - inset) * f + shift * r), y + tx * (side * (r - inset) * f + shift * r)) for (x, y, r), (tx, ty) in ((s.c[i], s.t[i]) for i in k)]
    def poly(s, f=1, inset=0, shift=0):
        return 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in s.edge(1, f, inset, shift) + s.edge(-1, f, inset, shift)[::-1]) + 'Z'
    def wall(s): return f'<path d="{s.poly()}" fill="{s.col[0]}"/>'
    def lumen(s, light=-1):
        """light: which side of the direction of flow catches the light"""
        o = f'<path d="{s.poly(1, WALL)}" fill="{s.col[1]}"/>'
        for k in range(1, 9): o += f'<path d="{s.poly(1 - k * .115, WALL, light * .035 * k)}" fill="{s.col[2]}" opacity=".17"/>'
        return o
    def at(s, u):
        """u counts control points, so 3.5 is halfway between points 3 and 4"""
        i = min(len(s.c) - 1, max(0, round(u * s.n))); return s.c[i], s.t[i]

def measure(tube, u, num, side, reach=34, dash=False, tone=INK):
    (x, y, r), (tx, ty) = tube.at(u); r -= WALL; nx, ny = -ty, tx
    a, b = (x + nx * r, y + ny * r), (x - nx * r, y - ny * r); e = a if side > 0 else b; s = 1 if side > 0 else -1
    p = (e[0] + s * nx * reach, e[1] + s * ny * reach); q = (e[0] + s * nx * (WALL + 2), e[1] + s * ny * (WALL + 2))
    tick = lambda m: f'M{m[0] + tx * 7:.1f},{m[1] + ty * 7:.1f}L{m[0] - tx * 7:.1f},{m[1] - ty * 7:.1f}'
    d = f'M{a[0]:.1f},{a[1]:.1f}L{b[0]:.1f},{b[1]:.1f}{tick(a)}{tick(b)}'
    return (f'<path d="M{q[0]:.1f},{q[1]:.1f}L{p[0]:.1f},{p[1]:.1f}" stroke="{tone}" stroke-width="1.4" fill="none"/>'
            f'<path d="{d}" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/><path d="{d}" stroke="{tone}" stroke-width="3" fill="none"/>' + badge(p[0], p[1], num, tone, dash))

def badge(x, y, n, tone=INK, hollow=False):
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="15.5" fill="{"#fff" if hollow else tone}" stroke="{tone}" stroke-width="2"/><text x="{x:.1f}" y="{y + 6.2:.1f}" text-anchor="middle" font-size="17.5" font-weight="700" fill="{tone if hollow else "#fff"}">{n}</text>'

def label(x, y, s, size=17, w=500, fill=INK, a='start'): return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{a}">{s}</text>'
def cap(tube, end, col):
    """cut end of a vessel, seen slightly from the side"""
    (x, y, r), (tx, ty) = (tube.c[-1], tube.t[-1]) if end else (tube.c[0], tube.t[0]); ang = math.degrees(math.atan2(ty, tx))
    return f'<g transform="translate({x:.1f},{y:.1f}) rotate({ang:.1f})"><ellipse rx="{r * .3:.1f}" ry="{r:.1f}" fill="{col[0]}"/><ellipse rx="{max(1, r * .3 - 2):.1f}" ry="{r - 3.5:.1f}" fill="{col[1]}"/></g>'
def save(name, w, h, title, body):
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" role="img"><title>{title}</title>{body}</svg>\n')

# ---------- 1. thoracic aorta, left anterior oblique ----------
def aorta():
    A = Tube([(196, 560, 25), (186, 522, 25), (178, 484, 45), (167, 436, 29), (158, 372, 31), (160, 292, 30.5), (186, 214, 29), (240, 166, 27), (302, 158, 25), (356, 186, 23), (388, 246, 21.5), (398, 330, 21.5), (394, 420, 20.5), (386, 510, 19.5), (380, 590, 19), (378, 640, 19)])
    br = [Tube([(212, 192, 17), (196, 128, 16), (188, 74, 15.5), (184, 40, 15.5)]), Tube([(280, 164, 12), (282, 104, 11.5), (288, 62, 11.5), (290, 36, 11.5)]), Tube([(343, 180, 13), (358, 118, 12.5), (376, 72, 12.5), (386, 42, 12.5)])]
    cor = [Tube([(150, 466, 7), (122, 458, 7), (104, 472, 6.5), (97, 498, 6)]), Tube([(200, 470, 7), (230, 458, 7), (252, 466, 6.5)])]
    o = ''.join(t.wall() for t in cor + br + [A]) + ''.join(t.lumen() for t in cor + br) + A.lumen() + ''.join(cap(t, 1, RED) for t in br)
    # leaflets, closed
    (x, y, r), (tx, ty) = A.at(1.05); n = (-ty, tx); q = r - WALL; tip = (x + tx * 21, y + ty * 21)
    for s in (1, -1): o += f'<path d="M{x + s * n[0] * q:.1f},{y + s * n[1] * q:.1f}Q{x + s * n[0] * q * .55 + tx * 3:.1f},{y + s * n[1] * q * .55 + ty * 3:.1f} {tip[0]:.1f},{tip[1]:.1f}" fill="none" stroke="{RED[0]}" stroke-width="2.4"/>'
    # landmarks: right and left pulmonary arteries in cross-section, diaphragm
    for cx, cy, rr, t in ((232, 366, 24, 'RPA'), (338, 326, 20, 'LPA')):
        o += f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="{BLUE[0]}"/><circle cx="{cx}" cy="{cy}" r="{rr - 4}" fill="{BLUE[1]}"/>' + label(cx, cy + 5, t, 13.5, 700, INK, 'middle')
    o += '<path d="M268,610Q330,574 380,578T494,616" fill="none" stroke="#7B6A52" stroke-width="5" stroke-linecap="round" opacity=".75"/>' + label(262, 640, 'Diaphragm', 15.5, 500, '#5F5038')
    o += label(184, 24, 'Brachiocephalic', 14.5, 500, '#4E5C66', 'middle') + label(290, 24, 'LCC', 14.5, 500, '#4E5C66', 'middle') + label(390, 26, 'LSA', 14.5, 500, '#4E5C66', 'middle')
    for u, n, s, re, h in ((1.0, 1, -1, 62, 1), (1.88, 2, 1, 58, 0), (3.0, 3, -1, 64, 0), (4.05, 4, -1, 62, 0), (5.55, 5, -1, 60, 1), (6.92, 6, 1, 38, 0), (8.42, 7, 1, 88, 0), (9.55, 8, -1, 56, 0), (11.0, 9, -1, 50, 1), (14.0, 10, -1, 50, 0)): o += measure(A, u, n, s, re, bool(h))
    save('measure-aorta.svg', 520, 660, 'Thoracic aorta seen from the left front, with ten numbered measuring levels, each drawn at a right angle to the vessel', o)

# ---------- 2. pulmonary arteries, from the front ----------
def pa():
    M = Tube([(318, 470, 30), (322, 430, 30), (328, 384, 33), (338, 318, 33), (344, 278, 31.5), (348, 258, 24)], BLUE)
    R = Tube([(344, 250, 25), (296, 250, 25), (236, 258, 24.5), (176, 270, 23.5), (122, 284, 21), (84, 298, 18), (54, 312, 15)], BLUE)
    Rb = Tube([(124, 284, 14), (100, 246, 13), (78, 210, 11.5), (62, 180, 10.5)], BLUE)
    L = Tube([(346, 252, 24), (386, 220, 24), (428, 206, 23), (464, 222, 21), (484, 262, 18), (488, 306, 15)], BLUE)
    Lb = Tube([(452, 212, 12), (474, 180, 11), (492, 152, 10)], BLUE)
    Ao = Tube([(236, 462, 30), (232, 420, 36), (222, 372, 29), (208, 300, 31), (206, 220, 30.5), (226, 142, 29), (262, 92, 27), (292, 72, 26)], GHOST)
    vs = [Rb, Lb, R, L, M]
    # shading fades out where the three vessels meet, so the confluence reads as one lumen
    o = f'<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="350" cy="254" r="70"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="520" height="490"><rect width="520" height="490" fill="url(#g)"/></mask><radialGradient id="h"><stop offset="0" stop-color="{BLUE[2]}" stop-opacity=".75"/><stop offset="1" stop-color="{BLUE[2]}" stop-opacity="0"/></radialGradient></defs>'
    o += ''.join(t.wall() for t in vs) + ''.join(f'<path d="{t.poly(1, WALL)}" fill="{BLUE[1]}"/>' for t in vs) + f'<circle cx="348" cy="256" r="20" fill="{BLUE[1]}"/>' + '<circle cx="350" cy="254" r="34" fill="url(#h)"/><g mask="url(#m)">' + ''.join(t.lumen() for t in vs) + '</g>' + ''.join(cap(t, 1, BLUE) for t in (R, Rb, L, Lb))
    o += f'<g opacity=".8">{Ao.wall()}{Ao.lumen()}</g>' + label(214, 196, 'Aorta', 16, 500, '#7A5F59', 'middle')
    # valve and the two equal halves of the main pulmonary artery
    (x, y, r), (tx, ty) = M.at(1.0); n = (-ty, tx); q = r - WALL
    for s in (1, -1): o += f'<path d="M{x + s * n[0] * q:.1f},{y + s * n[1] * q:.1f}Q{x + s * n[0] * q * .5 + tx * 2:.1f},{y + s * n[1] * q * .5 + ty * 2:.1f} {x + tx * 20:.1f},{y + ty * 20:.1f}" fill="none" stroke="{BLUE[0]}" stroke-width="2.4"/>'
    for u0, u1 in ((1.12, 2.42), (2.62, 3.85)):
        a, b = M.at(u0)[0], M.at(u1)[0]; f = 52; o += f'<path d="M{a[0] + f:.0f},{a[1]:.0f}l8,1L{b[0] + f + 8:.0f},{b[1] + 1:.0f}l-8,-1" fill="none" stroke="#4E5C66" stroke-width="1.8"/>' + label(round((a[0] + b[0]) / 2 + f + 17), round((a[1] + b[1]) / 2 + 6), 'half', 14.5, 500, '#4E5C66')
    for t, u, s in ((R, 3.24, -1), (L, 2.42, -1)):   # level used for the Nakata index
        (x, y, r), (tx, ty) = t.at(u); n = (-ty * s, tx * s); q = r + 5
        o += f'<path d="M{x + n[0] * q:.1f},{y + n[1] * q:.1f}L{x - n[0] * q:.1f},{y - n[1] * q:.1f}" stroke="#fff" stroke-width="6"/><path d="M{x + n[0] * q:.1f},{y + n[1] * q:.1f}L{x - n[0] * q:.1f},{y - n[1] * q:.1f}" stroke="{INK}" stroke-width="2.4" stroke-dasharray="5 4"/>'
    o += measure(M, 1.0, 11, -1, 40, True) + measure(M, 2.5, 12, -1, 40) + measure(R, 1.0, 13, 1, 40) + measure(L, 1.05, 14, -1, 46)
    o += f'<path d="M20,446h34" stroke="{INK}" stroke-width="2.4" stroke-dasharray="5 4"/>' + label(62, 451, 'Nakata level', 15, 500, '#4E5C66')
    save('measure-pa.svg', 520, 490, 'Main, right and left pulmonary arteries seen from the front, with numbered measuring levels', o)

# ---------- 3. the plane ----------
def plane():
    ang = math.radians(30); dx, dy = math.sin(ang), -math.cos(ang); cx, cy, R = 122, 190, 48
    T = Tube([(cx - dx * 172, cy - dy * 172, R), (cx - dx * 60, cy - dy * 60, R), (cx + dx * 60, cy + dy * 60, R), (cx + dx * 172, cy + dy * 172, R)], RED)
    o = T.wall() + T.lumen() + cap(T, 1, RED)
    o += f'<path d="M{cx - dx * 160:.0f},{cy - dy * 160:.0f}L{cx + dx * 150:.0f},{cy + dy * 150:.0f}" stroke="{RED[0]}" stroke-width="1.6" stroke-dasharray="2 5"/>'
    q = R - WALL; bad, good = '#8A5F0C', '#1F6F5C'
    p1, p2 = (cx + dx * 62, cy + dy * 62), (cx - dx * 62, cy - dy * 62); nx, ny = -dy, dx
    def cut(a, b, c, d=''): return f'<path d="M{a[0]:.1f},{a[1]:.1f}L{b[0]:.1f},{b[1]:.1f}" stroke="#fff" stroke-width="7"/><path d="M{a[0]:.1f},{a[1]:.1f}L{b[0]:.1f},{b[1]:.1f}" stroke="{c}" stroke-width="3.4" {d}/>'
    o += cut((p1[0] - nx * 62, p1[1] - ny * 62), (p1[0] + nx * 62, p1[1] + ny * 62), good)
    o += cut((p2[0] - 72, p2[1]), (p2[0] + 72, p2[1]), bad, 'stroke-dasharray="9 5"')
    long = q / math.cos(ang)
    for y, rx, c, t1, t2 in ((112, q, good, 'Right angle to the vessel', '20 mm'), (292, long, bad, 'Straight axial slice', '23 mm')):
        x = 374
        o += f'<ellipse cx="{x}" cy="{y}" rx="{rx + WALL:.1f}" ry="{q + WALL:.1f}" fill="{RED[0]}"/><ellipse cx="{x}" cy="{y}" rx="{rx:.1f}" ry="{q:.1f}" fill="{RED[1]}"/><path d="M{x - rx:.1f},{y}H{x + rx:.1f}M{x - rx:.1f},{y - 7}v14M{x + rx:.1f},{y - 7}v14" stroke="#fff" stroke-width="7"/><path d="M{x - rx:.1f},{y}H{x + rx:.1f}M{x - rx:.1f},{y - 7}v14M{x + rx:.1f},{y - 7}v14" stroke="{c}" stroke-width="3"/>'
        o += label(x + 6, y - 64, t1, 16.5, 700, c, 'middle') + label(x + 66, y + 7, t2, 21, 700, c)
    save('measure-plane.svg', 525, 380, 'The same 20 mm vessel measures 20 mm at a right angle and 23 mm on a slice tilted by 30 degrees', o)

# ---------- 4. root in cross-section ----------
def root():
    cx, cy, R = 200, 168, 118; d, rho = .34 * R, .66 * R; lob = {'R': -90, 'L': 30, 'N': 150}
    P = lambda a, r: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
    comm = d * .5 + math.sqrt(rho ** 2 - (d * math.sqrt(3) / 2) ** 2)
    o = ''
    for a, b in (((cx - 30, cy - 112), (cx - 62, cy - 134)), ((cx + 105, cy + 18), (cx + 146, cy + 2))): o += f'<path d="M{a[0]},{a[1]}L{b[0]},{b[1]}" stroke="{RED[0]}" stroke-width="17"/><path d="M{a[0]},{a[1]}L{b[0]},{b[1]}" stroke="{RED[1]}" stroke-width="9"/>'
    for w, c in ((WALL, RED[0]), (0, RED[1])): o += ''.join('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (*P(a, d), rho + w, c) for a in lob.values())
    for a in (90, -150, -30): x, y = P(a, comm); o += f'<path d="M{cx},{cy}L{x:.1f},{y:.1f}" stroke="{RED[0]}" stroke-width="2.2"/>'
    for k, a in lob.items(): x, y = P(a + (24 if k != 'L' else -24), R * .70); o += label(round(x), round(y + 6), k, 18, 700, RED[0], 'middle')
    o += label(118, 30, 'RCA', 14.5, 500, '#4E5C66', 'middle') + label(360, 166, 'LM', 14.5, 500, '#4E5C66', 'middle')
    yy = cy + d * .5; x0 = cx - d * math.sqrt(3) / 2 - rho; x1 = 2 * cx - x0
    dd = f'M{x0:.1f},{yy:.1f}H{x1:.1f}'
    o += f'<path d="{dd}" stroke="#fff" stroke-width="6" opacity=".85"/><path d="{dd}" stroke="#8A5F0C" stroke-width="2.8" stroke-dasharray="8 5"/>'
    for a in lob.values():
        p, q = P(a, R), P(a + 180, comm); t = math.radians(a + 90); tk = lambda m: f'M{m[0] + 7 * math.cos(t):.1f},{m[1] + 7 * math.sin(t):.1f}L{m[0] - 7 * math.cos(t):.1f},{m[1] - 7 * math.sin(t):.1f}'
        s = f'M{p[0]:.1f},{p[1]:.1f}L{q[0]:.1f},{q[1]:.1f}{tk(p)}{tk(q)}'; o += f'<path d="{s}" stroke="#fff" stroke-width="6.5" opacity=".9"/><path d="{s}" stroke="{INK}" stroke-width="3"/>'
    o += f'<path d="M28,322h40" stroke="{INK}" stroke-width="3"/>' + label(78, 328, 'Sinus to commissure, average of 3', 15.5) + f'<path d="M28,350h40" stroke="#8A5F0C" stroke-width="2.8" stroke-dasharray="8 5"/>' + label(78, 356, 'Sinus to sinus', 15.5)
    save('measure-root.svg', 400, 372, 'Aortic root in cross-section with three sinus-to-commissure diameters and one sinus-to-sinus diameter', o)

# ---------- 5. oval vessel ----------
def oval():
    cx, cy, a, b, rot = 200, 158, 122, 86, -18
    ln = lambda s, c, w: f'<path d="{s}" stroke="{c}" stroke-width="{w}"/>'
    lo, sh = f'M{-a},0H{a}M{-a},-8v16M{a},-8v16', f'M0,{-b}V{b}M-8,{-b}h16M-8,{b}h16'
    o = f'<g transform="translate({cx},{cy}) rotate({rot})"><ellipse rx="{a + 7}" ry="{b + 7}" fill="{RED[0]}"/><ellipse rx="{a}" ry="{b}" fill="{RED[1]}"/><ellipse rx="{a * .8}" ry="{b * .8}" fill="{RED[2]}" opacity=".45"/>' + ln(lo, '#fff', 7) + ln(sh, '#fff', 7) + ln(lo, INK, 3) + ln(sh, '#1F6F5C', 3) + '</g>'
    o += f'<path d="M28,294h40" stroke="{INK}" stroke-width="3"/>' + label(78, 300, 'Longest, through the center', 15.5) + '<path d="M28,322h40" stroke="#1F6F5C" stroke-width="3"/>' + label(78, 328, 'Shortest, at a right angle to it', 15.5) + label(28, 356, 'Both from inner edge to inner edge', 15.5, 700)
    save('measure-oval.svg', 400, 372, 'Oval vessel with its longest diameter and the shortest diameter at a right angle, inner edge to inner edge', o)

if __name__ == '__main__':
    aorta(); pa(); plane(); root(); oval()
