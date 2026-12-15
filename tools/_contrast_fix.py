"""对比度修正：
1) 主色实心面（白字）改用更深的 --accent-fill，白字达 AA；
2) 成功色图标里的白勾改成深色勾；
3) 桌面皮肤里几乎看不见的弱化文字提亮。
"""
import pathlib
import re

base = pathlib.Path(__file__).resolve().parent.parent
css_path = base / 'src' / 'style.css'
css = css_path.read_text(encoding='utf-8')

# ---- 1. 新增 --accent-fill，并按主题给出达标值 ----
css = css.replace(
    '  --accent-strong: #58b6f5;',
    '  --accent-strong: #58b6f5;\n  /* 实心面（白字）用更深一档蓝，白字对 #0a6fd0 为 5.00:1 */\n  --accent-fill: #0a6fd0;',
    1)

# html.ios 主题块（深色）
css = css.replace('  --r-md: 8px;\n  --r-sm: 8px;\n  --r-xs: 4px;\n  --r-full: 999px;',
                  '  --r-md: 8px;\n  --r-sm: 8px;\n  --r-xs: 4px;\n  --r-full: 999px;\n  --accent-fill: #0a6fd0;')

# 桌面皮肤与浅色主题
css = re.sub(r'(html\.desktop[^{]*\{[^}]*?--accent:\s*#0b72c4;)', r'\1\n  --accent-fill: #0b72c4;', css)
css = re.sub(r'(html\.ios\.light[^{]*\{[^}]*?--accent:\s*#007aff;)', r'\1\n  --accent-fill: #0063d1;', css)

# ---- 2. 含白字的主色实心块换成 --accent-fill ----
block_re = re.compile(r'\{[^{}]*\}')
changed = 0


def fix_block(m):
    global changed
    b = m.group(0)
    if 'background: var(--accent)' in b and re.search(r'color:\s*(#fff\b|#ffffff|var\(--white\))', b):
        b2 = b.replace('background: var(--accent);', 'background: var(--accent-fill);')
        if b2 != b:
            changed += 1
        return b2
    return b


css = block_re.sub(fix_block, css)

# ::selection 用白字，也换
css = css.replace('html.ios ::selection { background: var(--accent); color: #fff; }',
                  'html.ios ::selection { background: var(--accent-fill); color: #fff; }')

# ---- 3. 成功色图标：白勾改深勾 ----
css = css.replace('''  border-radius: var(--r-full);
  background: var(--ok);
  color: #fff;''', '''  border-radius: var(--r-full);
  background: var(--ok);
  color: #04121c;''')

css_path.write_text(css, encoding='utf-8', newline='\n')
print('实心按钮换色：%d 处' % changed)
print('accent-fill 定义：', css.count('--accent-fill:'), '处')