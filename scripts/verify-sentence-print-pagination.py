"""Check native Chromium PDF pagination (not pre-emulated print media).
Usage: python scripts/verify-sentence-print-pagination.py ROOT_URL OUT
"""
import json, os, re, sys
from pathlib import Path
from urllib.parse import quote
import fitz
from playwright.sync_api import sync_playwright

root=sys.argv[1].rstrip('/')
out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
url=root+'/apps/sentence-picture-matching/index.html'
compact=lambda s:re.sub(r'\s+','',s)
samples=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':1280,'height':900})
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url);records=page.evaluate('window.SentencePictureWorksheet.listPrompts()')
    by={r['id']:r for r in records}
    def open_share(sheets,n,level,size,include,title='どの え かな？'):
        payload={'v':1,'settings':{'worksheetTitle':title,'pairCount':str(n),'sheetCount':str(len(sheets)),'difficulty':level,'textSize':size,'artMode':'gray'},'includeAnswers':include,'sheets':sheets}
        page.goto('about:blank')
        page.goto(url+'#data='+quote(json.dumps(payload,ensure_ascii=False,separators=(',',':'))))
        page.evaluate('document.fonts.ready')
        page.evaluate("Promise.all([...document.querySelectorAll('#pages img')].map(x=>x.decode()))")
        state=page.evaluate('window.SentencePictureWorksheet.getState()')
        assert state['sheets']==sheets and state['includeAnswers']==include
        return state
    def make_sheets(n,level,count):
        return page.evaluate("""([n,level,count])=>{const a=window.SentencePictureWorksheet,used=new Set();return Array.from({length:count},()=>a.createSheet(n,used,level))}""",[n,level,count])
    def check(sheets,n,level,size,include,scale=1,paper='A4',margin=0,prefer_css=False,viewport=1280,title='どの え かな？',print_from_answer=False,path=None):
        page.set_viewport_size({'width':viewport,'height':900 if viewport>800 else 844})
        state=open_share(sheets,n,level,size,include,title)
        if print_from_answer:page.locator('.calc-mode button').nth(1).click()
        if len(sheets)>1:page.locator('.calc-pager button').last.click()
        # Verify the application's actual print-button handler invokes the
        # print operation; then use the native browser's PDF path, which
        # triggers beforeprint/afterprint (no pre-emulated print media).
        page.evaluate("()=>{window.__nativePrint=window.print;window.__printCalls=0;window.print=()=>{window.__printCalls++}}")
        page.locator('#printBtn').click()
        page.wait_for_function('window.__printCalls===1')
        page.evaluate("()=>{window.print=window.__nativePrint}")
        original_state=page.evaluate('window.SentencePictureWorksheet.getState()')
        pdf=page.pdf(format=paper,prefer_css_page_size=prefer_css,scale=scale,margin={k:f'{margin}in' for k in ['top','bottom','left','right']},print_background=True)
        factor=2 if include else 1
        with fitz.open(stream=pdf,filetype='pdf') as doc:
            assert len(doc)==len(sheets)*factor,(n,level,size,include,scale,paper,margin,len(doc))
            for index,pg in enumerate(doc):
                s=sheets[index//factor]
                text=compact(pg.get_text())
                # Every physical page has title, instruction, n images, all
                # n full phrases and the correct sheet footer. No image-only,
                # title-only, blank, footer-only or duplicate pages are valid.
                assert compact(title) in text and 'ばんごうをかきましょう。' in text,(index,text)
                assert re.search(fr'(?<!\d){index//factor+1}\s*/\s*{len(sheets)}(?!\d)',pg.get_text()),(index,text)
                assert ('こたえ' in text)==(include and index%2==1),(index,text)
                assert len(pg.get_image_info())==n,(index,len(pg.get_image_info()),text)
                for wid in s['words']:assert compact(by[wid]['text']) in text,(index,wid,text)
                # Every image and text span must be on the physical paper.
                for im in pg.get_image_info():
                    rr=fitz.Rect(im['bbox']);assert rr.x0>=-1 and rr.y0>=-1 and rr.x1<=pg.rect.width+1 and rr.y1<=pg.rect.height+1,(index,rr,pg.rect)
                for block in pg.get_text('dict')['blocks']:
                    if block['type']!=0:continue
                    for line in block['lines']:
                        for span in line['spans']:
                            rr=fitz.Rect(span['bbox']);assert rr.x0>=-1 and rr.y0>=-1 and rr.x1<=pg.rect.width+1 and rr.y1<=pg.rect.height+1,(index,span['text'],rr,pg.rect)
        # Print never changes the original problem or preview state.
        page.wait_for_timeout(60)
        assert page.evaluate('window.SentencePictureWorksheet.getState()')==original_state==state
        expected_kind='answer' if print_from_answer else 'question'
        assert page.locator(f'#pages>.print-page[data-worksheet-visible=true][data-logical-kind={expected_kind}]').count()==1
        assert page.evaluate('document.documentElement.scrollWidth')<=viewport+2
        assert page.locator('.calc-pager output').inner_text()==f'{2 if len(sheets)>1 else 1} / {len(sheets)}'
        if path:(out/path).write_bytes(pdf)
        rec={'pairs':n,'level':level,'size':size,'answers':include,'sheets':len(sheets),'scale':scale,'paper':paper,'marginsInches':margin,'preferCSS':prefer_css,'viewport':viewport,'preview':expected_kind,'physicalPages':len(sheets)*factor}
        samples.append(rec)
    # Exact report: ladybug, train, hamster (2-bunsetsu variants), 5 sheets.
    words=['ladybug-crawl@2','train-run','hamster-wheel']
    reported=[{'words':words,'pictures':[words[1],words[0],words[2]]} for _ in range(5)]
    for scale in [.7,.9,1,1.05,1.1,1.2,1.3,1.5,2]:
        for include in [True,False]:
            check(reported,3,'2','normal',include,scale,print_from_answer=include,path=f'印刷修正_3組5枚_{int(scale*100)}%_{"答えあり" if include else "答えなし"}.pdf' if scale in [1,1.1] else None)
    print('reported worksheet',len(samples),sum(x['physicalPages'] for x in samples),flush=True)
    # All pair counts, actual random/different sheets, with and without answer
    # at representative scales. The per-page phrases and footer verify that
    # no duplicated problem pages are accidentally printed.
    for n in range(2,7):
        level=['2','3','4','mixed','4'][n-2]
        sheets=make_sheets(n,level,5)
        for scale in [1,1.1,1.25,1.5,2]:
            for include in [True,False]:
                check(sheets,n,level,'large',include,scale,print_from_answer=(include and scale==1.1))
        print('pairs',n,'passed',flush=True)
    # Worst six longest phrases; all sizes, physical-page options and margins.
    longest=[r['id'] for r in sorted(records,key=lambda x:len(compact(x['text'])),reverse=True)[:6]]
    worst=[{'words':longest,'pictures':longest[::-1]}]*2
    for paper,margin,scale,prefer in [('A4',0,1,True),('A4',.2,1.1,False),('A4',.4,1,False),('Letter',0,1,False),('Letter',.25,1.25,False),('A5',0,1,False),('A3',0,1.25,False)]:
        for include in [True,False]:
            check(worst,6,'mixed','large',include,scale,paper,margin,prefer)
    # Maximum 20 sheets: problem only and both, mobile width and answer preview.
    for level in ['2','3','4','mixed']:
        sheets=make_sheets(6,level,20)
        for include in [True,False]:
            check(sheets,6,level,'large',include,1.1,viewport=390 if level=='mixed' else 1280,print_from_answer=include)
        print('maximum level',level,'passed',flush=True)
    assert not errors,errors
    result={'nativePDFCases':len(samples),'physicalPages':sum(x['physicalPages'] for x in samples),'pageErrors':errors,'allPagesHaveMatchingFooterImagesAndPhrases':True,'previewRestored':True,'cases':samples}
    (out/'印刷ページ分裂回帰.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print('PASS',result['nativePDFCases'],result['physicalPages'],'pages',flush=True)
    browser.close()
