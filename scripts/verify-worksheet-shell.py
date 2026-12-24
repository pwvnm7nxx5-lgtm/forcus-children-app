"""Headless comparison of the actual worksheet URLs at two local origins.
Usage: python scripts/verify-worksheet-shell.py baseline-root candidate-root output-folder
The two web servers must serve equivalent tracked source apart from this UI change.
"""
import argparse, os, asyncio, hashlib, json, re, shutil, subprocess, tempfile
from pathlib import Path
from playwright.async_api import async_playwright
parser=argparse.ArgumentParser();parser.add_argument('base');parser.add_argument('candidate');parser.add_argument('out',type=Path); parser.add_argument('apps',nargs='*')
args=parser.parse_args(); args.out.mkdir(parents=True,exist_ok=True)
init='''let seed=92283; Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};'''
actions='''() => ({head:!!document.querySelector('.calc-head'),back:document.querySelector('.calc-head .home-link')?.getAttribute('href'),sheet: [...document.querySelectorAll('#pages > .print-page')].map(p=>[p.getAttribute('data-worksheet-visible'),p.offsetWidth,p.offsetHeight]),download:document.querySelector('.calc-actions button:last-child')?.textContent?.trim(),width:innerWidth,doc:document.documentElement.scrollWidth, name:document.getElementById('studentName')?.value, badge:document.querySelector('.calc-pager output')?.textContent, paper:document.querySelector('.calc-mode [aria-pressed=true]')?.textContent})'''
async def run():
 results=[]; sem=asyncio.Semaphore(3)
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM',shutil.which('chromium')),args=['--no-sandbox','--disable-dev-shm-usage'])
  async def one(name):
   async with sem:
    row={'app':name,'errors':[],'console':[]}
    try:
     pair=[]
     for version,url in [('base',args.base),('new',args.candidate)]:
      context=await browser.new_context(viewport={'width':1280,'height':900})
      # Workers own an independent PRNG; the bundled dot generator also supports
      # the deterministic main-thread fallback. Do not use real clipboard data.
      await context.add_init_script(init+('window.Worker=undefined;' if name=='dot-copy-print' else '')+
       "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.__testShare=s}}});")
      page=await context.new_page()
      page.on('pageerror',lambda e: row['console'].append(str(e)))
      await page.goto(url.rstrip('/')+'/apps/'+name+'/index.html',wait_until='load')
      await page.evaluate('document.fonts.ready');await page.wait_for_timeout(340)
      pair.append((context,page))
     base,app=pair[0][1],pair[1][1]
     desktop=await app.evaluate(actions)
     if not desktop['head'] or desktop['back']!='../../index.html': row['errors'].append('header/back')
     if not desktop['doc']<=desktop['width']+2: row['errors'].append('desktop overflow')
     if name not in ('resource-links','reading-print') and not desktop['sheet']:row['errors'].append('no sheet')
     if name in ('picture-word-matching','kanji-print','reading-print','renrakucho','resource-links','clock-print-grade1'):
      await app.screenshot(path=str(args.out/(name+'-desktop.png')))
     for vp in [(390,844),(320,700)]:
      await app.set_viewport_size({'width':vp[0],'height':vp[1]});await app.wait_for_timeout(80)
      mobile=await app.evaluate(actions)
      if mobile['doc']>vp[0]+2:row['errors'].append('mobile overflow '+str([vp[0],mobile['doc']]))
     if name in ('picture-word-matching','reading-print'): await app.screenshot(path=str(args.out/(name+'-mobile.png')))
     await app.set_viewport_size({'width':1280,'height':900})
     if await base.locator('#copyLinkBtn').count():
      for p in [base,app]: await p.locator('#copyLinkBtn').click(timeout=4000)
      links=[await p.evaluate("()=>{const s=window.__testShare||location.href;return new URL(s).pathname+new URL(s).search+new URL(s).hash}") for p in [base,app]]
      row['share']=links[0]==links[1] and ('#' in links[0] or '?' in links[0])
      if not row['share']:row['errors'].append('share payload differs')
     zoom=app.locator('#calcZoom')
     if name!='resource-links' and await zoom.count() and await zoom.is_enabled():
      await zoom.click(timeout=2500);await zoom.click(timeout=2500)
      if await zoom.inner_text()!='拡大':row['errors'].append('zoom restore')
     if os.environ.get('CONTROLS_ONLY'): pass
     elif name!='resource-links':
      inc=app.locator('#includeAnswers')
      if await inc.count():
       await app.locator('.calc-mode button').nth(1).click(timeout=3500)
       await app.wait_for_timeout(110)
       if await app.locator('.calc-mode [aria-pressed=true]').inner_text()!='答え':row['errors'].append('answer switch')
       await inc.uncheck(); await base.locator('#includeAnswers').uncheck()
       await app.wait_for_timeout(210)
       if name not in ('calculation-problem-set','custom-calculation-problem-builder'):
        actual=await app.evaluate("""() => Array.from(document.querySelectorAll('#pages > [data-worksheet-visible="true"]')).some(p=>p.classList.contains("answer-page")||p.querySelector("[data-kind].answer,.sheet-kind.answer,.print-kind.answer"))""")
        if not actual:row['errors'].append('answer preview with keys off')
      if name=='reading-print':
       await app.locator('input[name=keys]').check();await base.locator('input[name=keys]').check()
       await app.locator('#answers').click()
      if name=='picture-word-matching':
       await app.locator('#printSheetCount').fill('3');await app.locator('#printSheetCount').dispatch_event('change');
       await base.locator('#printSheetCount').fill('3');await base.locator('#printSheetCount').dispatch_event('change');await app.wait_for_timeout(120)
       await app.locator('.calc-pager button').last.click(timeout=3000)
       if '2 / 3' not in await app.locator('.calc-pager output').inner_text():row['errors'].append('pager')
      async def render(page,i,sub):
       await page.wait_for_timeout(100);f=Path(td)/f'{i}-{sub}.pdf'
       await page.pdf(path=str(f),prefer_css_page_size=True,print_background=True)
       return f
      def fingerprint(f):
       r=subprocess.run(['pdftotext','-layout',str(f),'-'],stdout=subprocess.PIPE,check=True).stdout
       n=int(re.search(rb'Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(f)])).group(1))
       pre=f.with_suffix(''); subprocess.run(['pdftoppm','-r','36','-gray',str(f),str(pre)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
       pixels=[hashlib.sha256(g.read_bytes()).hexdigest() for g in sorted(pre.parent.glob(pre.name+'-*.pgm'))]
       return n,hashlib.sha256(r).hexdigest(),pixels
      with tempfile.TemporaryDirectory() as td:
       for sub in ['off','on'] if await inc.count() or name=='reading-print' else ['single']:
        if name=='reading-print':
         for p in [base,app]:await p.locator('input[name=keys]').set_checked(sub=='on')
        elif sub=='on':
         await app.locator('#includeAnswers').check();await base.locator('#includeAnswers').check();await app.wait_for_timeout(130)
        base_f,new_f=await asyncio.gather(render(base,0,sub),render(app,1,sub))
        b,v=map(fingerprint,[base_f,new_f])
        if b != v and os.environ.get('KEEP_DIFF_PDF'):
         for pdf,label in [(base_f,'base'),(new_f,'new')]:
          shutil.copy(pdf, args.out/f'{name}-{sub}-{label}.pdf')
        row[sub]={'base':b[0],'new':v[0],'same_text':b[1]==v[1],'same_pixels':b[2]==v[2]}
      if await app.locator('#studentName').count():
       await app.locator('#studentName').fill('見本'); await app.wait_for_timeout(100)
       if not await app.evaluate("""()=>document.querySelector('#pages')?.textContent.includes('見本')"""):row['errors'].append('name not reflected')
    except Exception as e:
     row['errors'].append(str(e)[:600])
    finally:
     if 'pair' in locals():
      for c,p in pair:await c.close()
    print(json.dumps(row,ensure_ascii=False),flush=True);results.append(row)
    (args.out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=1))
  await asyncio.gather(*(one(n) for n in (args.apps or sorted(p.parent.name for p in Path('apps').glob('*/index.html')))))
  await browser.close()
 return any(r['errors'] or r['console'] or any(not v['same_text'] or not v['same_pixels'] or v['base']!=v['new'] for v in r.values() if isinstance(v,dict)) for r in results)
raise SystemExit(int(asyncio.run(run())))
