import pathlib
import re
from collections import Counter

base = pathlib.Path(__file__).resolve().parent.parent


def report(name, text):
    sizes = Counter(re.findall(r'font-size\s*:\s*([\d.]+)px', text))
    radii = Counter(re.findall(r'border-radius\s*:\s*([^;{}]+);', text))
    print('===', name, '===')
    print('font-size 取值:', len(sizes), '种')
    for v, c in sorted(sizes.items(), key=lambda kv: float(kv[0])):
        print('  %7s px  %3d' % (v, c))
    print('border-radius 取值:', len(radii), '种')
    for v, c in radii.most_common(20):
        print('  %-28s %3d' % (v.strip(), c))


report('style.css', (base / 'src' / 'style.css').read_text(encoding='utf-8'))
report('hardware.html', (base / 'src' / 'hardware.html').read_text(encoding='utf-8'))
report('index.template.html', (base / 'src' / 'index.template.html').read_text(encoding='utf-8'))
report('app.js', (base / 'src' / 'app.js').read_text(encoding='utf-8'))