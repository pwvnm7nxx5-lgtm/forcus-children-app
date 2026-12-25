"""Verify all 100 new pictures, all text, old share compatibility and batches.
Run against an HTTP server rooted in this checkout."""
import base64, json, os, re,sys,subprocess
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright
import fitz
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
base=sys.argv[1].rstrip('/')+'/apps/sentence-picture-matching/index.html'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1280,'height':900});page=ctx.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.evaluate('document.fonts.ready')
 records=page.evaluate("""()=>window.SentencePictureCatalog.filter(x=>!x.monochromeImage).map(({id,text,image,width,height,conflicts})=>({id,text,image,width,height,conflicts}))""")
 ids=[r['id'] for r in records];assert len(ids)==len(set(ids))==len({r['text'] for r in records})==100
 assert len({r['image'] for r in records})==100
 for r in records:
  assert r['image'].startswith('data:image/webp;base64,') and r['width']>80 and r['height']>80
  assert all(i in ids for i in r['conflicts'])
 def share(sheets,pairs,font='large',old=False,include=True):
  settings={'worksheetTitle':'どの え かな？','pairCount':str(pairs),'sheetCount':str(len(sheets)),'textSize':font,'artMode':'color' if old else 'gray'}
  payload={'v':1,'settings':settings,'includeAnswers':include,'sheets':[{'words':w,'pictures':w[::-1]} for w in sheets]}
  # Existing in-page hash edits intentionally do not load new states; a
  # real navigation to a share URL from a fresh page must restore.
  page.goto('about:blank');page.goto(base+'#data='+quote(json.dumps(payload,ensure_ascii=False,separators=(',',':'))))
  page.evaluate('document.fonts.ready');page.evaluate("""Promise.all([...document.querySelectorAll('#pages img')].map(img=>img.decode()))""")
  assert page.locator('#artMode').count()==0
  assert 'artMode' not in page.evaluate('window.SentencePictureWorksheet.getState().settings')
  actual=page.evaluate('window.SentencePictureWorksheet.getState().sheets')
  assert actual==payload['sheets']
 def coverage_pdf(name,groups):
  # Check real print output, not only a preview: all images and all labels.
  path=out/name;page.pdf(path=str(path),prefer_css_page_size=True,print_background=True)
  doc=fitz.open(path);count=len(groups)*2;assert len(doc)==count,(name,len(doc),count)
  for i,pg in enumerate(doc):
   box=pg.rect
   assert 594<=box.width<=596 and 841<=box.height<=843
   expected=groups[i//2]
   images=pg.get_image_info()
   assert len(images)==len(expected),('incorrect image count on print',name,i,len(images))
   for img in images:
    rr=fitz.Rect(img['bbox'])
    assert rr.x0>=35 and rr.x1<=560 and rr.y0>=100 and rr.y1<710,('image outside worksheet artwork area',name,i,rr)
   text=pg.get_text('text')
   assert not '\uFFFD' in text
   assert 'ばんごう' in text,('missing instruction',name,i)
   normalized=re.sub(r'\s+','',text)
   for id in expected:
    phrase=next(x['text'] for x in records if x['id']==id)
    assert re.sub(r'\s+','',phrase) in normalized,('missing printed phrase',name,i,phrase)
  return path
 # Preserve share URLs created by the 17-picture old color version.
 oldids=['cat-sleep','dog-run','bird-fly','rabbit-hop','fish-swim','elephant-walk','child-laugh','child-cry','child-sit','child-stand','child-dance','child-read','child-write','child-drink','child-eat','child-bow','child-climb']
 share([oldids[:6],oldids[6:12]],6,old=True)
 assert page.locator('#pages img').count()==24
 # One controlled print batch covers 96 pictures (16*6), four remaining.
 groups=[ids[i:i+6] for i in range(0,96,6)]
 share(groups,6)
 assert page.locator('#pages>.print-page').count()==32
 assert page.evaluate("""()=>[...document.querySelectorAll('#pages img')].every(x=>x.complete&&x.naturalWidth>0)""")
 coverage_pdf('100場面全数確認_1-96_問題と答え.pdf',groups)
 share([ids[96:]],4)
 coverage_pdf('100場面全数確認_97-100_問題と答え.pdf',[ids[96:]])
 # Longest phrases intentionally collected together at the largest text
 # setting; check the page in printed output plus every visible content box.
 longest=[r['id'] for r in sorted(records,key=lambda r:len(r['text'].replace(' ','')),reverse=True)[:6]]
 share([longest],6)
 page.wait_for_timeout(200)
 verify=page.evaluate("""()=>{
 let p=document.querySelector('#pages>.print-page[data-worksheet-visible=true]'),r=p.getBoundingClientRect(),words=p.querySelector('.sentence-words').getBoundingClientRect(),foot=p.querySelector('.sentence-footer').getBoundingClientRect();
 return {bottom:words.bottom-r.bottom,footer:foot.bottom-r.bottom,overlap:words.bottom>foot.top+1,overflows:[...p.querySelectorAll('.word-text,.sentence-word')].filter(x=>x.scrollWidth>x.clientWidth+3||x.scrollHeight>x.clientHeight+3).map(x=>x.innerText)};
 }""")
 assert not verify['overlap'] and not verify['overflows'] and verify['bottom']<0 and verify['footer']<1,verify
 coverage_pdf('長い文_大きめ_6組確認.pdf',[longest])
 # Independent randomized generation clarity and uniqueness. A 20-sheet run
 # should visit all 100 scenes before using unnecessary repeats.
 generation=page.evaluate("""()=>{
  const c=window.SentencePictureCatalog,by=new Map(c.map(x=>[x.id,x])),api=window.SentencePictureWorksheet;
  let used=new Set(),checks=0;
  for(let k=2;k<=6;k++)for(let i=0;i<300;i++){
   const s=api.createSheet(k,new Set(),"mixed","legacy");
   if(!api.valid(s,k))throw Error('invalid sheet');
   for(const a of s.words)for(const z of s.words)if(a!==z&&!api.compatible(a,z))throw Error('ambiguous pair '+a+'/'+z);
   checks++;
  }
  let worst=100;
  for(let j=0;j<50;j++){used=new Set();for(let i=0;i<20;i++)api.createSheet(6,used,"mixed","legacy");worst=Math.min(worst,used.size);}
  return {checks,worst}
 }""")
 assert generation['checks']==1500 and generation['worst']==100,generation
 assert not errors,errors
 (out/'全100場面検証結果.json').write_text(json.dumps({'count':100,'individualIds':100,'uniqueTexts':100,'allImageDecode':True,'allPairAndAnswerPages':34,'longTextPages':2,'longTextGeometry':verify,'oldColorShare':True,'randomGeneration':generation,'errors':errors},ensure_ascii=False,indent=2))
 print('PASS',generation,verify,flush=True)
 b.close()
