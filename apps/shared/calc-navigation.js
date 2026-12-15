/* Screen-only controls for the two calculation apps. Print page order, generation,
   persistence and the manual editor remain owned by the original applications. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  // Keep the worksheet data intact. Only the selected view is mounted on screen.
  let current=0, answer=false, printing=false, checkErrors=false, activeSets=[];
  const isPrinting = () => printing || matchMedia("print").matches;
  window.__printAdjustmentsExpectedPageCount = ({logicalPageCount}) => isPrinting() ? logicalPageCount : 1;

  // Render hook used only in the two pilot apps. Returning false delegates to
  // their existing full-page printer; settings, save and generation stay there.
  function project(sets) {
    if (isPrinting() || !sets.length) return false;
    activeSets=sets;
    current=Math.min(Math.max(current,0),sets.length-1);
    if (checkErrors) {
      checkErrors=false;
      const invalid=sets.findIndex(set=>set.some(manualProblemNeedsAttention));
      if (invalid>=0) {
        current=invalid; answer=false;
        if(matchMedia("(max-width: 800px)").matches) $("pages").closest("main").scrollIntoView({block:"start"});
      }
    }
    const suffix=sets.length>1?" "+(current+1):"";
    const page=renderPage((answer?"こたえ":"もんだい")+suffix,answer,sets[current],current);
    // Don't include this answer in the print engine's visibility filter.
    // Printing recreates every sheet with its original untouched classes.
    page.querySelector("[data-kind]").classList.remove("answer");
    page.classList.add("calc-current");
    $("pages").replaceChildren(page);
    if(typeof scheduleHorizontalFormulaFit==="function") scheduleHorizontalFormulaFit();
    return true;
  }
  window.__calcDrawSelected = project;
  function start(){
    const pages = $("pages"), main=pages.closest("main"), panel=document.querySelector(".controls");
    const header = document.createElement("header");
    header.className="calc-head calc-only";
    header.innerHTML='<div class="calc-brand"></div><div class="calc-actions"></div>';
    const brand=header.firstChild, actions=header.lastChild;
    const home=panel.querySelector(".home-link");
    home.textContent="‹ 一覧";
    home.setAttribute("aria-label","一覧に戻る");
    if (document.documentElement.hasAttribute("data-standalone")){
      const edition=document.createElement("span");
      edition.className="home-link";edition.textContent="試作版";
      brand.append(edition);
    } else brand.append(home);
    brand.append(panel.querySelector("h1"));
    const reroll=$("regenerateBtn"), printer=$("printBtn");
    printer.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/></svg>印刷・PDF保存';
    actions.append(reroll,printer);
    document.body.prepend(header);
    const sideTop=document.createElement("div");
    sideTop.className="calc-side";
    const copyLink=$("copyLinkBtn");
    if(location.protocol==="file:"){
      copyLink.disabled=true;
      copyLink.textContent="共有はWeb版のみ";
      copyLink.title="ファイルから開いた試作版では、共有URLは作成できません。";
    }
    sideTop.append(copyLink);
    if ($("savedWorksheetsBtn")) sideTop.append($("savedWorksheetsBtn"));
    panel.prepend(sideTop);
    const fill=$("fillRemainingBtn");
    if(fill) panel.querySelector(".settings-section-problem").append(fill);
    const oldActions=panel.querySelector(".actions");
    if(oldActions) oldActions.hidden=true;
    panel.querySelector(".brand").hidden=true;

    const bar=document.createElement("div");
    bar.className="calc-bar calc-only";
    bar.innerHTML='<div class="calc-mode" role="group" aria-label="表示する内容">'+
      '<button id="questions" type="button" aria-pressed="true">問題</button>'+
      '<button id="answers" type="button" aria-pressed="false">答え</button></div>'+
      '<button id="calcZoom" type="button" aria-pressed="false" title="プレビューの大きさだけを変更">拡大</button>'+
      '<div class="calc-pager"><button id="prev" type="button" aria-label="前の用紙">‹</button>'+
      '<output id="position" aria-live="polite"></output><button id="next" type="button" aria-label="次の用紙">›</button></div>';
    const summary=document.createElement("div");
    summary.className="calc-summary calc-only";
    const inclusion=$("includeAnswers").closest("label");
    inclusion.replaceChildren($("includeAnswers"),document.createTextNode("答えも印刷する"));
    const total=document.createElement("span");
    total.id="calcTotal";
    total.setAttribute("aria-live","polite");
    summary.append(inclusion,total);
    const frame=document.createElement("div"), board=document.createElement("div"), layer=document.createElement("div");
    frame.className="calc-frame";board.className="calc-board";layer.className="calc-layer";
    pages.before(frame);
    frame.append(board);board.append(layer);layer.append(pages);
    const messages=document.createElement("div");
    messages.className="calc-notice calc-only";
    messages.append($("status"));
    if($("legacyShareNotice"))messages.append($("legacyShareNotice"));
    main.prepend(bar,summary,messages);
    const jump=document.createElement("button");
    jump.type="button";jump.className="calc-jump calc-only";jump.textContent="設定へ";
    brand.append(jump);
    const back=document.createElement("button");
    back.type="button";back.className="calc-jump calc-only";back.textContent="用紙へ";
    sideTop.append(back);
    function go(el){el.scrollIntoView({block:"start"});}
    jump.onclick=()=>go(panel); back.onclick=()=>go(main);
    document.body.classList.add("calc-ui");

    let enlarged=false, redrawFrame=0;
    function measure(){
      if(printing||matchMedia("print").matches) return;
      const first=pages.firstElementChild;
      if(!first) return;
      const paperW=first.offsetWidth, paperH=first.offsetHeight;
      const available=frame.clientWidth-6, narrow=matchMedia("(max-width: 800px)").matches;
      const availableH=narrow?Math.max(420,window.innerHeight-230):frame.clientHeight-6;
      if(!paperW||!paperH||available<=0||availableH<=0) return;
      const fit=Math.min(1,available/paperW,availableH/paperH);
      const zoom=enlarged?Math.max(fit,Math.min(1,Math.max(available,620)/paperW)):fit;
      board.style.width=(paperW*zoom)+"px";board.style.height=(paperH*zoom)+"px";
      layer.style.transform="scale("+zoom+")";
      $("calcZoom").textContent=enlarged?"全体":"拡大";
      $("calcZoom").setAttribute("aria-pressed",String(enlarged));
      $("calcZoom").disabled=!enlarged && fit>=0.999;
    }
    function schedule(){
      if(!redrawFrame) redrawFrame=requestAnimationFrame(()=>{redrawFrame=0;measure();});
    }
    function redraw(){
      if(isPrinting()) return;
      const count=activeSets.length;
      if(!count) return;
      $("questions").setAttribute("aria-pressed",String(!answer));
      $("answers").setAttribute("aria-pressed",String(answer));
      $("position").textContent=(current+1)+" / "+count;
      $("prev").disabled=current===0;$("next").disabled=current===count-1;
      const keys=$("includeAnswers").checked;
      total.textContent=keys?"問題 "+count+"枚 ＋ 答え "+count+"枚（計"+count*2+"枚）":"問題 "+count+"枚のみ";
      const manual=$("creationMode")?.value;
      const text=manual==="manual"?"入力を消して作り直す":manual==="hybrid"?"自動の問題を作り直す":"別の問題にする";
      if(reroll.dataset.caption!==text){
        reroll.dataset.caption=text;
        reroll.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10a8 8 0 1 0-1.5 7M20 4v6h-6"/></svg>'+text;
      }
      reroll.title=manual==="manual"?"全用紙の手入力を空に戻す":manual==="hybrid"?"全用紙の手入力を残し、自動生成した部分だけを変更":"全用紙の問題を作り直す";
      schedule();
    }
    function select(i,show){
      if(isPrinting() || (current===i && answer===show))return;
      current=i;answer=show;
      project(activeSets);
      window.__printAdjustmentsRefresh?.();
      redraw();
      frame.scrollTop=0;frame.scrollLeft=0;
    }
    $("questions").onclick=()=>select(current,false);
    $("answers").onclick=()=>select(current,true);
    $("prev").onclick=()=>select(current-1,answer);
    $("next").onclick=()=>select(current+1,answer);
    $("calcZoom").onclick=()=>{enlarged=!enlarged;measure();};
    new MutationObserver(redraw).observe(pages,{childList:true});
    window.addEventListener("print-adjustments:applied",redraw);
    window.addEventListener("resize",schedule);
    if(window.ResizeObserver) new ResizeObserver(schedule).observe(frame);
    reroll.addEventListener("click",e=>{
      if($("creationMode")?.value==="manual" && typeof hasEnteredManualProblems==="function" && hasEnteredManualProblems()
          && !window.confirm("すべての用紙に入力した問題を消します。よろしいですか？")){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    function validateTarget(){
      if(!$("creationMode")||$("creationMode").value==="auto")return;
      checkErrors=true;
      setTimeout(()=>{checkErrors=false;},0);
    }
    window.addEventListener("click",e=>{if(e.target.closest?.("#printBtn"))validateTarget();},true);
    window.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key?.toLowerCase()==="p")validateTarget();},true);
    // beforeprint runs for the toolbar, Ctrl+P, browser menu and printToPDF.
    // Never defer this work to requestAnimationFrame: the dialog captures now.
    window.addEventListener("beforeprint",()=>{
      if(printing)return;
      printing=true;
      const {sheetCount,includeAnswers}=window.__printAdjustmentsGetSettings();
      renderSheetPages(sheetCount,includeAnswers);
      window.__printAdjustmentsRefresh({previewZoom:false,notify:false});
      if(typeof fitHorizontalFormulas==="function"){
        for(const grid of pages.querySelectorAll(".problem-grid"))fitHorizontalFormulas(grid);
      }
    },true);
    window.addEventListener("afterprint",()=>{
      printing=false;
      const restore=()=>{
        if(printing)return;
        if(matchMedia("print").matches){requestAnimationFrame(restore);return;}
        project(activeSets);
        window.__printAdjustmentsRefresh();
        redraw();
      };
      restore();
    });
    redraw();
  }
  if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();