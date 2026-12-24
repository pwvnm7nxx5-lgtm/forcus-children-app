"""Build print assets from the reviewed, shared Manabi color-expansion catalog.
No drawings are edited here; use the vetted color and monochrome WebP payloads.
Usage: python scripts/build-sentence-color-expansion.py catalog-print.json levels-additions.json
"""
import base64, collections, io, json, re, sys
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
site=root/'apps/sentence-picture-matching'
catalog=json.loads(Path(sys.argv[1]).read_text())
levels=json.loads(Path(sys.argv[2]).read_text())
old=json.loads((site/'levels.js').read_text().split('window.SentencePictureLevels=',1)[1].strip().rstrip(';'))
items=catalog['items'];rows=levels['items']
n=len(items)
assert n==len(rows)==levels['imageCount']==catalog['count']
assert n==120 or ('--allow-partial' in sys.argv[3:] and 0<n<120 and n%6==0)
oldIds={x['id'] for x in old['items']};newIds={x['id'] for x in items};allIds=oldIds|newIds
assert len(oldIds)==100 and len(newIds)==n and len(allIds)==100+n
assert [row['id'] for row in rows]==[x['id'] for x in items]
texts=set(v['text'] for r in old['items'] for v in r['variants']);counts=collections.Counter()
for a,r in zip(items,rows):
    assert re.fullmatch(r'[a-z0-9-]+',a['id']),a['id']
    assert a['variants']==r['variants'],a['id']
    original=[v for v in r['variants'] if v['original']]
    assert len(original)==1 and a['text']==original[0]['text']
    assert len({v['bunsetsu'] for v in r['variants']})==len(r['variants'])
    assert all(v['bunsetsu']>=2 and len(v['text'].split())==v['bunsetsu'] for v in r['variants'])
    for v in r['variants']:
        assert v['text'] not in texts,('duplicate text',v['text'],a['id'])
        texts.add(v['text']);counts[str(min(4,v['bunsetsu']))]+=1
    assert set(a['conflicts'])<=allIds and set(r['extraConflicts'])<=allIds
    assert a['id'] not in a['conflicts'] and a['id'] not in r['extraConflicts']
    assert a['image']!=a['monochromeImage']
    for k in ['image','monochromeImage']:
        u=a[k];assert u.startswith('data:image/webp;base64,')
        with Image.open(io.BytesIO(base64.b64decode(u.split(',',1)[1],validate=True))) as im:
            assert im.format=='WEBP' and im.size==(a['width'],a['height']) and max(im.size)<=480
            im.load()
assert dict(counts)==levels['counts'],(counts,levels['counts'])
assert len({x['image'] for x in items})==n and len({x['monochromeImage'] for x in items})==n
entryfields=['id','text','level','image','monochromeImage','width','height','conflicts']
total=190+sum(counts.values())
for i in range(0,n,6):
    group=[{k:x[k] for k in entryfields} for x in items[i:i+6]]
    path=site/'art-data'/f'g{i//6+18:02d}.js'
    path.write_text('window.__SentencePictureData=(window.__SentencePictureData||[]).concat('+json.dumps(group,ensure_ascii=False,separators=(',',':'))+');\n')
(site/'levels-additions.js').write_text('/* Reviewed shared Manabi color-expansion data. Legacy levels.js is unchanged. */\nwindow.SentencePictureLevelsAdditions='+json.dumps(levels,ensure_ascii=False,separators=(',',':'))+';\n')
html=site/'index.html';s=html.read_text()
scripts='\n'.join(f'  <script src="art-data/g{n:02d}.js?v=20261224-color1"></script>' for n in range(18,18+len(items)//6))
s=re.sub(r'(  <!-- color-art-scripts -->).*?(  <!-- /color-art-scripts -->)',lambda m:m.group(1)+'\n'+scripts+'\n'+m.group(2),s,flags=re.S)
html.write_text(s)
p=root/'apps.config.js';s=re.sub(r'\d+種類の短い文と絵',f'{total}種類の短い文と絵',p.read_text());p.write_text(s)
p=root/'launcher.card-ui.js';s=re.sub(r'文節数を選べる\d+題',f'文節数を選べる{total}題',p.read_text());p.write_text(s)
p=root/'index.html';s=p.read_text().replace('apps.config.js?v=20261224-level97','apps.config.js?v=20261224-color1').replace('launcher.card-ui.js?v=20261224-level97','launcher.card-ui.js?v=20261224-color1');p.write_text(s)
print('New scenes',len(items),'new prompts',sum(counts.values()),'difficulty additions',dict(counts),'combined',total)
