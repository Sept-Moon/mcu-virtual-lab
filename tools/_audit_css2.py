import pathlib
import re
from collections import Counter

base = pathlib.Path(__file__).resolve().parent.parent


def shadows(name, text):
    vals = Counter(re.findall(r'box-shadow\s*:\s*([^;{}]+);', text))
    print('===', name, 'box-shadow', len(vals), '种 ===')
    for v, c in vals.most_common(40):
        print('  %-70s %3d' % (v.strip()[:70], c))


def spacing(name, text):
    vals = Counter()
    for m in re.finditer(r'(?:padding|margin|gap|row-gap|column-gap)\s*:\s*([^;{}]+);', text):
        for tok in m.group(1).split():
            if re.fullmatch(r'[\d.]+px', tok):
                vals[tok] += 1
    print('===', name, 'spacing', len(vals), '种 ===')
    print('  ', ', '.join('%s(%d)' % (v, c) for v, c in sorted(vals.items(), key=lambda kv: float(kv[0][:-2]))))


css = (base / 'src' / 'style.css').read_text(encoding='utf-8')
hw = (base / 'src' / 'hardware.html').read_text(encoding='utf-8')
shadows('style.css', css)
shadows('hardware.html', hw)
spacing('style.css', css)
spacing('hardware.html', hw)