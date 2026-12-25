"""Verify shared 190-prompt catalog, compatibility, actual generator and PDFs.
Usage from checkout: python scripts/verify-sentence-picture-levels.py URL OUT [BASELINE_URL]
"""
import json,os,re,sys
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright
import fitz

out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
root=sys.argv[1].rstrip('/')+'/'
url=root+'apps/sentence-picture-matching/index.html'
base=Path(__file__).resolve().parents[1]
source=json.loads((base/'apps/sentence-picture-matching/levels.js').read_text().split('window.SentencePictureLevels=',1)[1].strip().rstrip(';'))
levels={'2':56,'3':62,'4':72,'mixed':190}
normal=lambda text: re.sub(r'\s+','',text)
result={}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1280,'height':900})
 ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.sharedURL=s}}});")
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.evaluate('document.fonts.ready')
 records=page.evaluate("window.SentencePictureWorksheet.listPrompts('mixed','legacy')")
 by={x['id']:x for x in page.evaluate('window.SentencePictureWorksheet.listPrompts()')}
 scenes=page.evaluate('window.SentencePictureCatalog.filter(x=>!x.monochromeImage).map(({id,text,image,conflicts})=>({id,text,conflicts,hasArt:image.startsWith("data:image/webp;base64,")}))')
 sm={s['id']:s for s in scenes}
 assert len(scenes)==len(sm)==100 and all(s['hasArt'] for s in scenes)
 assert len(records)==len(set(r['id'] for r in records))==len(set(r['text'] for r in records))==190 and len(by)==482
 for row in source['items']:
  orig=[v for v in row['variants'] if v['original']]
  assert len(orig)==1 and orig[0]['text']==sm[row['id']]['text']
  for v in row['variants']:
   id=row['id'] if v['original'] else row['id']+'@'+str(v['bunsetsu'])
   a=by[id];assert a['text']==v['text'] and a['sceneId']==row['id'] and a['bunsetsu']==v['bunsetsu'] and a['group']==str(min(4,v['bunsetsu']))
   assert set(a['conflicts'])==set(row['extraConflicts'])|set(sm[row['id']]['conflicts'])
 assert all(len([r for r in records if level=='mixed' or r['group']==level])==count for level,count in levels.items())
 result['exactCatalog']={'prompts':190,'art':100,'originalIds':100,'counts':levels}
 generation=page.evaluate("""()=>{
  const api=window.SentencePictureWorksheet, result={};
  for(const level of ['2','3','4','mixed']){
    const list=api.listPrompts(level,"legacy"),by=new Map(list.map(x=>[x.id,x])),count=new Set(list.map(x=>x.sceneId)).size;
    let trials=0,pairChecks=0,minCoverage=count;
    const check=(s,n)=>{
      if(!api.valid(s,n,level,"legacy")||new Set(s.words.map(id=>by.get(id)?.sceneId)).size!==n)throw Error('bad sheet '+level);
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(!api.compatible(s.words[i],s.words[j]))throw Error('conflict '+level);pairChecks++;}
    };
    for(let n=2;n<=6;n++)for(let i=0;i<100;i++){check(api.createSheet(n,new Set(),level,"legacy"),n);trials++;}
    for(let run=0;run<30;run++){let used=new Set();for(let i=0;i<20;i++){check(api.createSheet(6,used,level,"legacy"),6);trials++;}minCoverage=Math.min(minCoverage,used.size);}
    result[level]={trials,pairChecks,minCoverage,count};
  }
  return result;
 }""")
 result['randomGeneration']=generation
 print('generation',generation,flush=True)
 def await_all():
  page.evaluate('document.fonts.ready')
  page.evaluate("Promise.all([...document.querySelectorAll('#pages img')].map(img=>img.decode()))")
 def share(groups,level='mixed',size='large',old=False,include=True):
  pairs=len(groups[0]);settings={'worksheetTitle':'どの え かな？','pairCount':str(pairs),'sheetCount':str(len(groups)),'textSize':size,'artMode':'color' if old else 'gray'}
  if not old:settings.update({'difficulty':level,'artSource':'legacy'})
  payload={'v':1,'settings':settings,'includeAnswers':include,'sheets':[{'words':w,'pictures':w[::-1]} for w in groups]}
  page.emulate_media(media='screen');page.goto('about:blank')
  page.goto(url+'#data='+quote(json.dumps(payload,ensure_ascii=False,separators=(',',':'))));await_all()
  s=page.evaluate('window.SentencePictureWorksheet.getState()')
  assert s['sheets']==payload['sheets'] and s['settings']['difficulty']==level
  assert page.locator('#artMode').count()==0
  assert 'artMode' not in page.evaluate('window.SentencePictureWorksheet.getState().settings')
  assert page.locator('#artSource').count()==0 and 'artSource' not in s['settings']
  return s['sheets']
 def check_dom(sheets):
  data=page.evaluate("""()=>{
   return [...document.querySelectorAll('#pages>.print-page')].map(p=>{
    const words=[...p.querySelectorAll('.sentence-word')].map(row=>[row.dataset.wordId,row.dataset.sceneId,+row.dataset.bunsetsu,row.querySelector('.word-text').textContent]);
    const pics=[...p.querySelectorAll('.sentence-card')].map(card=>[card.dataset.pictureId,card.dataset.sceneId,card.querySelector('.number-space').textContent,card.querySelector('img').complete,card.querySelector('img').naturalWidth]);
    return {words,pics,answer:p.classList.contains('answer-page')};
   })
  }""")
  assert len(data)==len(sheets)*2
  for i,d in enumerate(data):
   s=sheets[i//2]; assert [w[0] for w in d['words']]==s['words'] and [pic[0] for pic in d['pics']]==s['pictures']
   assert len(set(w[1] for w in d['words']))==len(s['words'])
   for id,scene,n,text in d['words']:assert (scene,n,text)==(by[id]['sceneId'],by[id]['bunsetsu'],by[id]['text'])
   for id,scene,answer,loaded,width in d['pics']:
    assert scene==by[id]['sceneId'] and loaded and width>0 and answer==(str(s['words'].index(id)+1) if d['answer'] else '')
 def pdf(sheets,path=None,include=True):
  # Use actual print CSS for EVERY displayed sheet, including inactive previews.
  page.emulate_media(media='print');page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
  geom=page.evaluate("""()=>{
   return [...document.querySelectorAll('#pages>.print-page')].filter(p=>p.offsetHeight).map(p=>{
     const r=p.getBoundingClientRect(),w=p.querySelector('.sentence-words').getBoundingClientRect(),f=p.querySelector('.sentence-footer').getBoundingClientRect();
     return {sheet:p.dataset.sheetIndex,kind:p.dataset.logicalKind,pictureHeight:p.querySelector('.sentence-card').getBoundingClientRect().height,footer:f.bottom-r.bottom,overlap:w.bottom>f.top+1,overflow:[...p.querySelectorAll('.word-text,.sentence-word')].filter(x=>x.scrollWidth>x.clientWidth+3||x.scrollHeight>x.clientHeight+3).map(x=>x.innerText)};
   })
  }""")
  assert len(geom)==len(sheets)*(2 if include else 1)
  if include:assert all(abs(geom[i]['pictureHeight']-geom[i+1]['pictureHeight'])<.1 for i in range(0,len(geom),2)),geom
  assert all(not g['overlap'] and not g['overflow'] and g['footer']<=1 for g in geom),[g for g in geom if g['overlap'] or g['overflow'] or g['footer']>1]
  blob=page.pdf(prefer_css_page_size=True,print_background=True)
  if path:Path(path).write_bytes(blob)
  with fitz.open(stream=blob,filetype='pdf') as doc:
   assert len(doc)==len(geom),(len(doc),len(geom))
   for i,pg in enumerate(doc):
    s=sheets[i//(2 if include else 1)];assert 594<=pg.rect.width<=596 and 841<=pg.rect.height<=843
    images=pg.get_image_info(); assert len(images)==len(s['words']),(i,len(images),len(s['words']))
    for im in images:
     r=fitz.Rect(im['bbox']);assert r.x0>=35 and r.x1<=560 and r.y0>=100 and r.y1<710,(i,r)
    txt=normal(pg.get_text('text'));assert '\uFFFD' not in txt and 'ばんごう' in txt
    # PDF text order follows rows; wrapped phrases must remain contiguous.
    for id in s['words']:assert normal(by[id]['text']) in txt,(i,id,by[id]['text'],txt)
  page.emulate_media(media='screen');page.evaluate("window.dispatchEvent(new Event('afterprint'))")
  return len(geom)
 # Historical shares retain original IDs and use the color artwork.
 oldids=[s['id'] for s in scenes[:12]];s=share([oldids[:6],oldids[6:]],old=True);check_dom(s)
 result['oldShare']=True
 coverage=0;sample_files=[]
 for level in ['2','3','4']:
  subset=[r['id'] for r in records if r['group']==level]
  for n in range(2,7):
   # Longest phrases, deliberately reconstituted from share links to stress
   # layout regardless of incompatibility; random sheets checked separately.
   worst=sorted(subset,key=lambda id:len(normal(by[id]['text'])),reverse=True)[:n]
   s=share([worst],level);check_dom(s)
   coverage+=pdf(s)
  groups=[subset[i:i+6] for i in range(0,len(subset)-len(subset)%6,6)]
  s=share(groups,level);check_dom(s);coverage+=pdf(s)
  rem=len(subset)%6
  if rem:
   assert 2<=rem<=5
   s=share([subset[-rem:]],level);check_dom(s);coverage+=pdf(s)
  print('coverage',level,len(subset),flush=True)
 result['allTextAndWorstLayoutPDFPages']=coverage
 result['all190TextsPrinted']=True
 batches={}
 # Navigation from actual controls, maximum 6 pairs × 20 sheets.
 for level in levels:
  page.goto('about:blank');page.goto(url)
  page.locator('#difficulty').select_option(level);page.locator('#pairCount').select_option('6')
  page.locator('#sheetCount').select_option('20');page.locator('#textSize').select_option('large');await_all()
  all_count=page.evaluate('(level)=>window.SentencePictureWorksheet.listPrompts(level).length',level)
  assert page.locator('#catalog figure').count()==all_count
  s=page.evaluate('window.SentencePictureWorksheet.getState().sheets')
  assert len(s)==20;check_dom(s)
  page.locator('#includeAnswers').set_checked(True)
  pages=pdf(s)
  page.locator('#includeAnswers').set_checked(False)
  pages+=pdf(s,include=False)
  batches[level]=pages
  print('20-sheet print',level,pages,flush=True)
  page.locator('#includeAnswers').set_checked(True);page.locator('#sheetCount').select_option('1')
  page.locator('#regenerateBtn').click();await_all()
  s=page.evaluate('window.SentencePictureWorksheet.getState().sheets')[:1]
  # Only requested sample PDFs contain real generated nonconflicting sets.
  sample=out/f'見本_{level}.pdf';pdf(s,sample);sample_files.append(sample)
 result['maxBatchesPDFPages']=batches
 # Actual clipboard and fresh navigation keep difficulty and variant IDs.
 page.locator('#difficulty').select_option('4');page.locator('#pairCount').select_option('6')
 page.locator('#studentName').fill('見本児童');page.locator('#worksheetDate').fill('12/24')
 page.locator('#copyLinkBtn').click(); shared=page.evaluate('window.sharedURL')
 assert shared and '見本児童' not in shared and '%E8%A6%8B%E6%9C%AC%E5%85%90%E7%AB%A5' not in shared
 expected=page.evaluate('window.SentencePictureWorksheet.getState()')
 fresh=b.new_page();fresh.goto(shared);s=fresh.evaluate('window.SentencePictureWorksheet.getState()')
 assert s==expected and fresh.locator('#studentName').input_value()=='' and fresh.locator('#worksheetDate').input_value()==''
 fresh.close();result['newShare']=True
 page.locator('#studentName').fill('');page.locator('#worksheetDate').fill('')
 for width,height in [(390,844),(320,700),(1280,900)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(200)
  assert page.evaluate('document.documentElement.scrollWidth')<=width+2
  if width!=320:page.screenshot(path=str(out/f'文節設定-{width}.png'))
 result['mobileWidths']=[390,320]
 def card_map(page):
  return page.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('.app-card')].map(c=>[c.querySelector('a').getAttribute('href'),{svg:c.querySelector('.thumb').innerHTML,text:c.querySelector('.copy').innerText,group:c.closest('.subject').querySelector('h2').textContent}]))""")
 page.goto(root);page.wait_for_timeout(400)
 cards=card_map(page);key=next(k for k in cards if 'sentence-picture-matching' in k)
 assert cards[key]['svg'].count('<image ')==2 and cards[key]['group']=='そのほか'
 card=page.locator('.app-card').filter(has=page.locator('a[href*="sentence-picture-matching"]'))
 assert card.count()==1
 card.scroll_into_view_if_needed();card.screenshot(path=str(out/'一覧カード-PC.png'))
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(250)
 card.scroll_into_view_if_needed();card.screenshot(path=str(out/'一覧カード-スマホ.png'))
 assert page.evaluate('document.documentElement.scrollWidth')<=392
 if len(sys.argv)>3:
  prior=b.new_page();prior.goto(sys.argv[3]);prior.wait_for_timeout(400)
  c0=card_map(prior);assert set(cards)==set(c0)
  assert all(cards[k]==c0[k] for k in cards if k!=key)
  result['otherLauncherCardsUnchanged']=len(cards)-1;prior.close()
 card.locator('a').click();assert '/apps/sentence-picture-matching/' in page.url and page.locator('#difficulty').count()==1
 result['launcherCard']=True
 assert not errors,errors;result['pageErrors']=[]
 (out/'190題検証結果.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 # Combined review PDF in level order; 2/3/4+ and mixed, paired with answers.
 merged=fitz.open()
 for f in sample_files:
  with fitz.open(f) as doc:merged.insert_pdf(doc)
 merged.save(out/'文節数別プリント見本_問題と答え.pdf');merged.close()
 print('PASS',result,flush=True)
 b.close()
