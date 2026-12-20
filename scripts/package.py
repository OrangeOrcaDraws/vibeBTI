"""Maintainer-only release builder. Pack the runtime by explicit allowlist."""
import json, subprocess, zipfile
from pathlib import Path
root = Path(__file__).resolve().parents[1]
codes = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {ARCHETYPES} from './scripts/lib/archetypes.mjs';console.log(JSON.stringify(Object.keys(ARCHETYPES)))"], cwd=root))
if len(codes) != 34:
    raise ValueError("Expected 34 stickers")
files = ['SKILL.md','README.md','LICENSE','package.json','references/rubric.md','references/humanizer.md',
         'scripts/collect.mjs','scripts/render.mjs']
files += ['locales/'+tag+'.md' for tag in 'en zh zh-Hant ja ko es pt-BR'.split()]
files += ['scripts/lib/'+name+'.mjs' for name in 'translations adapters archetypes i18n metrics redact template validate voxel'.split()]
files += ['assets/characters/'+name+'.webp' for name in codes]
data = {f:(root/f).read_bytes() for f in files}
out = root/'outputs'
out.mkdir(exist_ok=True)
version = json.loads(data['package.json'])['version']
for n in range(1,10000):
    dest = out/f'vibebti-{version}-{n:03}.zip'
    if not dest.exists():
        break
with zipfile.ZipFile(dest,'x',zipfile.ZIP_DEFLATED) as z:
    for name,content in data.items():
        z.writestr('vibebti/'+name,content)
with zipfile.ZipFile(dest) as z:
    if z.testzip() or len(z.namelist()) != len(files):
        raise RuntimeError('Invalid archive')
print(dest)
