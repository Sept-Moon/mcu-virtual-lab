"""把 STM32 板 SVG 丝印字号也压到 3 档（位号 / 型号 / 功能区名），保留电池的“+”号。"""
import pathlib
import re

base = pathlib.Path(__file__).resolve().parent.parent
p = base / 'src' / 'index.template.html'
text = p.read_text(encoding='utf-8')
s = text.index('id="board-arm"')
e = text.index('</svg>', s)
head, blk, tail = text[:s], text[s:e], text[e:]

BUCKETS = [4.8, 5.5, 6.2]


def snap(m):
    v = float(m.group(1))
    if v >= 10:  # 电池正极那个大“+”号，属于图形符号
        return m.group(0)
    best = min(BUCKETS, key=lambda b: abs(b - v))
    return 'font-size="%s"' % best


blk2, n = re.subn(r'font-size="([\d.]+)"', snap, blk)
p.write_text(head + blk2 + tail, encoding='utf-8', newline='\n')
print('模板 SVG 字号归并：%d 处' % n)

# 生成器同步：只输出这三档
g = base / 'tools' / 'gen_arm_board.py'
gtext = g.read_text(encoding='utf-8')
old = """def _fs(v):
    return _n(max(FONT_FLOOR, float(v) * FONT_SCALE))"""
new = """ARM_FS_BUCKETS = (4.8, 5.5, 6.2)


def _fs(v):
    \"\"\"丝印只允许三档字号，任何原始值都就近归并。\"\"\"
    raw = float(v) * FONT_SCALE
    return _n(min(ARM_FS_BUCKETS, key=lambda b: abs(b - raw)))"""
assert old in gtext, '未找到 _fs 实现'
g.write_text(gtext.replace(old, new), encoding='utf-8', newline='\n')
print('生成器 _fs 已改为三档归并')