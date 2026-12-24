(() => {
 'use strict';
 const $=id=>document.getElementById(id), catalog=window.SentencePictureCatalog, entries=new Map(catalog.map(e=>[e.id,e]));
 const controls=['worksheetTitle','pairCount','sheetCount','textSize','artMode'];
 for(let i=1;i<=20;i++) $('sheetCount').add(new Option(i+'枚',String(i)));
 const defaults={worksheetTitle:'どの え かな？',pairCount:'4',sheetCount:'1',textSize:'normal',artMode:'gray'};
 let sheets=[],currentPairs=0;
 const num=(n,min,max,value)=>Number.isInteger(+n)&&+n>=min&&+n<=max?+n:value;
 const settings=()=>Object.fromEntries(controls.map(id=>[id,$(id).value]));
 function make(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!=null) node.textContent=text;return node;}
 function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function createSheet(pairs,used=new Set()){
   const all=catalog.map(x=>x.id), ids=[];
   const compatible=id=>ids.every(other=>!entries.get(id).conflicts?.includes(other)&&!entries.get(other).conflicts?.includes(id));
   for(const id of [...shuffle(all.filter(id=>!used.has(id))),...shuffle(all.filter(id=>used.has(id)))]){
     if(compatible(id))ids.push(id);
     if(ids.length===pairs)break;
   }
   if(ids.length!==pairs)throw new Error('組数を確保できませんでした。もう一度作成してください。');
   for(const id of ids)used.add(id);
   // Draw the two orders independently. In particular, forcing a swap in
   // two-choice sheets would make every correct response 2, 1.
   const pictures=shuffle(ids);
   return {pictures,words:ids};
 }
 function valid(s,pairs){return s&&Array.isArray(s.pictures)&&Array.isArray(s.words)&&s.pictures.length===pairs&&s.words.length===pairs&&new Set(s.words).size===pairs&&new Set(s.pictures).size===pairs&&s.words.every(id=>entries.has(id)&&s.pictures.includes(id));}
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
   controls.forEach(id=>setSetting(id,incoming[id]));
   const pairs=num($('pairCount').value,2,6,4);currentPairs=pairs;
   sheets=Array.isArray(data.sheets)?data.sheets.slice(0,20).filter(s=>valid(s,pairs)):[];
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
   if(currentPairs!==pairs){sheets=[];currentPairs=pairs;}
   const used=new Set(sheets.flatMap(s=>s.words));
   while(sheets.length<count)sheets.push(createSheet(pairs,used));
   return sheets.slice(0,count);
 }
 function appendArt(node,id,lazy=false){
   const item=entries.get(id), img=make('img','sentence-illustration');
   img.src=item.image;img.alt='';img.width=item.width;img.height=item.height;
   img.setAttribute('aria-hidden','true');img.loading=lazy?'lazy':'eager';
   node.append(img);
 }
 function page(sheet,index,answer){
   const n=sheet.words.length,large=$('textSize').value==='large';
   const p=make('section','print-page'+(answer?' answer-page':''));
   p.dataset.sheetIndex=String(index+1);p.dataset.logicalKind=answer?'answer':'question';
   p.style.setProperty('--columns',n<=4?2:3);p.style.setProperty('--picture-height',n===2?'145mm':n<=4?'83mm':'75mm');
   p.style.setProperty('--word-columns',n===2?1:2);p.style.setProperty('--word-font',n<=2?(large?'9mm':'8mm'):(large?'7mm':'6.4mm'));
   const header=make('header','sentence-header');header.append(make('h2','',$('worksheetTitle').value||defaults.worksheetTitle));
   const meta=make('div','sentence-meta');for(const [label,id] of [['なまえ','studentName'],['ひづけ','worksheetDate']]){const row=make('p','',label);row.append(make('span','',$(id).value));meta.append(row);} header.append(meta);
   const prompt=make('p','sentence-instruction','ぶんを よんで、あう えの うえに ばんごうを かきましょう。');
   const pictures=make('div','sentence-pictures');
   for(const id of sheet.pictures){
     const card=make('div','sentence-card');card.dataset.pictureId=id;
     const box=make('div','number-space',answer?String(sheet.words.indexOf(id)+1):'');box.setAttribute('aria-label',answer?'答え '+box.textContent:'番号を書く欄');
     const art=make('div','artwork');appendArt(art,id);card.append(box,art);pictures.append(card);
   }
   const words=make('ol','sentence-words');
   sheet.words.forEach((id,i)=>{
     const row=make('li','sentence-word');row.dataset.wordId=id;row.append(make('span','word-number',String(i+1)),make('span','word-text',entries.get(id).text));words.append(row);
   });
   const footer=make('footer','sentence-footer');footer.append(make('span','',answer?'こたえ':' '),make('span','',String(index+1)+' / '+$('sheetCount').value));
   p.append(header,prompt,pictures,words,footer);return p;
 }
 function draw(){
   $('pages').replaceChildren(...ensure().flatMap((s,i)=>[page(s,i,false),page(s,i,true)]));
   save();
 }
 function status(message){$('status').textContent=message;}
 for(const id of [...controls,'studentName','worksheetDate'])$(id).addEventListener($(id).tagName==='SELECT'?'change':'input',draw);
 $('regenerateBtn').addEventListener('click',()=>{sheets=[];draw();status('');});
 $('includeAnswers').addEventListener('change',()=>{document.body.dataset.worksheetPrintKeys=String($('includeAnswers').checked);save();window.dispatchEvent(new Event('print-adjustments:applied'));});
 $('printBtn').addEventListener('click',async()=>{
   const button=$('printBtn');button.disabled=true;
   try{
     await Promise.all([...$('pages').querySelectorAll('img')].map(img=>img.decode()));
     window.print();
   }catch{status('絵を読み込めませんでした。ページを再読み込みしてください。');}
   finally{button.disabled=false;}
 });
 $('copyLinkBtn').addEventListener('click',async()=>{
   const encoded=encodeURIComponent(JSON.stringify({...state(),sheets:ensure()}));
   const url=location.origin+location.pathname+'#data='+encoded;
   try{await navigator.clipboard.writeText(url);status('共有URLをコピーしました。');}
   catch{location.hash='data='+encoded;status('アドレス欄のURLをコピーしてください。');}
 });
 // Retain the exact worksheet while changing zoom, print state or identity.
 window.__printAdjustmentsRefresh=()=>{};
 restore();document.body.dataset.worksheetPrintKeys=String($('includeAnswers').checked);draw();
 $('bankCount').textContent='短い文（かんたん）：全'+catalog.length+'種類';
 $('catalog').replaceChildren(...catalog.map(item=>{const figure=make('figure','catalog-item');const art=make('div');appendArt(art,item.id,true);figure.append(art,make('figcaption','',item.text));return figure;}));
 window.SentencePictureWorksheet={getState:()=>JSON.parse(JSON.stringify(state())),createSheet,valid};
})();
