#!/usr/bin/env python3
"""
Draws every Refraction logo file from one geometry: the owner's line mark (0.207.0) and the round lettering beside it.

    python3 scripts/build-brand.py            (needs: pip install shapely; Playwright for the PNG files)
    python3 scripts/build-icon-font.py        (then: the same small mark in the icon font)

It writes
    assets/images/refraction-logo.svg, refraction-logo-light.svg   the mark, dark ink and light ink
    assets/images/refraction-mark.svg                              the small mark (one filled path, for CSS masks)
    assets/images/logo-panel.svg, logo-platform.svg                mark + lettering, light ink and dark ink
    assets/images/logo-icon.png, app/onboarding/install-pro-logo.png
    assets/images/plugin/icon.svg, icon-256x256.png, banner-772x250.png, banner-1544x500.png   WordPress's plugin screens
    themes/just-refraction/screenshot.png
and puts the same paths into the code that draws the logo inline (CODE below), so nothing is copied by hand.

Three rules of the drawing:
- The mark is sharp, the name is round: circles and round ends, one weight.
- Under 40 px the eleven thin lines blur, so small sizes use the small mark: eight lines, twice the weight.
- Code draws it in currentColor. The files with a fixed ink are only for places that cannot (an <img>, WordPress).
"""
import json
import os
import re
import subprocess
import tempfile

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
IMAGES = os.path.join(ROOT, 'assets/images')

INK = '#454a4b'      # the owner's line color, for light backgrounds
LIGHT = '#f3f5f5'    # the same mark on dark backgrounds
DARK_BG = '#1d2122'
LIGHT_BG = '#eceff0'

# ------------------------------------------------------------------------------------------------ the mark, 256 x 300
W, H = 256, 300
POINTS = {
    'top': (128, 8.5), 'right-top': (246.4, 78.3), 'right-bottom': (246.4, 223.3), 'bottom': (128, 291.5),
    'left-bottom': (9.6, 223.3), 'left-top': (9.6, 78.3), 'tip': (128, 81.3), 'left': (71, 189.9), 'right': (185, 189.9),
    'middle': (128, 221.1), 'edge-left': (65.6, 121.7), 'edge-right': (190.4, 121.7),
}
RING = 'top right-top right-bottom bottom left-bottom left-top top'
# In drawing order. The long lines through a tip stay separate paths: joined, their sharp miter makes a spike.
LINES = [
    RING, 'top left-bottom', 'top right-bottom', 'top tip', 'left tip right', 'left-top edge-left',
    'right-top edge-right', 'left-bottom left middle right right-bottom', 'left bottom', 'bottom right', 'middle bottom',
]
STROKE = 7.6
SMALL = [RING, 'left-bottom top right-bottom', 'left tip right', 'left-bottom left middle right right-bottom', 'middle bottom']
SMALL_STROKE = 16

# The light of the loading screen: it enters at the top and comes out in colors, each along lines of the mark.
LIGHT_PATHS = [
    ('top left-top left-bottom bottom', '#e5484d'), ('top left-bottom left bottom', '#f07b1f'), ('top tip left middle', '#d9a400'),
    ('top tip right middle', '#2fa36b'), ('top right-bottom right bottom', '#1f8fe8'), ('top right-top right-bottom bottom', '#8a55d7'),
]


def num(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def points(names):
    return [POINTS[n] for n in names.split()]


def stroke_path(pts):
    closed = pts[0] == pts[-1]
    return 'M' + 'L'.join(f'{num(x)} {num(y)}' for x, y in (pts[:-1] if closed else pts)) + ('Z' if closed else '')


def small_mark():
    """The small mark as one filled shape (WordPress's menu icon, masks and the icon font take no strokes)."""
    ring = Polygon(points(RING))
    outer = ring.buffer(SMALL_STROKE / 2, join_style=2, mitre_limit=5)
    parts = [outer.difference(ring.buffer(-SMALL_STROKE / 2, join_style=2, mitre_limit=5))]
    parts += [LineString(points(line)).buffer(SMALL_STROKE / 2, cap_style=2, join_style=2, mitre_limit=3) for line in SMALL[1:]]
    return unary_union(parts).intersection(outer)


def fill_path(shape):
    out = ''
    for polygon in (shape.geoms if hasattr(shape, 'geoms') else [shape]):
        for ring in [polygon.exterior, *polygon.interiors]:
            out += 'M' + 'L'.join(f'{num(x)} {num(y)}' for x, y in list(ring.coords)[:-1]) + 'Z'
    return out


# --------------------------------------------------------- the lettering (y down, capital top 0, small top 54, foot 150)
# Round and simple (0.207.1, the owner's wish): one weight, round ends, every bowl a circle or part of one. Two letters are
# its own: the R is one arch with a leg, and the bar of the e rises. Only M, L, H, V, A and Z, in whole coordinates.
CIRCLE = 'M96 102A48 48 0 1 1 0 102A48 48 0 1 1 96 102Z'
LETTERS = {
    'R': ('M0 150V41A41 41 0 0 1 41 0H46A41 41 0 0 1 46 82H34M46 82L86 150', 86),
    'e': ('M6 122L92 82A48 48 0 1 0 84 133', 96),
    'f': ('M18 150V30A28 28 0 0 1 46 2H50M-4 54H46', 46),
    'r': ('M0 150V54M0 98A44 44 0 0 1 44 54', 42),
    'a': (CIRCLE + 'M96 54V150', 96),
    'c': ('M82 68A48 48 0 1 0 82 136', 84),
    't': ('M18 16V122A28 28 0 0 0 46 150H50M-4 54H46', 50),
    'i': ('M0 54V150M0 16V16.1', 0),
    'o': (CIRCLE, 96),
    'n': ('M0 150V54M0 98A44 44 0 0 1 88 98V150', 88),
    'J': ('M56 0V108A42 42 0 0 1 14 150H8', 56),
    'u': ('M0 54V106A44 44 0 0 0 88 106M88 54V150', 88),
    's': ('M68 68A34 30 0 0 0 40 54H30A24 24 0 0 0 30 102H46A24 24 0 0 1 46 150H34A38 36 0 0 1 4 134', 70),
    ' ': ('', 56),
}
GAP = 32
# Two straight stems need more air than the rest, a stem's open side less.
KERN = {'ti': 6, 'on': 4, 'io': 2, 'ra': -8, 'Re': -4, 'ac': 2, 'us': -2}
CAP = 150
WORD_STROKE = 17
PAD = 14
ROUND = 'stroke-linecap="round" stroke-linejoin="round"'


def moved(path, dx, dy):
    out = ''
    for command, numbers in re.findall(r'([MLHVAZ])([^MLHVAZ]*)', path):
        v = [float(n) for n in numbers.split()]
        if command in 'ML':
            v = [v[0] + dx, v[1] + dy]
        elif 'H' == command:
            v = [v[0] + dx]
        elif 'V' == command:
            v = [v[0] + dy]
        elif 'A' == command:
            v = v[:5] + [v[5] + dx, v[6] + dy]
        out += command + ' '.join(num(n) for n in v)
    return out


def letters(text):
    """One path per letter, and the width of the word. The word's box is (0, 0, width, CAP + 2 * PAD)."""
    x, out = PAD, []
    for char, after in zip(text, text[1:] + '.'):
        path, width = LETTERS[char]
        if path:
            out.append(moved(path, x, PAD))
        x += width + GAP + KERN.get(char + after, 0)
    return out, x - GAP + PAD


WORD, WORD_W = letters('Refraction')
WORD_H = CAP + 2 * PAD


def mark_group(ink):
    lines = ''.join(f'<path d="{stroke_path(points(line))}"/>' for line in LINES)
    return f'<g fill="none" stroke="{ink}" stroke-width="{STROKE}" stroke-miterlimit="10">{lines}</g>'


def word_group(ink, text='Refraction'):
    return f'<path fill="none" stroke="{ink}" stroke-width="{WORD_STROKE}" {ROUND} d="{"".join(letters(text)[0])}"/>'


def svg(w, h, body, label=True):
    name = ' role="img" aria-label="Refraction"' if label else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {num(w)} {num(h)}"{name}>{body}</svg>\n'


def write(path, text):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w') as f:
        f.write(text)


# ------------------------------------------------------------------------------------------------------- the pictures
def split(w, h, size, word_h, text, cx, cy, gap, shift=0):
    """Mark over lettering on both backgrounds at once: the seam runs at the prism's own angle, the ink changes at it.
    `shift` moves the seam, to put it between two words."""
    word_w = letters(text)[1] * word_h / WORD_H
    top = cy - (size + gap + word_h) / 2
    slope = (POINTS['top'][0] - POINTS['left-bottom'][0]) / (POINTS['left-bottom'][1] - POINTS['top'][1])
    seam = f'{num(cx + shift + slope * h / 2)} 0L{w} 0L{w} {h}L{num(cx + shift - slope * h / 2)} {h}Z'

    def art(ink):
        scale = size / H
        return (f'<g transform="translate({num(cx - W * scale / 2)} {num(top)}) scale({scale:.4f})">{mark_group(ink)}</g>'
                f'<g transform="translate({num(cx - word_w / 2)} {num(top + size + gap)}) scale({word_h / WORD_H:.4f})">{word_group(ink, text)}</g>')

    return svg(w, h, f'<clipPath id="s"><path d="M{seam}"/></clipPath><rect width="{w}" height="{h}" fill="{LIGHT_BG}"/>{art(INK)}'
                     f'<g clip-path="url(#s)"><rect width="{w}" height="{h}" fill="{DARK_BG}"/>{art(LIGHT)}</g>')


def pngs(jobs):
    """[(svg, width, height, path)] through the installed Chromium, with a clear background."""
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump([[s, w, h, os.path.join(ROOT, p)] for s, w, h, p in jobs], f)
    script = '''
const { chromium } = require( 'playwright' );
( async () => {
	const browser = await chromium.launch( { executablePath: '/opt/pw-browsers/chromium' } );
	for ( const [ svg, width, height, path ] of require( process.argv[ 1 ] ) ) {
		const page = await browser.newPage( { viewport: { width, height } } );
		await page.setContent( `<style>body{margin:0}svg{display:block;width:${ width }px;height:${ height }px}</style>${ svg }` );
		await page.screenshot( { path, omitBackground: true } );
		await page.close();
	}
	await browser.close();
} )();'''
    subprocess.run(['node', '-e', script, f.name], check=True, cwd=ROOT)
    os.unlink(f.name)


# --------------------------------------------------------------------------------------------- the paths inside the code
def quoted(name, value, text, path):
    """Replaces the string (or list of strings) assigned to NAME."""
    if isinstance(value, list):
        pattern = re.compile(r"(\b" + name + r"\s*=\s*)\[[^\]]*\]")
        new = '[ ' + ', '.join(f"'{v}'" for v in value) + ' ]'
    else:
        pattern = re.compile(r"(\b" + name + r"\s*=\s*)'[^']*'")
        new = f"'{value}'"
    text, count = pattern.subn(lambda m: m.group(1) + new, text)
    if 1 != count:
        raise SystemExit(f'{path}: expected one {name}, found {count}')
    return text


def write_code():
    small = fill_path(small_mark())
    lines = [stroke_path(points(line)) for line in LINES]
    light = [stroke_path(points(line)) for line, _ in LIGHT_PATHS]
    code = {
        'core/utils/brand.php': {'SMALL_MARK': small, 'LINES': lines, 'LIGHT': light, 'WORD': WORD},
        'app/assets/js/molecules/refraction-loading.js': {'LINES': lines, 'LIGHT': light, 'WORD': WORD},
        'packages/packages/core/editor-app-bar/src/components/ui/toolbar-logo.tsx': {'SMALL_MARK': small},
        'packages/apps/onboarding/src/components/ui/refraction-icon.tsx': {'SMALL_MARK': small},
        'packages/apps/onboarding/src/components/ui/refraction-wordmark.tsx': {'WORD': ''.join(WORD)},
        'scripts/vite/plugins/brand-ui.mjs': {'SMALL_MARK_32': scaled_small()},
    }
    for path, values in code.items():
        full = os.path.join(ROOT, path)
        text = open(full).read()
        for name, value in values.items():
            text = quoted(name, value, text, path)
        text = re.sub(r'0 0 \d+ 178', f'0 0 {num(WORD_W)} {WORD_H}', text)
        open(full, 'w').write(text)


def scaled_small():
    from shapely.affinity import affine_transform
    s = 32 / H
    return fill_path(affine_transform(small_mark(), [s, 0, 0, s, (32 - W * s) / 2, 0]))


def main():
    write('assets/images/refraction-logo.svg', svg(W, H, mark_group(INK)))
    write('assets/images/refraction-logo-light.svg', svg(W, H, mark_group(LIGHT)))
    # Square, so a mask or an icon box of 1em x 1em fits it.
    write('assets/images/refraction-mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 0 300 300"><path d="{fill_path(small_mark())}"/></svg>\n')

    lockup_w = W + 60 + WORD_W * 1.1

    def lockup(ink):
        return svg(lockup_w, H, mark_group(ink) + f'<g transform="translate({W + 60} {num((H - WORD_H * 1.1) / 2 - 8)}) scale(1.1)">{word_group(ink)}</g>')

    write('assets/images/logo-panel.svg', lockup(LIGHT))
    write('assets/images/logo-platform.svg', lockup(INK))

    icon = svg(256, 256, f'<rect width="256" height="256" fill="{DARK_BG}"/><g transform="translate(46.1 32) scale(.64)"><path fill="{LIGHT}" d="{fill_path(small_mark())}"/></g>')
    write('assets/images/plugin/icon.svg', icon)

    pngs([
        (icon, 256, 256, 'assets/images/plugin/icon-256x256.png'),
        (icon, 52, 52, 'assets/images/logo-icon.png'),
        (lockup(INK), round(120 * lockup_w / H), 120, 'assets/images/app/onboarding/install-pro-logo.png'),
        (split(772, 250, 118, 40, 'Refraction', 520, 125, 20), 772, 250, 'assets/images/plugin/banner-772x250.png'),
        (split(1544, 500, 236, 80, 'Refraction', 1040, 250, 40), 1544, 500, 'assets/images/plugin/banner-1544x500.png'),
        (split(1200, 900, 400, 104, 'Just Refraction', 600, 450, 74, -36), 1200, 900, 'themes/just-refraction/screenshot.png'),
    ])
    write_code()
    print('ok: logo files, pictures and the paths in the code')


if __name__ == '__main__':
    main()
