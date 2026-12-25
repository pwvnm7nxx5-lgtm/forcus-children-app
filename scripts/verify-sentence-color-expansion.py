"""Verify shared color expansion, always-color printing and historical share compatibility, and actual PDF pagination.
Usage: python scripts/verify-sentence-color-expansion.py ROOT_URL OUT [--partial]
"""
import base64,collections,io,json,os,re,sys,time
from pathlib import Path
from urllib.parse import quote
import fitz
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
url=sys.argv[1].rstrip('/')+'/apps/sentence-picture-matching/index.html'
root=Path(__file__).resolve().parents[1]
site=root/'apps/sentence-picture-matching'
partial='--partial' in sys.argv[3:]
def readjs(file,var):return json.loads((site/file).read_text().split(var+'=',1)[1].strip().rstrip(';'))
old=readjs('levels.js','window.SentencePictureLevels')
new=readjs('levels-additions.js','window.SentencePictureLevelsAdditions')
oldids={x['id'] for x in old['items']};newids={x['id'] for x in new['items']}
assert len(oldids)==100 and len(newids)==new['imageCount'] and (partial or len(newids)==120)
expected={'legacy':{'mixed':190,**old['counts']},'new':{'mixed':sum(new['counts'].values()),**new['counts']}}
expected['all']={k:expected['legacy'][k]+expected['new'][k] for k in expected['legacy']}
compact=lambda text:re.sub(r'\s+','',text)
result={'catalogCounts':expected,'assets':len(oldids)+len(newids)}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1280,'height':900});ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.sharedURL=s}}});")
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 t=time.monotonic();page.goto(url);page.evaluate('document.fonts.ready')
 result['initialLoadSecondsLocal']=round(time.monotonic()-t,3)
 prompts=page.evaluate('window.SentencePictureWorksheet.listPrompts()');by={r['id']:r for r in prompts}
 assert len(prompts)==len(by)==expected['all']['mixed']==len({r['text'] for r in prompts})
 catalog=page.evaluate("""()=>window.SentencePictureCatalog.map(({id,text,image,monochromeImage,width,height,conflicts})=>({id,text,image,monochromeImage,width,height,conflicts}))""")
 scenes={r['id']:r for r in catalog};assert set(scenes)==oldids|newids
 for row in old['items']+new['items']:
  for v in row['variants']:
   id=row['id'] if v['original'] else row['id']+'@'+str(v['bunsetsu'])
   r=by[id];assert r['text']==v['text'] and r['sceneId']==row['id'] and r['bunsetsu']==v['bunsetsu']
   assert set(r['conflicts'])==set(row['extraConflicts'])|set(scenes[row['id']]['conflicts'])
 color_fractions={}
 for r in catalog:
  assert bool(r.get('monochromeImage'))==(r['id'] in newids)
  for k in ['image','monochromeImage'] if r['id'] in newids else ['image']:
   with Image.open(io.BytesIO(base64.b64decode(r[k].split(',',1)[1],validate=True))) as im:
    assert im.size==(r['width'],r['height']) and im.format=='WEBP';im.load()
    if k=='image':
     a=np.asarray(im.convert('RGB'));color_fractions[r['id']]=float((a.max(2)-a.min(2)>12).mean())
 assert len(color_fractions)==220 and min(color_fractions.values())>.005,color_fractions
 result['all220AssetsActuallyColor']=True
 result['minimumAssetColorFraction']=min(color_fractions.values())
 assert page.locator('#artSource, #artMode, #artModeRow').count()==0
 assert page.locator('#bankCount').inner_text()==f"出題：{expected['all']['mixed']}題・絵 {len(scenes)}種類"
 gen=page.evaluate("""partial=>{
  const api=window.SentencePictureWorksheet,current={};
  for(const source of ['all','new','legacy'])for(const level of ['mixed','2','3','4']){
   const list=api.listPrompts(level,source),by=new Map(list.map(x=>[x.id,x]));let count=0,checks=0,minSeen=999,skipped=[];
   const inspect=(s,k)=>{if(!api.valid(s,k,level,source)||s.words.some(id=>!by.has(id)))throw Error('invalid source or level');for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){if(!api.compatible(s.words[i],s.words[j]))throw Error('conflict');checks++;}count++;};
   for(let k=2;k<=6;k++)for(let i=0;i<(partial?10:100);i++){
     let sheet;try{sheet=api.createSheet(k,new Set(),level,source);}catch(e){if(partial&&source==='new'){skipped.push(k);break;}throw e;}
     inspect(sheet,k);
   }
   if(!partial)for(let r=0;r<20;r++){const used=new Set();for(let i=0;i<20;i++){inspect(api.createSheet(6,used,level,source),6)}minSeen=Math.min(minSeen,used.size);}
   current[source+'/'+level]={pool:list.length,checks,cases:count,minSeen:partial?null:minSeen,skipped};
  }return current;
 }""",partial)
 for source,levels in expected.items():
  for level,n in levels.items():assert gen[source+'/'+level]['pool']==n
 result['generator']=gen
 print('generator',sum(x['cases'] for x in gen.values()),sum(x['checks'] for x in gen.values()),flush=True)
 for level,n in expected['all'].items():
  page.locator('#difficulty').select_option(level)
  assert page.locator('#artSource, #artMode, #artModeRow').count()==0
  assert page.locator('#catalog figure').count()==n
  assert str(n)+'題' in page.locator('#bankCount').inner_text()
 result['noSourceOrColorUI']=True
 def restore(sheets,source,level,mode,include=True,size='large',old=False):
  settings={'worksheetTitle':'どの え かな？','pairCount':str(len(sheets[0]['words'])),'sheetCount':str(len(sheets)),'difficulty':level,'textSize':size,'artMode':mode}
  if not old:settings['artSource']=source
  else:settings.pop('difficulty')
  payload={'v':1,'settings':settings,'includeAnswers':include,'sheets':sheets}
  page.goto('about:blank');page.goto(url+'#data='+quote(json.dumps(payload,ensure_ascii=False,separators=(',',':'))));page.evaluate('document.fonts.ready')
  page.evaluate("Promise.all([...document.querySelectorAll('#pages img')].map(x=>x.decode()))")
  state=page.evaluate('window.SentencePictureWorksheet.getState()')
  assert state['sheets']==sheets and state['settings']['difficulty']==level
  assert not {'artMode','artSource'} & state['settings'].keys()
  return state
 def verify_dom(sheets,mode):
  data=page.evaluate("""()=>[...document.querySelectorAll('#pages>.print-page')].map(p=>({answer:p.classList.contains('answer-page'),words:[...p.querySelectorAll('.sentence-word')].map(e=>[e.dataset.wordId,e.querySelector('.word-text').textContent]),pictures:[...p.querySelectorAll('.sentence-card')].map(e=>[e.dataset.pictureId,e.querySelector('.number-space').textContent,e.querySelector('img').getAttribute('src'),e.querySelector('img').naturalWidth])}))""")
  assert len(data)==len(sheets)*2
  for i,row in enumerate(data):
   s=sheets[i//2]
   assert [w[0] for w in row['words']]==s['words'] and [a[0] for a in row['pictures']]==s['pictures']
   for id,text in row['words']:assert by[id]['text']==text
   for id,answer,image,w in row['pictures']:
    sc=scenes[by[id]['sceneId']]
    assert image==sc['image'] and w>0
    assert answer==(str(s['words'].index(id)+1) if row['answer'] else '')
 def pdf(sheets,include=True,scale=1,filename=None):
  blob=page.pdf(format='A4',prefer_css_page_size=False,scale=scale,print_background=True)
  if filename:(out/filename).write_bytes(blob)
  factor=2 if include else 1
  with fitz.open(stream=blob,filetype='pdf') as doc:
   assert len(doc)==len(sheets)*factor,(len(doc),len(sheets),include,scale)
   for i,pg in enumerate(doc):
    s=sheets[i//factor];txt=pg.get_text();normal=compact(txt)
    assert len(pg.get_image_info())==len(s['words']) and all(compact(by[id]['text']) in normal for id in s['words']),(i,txt)
    assert re.search(fr'(?<!\d){i//factor+1}\s*/\s*{len(sheets)}(?!\d)',txt),(i,txt)
    assert ('こたえ' in txt)==(include and i%2==1),(i,txt)
    for im in pg.get_image_info():
     r=fitz.Rect(im['bbox']);assert r.x0>=0 and r.x1<=pg.rect.width+1 and r.y0>=0 and r.y1<=pg.rect.height+1
  return len(sheets)*factor
 oldsample=['cat-sleep','dog-run','bird-fly','rabbit-hop','fish-swim','elephant-walk']
 # Historical v1 legacy shared URLs preserve exact problem and order,
 # regardless of the former color mode or source filter.
 olds=[{'words':oldsample,'pictures':oldsample[::-1]}]
 restore(olds,'all','mixed','color',old=True);verify_dom(olds,'color')
 restore(olds,'legacy','mixed','gray');verify_dom(olds,'color')
 page.screenshot(path=str(out/'旧白黒6場面をカラー化_PC.png'))
 pdf(olds,scale=1,filename='旧白黒6場面をカラー化_問題と答え_100%.pdf')
 pdf(olds,scale=1.1,filename='旧白黒6場面をカラー化_問題と答え_110%.pdf')
 assert page.locator('#artSource, #artMode').count()==0
 result['oldShare']=True
 def generated(source,level,n,count):
  return page.evaluate("""([s,l,n,c])=>{const a=window.SentencePictureWorksheet,u=new Set();return Array.from({length:c},()=>a.createSheet(n,u,l,s));}""",[source,level,n,count])
 # Both legacy color/gray URL values restore the identical full-color worksheet.
 chosen=generated('new','3',6,1)
 restore(chosen,'new','3','color');verify_dom(chosen,'color')
 for mode in ['color','gray']:
  restore(chosen,'new','3',mode)
  assert page.evaluate('window.SentencePictureWorksheet.getState().sheets')==chosen
  verify_dom(chosen,mode)
  page.screenshot(path=str(out/f'旧共有モード_{mode}_PC.png'))
  pdf(chosen,scale=1.1,filename=f'カラー追加_{mode}_問題と答え_110%.pdf')
 # Inspect rasterized picture regions (not red answer keys) to confirm
 # that native PDF printing always retains color, including old gray shares.
 fractions={}
 for mode in ['color','gray']:
  with fitz.open(out/f'カラー追加_{mode}_問題と答え_110%.pdf') as doc:
   pixfr=[]
   for im in doc[0].get_image_info():
    pix=doc[0].get_pixmap(matrix=fitz.Matrix(1.2,1.2),clip=fitz.Rect(im['bbox']),alpha=False)
    arr=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,pix.n)[:,:,:3]
    pixfr.append(float((arr.max(2)-arr.min(2)>12).mean()))
   fractions[mode]=pixfr
 assert min(fractions['gray'])>.03 and min(fractions['color'])>.03 and fractions['gray']==fractions['color'],fractions
 result['actualPDFColorFractions']=fractions
 # New share links omit both retired UI settings but retain level and ids.
 page.locator('#copyLinkBtn').click()
 shared=page.evaluate('window.sharedURL');state=page.evaluate('window.SentencePictureWorksheet.getState()')
 fresh=b.new_page();fresh.goto(shared);assert fresh.evaluate('window.SentencePictureWorksheet.getState()')==state;fresh.close()
 result['newShare']=True
 # Explicitly seed a historical localStorage entry and check source migration.
 legacy_payload={'v':1,'settings':{'artSource':'legacy','artMode':'gray','pairCount':'6','sheetCount':'1','difficulty':'mixed','textSize':'large'},'sheets':olds,'includeAnswers':True}
 page.evaluate('(payload)=>localStorage.setItem("sentence-picture-matching:v1",JSON.stringify(payload))',legacy_payload)
 page.goto('about:blank');page.goto(url);page.evaluate('document.fonts.ready')
 assert page.evaluate('window.SentencePictureWorksheet.getState().sheets')==olds
 assert not {'artMode','artSource'} & page.evaluate('window.SentencePictureWorksheet.getState().settings').keys()
 # Following regeneration from legacy-only restore now has access to all 220 scenes.
 page.locator('#sheetCount').select_option('20');page.locator('#regenerateBtn').click()
 regenerated=page.evaluate('window.SentencePictureWorksheet.getState().sheets')
 regenids={by[i]['sceneId'] for s in regenerated for i in s['words']}
 assert regenids&oldids and regenids&newids and len(regenids)>100
 result['legacyLocalStorageAndAllPoolRegenerate']=True
 # Mixed sheet deliberately selected until it contains old AND new artwork.
 for i in range(100):
  mixed=generated('all','mixed',6,1)
  ids={by[x]['sceneId'] for x in mixed[0]['words']}
  if ids&oldids and ids&newids:break
 else:raise AssertionError('mixed worksheet missing one artwork source')
 restore(mixed,'all','mixed','color');verify_dom(mixed,'color')
 pdf(mixed,scale=1.1,filename='従来と新規を混ぜた_カラー_問題と答え.pdf')
 result['mixedSheet']=True
 for width in [390,320]:
  page.set_viewport_size({'width':width,'height':844});page.wait_for_timeout(150)
  assert page.evaluate('document.documentElement.scrollWidth')<=width+2
  if width==390:page.screenshot(path=str(out/'カラー追加_スマホ.png'))
 page.set_viewport_size({'width':1280,'height':900})
 # Controlled coverage of every prompt in both legacy modes. If a group
 # ends in one item, split the last seven into groups of four and three.
 coverage=0
 for level in ['2','3','4']:
  ids=[r['id'] for r in prompts if r['group']==level]
  groups=[]
  for i in ids:
   group=next((g for g in groups if len(g)<6 and by[i]['sceneId'] not in {by[x]['sceneId'] for x in g}),None)
   if group is None:groups.append([i])
   else:group.append(i)
  if len(groups[-1])==1:
   lone=groups.pop()[0]
   group=next(g for g in groups if len(g)>=3 and by[lone]['sceneId'] not in {by[x]['sceneId'] for x in g})
   groups.append([lone,group.pop()])
  batches=collections.defaultdict(list)
  for group in groups:assert 2<=len(group)<=6;batches[len(group)].append({'words':group,'pictures':group[::-1]})
  for n,group in batches.items():
   for i in range(0,len(group),20):
    batch=group[i:i+20]
    for mode in ['color','gray']:
     restore(batch,'all',level,mode);verify_dom(batch,mode);coverage+=pdf(batch,scale=1.1 if mode=='gray' else 1.0)
  print('all text',level,len(ids),flush=True)
 result['all482TextBothLegacyModesAlwaysColorPDFPages']=coverage
 if not partial:
  max_pages=0
  for source in ['all','new','legacy']:
   for level in ['mixed','2','3','4']:
    sheets=generated(source,level,6,20)
    for mode in (['gray'] if source=='legacy' else ['color','gray']):
     restore(sheets,source,level,mode)
     for include in [True,False]:
      page.locator('#includeAnswers').set_checked(include);max_pages+=pdf(sheets,include,scale=1.1)
   print('max sheets',source,'passed',flush=True)
  result['maxSheetsPDFPages']=max_pages
 assert not errors,errors;result['pageErrors']=[]
 (out/'カラー拡張検証結果.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 print('PASS',result,flush=True);b.close()
