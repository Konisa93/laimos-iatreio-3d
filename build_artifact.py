# Builds dist/iatreio-3d.html: one file for the claude.ai artifact (three.js from jsDelivr, CSS/JS inlined).
import re, pathlib
root = pathlib.Path(__file__).parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'style.css').read_text(encoding='utf-8')
js = (root / 'app.js').read_text(encoding='utf-8')
body = html.split('<body class="model">', 1)[1].split('</body>', 1)[0]
body = re.sub(r'<script type="module" src="app.js[^"]*"></script>', '', body)
title = re.search(r'<title>(.*?)</title>', html).group(1)
cdn = 'https://cdn.jsdelivr.net/npm/three@0.170.0'
import base64
logo = 'data:image/png;base64,' + base64.b64encode((root / 'assets' / 'logo.png').read_bytes()).decode()
body = body.replace('assets/logo.png', logo)
out = f'''<meta charset="utf-8">
<title>{title}</title>
<meta name="theme-color" content="#efe9e1">
<style>
{css}
</style>
<script type="importmap">
{{ "imports": {{ "three": "{cdn}/build/three.module.min.js", "three/addons/": "{cdn}/examples/jsm/" }} }}
</script>
{body}
<script>document.body.classList.add('model');</script>
<script type="module">
{js}
</script>
'''
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'iatreio-3d.html').write_text(out, encoding='utf-8')
print(len(out))
