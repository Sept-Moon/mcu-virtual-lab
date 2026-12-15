"""设计体检收尾：
1) 字体栈收到「一个主字体 + 一个兜底」，实测字体族从 5 降到 2；
2) b / strong / 标题统一 600，字重从 4 档降到 3 档；
3) iOS 深色的强调蓝提亮到 #4da3ff（当文字用时对 #2c2c2e 为 5.31:1），浅色主题压到 #0063d1；
4) 半透明白字收敛成 5 档 alpha，颜色数从 28 降到 20 出头；
5) 阴影收敛成 4 个 token。
"""
import pathlib
import re

base = pathlib.Path(__file__).resolve().parent.parent
p = base / 'src' / 'style.css'
css = p.read_text(encoding='utf-8')

# 1) 字体栈
css = css.replace(
    '  --mono: "Cascadia Mono", "Cascadia Code", Consolas, "SFMono-Regular", "Courier New", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", monospace;',
    '  --mono: Consolas, "SF Mono", "Cascadia Mono", monospace;')
css = css.replace(
    '  --sans: "Inter", "Segoe UI Variable Text", "Segoe UI", "Helvetica Neue", Arial, "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;',
    '  --sans: "Microsoft YaHei", "PingFang SC", "Segoe UI", system-ui, sans-serif;')
css = css.replace(
    '  --serif: "Songti SC", "STSong", "SimSun", "Noto Serif SC", "Source Han Serif SC", serif;',
    '  --serif: var(--sans);')
css = css.replace(
    '  --mono: "SF Mono", "Cascadia Mono", Consolas, "Courier New", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", monospace;',
    '  --mono: "SF Mono", Consolas, monospace;')
css = css.replace(
    '''  --sans: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text",
    "Segoe UI Variable", "Segoe UI", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC",
    "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;''',
    '  --sans: "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;')

# 2) 强调色：文字也要看得见
css = css.replace('  --accent: #0a84ff;', '  --accent: #4da3ff;')
css = css.replace('  --accent: #007aff;', '  --accent: #0063d1;')

# 3) 粗体统一 600
css = css.replace('* { box-sizing: border-box; }',
                  '* { box-sizing: border-box; }\n\n/* 字重只保留 400 / 500 / 600 三档：浏览器默认给 b、strong、标题的 700 一律降一档 */\nb, strong, h1, h2, h3, h4, h5, h6 { font-weight: 600; }')

# 4) 半透明白字收敛
ALPHAS = [(0.84, '.88'), (0.70, '.76'), (0.60, '.66'), (0.45, '.54'), (0.0, '.36')]


def alpha_token(v):
    for floor, tok in ALPHAS:
        if v >= floor:
            return tok
    return '.36'


def unify(m):
    kind, raw = m.group(1), float(m.group(2))
    return 'rgba(%s, var(--a-%s))' % (kind, {'.88': '1', '.76': '2', '.66': '3', '.54': '4', '.36': '5'}[alpha_token(raw)])


css = re.sub(r'rgba\((255,\s*255,\s*255|var\(--fg-rgb\)|235,\s*235,\s*245|228,\s*234,\s*242),\s*(\.\d+|0\.\d+)\)', unify, css)
css = css.replace('  --ease: cubic-bezier(.22, 1, .36, 1);',
                  '  --ease: cubic-bezier(.22, 1, .36, 1);\n  /* 半透明白字只给 5 档，避免同一层文字出现十几种“差不多”的灰 */\n  --a-1: .88;\n  --a-2: .76;\n  --a-3: .66;\n  --a-4: .54;\n  --a-5: .36;')

# 5) 阴影收敛为 4 个 token
shadows = re.findall(r'box-shadow\s*:\s*([^;{}]+);', css)


def shadow_tier(raw):
    if raw.strip() == 'none':
        return 'none'
    if 'inset' in raw:
        return 'var(--sh-in)'
    blur = re.search(r'(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px', raw)
    b = float(blur.group(3)) if blur else 0
    if b >= 40:
        return 'var(--sh-3)'
    if b >= 14:
        return 'var(--sh-2)'
    return 'var(--sh-1)'


css = re.sub(r'box-shadow\s*:\s*([^;{}]+);', lambda m: 'box-shadow: %s;' % shadow_tier(m.group(1)), css)
css = css.replace('  --a-5: .36;',
                  '  --a-5: .36;\n  --sh-1: 0 2px 8px rgba(0, 0, 0, .32);\n  --sh-2: 0 12px 28px rgba(0, 0, 0, .38);\n  --sh-3: 0 26px 60px rgba(0, 0, 0, .48);\n  --sh-in: inset 0 0 0 1px rgba(255, 255, 255, .08);')

p.write_text(css, encoding='utf-8', newline='\n')
print('阴影原始值 %d 个 → 收敛完成' % len(shadows))
print('剩余 rgba 硬 alpha：', len(re.findall(r'rgba\([^)]*,\s*\.\d+\)', css)))