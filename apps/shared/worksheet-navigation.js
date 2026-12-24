/* The screen shell never creates a problem or serializes a child's worksheet.
 * Move existing controls (not copies); retain their listeners, IDs and form data.
 * Print is always rendered by the original app, not from a scaled screen shot. */
(() => {
  "use strict";
  const $ = (q, root = document) => root.querySelector(q);
  const el = (tag, cls, label) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label != null) node.textContent = label;
    return node;
  };
  const button = (text, label) => {
    const b = el("button", "", text); b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const printerIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/></svg>';
  const rerollIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10a8 8 0 1 0-1.5 7M20 4v6h-6"/></svg>';
  const route = () => document.body.dataset.worksheetScreen;

  function header(home, title, print, reset) {
    const h = el("header", "calc-head calc-only"), left = el("div", "calc-brand"), right = el("div", "calc-actions");
    home.textContent = "‹ 一覧"; home.setAttribute("aria-label","一覧に戻る");
    home.classList.add("home-link");
    title.textContent = title.textContent.trim().replace(/\s*\n\s*/g,"");
    left.append(home,title); h.append(left,right); document.body.prepend(h);
    if (reset) {
      reset.title = reset.textContent; reset.innerHTML = rerollIcon;
      reset.append(document.createTextNode("別の問題にする")); right.append(reset);
    }
    if (print) {
      print.innerHTML = printerIcon; print.append(document.createTextNode("印刷・PDF保存"));
      print.classList.add("worksheet-print-action"); right.append(print);
    }
    return {left,right};
  }

  function jumps(brand, panel, main, side) {
    const go = (caption, target, dest) => {
      const b = button(caption); b.className = "calc-only calc-jump";
      b.onclick = () => target.scrollIntoView({block:"start"}); dest.append(b);
    };
    go("設定へ",panel,brand); go("用紙へ",main,side);
  }
  function setup() {
    if (route() === "links") {
      const head=$(".brand"), title=$("h1",head), home=$(".home-link",head);
      const {right}=header(home,title);right.append($(".mode-tabs",head));
      head.hidden=true;document.body.classList.add("worksheet-links");return;
    }
    if (route() === "reading") { setupReading(); return; }
    const notes = route() === "notebook", panel=$(notes?".panel":".controls"), main=$(".preview-wrap");
    const pages=notes?el("div","notebook-pages"):$("#pages");
    if (notes) {
      const paper=$("#printPage");paper.before(pages);pages.append(paper);
      pages.id="pages";$(".app").classList.add("app-shell");panel.classList.add("controls");
    }
    if (!panel || !main || !pages) return;
    const {left} = header($(".home-link",panel),$("h1",panel),$(notes?"#printButton":"#printBtn"),$("#regenerateBtn"));
    const branding=$(notes?".panel-header":".brand",panel), side=el("div","calc-side");
    const guide=$("a[href$='guide.html']",branding), share=$("#copyLinkBtn");
    if (guide) side.append(guide);
    if (share) {
      if (location.protocol==="file:") { share.disabled=true;share.textContent="共有はWeb版のみ"; }
      side.prepend(share);
    }
    branding.hidden=true;
    const name=$("#studentName")?.closest("label"), date=$("#worksheetDate")?.closest("label"), title=$("#worksheetTitle")?.closest("label");
    const headFields = el("div","worksheet-identity");
    if (name || date) {
      const row=el("div","row-fields"); if (name) row.append(name); if (date) row.append(date);
      if (!date) row.classList.add("worksheet-one-field");
      headFields.append(row);
    }
    if (title) headFields.append(title);
    panel.prepend(side,headFields);
    const oldActions=$(".actions",panel);
    if(oldActions && !oldActions.children.length) oldActions.hidden=true;

    const bar=el("div","calc-bar calc-only"), summary=el("div","calc-summary calc-only");
    const include=$("#includeAnswers"),mode=el("div","calc-mode"), questions=button("問題"),answers=button("答え");
    mode.setAttribute("role","group");mode.setAttribute("aria-label","表示する内容");
    if(include){mode.append(questions,answers);bar.append(mode);}
    else {bar.append(el("strong","worksheet-view-label","プレビュー"));}
    const zoom=button("拡大","プレビューを拡大"),pager=el("div","calc-pager"), prev=button("‹","前の用紙"), next=button("›","次の用紙");
    const pos=el("output");pos.setAttribute("aria-live","polite");pager.append(prev,pos,next);zoom.id="calcZoom";bar.append(zoom,pager);
    if(include) {
      const label=include.closest("label");label.replaceChildren(include,document.createTextNode("答えも印刷する"));summary.append(label);
    }
    const total=el("span");total.id="calcTotal";summary.append(total);
    const status=$("#status"), notice=el("div","calc-notice calc-only");
    if(status)notice.append(status);
    const frame=el("div","calc-frame"),board=el("div","calc-board"),layer=el("div","calc-layer");
    pages.before(frame);frame.append(board);board.append(layer);layer.append(pages);
    main.prepend(bar,summary,notice); jumps(left,panel,main,side);
    document.body.classList.add("calc-ui","worksheet-ui");

    let index=0,key=false,enlarged=false,job=0,current;
    function sync(){
      if(matchMedia("print").matches || window.__worksheetPrinting) return;
      if(include)document.body.dataset.worksheetPrintKeys=String(include.checked);
      const papers=Array.from(pages.children).filter(p=>p.classList.contains("print-page"));
      const isAnswer=p=>p.classList.contains("answer-page") || p.dataset.logicalKind==="answer" || !!p.querySelector(".sheet-kind.answer,.print-kind.answer,[data-kind].answer");
      const questionPapers=papers.filter(p=>!isAnswer(p)),answerPapers=papers.filter(isAnswer);
      const pool=key?answerPapers:questionPapers;
      index=Math.max(0,Math.min(index,pool.length-1));current=pool[index];
      for(const p of papers) {
        if(p.dataset.worksheetVisible !== String(p===current)) p.dataset.worksheetVisible=String(p===current);
      }
      pos.textContent=pool.length?(index+1)+" / "+pool.length:"0 / 0";
      prev.disabled=index<=0;next.disabled=index>=pool.length-1;
      questions.setAttribute("aria-pressed",String(!key));answers.setAttribute("aria-pressed",String(key));
      const printedKeys=include?.checked?answerPapers.length:0;
      total.textContent=include?(include.checked?"問題 "+questionPapers.length+"枚 ＋ 答え "+printedKeys+"枚（計"+(questionPapers.length+printedKeys)+"枚）":"問題 "+questionPapers.length+"枚のみ"):questionPapers.length+"枚";
      measure();
    }
    function measure(){
      if (!current || matchMedia("print").matches) return;
      const w=current.offsetWidth,h=current.offsetHeight,available=frame.clientWidth-6;
      const narrow=matchMedia("(max-width:800px)").matches,availableH=narrow?Math.max(420,innerHeight-230):frame.clientHeight-6;
      if (!w||!h||available<=0||availableH<=0) return;
      const fit=Math.min(1,available/w,availableH/h),z=enlarged?Math.max(fit,Math.min(1,Math.max(available,620)/w)):fit;
      board.style.width=w*z+"px";board.style.height=h*z+"px";layer.style.width=w+"px";layer.style.height=h+"px";
      layer.style.transform="scale("+z+")"; zoom.textContent=enlarged?"全体":"拡大";
      zoom.setAttribute("aria-label",enlarged?"用紙全体を表示":"プレビューを拡大");zoom.setAttribute("aria-pressed",String(enlarged));zoom.disabled=!enlarged && fit>=.999;
    }
    function schedule(){ if(!job)job=requestAnimationFrame(()=>{job=0;sync()}); }
    function select(i,show){
      if(key!==show){
        key=show;window.__worksheetViewAnswers=key;
        if (include && !include.checked) window.__printAdjustmentsRefresh?.();
      }
      index=i;sync();frame.scrollTo(0,0);
    }
    questions.onclick=()=>select(index,false);answers.onclick=()=>select(index,true);
    prev.onclick=()=>select(index-1,key);next.onclick=()=>select(index+1,key);
    zoom.onclick=()=>{enlarged=!enlarged;measure();};
    new MutationObserver(schedule).observe(pages,{childList:true});
    if(window.ResizeObserver)new ResizeObserver(schedule).observe(frame);
    addEventListener("resize",schedule);addEventListener("print-adjustments:applied",schedule);
    addEventListener("beforeprint",()=>{window.__worksheetPrinting=true;
      if(include) document.body.dataset.worksheetPrintKeys=String(include.checked);
      // Fit with the source app's own layout, not a transformed preview board.
      // Reparent real pages for print; do not send a screen copy to the printer.
      frame.before(pages);
      document.body.classList.remove("calc-ui","worksheet-ui");
      document.body.dataset.preparingWorksheet="";
      window.__printAdjustmentsRefresh?.({notify:false,previewZoom:false});
    },true);
    addEventListener("afterprint",()=>{
      layer.append(pages); document.body.classList.add("calc-ui","worksheet-ui");
      delete document.body.dataset.preparingWorksheet;
      window.__worksheetPrinting=false;
      requestAnimationFrame(()=>{if(key&&!include?.checked)window.__printAdjustmentsRefresh?.();schedule();});
    });
    sync();
  }

  function setupReading() {
    const head=$(".top"), left=$(".title",head), side=$("#settings"), main=$(".workspace");
    head.classList.add("calc-head","calc-only");left.classList.add("calc-brand");
    $(".back").classList.add("home-link");$(".actions",head).classList.add("calc-actions");
    $("#print").classList.add("worksheet-print-action");
    side.classList.add("controls");$("body > main").classList.add("app-shell");
    main.classList.add("preview-wrap");$(".tools").classList.add("calc-bar","calc-only");
    $(".v-switch").classList.add("calc-mode");$(".pager").classList.add("calc-pager");
    const top=el("div","calc-side");side.prepend(top);jumps(left,side,main,top);
    const summary=$(".summary"),label=$("input[name=keys]").closest("label");
    // Keep form ownership and use the same Boolean for the existing answer-list print mode.
    const check=$("input",label);check.setAttribute("form","settings");
    check.addEventListener("change",()=>side.dispatchEvent(new Event("change",{bubbles:true})));
    label.replaceChildren(check,document.createTextNode("答え一覧も印刷する"));
    summary.classList.add("calc-summary","calc-only");summary.prepend(label);$(".tools").after(summary);
    const canvas=$(".canvas"),win=$("#window"),z=button("拡大");z.id="calcZoom";$(".v-switch").after(z);
    let large=false;
    function fit(){win.style.width=large?Math.max(canvas.clientWidth,1000)+"px":"100%";
      z.textContent=large?"全体":"拡大";z.setAttribute("aria-pressed",String(large));}
    z.onclick=()=>{large=!large;fit();window.dispatchEvent(new Event("worksheet-reading-zoom"));};
    document.body.classList.add("calc-ui","worksheet-reading");
    fit();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup,{once:true});else setup();
})();
