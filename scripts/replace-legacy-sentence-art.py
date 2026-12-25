"""Replace the former 100 monochrome scenes without modifying prompt IDs or text.
Usage: python scripts/replace-legacy-sentence-art.py COLOR_WEBP_DIR
The source directory must contain one reviewed, color WebP per original scene ID.
"""
import base64, hashlib, io, json, re, sys
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
app=root/'apps/sentence-picture-matching'
assets=Path(sys.argv[1])
prefix='window.__SentencePictureData=(window.__SentencePictureData||[]).concat('
def load(path):
    s=path.read_text()
    assert s.startswith(prefix) and s.rstrip().endswith(');'),path
    return json.loads(s[len(prefix):].rstrip()[:-2])
paths=[app/'art-data'/f'g{i:02}.js' for i in range(1,18)]
groups=[load(p) for p in paths]
before=[r for g in groups for r in g]
ids={r['id'] for r in before}
assert len(before)==len(ids)==100
assert {p.stem for p in assets.glob('*.webp')}==ids,'Missing or extra asset ID'
newgroups=[]; records=[]; hashes=set()
for group in groups:
    updated=[]
    for row in group:
        i=row['id']; f=assets/(i+'.webp'); blob=f.read_bytes()
        sha=hashlib.sha256(blob).hexdigest()
        assert sha not in hashes,i
        hashes.add(sha)
        with Image.open(io.BytesIO(blob)) as im:
            assert im.format=='WEBP' and min(im.size)>80,(i,im.size,im.format)
            im.load()
            arr=np.asarray(im.convert('RGB'))
            chroma=float((arr.max(2)-arr.min(2)>12).mean())
            assert chroma>.005,(i,'No visible color',chroma)
            width,height=im.size
        out={**row,'image':'data:image/webp;base64,'+base64.b64encode(blob).decode('ascii'),'width':width,'height':height}
        assert {k:v for k,v in row.items() if k not in {'image','width','height'}}=={k:v for k,v in out.items() if k not in {'image','width','height'}}
        updated.append(out);records.append({'id':i,'sha256':sha,'bytes':len(blob),'width':width,'height':height,'colorFraction':round(chroma,4)})
    newgroups.append(updated)
# Keep the same JavaScript data format used by the application.
for p,rows in zip(paths,newgroups):
    p.write_text(prefix+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+');\n')
by={r['id']:r for g in newgroups for r in g}
# The entrance card is a sample of these same two scenes, so replace its two
# monochrome thumbnails with their exact reviewed color assets. No other cards change.
launcher=root/'launcher.card-ui.js'; content=launcher.read_text()
start=content.index("} else if (id === 'sentence-picture-matching') {")
end=content.index('} else if',start+1)
chunk=content[start:end]
replacement=iter([by['dog-run']['image'],by['cat-sleep']['image']])
chunk,n=re.subn(r'(<image href=")(data:image/webp;base64,[^"]+)(")',lambda m:m[1]+next(replacement)+m[3],chunk)
assert n==2
launcher.write_text(content[:start]+chunk+content[end:])
p=root/'index.html';s=p.read_text();s,n=re.subn(r'launcher\.card-ui\.js\?v=[^"]+',r'launcher.card-ui.js?v=20261225-color-all1',s);assert n==1;p.write_text(s)
print(json.dumps({'count':len(records),'totalBytes':sum(r['bytes'] for r in records),'minimumColorFraction':min(r['colorFraction'] for r in records),'records':records},ensure_ascii=False,indent=2))
