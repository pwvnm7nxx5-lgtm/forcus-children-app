(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag,cls="",value) => {
    const node = document.createElement(tag);
    if (cls) node.className=cls;
    if (value!=null) node.textContent=value;
    return node;
  };
  const settings=$("settings");
  const types={who:"だれが",what:"なにを",where:"どこで",when:"いつ",verb:"なにをしている",mix:"まぜる（複数選択）"};
  const storyTypes={who:"だれの",what:"なに",where:"どこ",when:"いつ",verb:"なにをしている",mix:"まぜる（複数選択）"};
  const randomSeed=()=>Math.floor(Math.random()*4294967296);
  let preferredCount=4, standardCount="1", wasSpecial=false;
  const hints={
    voice:"せりふを手がかりに、話した人を答えます。",
    match:"色・数・番号を確かめ、合っていれば○、違えば×。",
    order:"たずねられた動作が何番目か、数字で答えます。",
    evidence:"問いの答えそのものではなく、書いてある文の番号を答えます。"
  };
  function formatMode(){
    const kind=$("format").value, special=kind!=="standard";
    const counts=settings.elements.namedItem("sentences");
    if(special&&!wasSpecial) standardCount=counts.value;
    if(special&&counts.value==="1") counts.value="2";
    if(!special&&wasSpecial) counts.value=standardCount;
    counts[0].disabled=special;
    counts[0].parentElement.hidden=special;
    $("sentenceCount").classList.toggle("twos",special);
    $("kindBlock").hidden=$("depthBlock").hidden=special;
    $("formatInfo").hidden=!special;
    $("formatInfo").textContent=special?"２・３文用。"+hints[kind]:"";
    wasSpecial=special;
    mode();
  }
  const storyMode=()=>Number(settings.elements.namedItem("sentences").value)>1;
  const clues=item=>item.evidence.map(n=>n+"文目").join("と");
  function evidenceText(item){
    const detail=item.explain?ReadingItems.text(item.explain,conf.script==="kana"):"";
    if(conf.format==="evidence")return "文の答え："+detail;
    if(conf.format==="match")return clues(item)+"：正しくは"+detail;
    return clues(item);
  }
  function mode() {
    const multi=storyMode(), depth=$("depth");
    $("singles").hidden=multi;
    $("longer").hidden=!multi;
    depth.options[1].textContent=multi?"文をつなぐ":"問いを言いかえる";
    depth.options[1].value=multi?"link":"reverse";
    const count=settings.elements.namedItem("count");
    for (const opt of count.options) {
      opt.disabled=multi&&Number(opt.value)>2;
      opt.hidden=opt.disabled;
    }
    count.value=String(multi?Math.min(preferredCount,2):preferredCount);
    syncKind($("kind").value);
  }
  let seed=randomSeed(), sheets=[], conf, page=0, showAnswers=false;
  const number=(n)=>String(n).padStart(2,"0");
  for (let p=1;p<=30;p++) $("pages").add(new Option(p+"枚",p,p===10,p===10));

  const allKinds=ReadingItems.typesFor(3);
  let chosen=new Set(allKinds);
  const available=()=>ReadingItems.typesFor(storyMode()?3:Number(settings.elements.namedItem("length").value));
  const mixed=()=>$("kind").value==="mix"&&$("format").value==="standard";
  const activeKinds=()=>{
    const possible=available(), usable=possible.filter(k=>chosen.has(k));
    return usable.length?usable:possible;
  };
  function showKinds(){
    $("mixBox").hidden=!mixed();
    if(!mixed())return;
    const labels=storyMode()?storyTypes:types;
    const boxes=available().map(k=>{
      const label=el("label"), input=el("input");
      input.type="checkbox";input.name="kinds";input.value=k;input.checked=activeKinds().includes(k);
      label.append(input,labels[k]);
      return label;
    });
    $("mixKinds").replaceChildren(...boxes);
    mixNote();
  }
  function mixNote(){
    if(!mixed())return;
    const possible=available(),current=activeKinds();
    const count=Number(settings.elements.namedItem("count").value);
    const note=current.length===1?"今は１種類だけです。もう１つ選ぶと混ざります。":
      count===1?"１枚１問なので、用紙ごとに問いを変えます。":
      count<current.length?"１枚に"+count+"種類。次の用紙には、まだ使っていない問いから入れます。":
      "選んだ"+current.length+"種類をどの用紙にも入れ、順番を変えます。";
    const limit=possible.length===2?"「なにを・どこで・いつ」は３つ以上のまとまりで選べます。":"";
    $("mixHelp").textContent=(possible.every(k=>!chosen.has(k))?"今の文で使える２種類に切り替えました。":"")+note+limit;
    const checks=$("mixKinds").querySelectorAll("input");
    checks.forEach(c=>c.disabled=current.length===1&&c.checked);
  }
  function rememberKinds(){
    const picked=[...$("mixKinds").querySelectorAll("input:checked")].map(c=>c.value);
    for(const k of available())chosen.delete(k);
    for(const k of picked)chosen.add(k);
    mixNote();
  }
  function syncKind(value) {
    const n=Number(settings.elements.namedItem("length").value);
    const supported=[...ReadingItems.typesFor(storyMode()?3:n),"mix"];
    $("kind").replaceChildren(...supported.map(type=>new Option((storyMode()?storyTypes:types)[type],type)));
    $("kind").value=supported.includes(value) ? value : "who";
    showKinds();
  }
  function read() {
    const values=new FormData(settings);
    return {
      length:Number(values.get("length")),kind:values.get("kind"),format:values.get("format"),
      count:Number(values.get("count")),pages:Number(values.get("pages")),kinds:mixed()?activeKinds():undefined,
      script:values.get("script"),level:values.get("depth")==="reverse"?"reverse":"write",
      depth:values.get("depth"),response:values.get("response"),size:Number(values.get("size")),
      sentences:Number(values.get("sentences")),band:values.get("band"),
      mono:values.has("mono"),spaced:values.has("spaced"),keys:values.has("keys")
    };
  }

  function place(parent,value) {
    if(conf.script!=="ruby") {
      parent.append(ReadingItems.text(value,conf.script==="kana"));
      return;
    }
    let cursor=0;
    for(const match of value.matchAll(/\{([^|]+)\|([^}]+)\}/g)) {
      const base=el("ruby","",match[1]);
      base.append(el("rt","",match[2]));
      parent.append(value.slice(cursor,match.index),base);
      cursor=match.index+match[0].length;
    }
    parent.append(value.slice(cursor));
  }
  function phrase(line,terms,index) {
    const sentence=el("div","v");
    if(conf.format==="evidence"&&index!=null)sentence.append(el("span","sentence-index","１２３"[index]));
    terms.forEach((term,i)=>{
      const part=el("span",conf.spaced&&i>0?"phrase space":"phrase");
      place(part,term);
      if(i===terms.length-1) part.append("。");
      else if(ReadingItems.addComma(term,i)) part.append("、");
      sentence.append(part);
    });
    line.append(sentence);
  }

  function sizeFor(items) {
    // 漢字の読みが長い場合と、助詞や読点の後ろの空白分も含めて見積もる。
    function units(terms) {
      let length=1;
      for(const [i,value] of terms.entries()) {
        length+=ReadingItems.text(value,conf.script==="kana").length;
        if(conf.script==="ruby") for(const m of value.matchAll(/\{([^|]+)\|([^}]+)\}/g)) {
          length+=Math.max(0,m[2].length*.51-m[1].length);
        }
        if(ReadingItems.addComma(value,i)) length++;
      }
      return length+(conf.spaced?(terms.length-1)*.5:0);
    }
    const longest=Math.max(...items.flatMap(item=>[...item.lines,item.ask].map(units)))+(conf.format==="evidence"?1.4:0);
    const optionHeight=Math.max(...items.map(item=>units(item.options)));
    const limit=conf.response==="choice" ? 147/optionHeight : 10;
    return Math.min(conf.size,limit,162/longest).toFixed(2)+"mm";
  }
  function answerLine(item,answer) {
    const line=el("div","line");
    if(conf.response==="choice") {
      if(["match","order","evidence"].includes(conf.format)){
        const symbols=el("div","options mark-pair");
        for(const option of item.options){
          symbols.append(el("span","v symbol"+(answer&&option===item.answer?" correct":""),option));
        }
        line.append(symbols);
        return line;
      }
      const options=el("div","options");
      for(const option of item.options) {
        const row=el("div","option-line"+(answer&&option===item.answer?" correct":""));
        const copy=el("div","v");
        place(copy,option);
        row.append(el("span","option-dot"),copy);
        options.append(row);
      }
      line.append(options);
    } else {
      const answerArea=el("div","answer v"+(["match","order","evidence"].includes(conf.format)?" compact":""));
      const inside=el("span","inside");
      if(answer) place(inside,item.answer);
      answerArea.append("（",inside,"）");
      line.append(answerArea);
    }
    return line;
  }
  function makePaper(index,answer) {
    const items=sheets[index], sheet=el("article","paper"+(conf.mono?" mono":""));
    sheet.style.setProperty("--size",sizeFor(items));
    sheet.style.setProperty("--group",Math.min(conf.sentences>1?137:90,230/conf.count)+"mm");
    const head=el("div","head");
    const title=el("div","title-stripe");
    title.append(el("span","v","こくご　よみとり"),el("span","page-no",number(index+1)));
    const digits="０１２３４５";
    const countLabel=conf.sentences===1?"１文・"+digits[conf.length]+"つのまとまり":digits[conf.sentences]+"文";
    title.append(el("span","v paper-label",countLabel));
    const name=el("div","name v");
    if(answer) name.append("こたえ");
    else name.append("なまえ（",el("span","gap"),"）");
    const prompt=el("div","prompt v");
    const choose=conf.response==="choice";
    const directions={
      match:choose?"あっていたら ○、ちがったら ×を かこもう。":"あっていたら ○、ちがったら ×を かこう。",
      order:choose?"なんばんめか、すうじを まるで かこもう。":"なんばんめか、すうじで かこう。",
      evidence:choose?"こたえが わかる {文|ぶん}の ばんごうを かこもう。":"こたえが わかる {文|ぶん}の ばんごうを かこう。"
    };
    place(prompt,directions[conf.format]||(choose?"{文|ぶん}を よんで、こたえの ○に しるしを つけよう。":"{文|ぶん}を よんで、こたえを かきましょう。"));
    head.append(title,name,prompt);
    const groups=el("div","groups");
    items.forEach((item,idx)=>{
      const group=el("section","group");
      item.lines.forEach((words,index)=>{
        const body=el("div","line text");
        if(index===0) body.append(el("span","num","①②③④"[idx]));
        phrase(body,words,index);
        group.append(body);
      });
      const question=el("div","line question");
      if(conf.sentences>1||conf.mono){
        group.append(el("div","question-rule"));
        question.append(el("span","question-label",conf.format==="match"?"くらべる":"とい"));
      }
      phrase(question,item.ask);
      group.append(question,answerLine(item,answer));
      groups.append(group);
    });
    sheet.append(head,groups);
    return sheet;
  }
  function scale() {
    const view=$("preview");
    if (!view.offsetWidth) return;
    const ratio=$("window").clientWidth/view.offsetWidth;
    view.style.transform="scale("+ratio+")";
    $("window").style.height=(view.offsetHeight*ratio)+"px";
  }

  function render() {
    $("preview").replaceChildren(makePaper(page,showAnswers));
    $("position").textContent=(page+1)+" / "+conf.pages;
    $("prev").disabled=page===0;
    $("next").disabled=page>=conf.pages-1;
    $("questions").setAttribute("aria-pressed",String(!showAnswers));
    $("answers").setAttribute("aria-pressed",String(showAnswers));
    const many=conf.sentences>1;
    const first=sheets[page][0].lines;
    const blocks=many?(conf.band==="short"?"2～3":"3～5"):conf.length;
    const labels=many?storyTypes:types;
    const summary=conf.kinds?firstKinds():labels[conf.kind];
    function firstKinds(){return sheets[page].map(it=>labels[it.key]).join("・")}
    const method=conf.format==="standard"?summary+" ｜ "+$("depth").selectedOptions[0].textContent:$("format").selectedOptions[0].textContent;
    $("scenario").textContent=conf.sentences+"文・"+(many?"各":"")+blocks+"つのまとまり ｜ "+method;
    $("example").replaceChildren(...first[0].map(w=>el("span","",ReadingItems.text(w,conf.script==="kana"))));
    $("storyInfo").textContent="①の文のまとまり："+first.map(line=>line.length+"つ").join("・");
    $("evidence").hidden=!(showAnswers&&many);
    $("evidence").textContent=many?"手がかり　"+sheets[page].map((item,i)=>"①②"[i]+" "+evidenceText(item)).join("　　 "):"";
    $("total").textContent="印刷：問題 "+conf.pages+"枚（全"+conf.pages*conf.count+"問）"+(conf.keys?" ＋ 答え一覧 "+Math.ceil(conf.pages/10)+"枚":"");
    scale();
  }
  function update(resetPage) {
    $("printed").replaceChildren();
    conf=read();
    sheets=conf.format!=="standard"?ReadingItems.specials(conf,seed):conf.sentences>1
      ? ReadingItems.createStories(conf,seed)
      : ReadingItems.create(conf,seed).map(sheet=>sheet.map(item=>({...item,lines:[item.words]})));
    if (resetPage) page=0;
    page=Math.min(page,conf.pages-1);
    render();
  }
  function makeKey(start) {
    const page=el("article","paper key"+(conf.mono?" mono":""));
    const heading=el("h2","","読み取りプリント　答え一覧");
    const entries=sheets.slice(start,start+10);
    heading.append(el("span","",number(start+1)+" 〜 "+number(start+entries.length)+" 枚目"));
    const table=el("table");
    const row=table.createTHead().insertRow();
    row.append(el("th","","用紙"));
    for(let i=0;i<conf.count;i++) row.append(el("th","","①②③④"[i]));
    const tbody=table.createTBody();
    entries.forEach((items,i)=>{
      const tr=tbody.insertRow();
      tr.append(el("th","",number(start+i+1)));
      for(const item of items) {
        const answer=ReadingItems.text(item.answer,conf.script==="kana");
        const cell=tr.insertCell();
        cell.textContent=answer;
        if(item.evidence) cell.append(el("small","key-clues",(conf.format==="evidence"?"":"手がかり：")+evidenceText(item)));
        if (answer.length>10) cell.style.fontSize="4.3mm";
      }
    });
    const note=conf.response==="write"&&conf.format==="standard"?"　答えは一例です。意味が同じ言い方も認めます。":"";
    page.append(heading,table,el("p","intro","①は、用紙のいちばん右の問題です。"+note));
    return page;
  }
  function printPages() {
    const fragment=document.createDocumentFragment();
    sheets.forEach((_,i)=>fragment.append(makePaper(i,false)));
    if(conf.keys) for(let i=0;i<sheets.length;i+=10) fragment.append(makeKey(i));
    $("printed").replaceChildren(fragment);
  }

  settings.addEventListener("change",ev=>{
    if(ev.target.name==="format")formatMode();
    if(ev.target.name==="count"){preferredCount=Number(ev.target.value);mixNote();}
    if(ev.target.name==="kind")showKinds();
    if(ev.target.name==="kinds")rememberKinds();
    if(ev.target.name==="sentences") mode();
    if(ev.target.name==="length") syncKind($("kind").value);
    update(["format","length","kind","kinds","count","sentences","band"].includes(ev.target.name));
  });
  settings.addEventListener("reset",()=>setTimeout(()=>{
    chosen=new Set(allKinds);
    preferredCount=4; standardCount="1"; wasSpecial=false;
    formatMode();
    syncKind("who");
    showAnswers=false;
    update(true);
  },0));
  $("shuffle").onclick=()=>{ seed=randomSeed(); update(true); };
  $("questions").onclick=()=>{ showAnswers=false; render(); };
  $("answers").onclick=()=>{ showAnswers=true; render(); };
  $("prev").onclick=()=>{ if(page>0) { page--; render(); } };
  $("next").onclick=()=>{ if(page<conf.pages-1) { page++; render(); } };
  $("print").onclick=()=>{ printPages(); window.print(); };
  window.addEventListener("beforeprint",()=>{ if (!$("printed").childElementCount) printPages(); });
  window.addEventListener("afterprint",()=>{ $("printed").replaceChildren(); scale(); });
  window.addEventListener("worksheet-reading-zoom",scale);
  const observer=new ResizeObserver(scale);
  observer.observe(document.querySelector(".canvas"));
  formatMode();
  update(true);
})();