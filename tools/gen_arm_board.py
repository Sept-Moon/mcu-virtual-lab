"""从 src/arm-geom.json 生成 STM32 板面里那些「有坐标」的 SVG 片段。

板面里只有这些块需要和交互层（src/arm-board.js 的热区）对齐：
排针与焊盘、BOOT 跳线、主控、数码管、点阵、LED 排、20 个按键。
其余装饰件（走线、SWD、USB、蜂鸣器、电池、传感器座）坐标写死在模板里，不进这里。

用法：
  python tools/gen_arm_board.py          # 打印各片段行数，做冒烟
build.py 会直接 import fragments() 把结果填进模板占位符。
"""
import json
import pathlib

BASE = pathlib.Path(__file__).resolve().parent.parent
GEOM_PATH = BASE / 'src' / 'arm-geom.json'


def _n(v):
    """数字转字符串：整数不带小数点，浮点去掉多余的 0。"""
    if isinstance(v, bool):
        return str(v).lower()
    if isinstance(v, int):
        return str(v)
    s = ('%.3f' % float(v)).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


# 与模板里的静态丝印同一条规则：保持原有层级，整体只提 9%（下限 4.4）
FONT_FLOOR = 4.4
FONT_SCALE = 1.09


ARM_FS_BUCKETS = (4.8, 5.5, 6.2)


def _fs(v):
    """丝印只允许三档字号，任何原始值都就近归并。"""
    raw = float(v) * FONT_SCALE
    return _n(min(ARM_FS_BUCKETS, key=lambda b: abs(b - raw)))


def _scale_fonts(s):
    """把片段里的字号统一按规则放大，避免每个 text 各写一遍。"""
    import re
    return re.sub(r'font-size="([\d.]+)"',
                  lambda m: 'font-size="%s"' % _fs(m.group(1)), s)


def load():
    return json.loads(GEOM_PATH.read_text(encoding='utf-8'))


def rows_frag(g):
    out = ['<!-- 排针底座与首脚丝印（坐标来自 src/arm-geom.json） -->',
           '<g fill="#e8f2ff" fill-opacity=".55">']
    for row in g['rows']:
        bar = row['bar']
        out.append('<rect x="%s" y="%s" width="4" height="4"/>'
                   % (_n(bar['x'] - 5.5), _n(bar['y'] + 8.5)))
    out.append('</g>')
    out.append('<g filter="url(#bsh)">')
    for row in g['rows']:
        bar = row['bar']
        out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" '
                   'fill="#e2c235" stroke="#a98d19" stroke-width=".8"/>'
                   % (_n(bar['x']), _n(bar['y']), _n(bar['w']), _n(bar['h'])))
    out.append('</g>')
    return '\n'.join(out)


def boot_frag(g):
    out = ['<!-- BOOT0 / BOOT1：黑色排针座 + 金色针 + 黄色跳线帽（坐标来自 src/arm-geom.json） -->',
           '<g>']
    for hd in g['boot']['headers']:
        x = hd['x']
        cap = hd['cap']
        out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" '
                   'fill="#14171b" stroke="#2e343b" stroke-width=".8"/>'
                   % (_n(x), _n(hd['y']), _n(hd['w']), _n(hd['h'])))
        out.append('<g fill="#c9a95c" stroke="#a1873f" stroke-width=".6">')
        for hy in hd['holes']:
            out.append('<circle cx="%s" cy="%s" r="6.8"/>' % (_n(x + 14), _n(hy)))
        out.append('</g>')
        out.append('<g fill="#171b20">')
        for hy in hd['holes']:
            out.append('<circle cx="%s" cy="%s" r="2.5"/>' % (_n(x + 14), _n(hy)))
        out.append('</g>')
        out.append('<rect x="%s" y="%s" width="23.2" height="%s" rx="3" '
                   'fill="#e2c235" stroke="#a98d19" stroke-width=".8"/>'
                   % (_n(x + 2.4), _n(cap['y']), _n(cap['h'])))
        out.append('<rect x="%s" y="%s" width="20" height="3" rx="1.5" fill="#f0dc9a"/>'
                   % (_n(x + 4), _n(cap['y'] + 2)))
        lb = hd['label']
        out.append('<text x="%s" y="%s" text-anchor="%s" font-size="4.6" fill="#e8f2ff" '
                   'fill-opacity=".85" font-family="monospace">%s</text>'
                   % (_n(lb['x']), _n(lb['y']), lb.get('anchor', 'end'), lb['text']))
    out.append('</g>')
    return '\n'.join(out)


def mcu_frag(g):
    m = g['mcu']
    out = ['<!-- 主控 LQFP48：青色插座 + 四边焊盘排 + 芯片本体（坐标来自 src/arm-geom.json） -->',
           '<g filter="url(#bsh)">',
           '<rect x="%s" y="%s" width="%s" height="%s" rx="4" fill="#31b3b8" '
           'stroke="#1d8489" stroke-width="1"/>'
           % (_n(m['socket']['x']), _n(m['socket']['y']), _n(m['socket']['w']), _n(m['socket']['h'])),
           '<rect x="%s" y="%s" width="%s" height="%s" rx="3" fill="#2ba3a8"/>'
           % (_n(m['inner']['x']), _n(m['inner']['y']), _n(m['inner']['w']), _n(m['inner']['h'])),
           '<g fill="#b9c0c7">']
    sides = [('left', 'y'), ('right', 'y'), ('top', 'x'), ('bottom', 'x')]
    for side, axis in sides:
        p = m[side]
        for i in range(m['n']):
            # 顶/底两排最后一根离角近一点，避免压到右侧引脚列
            if i == m['n'] - 1 and 'lastGap' in p:
                pos = p[axis] + (m['n'] - 2) * m['pitch'] + p['lastGap']
            else:
                pos = p[axis] + i * m['pitch']
            if axis == 'y':
                out.append('<rect x="%s" y="%s" width="%s" height="%s"/>'
                           % (_n(p['x']), _n(pos), _n(p['w']), _n(p['h'])))
            else:
                out.append('<rect x="%s" y="%s" width="%s" height="%s"/>'
                           % (_n(pos), _n(p['y']), _n(p['w']), _n(p['h'])))
    out.append('</g>')
    b = m['body']
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2.5" fill="#1a1d22" '
               'stroke="#05070a" stroke-width="1"/>'
               % (_n(b['x']), _n(b['y']), _n(b['w']), _n(b['h'])))
    out.append('<rect x="%s" y="%s" width="%s" height="1.8" fill="#2b323a"/>'
               % (_n(b['x'] + 2), _n(b['y'] + 1), _n(b['w'] - 4)))
    out.append('<circle cx="%s" cy="%s" r="2.4" fill="#68727e"/>'
               % (_n(m['pin1Dot'][0]), _n(m['pin1Dot'][1])))
    t = m['text']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="%s" fill="#cfd6dd" '
               'font-family="monospace">%s</text>'
               % (_n(t['x']), _n(t['y']), _n(t['size']), t['text']))
    s = m['sub']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="4.6" fill="#8d99a7" '
               'font-family="monospace">%s</text>' % (_n(s['x']), _n(s['y']), s['text']))
    rf = m['ref']
    out.append('<text x="%s" y="%s" font-size="4" fill="#cfe0ff" fill-opacity=".55" '
               'font-family="monospace">%s</text>' % (_n(rf['x']), _n(rf['y']), rf['text']))
    out.append('</g>')
    return '\n'.join(out)


def digits_frag(g):
    d = g['digits']
    out = ['<!-- 8 位数码管（段形与 C51 板同一套，坐标来自 src/arm-geom.json） -->',
           '<g filter="url(#bsh)">']
    fr, sh, inn = d['frame'], d['shell'], d['inner']
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="6" fill="none" '
               'stroke="#7ba8db" stroke-opacity=".3" stroke-width=".8"/>'
               % tuple(_n(v) for v in fr))
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="3" fill="#3a3b33" '
               'stroke="#1c1d18"/>' % tuple(_n(v) for v in sh))
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="#26271f"/>'
               % tuple(_n(v) for v in inn))
    out.append('<g fill="#07090c">')
    for sx, sy in d['screws']:
        out.append('<circle cx="%s" cy="%s" r="2.2"/>' % (_n(sx), _n(sy)))
    out.append('</g>')
    for i in range(d['n']):
        out.append('<g transform="translate(%s,0)">' % _n(d['x0'] + i * d['step']))
        out.append('<g fill="#5c6057">')
        for si, pts in enumerate(d['polys']):
            out.append('<polygon class="ba-seg" data-digit="%d" data-seg="%d" points="%s"/>'
                       % (i, si, pts))
        out.append('</g>')
        out.append('<circle class="ba-seg-dot" data-digit="%d" cx="%s" cy="%s" r="2.2" fill="#a9ac9f"/>'
                   % (i, _n(d['dot'][0]), _n(d['dot'][1])))
        out.append('</g>')
    for i in range(d['n']):
        out.append('<text x="%s" y="%s" text-anchor="middle" font-size="4.6" fill="#b7cfec" '
                   'font-family="monospace">%d</text>'
                   % (_n(d['labelX0'] + i * d['step']), _n(d['labelY']), i + 1))
    c = d['caption']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="5.6" fill="#e8f2ff" '
               'fill-opacity=".75" font-family="monospace">%s</text>'
               % (_n(c['x']), _n(c['y']), c['text']))
    out.append('</g>')
    return '\n'.join(out)


def matrix_frag(g):
    m = g['matrix']
    out = ['<!-- 8x8 点阵屏（配色与 C51 板同一套，坐标来自 src/arm-geom.json） -->',
           '<g filter="url(#bsh)">']
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="5" fill="none" '
               'stroke="#7ba8db" stroke-opacity=".3" stroke-width=".8"/>'
               % tuple(_n(v) for v in m['frame']))
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="#171a1f" '
               'stroke="#08090c"/>' % tuple(_n(v) for v in m['inner']))
    out.append('<g fill="#07090c">')
    for sx, sy in m['screws']:
        out.append('<circle cx="%s" cy="%s" r="2.4"/>' % (_n(sx), _n(sy)))
    out.append('</g>')
    out.append('<g fill="#282d34">')
    for r in range(m['n']):
        for c in range(m['n']):
            out.append('<circle class="ba-mdot" data-row="%d" data-col="%d" cx="%s" cy="%s" r="%s"/>'
                       % (r, c, _n(m['x0'] + c * m['pitch']), _n(m['y0'] + r * m['pitch']), _n(m['r'])))
    out.append('</g>')
    c = m['caption']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="5.6" fill="#e8f2ff" '
               'fill-opacity=".75" font-family="monospace">%s</text>'
               % (_n(c['x']), _n(c['y']), c['text']))
    out.append('</g>')
    return '\n'.join(out)


def led_frag(g):
    d = g['led']
    out = ['<!-- 8 个 LED（造型与 C51 板同一套，坐标来自 src/arm-geom.json） -->',
           '<g filter="url(#bsh)">']
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="none" '
               'stroke="#7ba8db" stroke-opacity=".3" stroke-width=".8"/>'
               % tuple(_n(v) for v in d['frame']))
    for i in range(d['n']):
        cx = d['x0'] + i * d['pitch']
        out.append('<g>')
        out.append('<circle cx="%s" cy="%s" r="%s" fill="#1d232b" stroke="#3b4450" '
                   'stroke-width=".8"/>' % (_n(cx), _n(d['y']), _n(d['rOuter'])))
        out.append('<circle cx="%s" cy="%s" r="%s" fill="#7d3a30"/>'
                   % (_n(cx), _n(d['y']), _n(d['rInner'])))
        out.append('<text x="%s" y="%s" text-anchor="middle" font-size="4.2" fill="#dbe8f7" '
                   'font-family="monospace">D%d</text>' % (_n(cx), _n(d['labelY']), i + 1))
        out.append('</g>')
    out.append('</g>')
    return '\n'.join(out)


def _key(out, x, y, size, inner, dot_r, label, label_y, label_size, label_fill):
    i_off = (size - inner) / 2
    out.append('<g>')
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="3" fill="#b8bfc6" '
               'stroke="#8c959e" stroke-width=".8"/>'
               % (_n(x), _n(y), _n(size), _n(size)))
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="#e9edf0" '
               'stroke="#c2cad2" stroke-width=".6"/>'
               % (_n(x + i_off), _n(y + i_off), _n(inner), _n(inner)))
    out.append('<circle cx="%s" cy="%s" r="%s" fill="#b5573a"/>'
               % (_n(x + size / 2), _n(y + size / 2), _n(dot_r)))
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="%s" fill="%s" '
               'font-family="monospace">%s</text>'
               % (_n(x + size / 2), _n(label_y), _n(label_size), label_fill, label))
    out.append('</g>')


def keys_frag(g):
    km = g['keys']['matrix']
    kp = g['keys']['pad']
    out = ['<!-- 4x4 矩阵按键与 4 个独立键（造型与 C51 板同一套，坐标来自 src/arm-geom.json） -->',
           '<g>']
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="3" fill="none" '
               'stroke="#7ba8db" stroke-opacity=".3" stroke-width=".8"/>'
               % tuple(_n(v) for v in km['frame']))
    for r in range(km['n']):
        for c in range(km['n']):
            x = km['x0'] + c * km['pitch']
            y = km['y0'] + r * km['pitch']
            _key(out, x, y, km['size'], km['inner'], km['dotR'],
                 str(r * km['n'] + c + 1), y + km['labelDy'], 5, '#c6dcf5')
    cap = km['caption']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="4.4" fill="#e8f2ff" '
               'fill-opacity=".8" font-family="monospace">%s</text>'
               % (_n(cap['x']), _n(cap['y']), cap['text']))
    out.append('</g>')
    out.append('<g>')
    out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="3" fill="none" '
               'stroke="#7ba8db" stroke-opacity=".3" stroke-width=".8"/>'
               % tuple(_n(v) for v in kp['frame']))
    for i, x in enumerate(kp['xs']):
        _key(out, x, kp['y'], kp['size'], kp['inner'], kp['dotR'],
             'K%d' % (i + 1), kp['y'] + kp['labelDy'], 6, '#e8f2ff')
    cap = kp['caption']
    out.append('<text x="%s" y="%s" text-anchor="middle" font-size="4.4" fill="#e8f2ff" '
               'fill-opacity=".75" font-family="monospace">%s</text>'
               % (_n(cap['x']), _n(cap['y']), cap['text']))
    out.append('</g>')
    return '\n'.join(out)


def fragments(geom=None):
    g = geom or load()
    frag = {
        'rows': rows_frag(g),
        'boot': boot_frag(g),
        'mcu': mcu_frag(g),
        'digits': digits_frag(g),
        'matrix': matrix_frag(g),
        'led': led_frag(g),
        'keys': keys_frag(g),
    }
    return dict((k, _scale_fonts(v)) for k, v in frag.items())


if __name__ == '__main__':
    frag = fragments()
    for k, v in frag.items():
        print('%-8s %4d 行  %6d 字节' % (k, v.count('\n') + 1, len(v.encode('utf-8'))))
    print('物理焊盘 %d 个，按键 %d 个'
          % (len(load()['boot']['pads']) + 16 + 16 + 8, 16 + 4))