"""Optional. Regenerate the subset after new Chinese interface copy (fonttools + brotli)."""
from pathlib import Path
import base64,io,re
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter
folder=Path('node_modules/@fontsource-variable/noto-sans-sc/files')
src=Path('src')
corpus=''.join(p.read_text('utf8') for p in [src/'page.html',*src.glob('*.js')])
points={ord(c) for c in corpus if 0x3000<=ord(c)<=0x9fff or ord(c)>0xff00}
faces=[]
for f in sorted(folder.glob('*.woff2')):
 font=TTFont(f)
 chars=points.intersection(font.getBestCmap())
 if not chars:continue
 points-=chars
 sub=Subsetter()
 sub.populate(unicodes=chars)
 sub.subset(font)
 out=io.BytesIO()
 font.save(out)
 enc=base64.b64encode(out.getvalue()).decode()
 r=','.join(f'U+{u:04X}' for u in sorted(chars))
 faces.append('@font-face{font-family:Noel;font-weight:100 900;src:url(data:font/woff2;base64,'+enc+') format("woff2");unicode-range:'+r+'}')
print(len(faces),'font segments, fallback:',len(points))
(src/'art/chinese.css').write_text('\n'.join(faces),'utf8')
