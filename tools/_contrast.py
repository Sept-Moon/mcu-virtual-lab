def lum(hexv):
    hexv = hexv.lstrip('#')
    if len(hexv) == 3:
        hexv = ''.join(c * 2 for c in hexv)
    r, g, b = (int(hexv[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


for c in ['#0a84ff', '#0a6fd0', '#0068d6', '#0063d1', '#0b72c4', '#3f9ad6', '#2f7fb5',
          '#30d158', '#3ecf92', '#15803d', '#04121c', '#0a6fd0']:
    print(c, 'vs #fff = %.2f' % ratio(c, '#ffffff'))

print('--- 深色第二档文字 ---')
for c in ['#555558', '#67676b', '#8e8e93', '#9a9aa0', '#a1a1a6']:
    print(c, 'on #000 = %.2f' % ratio(c, '#000000'), ' on #1c1c1e = %.2f' % ratio(c, '#1c1c1e'))