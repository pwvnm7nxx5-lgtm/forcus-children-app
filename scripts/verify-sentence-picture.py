"""Test real editor controls and native PDF output. Run from repository root."""
import sys, os, json, subprocess, re
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
url=sys.argv[1].rstrip('/')+'/apps/sentence-picture-matching/index.html'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':1280,'height':900});context.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.sharedURL=s}}});")
 page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(url);page.evaluate('document.fonts.ready');page.wait_for_timeout(250);page.evaluate("Promise.all([...document.querySelectorAll('#pages img')].map(img=>img.decode()))")
 assert page.locator('.calc-head h1').inner_text()=='絵と文のマッチング作成'
 print('UI loaded',flush=True)
 states=[]
 for pairs in range(2,7):
  page.locator('#pairCount').select_option(str(pairs))
  page.locator('#sheetCount').select_option('1')
  page.locator('#textSize').select_option('large')
  page.wait_for_timeout(120)
  data=page.evaluate("""() => {
    let q=document.querySelector('#pages>.print-page:not(.answer-page)'),a=document.querySelector('#pages>.answer-page');
    const words=[...q.querySelectorAll('.sentence-word')].map(e=>e.dataset.wordId);
    const pics=[...q.querySelectorAll('.sentence-card')].map(e=>e.dataset.pictureId);
    const keys=[...a.querySelectorAll('.sentence-card')].map(e=>+e.querySelector('.number-space').textContent);
    return {words,pics,keys,blank:[...q.querySelectorAll('.number-space')].every(x=>!x.textContent),overflow:[...q.children].some(x=>x.scrollHeight>x.clientHeight+2||x.scrollWidth>x.clientWidth+2),bottom:q.querySelector('.sentence-words').getBoundingClientRect().bottom-q.getBoundingClientRect().bottom};
  }""")
  assert len(set(data['words']))==pairs and len(set(data['pics']))==pairs and data['blank'] and all(data['words'][n-1]==id for n,id in zip(data['keys'],data['pics'])),data
  assert not data['overflow'] and data['bottom']<0, data
  for include in [False,True]:
   page.locator('#includeAnswers').set_checked(include);page.wait_for_timeout(100)
   assert ('計2枚' if include else '1枚のみ') in page.locator('#calcTotal').inner_text()
   page.locator('.calc-mode button').nth(1).click();page.wait_for_timeout(80)
   page.evaluate("Promise.all([...document.querySelectorAll('#pages img')].map(img=>img.decode()))")
   assert page.locator('#pages>.answer-page[data-worksheet-visible=true]').count()==1
   pdf=out/f'{pairs}組-{"問題と答え" if include else "問題のみ"}.pdf'
   page.pdf(path=str(pdf),prefer_css_page_size=True,print_background=True)
   info=subprocess.check_output(['pdfinfo',str(pdf)],text=True)
   assert int(re.search(r'Pages:\s*(\d+)',info)[1])==(2 if include else 1),info
   assert '(A4)' in info,info
   page.wait_for_timeout(100)
  page.locator('.calc-mode button').nth(0).click();page.wait_for_timeout(100)
  if pairs in [4,6]:
   page.screenshot(path=str(out/f'{pairs}組-PC見本.png'))
  states.append({'pairs':pairs,'geometry':data})
 # x20 sheet count, answer mode off, pager, stable settings, real sharing.
 page.locator('#sheetCount').select_option('20');page.wait_for_timeout(140)
 assert page.locator('#pages>.print-page').count()==40
 assert page.locator('.calc-pager output').inner_text()=='1 / 20'
 page.locator('.calc-pager button').last.click()
 assert page.locator('.calc-pager output').inner_text()=='2 / 20'
 page.locator('#studentName').fill('見本児童');page.locator('#worksheetDate').fill('12 / 24')
 assert page.locator('#pages>.print-page[data-worksheet-visible=true] .sentence-meta').inner_text().find('見本児童')>=0
 assert page.locator('#artMode').count()==0
 page.locator('#copyLinkBtn').click();shared=page.evaluate('window.sharedURL')
 assert shared and '見本児童' not in shared
 fresh=browser.new_page();fresh.goto(shared)
 assert fresh.evaluate('window.SentencePictureWorksheet.getState().sheets')==page.evaluate('window.SentencePictureWorksheet.getState().sheets')
 assert fresh.locator('#studentName').input_value()=='';fresh.close()
 page.locator('#sheetCount').select_option('1');page.locator('#studentName').fill('');page.locator('#worksheetDate').fill('');assert page.locator('#artMode').count()==0
 for width,height in [(390,844),(320,700)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
  assert page.evaluate('document.documentElement.scrollWidth')<=width+2
  if width==390:page.screenshot(path=str(out/'スマホ見本.png'))
 page.set_viewport_size({'width':1280,'height':900});page.locator('details summary').click()
 assert page.locator('#artSource').count()==0 and page.locator('#catalog figure').count()==482
 page.evaluate("""()=>{
    document.querySelectorAll('#catalog figure').forEach((e,i)=>{if(i>=24)e.style.display='none'});
    document.querySelector('#catalog').style.cssText='max-height:none;display:grid;grid-template-columns:repeat(4,1fr);width:980px;background:white;position:fixed;z-index:100;left:0;top:0;align-items:start;';document.querySelectorAll('.catalog-item img').forEach(e=>{e.style.height='112px';e.style.width='100%'});
  }""");page.wait_for_timeout(100);page.locator('#catalog').screenshot(path=str(out/'イラスト一覧見本.png'))
 print({'counts':states,'errors':errors},flush=True)
 assert not errors
 # In-browser bounded generator invariants.
 test=page.evaluate("""() => {let a=window.SentencePictureWorksheet;let two=new Set();for(let n=2;n<=6;n++)for(let i=0;i<150;i++){let s=a.createSheet(n);if(!a.valid(s,n))return false;if(n===2)two.add(s.pictures[0]===s.words[0]);}return two.size===2;}""")
 assert test
 (out/'検証結果.json').write_text(json.dumps({'pairCounts':[2,3,4,5,6],'PDFs':10,'pages':15,'maxSheets':20,'generationCases':750,'shareSame':True,'mobile':[390,320],'errors':errors},ensure_ascii=False,indent=2))
 browser.close()
