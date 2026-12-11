# Build the audit pages' element JSON from controls.json and the draft: A = every colour its own manual colour (and the
# first container's padding 37/41/43/47), B = every colour the Global "audit01", C = an entrance animation on each widget.
import json, copy, sys
d = json.load(open('controls.json')); draft = json.load(open(sys.argv[1]))
want = {}; i = 0; plan = []
for w in d['widgets']:
    for c in w['controls']:
        if c['type'] == 'color' and c['visible'] and not c.get('rep') and c['name'] not in want.get(w['id'], {}):
            i += 1; col = '#%02x%02x%02x' % (0x11, i // 256, i % 256)
            want.setdefault(w['id'], {})[c['name']] = col; plan.append({'id': w['id'], 'w': w['type'], 'name': c['name'], 'color': col})
def walk(els, fn):
    for e in els: fn(e); walk(e.get('elements', []), fn)
A, B, C = (copy.deepcopy(draft['elements']) for _ in range(3))
def fa(e):
    for n, col in want.get(e['id'], {}).items(): e.setdefault('settings', {})[n] = col
def fb(e):
    m = want.get(e['id'], {})
    if m:
        s = e.setdefault('settings', {}); s.setdefault('__globals__', {})
        for n in m: s[n] = ''; s['__globals__'][n] = 'globals/colors?id=audit01'
def fc(e):
    if e['elType'] == 'widget' and e['widgetType'].startswith('refraction-'): e.setdefault('settings', {})['_animation'] = 'fadeInUp'
walk(A, fa); walk(B, fb); walk(C, fc)
cid = [w['id'] for w in d['widgets'] if w['type'] == 'container'][0]
def fp(e):
    if e['id'] == cid: e['settings']['padding'] = {'unit': 'px', 'top': '37', 'right': '41', 'bottom': '43', 'left': '47', 'isLinked': False}
walk(A, fp)
for n, els in (('A', A), ('B', B), ('C', C)): json.dump(els, open(f'page{n}.json', 'w'))
json.dump(plan, open('plan.json', 'w')); print('colour settings', len(plan))
