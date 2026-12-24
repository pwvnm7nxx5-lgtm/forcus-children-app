(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const catalog=window.SentencePictureCatalog, oldLevels=window.SentencePictureLevels, newLevels=window.SentencePictureLevelsAdditions;
 const levelCatalog={items:[...oldLevels.items,...newLevels.items]};
 const expectedImages=oldLevels.imageCount+newLevels.imageCount;
 const newSceneIds=new Set(newLevels.items.map(row=>row.id));
 const expectedCounts=Object.fromEntries(['2','3','4'].map(k=>[k,oldLevels.counts[k]+newLevels.counts[k]]));
 const expectedPrompts=Object.values(expectedCounts).reduce((a,n)=>a+n,0);
 const sceneById=new Map(catalog.map(scene=>[scene.id,scene]));
 const prompts=levelCatalog.items.flatMap(row=>{
   const scene=sceneById.get(row.id);
   if(!scene||!row.variants.some(v=>v.original&&v.text===scene.text))throw Error('短文教材の対応データが一致しません。');
   // A historical share URL uses the original image id as its sentence id.
   // New ids are the original scene id plus its exact (unique) bunsetsu.
   return row.variants.map(v=>({
     id:v.original?scene.id:scene.id+'@'+v.bunsetsu,
     sceneId:scene.id,text:v.text,bunsetsu:v.bunsetsu,
     group:String(Math.min(4,v.bunsetsu)),
     conflicts:[...new Set([...scene.conflicts,...row.extraConflicts])],
     scene
   }));
 });
 const entries=new Map(prompts.map(x=>[x.id,x]));
 if(catalog.length!==expectedImages||sceneById.size!==expectedImages||
    new Set(levelCatalog.items.map(row=>row.id)).size!==expectedImages||
    prompts.length!==expectedPrompts||entries.size!==expectedPrompts||
    new Set(prompts.map(x=>x.text)).size!==expectedPrompts||
    Object.entries(expectedCounts).some(([k,n])=>prompts.filter(x=>x.group===k).length!==n)||
    prompts.some(x=>x.conflicts.some(id=>!sceneById.has(id)))||
    catalog.some(x=>newSceneIds.has(x.id)!==Boolean(x.monochromeImage)))throw Error('短文教材の登録件数が一致しません。');
 for(const [value,label,count] of [['all','すべての絵',expectedImages],['new','カラー対応の絵',newLevels.imageCount],['legacy','従来の線画',oldLevels.imageCount]]){
   $('artSource').querySelector('option[value="'+value+'"]').textContent=label+'（'+count+'種類）';
 }
 const controls=['worksheetTitle','artSource','difficulty','pairCount','sheetCount','textSize','artMode'];
 for(let i=1;i<=20;i++) $('sheetCount').add(new Option(i+'枚',String(i)));
 const defaults={worksheetTitle:'どの え かな？',artSource:'all',difficulty:'mixed',pairCount:'4',sheetCount:'1',textSize:'normal',artMode:'gray'};
 let sheets=[],currentSignature='',catalogMode='';
 const num=(n,min,max,value)=>Number.isInteger(+n)&&+n>=min&&+n<=max?+n:value;
 const difficulty=()=>['2','3','4','mixed'].includes($('difficulty').value)?$('difficulty').value:'mixed';
 // Only image presentation changes; the worksheet ids and stored order do not.
 // Old shares lacking a mode preserve their historical monochrome default.
 const artSource=()=>['all','new','legacy'].includes($('artSource').value)?$('artSource').value:'all';
 const artMode=()=>artSource()!=='legacy'&&$('artMode').value==='color'?'color':'gray';
 const settings=()=>Object.fromEntries(controls.map(id=>[id,$(id).value]));
 const signature=()=>String($('pairCount').value)+'|'+difficulty()+'|'+artSource();
 function make(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!=null) node.textContent=text;return node;}
 function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 const matchesSource=(p,source)=>source==='all'||(source==='new'?newSceneIds.has(p.sceneId):!newSceneIds.has(p.sceneId));
 const pool=(level,source='all')=>prompts.filter(x=>(level==='mixed'||x.group===level)&&matchesSource(x,source));
 function syncArtSettings(){
   const source=artSource(), legacy=source==='legacy';
   // Selecting an exclusively monochrome source makes color controls irrelevant.
   if(legacy)$('artMode').value='gray';
   $('artMode').disabled=legacy;$('artModeRow').hidden=legacy;
   $('artModeHelp').hidden=legacy;$('legacyArtHelp').hidden=!legacy;
   $('artModeHelp').textContent=source==='new'?'同じ問題をカラー・白黒で印刷できます。':'新しい絵はカラーで印刷できます。従来の線画は白黒のままです。';
   for(const [value,label] of [['mixed','混ぜて出題'],['2','2文節'],['3','3文節'],['4','4文節以上']]){
     $('difficulty').querySelector('option[value="'+value+'"]').textContent=label+'（'+pool(value,source).length+'題）';
   }
 }
 const conflict=(a,b)=>a.sceneId===b.sceneId||a.text===b.text||a.conflicts.includes(b.sceneId)||b.conflicts.includes(a.sceneId);
 function createSheet(pairs,used=new Set(),level=difficulty(),source=artSource()){
   // Match v97: choose at most one text per scene, and avoid semantic conflicts.
   // Backtracking guarantees that a hard-to-combine six-picture choice does
   // not fail just because the first shuffled candidates conflict.
   const unique=new Map();
   for(const item of shuffle(pool(level,source)))if(!unique.has(item.sceneId))unique.set(item.sceneId,item);
   const all=[...unique.values()];
   const candidates=shuffle(all.filter(x=>!used.has(x.sceneId))).concat(shuffle(all.filter(x=>used.has(x.sceneId))));
   const selected=[];
   function search(start){
     if(selected.length===pairs)return true;
     for(let i=start;i<candidates.length;i++){
       if(candidates.length-i<pairs-selected.length)break;
       const x=candidates[i];
       if(selected.every(other=>!conflict(x,other))){
         selected.push(x);if(search(i+1))return true;selected.pop();
       }
     }
     return false;
   }
   if(!search(0))throw new Error('組数を確保できませんでした。もう一度作成してください。');
   for(const x of selected)used.add(x.sceneId);
   const ids=selected.map(x=>x.id);
   return {pictures:shuffle(ids),words:ids};
 }
 function valid(s,pairs,level='mixed',source='all'){
   return Boolean(s&&Array.isArray(s.pictures)&&Array.isArray(s.words)&&s.pictures.length===pairs&&s.words.length===pairs
     &&new Set(s.words).size===pairs&&new Set(s.pictures).size===pairs
     &&s.words.every(id=>entries.has(id)&&s.pictures.includes(id)&&(level==='mixed'||entries.get(id).group===level)&&matchesSource(entries.get(id),source))
     &&new Set(s.words.map(id=>entries.get(id).sceneId)).size===pairs);
 }
 function setSetting(id,value){
   if(typeof value!=='string') return;
   const input=$(id);
   if(input.tagName==='SELECT'){if([...input.options].some(option=>option.value===value)) input.value=value;}
   else input.value=value.slice(0,30);
 }
 function applyState(data){
   if(!data||data.v!==1)return false;
   const incoming=data.settings;
   if(!incoming||typeof incoming!=='object')return false;
   $('difficulty').value='mixed'; // no difficulty in old saved data
   $('artSource').value=defaults.artSource;
   $('artMode').value=defaults.artMode; // v1 shares may omit the art mode
   controls.forEach(id=>setSetting(id,incoming[id]));syncArtSettings();
   const pairs=num($('pairCount').value,2,6,4);currentSignature=signature();
   sheets=Array.isArray(data.sheets)?data.sheets.slice(0,20).filter(s=>valid(s,pairs,difficulty(),artSource())):[];

   $('includeAnswers').checked=data.includeAnswers!==false;return true;
 }
 const state=()=>({v:1,settings:settings(),sheets,includeAnswers:$('includeAnswers').checked});
 function save(){try{localStorage.setItem('sentence-picture-matching:v1',JSON.stringify(state()));}catch{}}
 function restore(){
   try{
     if(location.hash.startsWith('#data=')){
       if(applyState(JSON.parse(decodeURIComponent(location.hash.slice(6)))))return;
     }
   }catch{}
   try{applyState(JSON.parse(localStorage.getItem('sentence-picture-matching:v1')));}catch{}
 }
 function ensure(){
   const pairs=num($('pairCount').value,2,6,4),count=num($('sheetCount').value,1,20,1);
   if(currentSignature!==signature()){sheets=[];currentSignature=signature();}
   const used=new Set(sheets.flatMap(s=>s.words.map(id=>entries.get(id).sceneId)));
   while(sheets.length<count)sheets.push(createSheet(pairs,used));
   return sheets.slice(0,count);
 }
 function appendArt(node,id,lazy=false){
   const item=entries.get(id).scene, img=make('img','sentence-illustration');
   img.src=artMode()==='color'?item.image:(item.monochromeImage||item.image);
   img.alt='';img.width=item.width;img.height=item.height;
   img.dataset.artMode=artMode();img.dataset.hasColor=String(Boolean(item.monochromeImage));
   img.setAttribute('aria-hidden','true');img.loading=lazy?'lazy':'eager';
   node.append(img);
 }
 function page(sheet,index,answer){
   const n=sheet.words.length,large=$('textSize').value==='large';
   const p=make('section','print-page'+(answer?' answer-page':''));
   p.dataset.sheetIndex=String(index+1);p.dataset.logicalKind=answer?'answer':'question';
   p.style.setProperty('--columns',n<=4?2:3);p.dataset.pictureHeight=n===2?'145':n<=4?'83':'75';p.dataset.pictureRows=String(n===2?1:2);p.style.setProperty('--picture-height-mm',p.dataset.pictureHeight);
   p.style.setProperty('--word-columns',n===2?1:2);p.style.setProperty('--word-font-mm',n<=2?(large?'9':'8'):(large?'7':'6.4'));
   const header=make('header','sentence-header');header.append(make('h2','',$('worksheetTitle').value||defaults.worksheetTitle));
   const meta=make('div','sentence-meta');for(const [label,id] of [['なまえ','studentName'],['ひづけ','worksheetDate']]){const row=make('p','',label);row.append(make('span','',$(id).value));meta.append(row);} header.append(meta);
   const prompt=make('p','sentence-instruction','ぶんを よんで、あう えの うえに ばんごうを かきましょう。');
   const pictures=make('div','sentence-pictures');
   for(const id of sheet.pictures){
     const card=make('div','sentence-card');card.dataset.pictureId=id;card.dataset.sceneId=entries.get(id).sceneId;
     const box=make('div','number-space',answer?String(sheet.words.indexOf(id)+1):'');box.setAttribute('aria-label',answer?'答え '+box.textContent:'番号を書く欄');
     const art=make('div','artwork');appendArt(art,id);card.append(box,art);pictures.append(card);
   }
   const words=make('ol','sentence-words');
   sheet.words.forEach((id,i)=>{
     const row=make('li','sentence-word');row.dataset.wordId=id;row.dataset.sceneId=entries.get(id).sceneId;row.dataset.bunsetsu=String(entries.get(id).bunsetsu);row.append(make('span','word-number',String(i+1)),make('span','word-text',entries.get(id).text));words.append(row);
   });
   const footer=make('footer','sentence-footer');footer.append(make('span','',answer?'こたえ':' '),make('span','',String(index+1)+' / '+$('sheetCount').value));
   p.append(header,prompt,pictures,words,footer);return p;
 }
 function fitPages(){
   const pairedHeights=new Map();
   for(const p of $('pages').querySelectorAll('.print-page')){
     if(!p.offsetHeight)continue;
     let height=Number(p.dataset.pictureHeight);
     p.style.setProperty('--picture-height-mm',String(height));
     // Longer 4+ bunsetsu needs extra text height. Keep the same two-row
     // frame/number/choice layout and preserve the requested type size.
     const footer=p.querySelector('.sentence-footer'), rows=Number(p.dataset.pictureRows);
     for(let tries=0;tries<3;tries++){
       const bounds=p.getBoundingClientRect(), scale=bounds.height/p.offsetHeight;
       if(!(scale>0))break;
       const padding=parseFloat(getComputedStyle(p).paddingBottom);
       const overflow=(footer.getBoundingClientRect().bottom-bounds.bottom+padding*scale)/scale;
       if(overflow<=1.5)break;
       const unitPx=p.offsetHeight/297;
       height=Math.max(44,height-(overflow/unitPx+.6)/rows);
       p.style.setProperty('--picture-height-mm',String(height));
     }
     pairedHeights.set(p.dataset.sheetIndex,Math.min(height,pairedHeights.get(p.dataset.sheetIndex)??height));
   }
   // The problem and answer must use precisely the same geometry, even if
   // the visible answer footer has different font metrics.
   for(const p of $('pages').querySelectorAll('.print-page')){
     const height=pairedHeights.get(p.dataset.sheetIndex);
     if(height!=null)p.style.setProperty('--picture-height-mm',String(height));
   }
 }
 function renderCatalog(){
   const level=difficulty(), source=artSource(), items=pool(level,source), sceneCount=new Set(items.map(x=>x.sceneId)).size;
   $('bankCount').textContent='出題：'+items.length+'題・絵 '+sceneCount+'種類';
   const galleryKey=level+'|'+source+'|'+artMode();
   if(catalogMode===galleryKey)return;
   catalogMode=galleryKey;
   $('catalog').replaceChildren(...items.map(item=>{
     const figure=make('figure','catalog-item'),art=make('div');
     figure.dataset.promptId=item.id;
     appendArt(art,item.id,true);figure.append(art,make('figcaption','',item.text));return figure;
   }));
 }
 function draw(){
   syncArtSettings();
   $('pages').replaceChildren(...ensure().flatMap((s,i)=>[page(s,i,false),page(s,i,true)]));
   fitPages();renderCatalog();save();
   document.fonts.ready.then(()=>{fitPages();window.dispatchEvent(new Event('print-adjustments:applied'));});
 }
 function status(message){$('status').textContent=message;}
 for(const id of [...controls,'studentName','worksheetDate'])$(id).addEventListener($(id).tagName==='SELECT'?'change':'input',draw);
 $('regenerateBtn').addEventListener('click',()=>{sheets=[];draw();status('');});
 $('includeAnswers').addEventListener('change',()=>{document.body.dataset.worksheetPrintKeys=String($('includeAnswers').checked);save();window.dispatchEvent(new Event('print-adjustments:applied'));});
 $('printBtn').addEventListener('click',async()=>{
   const button=$('printBtn');button.disabled=true;
   try{
     await Promise.all([...$('pages').querySelectorAll('img')].map(img=>img.decode()));
     fitPages();window.print();
   }catch{status('絵を読み込めませんでした。ページを再読み込みしてください。');}
   finally{button.disabled=false;}
 });
 $('copyLinkBtn').addEventListener('click',async()=>{
   const encoded=encodeURIComponent(JSON.stringify({...state(),sheets:ensure()}));
   const url=location.origin+location.pathname+'#data='+encoded;
   try{await navigator.clipboard.writeText(url);status('共有URLをコピーしました。');}
   catch{location.hash='data='+encoded;status('アドレス欄のURLをコピーしてください。');}
 });
 window.addEventListener('beforeprint',fitPages);
 // Retain the exact worksheet while changing zoom, print state or identity.
 window.__printAdjustmentsRefresh=()=>{};
 restore();document.body.dataset.worksheetPrintKeys=String($('includeAnswers').checked);draw();
 window.SentencePictureWorksheet={
   getState:()=>JSON.parse(JSON.stringify(state())),createSheet,valid,
   listPrompts:(level='mixed',source='all')=>pool(level,source).map(({id,sceneId,text,bunsetsu,group,conflicts})=>({id,sceneId,text,bunsetsu,group,conflicts})),
   compatible:(a,b)=>!conflict(entries.get(a),entries.get(b))
 };
})();
