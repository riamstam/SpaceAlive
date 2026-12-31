"""Create a source-only review archive from an explicit list."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
from hashlib import sha256

root = Path(__file__).resolve().parents[1]
names = (root / 'release-files.txt').read_text('utf8').splitlines()
assert len(names) == len(set(names))
images = {'docs/images/' + s + '.png' for s in ('tide', 'solar-wind', 'music-box', 'table')}
allowed = {'.py','.js','.cjs','.md','.txt','.html','.json','.yml','.yaml'}
files = {}
for name in names:
    path = root / name
    if '..' in Path(name).parts or Path(name).is_absolute() or not path.resolve().is_relative_to(root) or path.resolve() != path or not path.is_file():
        raise ValueError(name)
    if name.startswith('scene/') and name not in ('scene/layout.example.json','scene/rig.example.json'):
        raise ValueError(name)
    if set(path.relative_to(root).parts) & {'.run','.git','node_modules','.venv','projects','dist','local'}:
        raise ValueError(name)
    data = path.read_bytes()
    if name == "docs/images/spacealive.jpg":
        # Allow only the reviewed, metadata-stripped banner.
        if sha256(data).hexdigest() != "3c683248d8e96d25611dbd6aaefac7b165483cb0a9a722a9adc99ab6a94daa18":
            raise ValueError(name)
    elif name in images:
        if not data.startswith(b'\x89PNG') or any(t in data for t in (b'eXIf',b'iTXt',b'tEXt')):
            raise ValueError(name)
    else:
        if path.suffix not in allowed and name not in ('.gitignore','.gitattributes','LICENSE'):
            raise ValueError(name)
        text = data.decode('utf8')
        if re.search(r'(?i)(?:[a-z]:[\\/]users[\\/]|/(?:users|home)/|-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|gh[pousr]_[a-z0-9]{30,})',text):
            raise ValueError(name)
        if name.endswith('.md'):
            for url in re.findall(r'\]\(([^)]+)\)',text):
                if '://' in url or url.startswith('#'):
                    continue
                ref = (path.parent / url.split('#')[0]).resolve().relative_to(root).as_posix()
                if ref not in names:
                    raise ValueError((name, url))
    files[name] = data
out = root / 'dist' / 'SpaceAlive-Open.zip'
out.parent.mkdir(exist_ok=True)
with ZipFile(out, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in files.items():
        archive.writestr('SpaceAlive/' + name, data)
with ZipFile(out) as archive:
    assert archive.testzip() is None
print(len(names), 'files verified:', out.name)
