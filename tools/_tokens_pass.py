"""把两块样式表里的字号/圆角/字重收敛到 token 档位。

- 字号：现有 6.2~18px 的 19+20 种取值归并到 8 档（9/10/11/12/13/14/16/18），
  半像素字号（11.5 / 10.5 / 9.5 …）全部落到整数档，Windows 上不再发虚。
- 圆角：0 / 4px / 8px / 999px 四档，其余一律就近归并。
- 字重：700 以上统一到 600，只留 400 / 500 / 600 三档。
- 衬线字体并入无衬线（--serif 只有讲义正文一处使用，值等于 --sans 即可）。
"""
import pathlib
import re

base = pathlib.Path(__file__).resolve().parent.parent

FS = [9, 10, 11, 12, 13, 14, 16, 18]


def fs_token(v):
    for i, size in enumerate(FS, start=1):
        if v <= size + (0.5 if size != 18 else 99):
            return 'var(--fs-%d)' % i
    return 'var(--fs-8)'


def radius_token(v):
    if v <= 0:
        return '0'
    if v <= 4:
        return 'var(--r-xs)'
    return 'var(--r-sm)'


def map_radius_value(raw):
    out = []
    for tok in raw.split():
        m = re.fullmatch(r'([\d.]+)px', tok)
        if m:
            out.append(radius_token(float(m.group(1))))
            continue
        if tok.endswith('%') or tok in ('999px', '99px'):
            out.append('var(--r-full)')
            continue
        out.append(tok)
    return ' '.join(out)


def transform(text, label):
    stats = {'fs': 0, 'font': 0, 'radius': 0, 'weight': 0}

    def fs_sub(m):
        stats['fs'] += 1
        return 'font-size: ' + fs_token(float(m.group(1)))

    text = re.sub(r'font-size\s*:\s*([\d.]+)px', fs_sub, text)

    def font_sub(m):
        raw = m.group(1)
        mm = re.search(r'([\d.]+)px', raw)
        if not mm:
            return m.group(0)
        stats['font'] += 1
        raw2 = raw[:mm.start()] + fs_token(float(mm.group(1))) + raw[mm.end():]
        return 'font: ' + raw2

    text = re.sub(r'(?<![-\w])font\s*:\s*([^;{}]+)', font_sub, text)

    def radius_sub(m):
        stats['radius'] += 1
        return 'border-radius: ' + map_radius_value(m.group(1).strip())

    text = re.sub(r'border-radius\s*:\s*([^;{}]+)', radius_sub, text)

    def weight_sub(m):
        stats['weight'] += 1
        return 'font-weight: 600'

    text = re.sub(r'font-weight\s*:\s*(?:700|800|900)\b', weight_sub, text)
    text = re.sub(r'(?<![-\w])font\s*:\s*(?:700|800|900)\b', 'font: 600', text)
    text = text.replace('var(--serif)', 'var(--sans)')
    print(label, stats)
    return text


css = base / 'src' / 'style.css'
css.write_text(transform(css.read_text(encoding='utf-8'), 'style.css'), encoding='utf-8', newline='\n')

hw = base / 'src' / 'hardware.html'
hwt = hw.read_text(encoding='utf-8')
parts = re.split(r'(<style[^>]*>)(.*?)(</style>)', hwt, flags=re.S)
for i in range(1, len(parts), 3):
    parts[i + 1] = transform(parts[i + 1], 'hardware.html <style>')
hw.write_text(''.join(parts), encoding='utf-8', newline='\n')