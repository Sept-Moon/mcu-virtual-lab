"""把 padding / margin / gap 收到 4px 网格。

规则：
- 1px、2px 保留（1px 是描边级别的细缝，2px 数量少且用于细描边间距）
- 3px 起一律就近取 4 的倍数，10 这类正好在中间的往上取（10→12），
  因为向下会挤到文字，向上只是松一点。
"""
import pathlib
import re

base = pathlib.Path(__file__).resolve().parent.parent


def snap(v):
    if v <= 2:
        return int(v)
    if v == 10:
        return 12
    return int(round(v / 4.0)) * 4


def snap_value(raw):
    out = []
    for tok in raw.split():
        m = re.fullmatch(r'([\d.]+)px', tok)
        if m:
            out.append('%dpx' % snap(float(m.group(1))))
        else:
            out.append(tok)
    return ' '.join(out)


PROP = re.compile(r'(?<![-\w])(padding|margin|gap|row-gap|column-gap)\s*:\s*([^;{}]+)')


def transform(text, label):
    n = [0]

    def sub(m):
        raw = m.group(2)
        new = snap_value(raw)
        if new != raw:
            n[0] += 1
        return '%s: %s' % (m.group(1), new)

    out = PROP.sub(sub, text)
    print(label, '间距改写', n[0], '处')
    return out


css = base / 'src' / 'style.css'
css.write_text(transform(css.read_text(encoding='utf-8'), 'style.css'), encoding='utf-8', newline='\n')

hw = base / 'src' / 'hardware.html'
hwt = hw.read_text(encoding='utf-8')
parts = re.split(r'(<style[^>]*>)(.*?)(</style>)', hwt, flags=re.S)
for i in range(1, len(parts), 3):
    parts[i + 1] = transform(parts[i + 1], 'hardware.html <style>')
hw.write_text(''.join(parts), encoding='utf-8', newline='\n')