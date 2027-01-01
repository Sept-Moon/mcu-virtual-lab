"""把 src/ 下的模块拼成单文件 HTML，双击即可离线使用。"""
import datetime
import json
import pathlib
import sys

base = pathlib.Path(__file__).parent
src = base / 'src'
sys.path.insert(0, str(base / 'tools'))
import gen_arm_board  # noqa: E402

# 构建戳：标题栏右上角显示，用来确认打开的是不是最新版
stamp = '构建 ' + datetime.datetime.now().strftime('%m-%d %H:%M')
pkg = json.loads((base / 'package.json').read_text(encoding='utf-8'))
tpl = (src / 'index.template.html').read_text(encoding='utf-8').replace('__BUILD__', stamp)
tpl = tpl.replace('__APP_VERSION__', str(pkg.get('version', '')))

# STM32 板面的坐标只有一个数据源：src/arm-geom.json。
# 模板里留 <!--@ARM:xxx--> 占位，这里用生成脚本填回去，同时把同一份几何塞给交互层。
geom = json.loads((src / 'arm-geom.json').read_text(encoding='utf-8'))
for name, frag in gen_arm_board.fragments(geom).items():
    mark = '<!--@ARM:%s-->' % name
    if mark not in tpl:
        raise SystemExit('模板缺少占位符：' + mark)
    tpl = tpl.replace(mark, frag)
if '<!--@ARM:' in tpl:
    raise SystemExit('模板里还有没填上的板面占位符')
tpl = tpl.replace('/*__ARMGEOM__*/',
                  'window.ARM_GEOM = ' + json.dumps(geom, ensure_ascii=False,
                                                    separators=(',', ':')) + ';')

# 8051 板的重复阵列（数码管/点阵/LED/键盘/独立键/排针/主控/晶振）同样只有一个数据源。
c51 = json.loads((src / 'c51-geom.json').read_text(encoding='utf-8'))
if '/*__C51GEOM__*/' not in tpl:
    raise SystemExit('模板缺少占位符：/*__C51GEOM__*/')
tpl = tpl.replace('/*__C51GEOM__*/',
                  'window.C51_GEOM = ' + json.dumps(c51, ensure_ascii=False,
                                                    separators=(',', ':')) + ';')

for key, fn in [('STYLE', 'style.css'), ('VM', 'vm.js'), ('HW', 'hw.js'),
                ('ARM', 'arm.js'), ('STM32', 'stm32f103.js'),
                ('STM32DEMO', 'stm32-demo.js'),
                ('STM32EXPORT', 'stm32-export.js'),
                ('STM32FIRMWARE', 'stm32-firmware.js'),
                ('ARMB', 'arm-board.js'),
                ('DIAG', 'diagnostics.js'), ('ENCODING', 'encoding.js'),
                ('LESSONS', 'lessons.js'), ('DESKTOP_MENU', 'desktop-menu.js'),
                ('TOOLCHAIN', 'toolchain-export.js'),
                ('SNAPSHOTS', 'snapshots.js'),
                ('PROBNAV', 'prob-nav.js'),
                ('I18N', 'i18n.js'),
                ('OPENPROPS', 'vendor/open-props-easings.css'),
                ('UPLOTCSS', 'vendor/uplot.min.css'),
                ('UPLOT', 'vendor/uplot.iife.min.js'),
                ('ANIME', 'vendor/anime.min.js'),
                ('CODEMIRROR', 'vendor/codemirror.bundle.js'),
                ('SPLASH_BOOT', 'splash-control.js'),
                ('SPLASH_SCENE', 'vendor/splash.bundle.js'),
                ('DEMOFIRMWARE', 'demo-firmware.js'),
                ('APP', 'app.js')]:
    tpl = tpl.replace('/*__%s__*/' % key, (src / fn).read_text(encoding='utf-8'))

out = base / 'index.html'   # GitHub Pages 入口文件名
out.write_text(tpl, encoding='utf-8', newline='\n')

# 硬件篇是独立页面，由主应用的「硬件」页以 iframe 加载。
# 解释器不再各自一份：引脚页里的 /*__VM__*/ 由 src/vm.js 内联，和 IDE 共用同一套引擎。
hw_src = src / 'hardware.html'
hw_out = base / 'hardware.html'
if hw_src.exists():
    hw_text = hw_src.read_text(encoding='utf-8').replace('__BUILD__', stamp)
    hw_text = hw_text.replace('/*__VM__*/', (src / 'vm.js').read_text(encoding='utf-8'))
    hw_text = hw_text.replace('/*__I18N__*/', (src / 'i18n.js').read_text(encoding='utf-8'))
    hw_out.write_text(hw_text, encoding='utf-8', newline='\n')

# 发布构建压缩：调 esbuild 把内联样式/脚本压小；没装 node_modules 时自动跳过，仍是可用单文件。
import subprocess  # noqa: E402
args = [str(out)] + ([str(hw_out)] if hw_src.exists() else [])
subprocess.run(['node', str(base / 'tools' / 'minify-built.js')] + args, check=False)

print('已生成:', out)
print('构建戳:', stamp)
print('大小: %.1f KB' % (out.stat().st_size / 1024))
if hw_src.exists():
    print('已生成:', hw_out)
    print('大小: %.1f KB' % (hw_out.stat().st_size / 1024))
