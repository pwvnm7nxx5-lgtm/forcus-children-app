/* 読み取りプリント：意味のまとまりから、本文・問い・答えを一緒に生成する。
 * {漢字|よみ} 以外は、すべてひらがな。文の長さは、文法上の文節数ではない。 */
const ReadingItems = (() => {
  "use strict";

  const names = "ゆい まな そうた だいき たくみ みさき さく りこ はる ひなた かえで のぞみ みき かい りん こうた あきら しおり なな ひかる ゆうた はな れん えみ つばさ こころ さな ひろと めい りく あおい はると たけし もえ なつき さき ゆう みお まこと けん".split(" ").map(n => n + "さん");
  const actions = [
    "{歩|ある}いています", "{走|はし}っています", "{歌|うた}っています", "わらっています",
    "おどっています", "すわっています", "ねています", "{立|た}っています",
    "およいでいます", "あそんでいます", "はねています", "ないています",
    "{休|やす}んでいます", "うなずいています", "{話|はな}しています", "ねころんでいます",
    "{食|た}べています", "{読|よ}んでいます", "{書|か}いています", "{飲|の}んでいます",
    "ならんでいます", "かくれています", "ふりむいています", "しゃがんでいます"
  ];
  const times = {
    home: ["{朝|あさ}", "お{昼|ひる}", "{夕方|ゆうがた}", "{夜|よる}"],
    day: ["{朝|あさ}", "お{昼|ひる}", "{夕方|ゆうがた}"],
    school: ["{朝|あさ}", "{休|やす}み{時間|じかん}", "{放課後|ほうかご}"]
  };

  // 場所、時間帯、目的語と動作は行ごとに対応させる。
  const scenes = [
    ["day", "{公園|こうえん}", "あそんでいます", [
      ["{花|はな} ちょう {鳥|とり} あり", "{見|み}ています"],
      ["どんぐり はっぱ まつぼっくり", "ひろっています"],
      ["{木|き} {花|はな} {空|そら}", "かいています"]
    ]],
    ["school", "{教室|きょうしつ}", "わらっています", [
      ["しんぶん {絵本|えほん} {手紙|てがみ}", "{読|よ}んでいます"],
      ["{名前|なまえ} {手紙|てがみ} にっき", "{書|か}いています"],
      ["つくえ いす まど", "ふいています"],
      ["つる ふね かぶと", "{折|お}っています"]
    ]],
    ["school", "{校庭|こうてい}", "{走|はし}っています", [
      ["{石|いし} はっぱ", "ひろっています"],
      ["{空|そら} {雲|くも} {鳥|とり}", "{見|み}ています"],
      ["{花|はな} {木|き}", "かいています"]
    ]],
    ["home", "おうち", "{休|やす}んでいます", [
      ["ごはん りんご みかん いちご", "{食|た}べています"],
      ["おちゃ {水|みず} {牛乳|ぎゅうにゅう}", "{飲|の}んでいます"],
      ["{絵本|えほん} しんぶん まんが", "{読|よ}んでいます"],
      ["くつした ずぼん てぬぐい", "たたんでいます"]
    ]],
    ["home", "{台所|だいどころ}", "{歌|うた}っています", [
      ["おさら ちゃわん {手|て} りんご", "あらっています"],
      ["りんご にんじん きゅうり", "{切|き}っています"],
      ["おにぎり みそしる たまごやき", "{作|つく}っています"],
      ["おさら ちゃわん おはし", "ならべています"]
    ]],
    ["day", "にわ", "あそんでいます", [
      ["{花|はな} {木|き} やさい", "うえています"],
      ["{草|くさ} だいこん にんじん", "ぬいています"],
      ["{花|はな} ちょう てんとうむし", "さがしています"],
      ["きゅうり なす いちご", "とっています"]
    ]],
    ["day", "おみせ", "ならんでいます", [
      ["りんご やさい おかし おにぎり", "{買|か}っています"],
      ["ぼうし くつ かばん えんぴつ", "えらんでいます"],
      ["くつした ぼうし おもちゃ", "さがしています"]
    ]],
    ["day", "{図書館|としょかん}", "{読書|どくしょ}しています", [
      ["まんが {絵本|えほん} ずかん", "{読|よ}んでいます"],
      ["まんが {絵本|えほん} ずかん", "さがしています"],
      ["まんが {絵本|えほん} ずかん", "かりています"]
    ]],
    ["home", "へや", "おどっています", [
      ["つみき {本|ほん} ぬいぐるみ", "かたづけています"],
      ["くるま ねこ うさぎ", "かいています"],
      ["おはなし {歌|うた}", "きいています"],
      ["うわぎ くつした ぼうし", "えらんでいます"]
    ]],
    ["day", "{海|うみ}", "およいでいます", [
      ["{貝|かい}がら {石|いし}", "ひろっています"],
      ["{魚|さかな} かに {貝|かい}", "さがしています"],
      ["ふね {鳥|とり} なみ", "{見|み}ています"]
    ]],
    ["day", "{動物園|どうぶつえん}", "{歩|ある}いています", [
      ["ぞう きりん さる くま とら", "{見|み}ています"],
      ["ぞう きりん さる くま", "かいています"]
    ]],
    ["school", "{体育館|たいいくかん}", "おどっています", [
      ["いす つくえ", "はこんでいます"],
      ["ゆか まど いす", "ふいています"]
    ]]
  ].map(([period,where,act,rows])=>({when:times[period],where,act,rows:rows.map(([o,v])=>({objects:o.split(" "),verb:v}))}));

  const form = {
    who:   {ask:"だれが",   end:"だれ",   post:"は", rel:"が"},
    what:  {ask:"なにを",   end:"なん",   post:"を", rel:"を"},
    where: {ask:"どこで",   end:"どこ",   post:"で", rel:"で"},
    when:  {ask:"いつ",     end:"いつ",   post:"",  rel:""},
    with:  {post:"",rel:""},
    verb:  {ask:"なにをしていますか", end:"なに",post:"",rel:""}
  };
  const typesFor = n => n===2 ? ["who","verb"] : ["who","what","where","when","verb"];
  const structure = (n,key) => {
    if (n===2) return ["who","verb"];
    if (key==="verb") {
      if (n===3) return ["who","where","verb"];
      if (n===4) return ["when","who","where","verb"];
      return ["when","who","where","with","verb"];
    }
    if (n===3) return key==="when" ? ["when","who","verb"] : ["who", key==="who" ? "what" : key, "verb"];
    if (n===4 && key!=="when") return ["who","where","what","verb"];
    if (n===4) return ["when","who","what","verb"];
    return ["when","who","where","what","verb"];
  };

  function text(value, kana=false) {
    return value.replace(/\{([^|]+)\|([^}]+)\}/g, kana ? "$2" : "$1");
  }
  function build(parts, key, level) {
    // 「歩いています」→「歩いているのは」など、活用は現在進行形で統一。
    const words=parts.map(([id,value])=>value + form[id].post);
    const ask=parts.map(([id,value])=>{
      if (id===key) return form[id].ask;
      if (id==="verb") return value+"か";
      return value+form[id].post;
    });
    if(key==="when" && level!=="reverse") [ask[0],ask[1]]=[ask[1],ask[0]];
    if (level==="reverse" && key!=="verb") {
      const clause=parts.filter(([id])=>id!==key).map(([id,value])=>
        id==="verb" ? value.replace(/います$/, "いるのは") : value+form[id].rel
      );
      ask.splice(0,ask.length,...clause,form[key].end+"ですか");
    } else if (level==="reverse" && key==="verb") {
      ask.splice(-1,1,"どんなことを","していますか");
    }
    return {words,ask,answer:parts.find(([id])=>id===key)[1],key};
  }

  function addComma(term,i) {
    if(term.startsWith("「"))return false;
    return term.endsWith("は") || term==="だれが" ||
      (i===0 && (term==="いつ" || Object.values(times).some(list=>list.includes(term))));
  }

  // 選択肢は、本文の他の語、上位概念とその具体例などが同時に該当しないようにする。
  // 同じことを表せる動作を二択にしない。「読書する」と「読む」も同じ組。
  // 場面に合う比較対象を先に限定し、左と右を入れ替えても同義にならない組とする。
  const verbPairs=[
    ["{歩|ある}いています","{走|はし}っています"],
    ["{歌|うた}っています","おどっています"],
    ["わらっています","ないています"],
    ["すわっています","{立|た}っています"],
    ["ねています","{起|お}きています"],
    ["およいでいます","{走|はし}っています"],
    ["あそんでいます","{勉強|べんきょう}しています"],
    ["はねています","しゃがんでいます"],
    ["{休|やす}んでいます","{走|はし}っています"],
    ["うなずいています","{首|くび}を{横|よこ}にふっています"],
    ["{話|はな}しています","{聞|き}いています"],
    ["ねころんでいます","{立|た}っています"],
    ["{食|た}べています","{飲|の}んでいます"],
    ["{読|よ}んでいます","{書|か}いています"],
    ["ならんでいます","{走|はし}っています"],
    ["かくれています","さがしています"],
    ["ふりむいています","おじぎをしています"],
    ["{読書|どくしょ}しています","{字|じ}を{書|か}いています"]
  ];
  const namesApart=list=>list.filter((s,i)=>!list.slice(0,i).some(t=>s[0]===t[0]));
  function anotherOption(key,answer,sentence,pick,objects) {
    // 「本・絵本」「食べ物・りんご」等を避け、同じ場面で同じ動作の対象になる物を使う。
    if(key==="what")return pick(objects.filter(v=>text(v,true)!==text(answer,true)));
    if(key==="verb"){
      const choices=verbPairs.filter(pair=>pair.includes(answer)).flat().filter(s=>s!==answer);
      if(!choices.length)throw new Error("動作の選択肢がありません。");
      return pick(choices);
    }
    const alternates={
      who:names.filter(n=>n[0]!==answer[0]),when:[...new Set(Object.values(times).flat())],where:scenes.map(s=>s.where)
    };
    const overlap=[
      ["へや","おうち","台所","にわ"],["夜","夕方"],["朝","休み時間"],["休み時間","お昼"],["放課後","夕方"]
    ].filter(g=>g.includes(text(answer)));
    return pick(alternates[key].filter(v=>!text(sentence,true).includes(text(v,true))&&!overlap.some(g=>g.includes(text(v)))));
  }

  // 用紙の中で必ず反対側を正解にすると、１問解くだけで次が読めてしまう。
  // 独立した乱数で10問単位に均し、増刷しても前の並びは変えない。
  const salts={who:0x175ffe41,what:0x31ac9831,where:0x6228195d,when:0x17e96236,verb:0x797a6198,mix:0x2b6426f0,
    voice:0x6899d1aa,match:0x036ca38f,order:0x5780a671,evidence:0x212df640};
  function variant(seed,kind,n){
    return ((seed^salts[kind]^Math.imul(n,0x48178a51))>>>0);
  }
  function balanced(seed,choices=2){
    let state=(seed^0x7f4a7c15)>>>0, remaining=[],history=[];
    const size=choices===2?10:9;
    return ()=>{
      if(!remaining.length){
        const block=Array.from({length:size},(_,i)=>i%choices);
        for(let pass=0;pass<60;pass++){
          for(let i=size-1;i>0;i--){
            state=(Math.imul(1664525,state)+1013904223)>>>0;
            const j=Math.floor(state/4294967296*(i+1));
            [block[i],block[j]]=[block[j],block[i]];
          }
          const sample=[...history,...block.slice().reverse()];
          const noLongRuns=!sample.some((v,i)=>i>=3&&[1,2,3].every(k=>sample[i-k]===v));
          const notAllOpposites=choices!==2||block.some((v,i)=>i%2&&v===block[i-1]);
          if(noLongRuns&&notAllOpposites)break;
        }
        remaining=block;
      }
      const item=remaining.pop();
      history.push(item); if(history.length>3)history.shift();
      return item;
    };
  }

  // 注：各プリントの本文の重複を防ぎ、同じページでは名前・解答・動作も分ける。
  // 先に１枚ごとの問いの種類を割り振る。枚数や表示方法で並びを変えない。
  function planFor(allowed,requested,count,shuffled){
    const kinds=requested==null?allowed:allowed.filter(k=>requested.includes(k));
    if(!kinds.length)throw new Error("使える問いを１つ以上選んでください。");
    const seen=new Map(kinds.map(k=>[k,0]));
    let last="",before="";
    return ()=>{
      let plan=[];
      while(plan.length<count){
        // 全種類を使うまでは重ねない。次の一巡も、同じ種類が続かないようにする。
        const round=shuffled(kinds).sort((a,b)=>seen.get(a)-seen.get(b));
        const n=Math.min(round.length,count-plan.length);
        const use=shuffled(round.slice(0,n));
        if(plan.length&&use[0]===plan.at(-1)&&round.length>1){
          if(n>1)[use[0],use[1]]=[use[1],use[0]];
          else use[0]=round[1];
        }
        for(const k of use){plan.push(k);seen.set(k,seen.get(k)+1);}
      }
      if(count>kinds.length&&kinds.length>1)plan=shuffled(plan);
      if(count>1&&kinds.length>1&&plan.join()===last&&last===before){
        const other=plan.findIndex(k=>k!==plan[0]);
        [plan[0],plan[other]]=[plan[other],plan[0]];
      }
      before=last;last=plan.join();
      return plan;
    };
  }

  function create({length,kind,count,pages,level,kinds},seed) {
    let state=seed>>>0;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const pick=(array)=>array[Math.floor(random()*array.length)];
    const shuffled=(array)=>{
      const out=array.slice();
      for (let i=out.length-1;i>0;i--) {
        const j=Math.floor(random()*(i+1));
        [out[i],out[j]]=[out[j],out[i]];
      }
      return out;
    };
    const all=new Set(), results=[],side=balanced(variant(seed,kind,length+10));
    const spread=kind==="mix"?planFor(typesFor(length),kinds,count,shuffled):null;
    let rotation=[];
    for (let p=0;p<pages;p++) {
      const page=[];
      const positions=Array.from({length:count},()=>side());
      const plan=spread?.();
      for(let i=0;i<count;i++) {
        const key=plan?plan[i]:kind;
        const ids=structure(length,key);
        let item;
        for(let attempt=0;attempt<500;attempt++) {
          if (!rotation.length) rotation=shuffled(names);
          let name=rotation[rotation.length-1];
          if (attempt>20 || page.some(prev=>prev.person===name)) name=pick(names);
          const scene=pick(scenes), entry=pick(scene.rows);
          const dictionary={who:name,when:pick(scene.when),where:scene.where,what:pick(entry.objects),
            with:pick(["{友|とも}だちと","みんなで"]),
            verb:length===2 ? pick(actions) : ids.includes("what") ? entry.verb : scene.act};
          const candidate=build(ids.map(id=>[id,dictionary[id]]),key,level);
          const sentence=text(candidate.words.join(""),true);
          if (all.has(sentence) || page.some(prev=>prev.person===name || prev.answer===candidate.answer ||
              text(prev.words.at(-1),true)===text(dictionary.verb,true))) continue;
          if (name===rotation.at(-1)) rotation.pop();
          all.add(sentence);
          const options=[candidate.answer,anotherOption(key,candidate.answer,sentence,pick,entry.objects)];
          if (positions[i]===1) options.reverse();
          item={...candidate,person:name,options};
          break;
        }
        if (!item) throw new Error("問題を組み合わせられませんでした。");
        page.push(item);
      }
      results.push(page);
    }
    return results;
  }

  // 2文・3文：手がかりになる事実を一つ選び、最後の文と結び付ける。
  // 同じ色・人・組が本文に1回ずつ対応するよう、二つの候補を分けて作る。
  const colors=["{赤|あか}","{青|あお}","{白|しろ}","{黄|き}"];
  const things=["かさ","かばん","ぼうし","てぶくろ","くつした","うわぎ","さいふ","ふくろ","{水|すい}とう"];
  // 「なに」：場所・品物・取得する動作・その後の扱いを、同じ出来事の組に固定する。
  // とくに「ひろったどんぐり」から無関係な動作へ飛ばさない。
  const episodes=[
    ["{公園|こうえん}","どんぐり まつぼっくり はっぱ","ひろいました","ふくろに","{入|い}れました"],
    ["{海|うみ}","{貝|かい}がら {石|いし}","ひろいました","はこに","{入|い}れました"],
    ["{本屋|ほんや}","{絵本|えほん} まんが ずかん","{買|か}いました","おうちで","{読|よ}みました"],
    ["{図書館|としょかん}","{絵本|えほん} ずかん しゃしんしゅう","かりました","おうちで","{読|よ}みました"],
    ["おみせ","りんご みかん いちご もも","{買|か}いました","おやつに","{食|た}べました"],
    ["おみせ","ぼうし くつ てぶくろ","えらびました","かぞくに","{見|み}せました"],
    ["にわ","すみれ たんぽぽ しろつめくさ","つみました","かびんに","さしました"],
    ["はたけ","きゅうり なす だいこん にんじん","とりました","{水|みず}で","あらいました"],
    ["{台所|だいどころ}","おにぎり たまごやき","{作|つく}りました","おべんとうばこに","{入|い}れました"],
    ["{花屋|はなや}","ばら ひまわり すみれ","{買|か}いました","かびんに","さしました"],
    ["{教室|きょうしつ}","つる ふね かぶと","{折|お}りました","つくえに","かざりました"],
    ["おみせ","おちゃ {水|みず} {牛乳|ぎゅうにゅう}","{買|か}いました","おうちで","{飲|の}みました"],
    ["{公園|こうえん}","{花|はな} {鳥|とり} ちょう","{見|み}つけました","えにっきに","かきました"],
    ["おみせ","おりがみ けしごむ えんぴつ","{買|か}いました","かばんに","{入|い}れました"]
  ];
  const meetAt=["{公園|こうえん}","{図書館|としょかん}","{校門|こうもん}","{校庭|こうてい}","{駅|えき}","{教室|きょうしつ}","げんかん","{体育館|たいいくかん}","{図書室|としょしつ}"];
  const competitions=[
    ["{校庭|こうてい}","{走|はし}っています","おうえんしています"],
    ["{体育館|たいいくかん}","おどっています","おどりを{見|み}ています"],
    ["{音楽室|おんがくしつ}","{歌|うた}っています","{歌|うた}をきいています"],
    ["{体育館|たいいくかん}","{立|た}っています","すわっています"],
    ["{校庭|こうてい}","{練習|れんしゅう}しています","{休|やす}んでいます"],
    ["{校庭|こうてい}","{走|はし}っています","{歩|ある}いています"]
  ];
  const classActions=[
    ["{校庭|こうてい}","{走|はし}ります"],["{体育館|たいいくかん}","おどります"],
    ["{音楽室|おんがくしつ}","{歌|うた}います"],["{校庭|こうてい}","あそびます"],
    ["{体育館|たいいくかん}","{練習|れんしゅう}します"],["{教室|きょうしつ}","{勉強|べんきょう}します"],
    ["{校庭|こうてい}","{練習|れんしゅう}します"]
  ];

  // 問われる物を早く出す流れ、最後に示す流れは別々に書き、出来事そのものは逆にしない。
  const contents=[
    ["ふくろ","あめ おせんべい おまんじゅう","{入|はい}っています"],
    ["はこ","つみき おはじき にんぎょう","{入|はい}っています"],
    ["かご","みかん りんご もも","{入|はい}っています"],
    ["かばん","{絵本|えほん} ずかん えんぴつ","{入|はい}っています"],
    ["さら","たまごやき おにぎり りんご","のっています"],
    ["ふでばこ","けしごむ えんぴつ ものさし","{入|はい}っています"]
  ];
  const endingOf=(how,follow)=>{
    if(how==="ふくろに")return ["ふくろの","くちを","しばりました"];
    if(how==="はこに"||how==="おべんとうばこに")return ["さいごに、","ふたを","しめました"];
    if(how==="かばんに")return ["そのあと、","おうちへ","{帰|かえ}りました"];
    if(how==="かびんに")return ["かびんを","まどのそばに","{置|お}きました"];
    if(how==="つくえに")return ["{友|とも}だちが","そばに","{来|き}ました"];
    if(how==="えにっきに")return ["みんなに","えにっきを","{見|み}せました"];
    if(how==="かぞくに")return ["みんなが","えがおに","なりました"];
    if(how==="{水|みず}で")return ["それから、","かごに","{入|い}れました"];
    if(follow==="{食|た}べました"||follow==="{飲|の}みました")return ["とても","いい","あじでした"];
    return ["つぎの","{日|ひ}も","{読|よ}みました"];
  };
  function makeStory(key,conf,pick,shuffled,source) {
    const people=namesApart(shuffled(names)).slice(0,3), both=[0,1], long=conf.band==="long",n=conf.sentences;
    const hue=shuffled(colors).slice(0,2);
    const teams=hue.map(c=>c+"{組|ぐみ}");
    // 手がかりの位置を先に決めて、それに合う語り方を選ぶ。
    const role=pick([0,1,2].filter(i=>i<n&&i!==source));
    const target=source-(source>role?1:0);
    const connected=conf.depth==="link";
    let clues, last, direct, link, answers, theme;
    const name=people[target],team=teams[target],lead=people[2];
    if (key==="who") {
      const thing=pick(things), adjective=hue.map(h=>h==="{黄|き}"?"{黄色|きいろ}い":h+"い");
      theme=thing;
      const spot=pick(["げんかん","ろうか","{教室|きょうしつ}","{体育館|たいいくかん}","{校庭|こうてい}"]);
      if(n===2){
        // 見つけた人と持ち主を区別する。どちらの名前も本文に出し、名前の出現位置も固定しない。
        const [owner,finder]=people;
        const colored=adjective[0]+thing;
        const found=[finder+"が",...(long?[spot+"で",adjective[0],thing+"を"]:[colored+"を"]),"{見|み}つけました"];
        const owns=[adjective[0],thing+"は",...(long?[owner+"の","ものです"]:[owner+"のです"])];
        const lines=source===0?[owns,found]:[found,owns];
        const direct=[adjective[0],thing+"は","だれの","ものですか"];
        const link=[finder+"が","{見|み}つけたのは","だれの",thing+"ですか"];
        return {lines,ask:connected?link:direct,answer:owner,rival:finder,
          evidence:connected?[1,2]:[source+1],key,theme:key+":"+thing};
      }
      clues=both.map(i=>[adjective[i],thing+"は",...(long?[people[i]+"の","ものです"]:[people[i]+"のです"])]);
      last=[adjective[target],thing+"が",...(long?[spot+"に","あります"]:["のこっています"])];
      direct=[adjective[target],thing+"は","だれの", "ものですか"];
      link=[...(long?[spot+"に","あるのは"]:["のこっているのは"]),"だれの",thing+"ですか"];
      answers=people.slice(0,2);
    } else if (key==="what") {
      if(source===n-1||(n===3&&pick([false,false,true]))) {
        const [container,objects,inside]=pick(contents);
        const [answer,rival]=shuffled(objects.split(" "));
        const adjective=hue.map(h=>h==="{黄|き}"?"{黄色|きいろ}い":h+"い");
        const holder=long?[lead+"は",adjective[0],container+"を","{持|も}っています"]:[lead+"の",container+"は",hue[0]==="{黄|き}"?"{黄色|きいろ}です":hue[0]+"です"];
        // 持ち主の手がかりは色。もう一つの容器は別の色・別の品物にする。
        const disclose=(i,subject)=>[...(long?[adjective[i],container+"には"]:[adjective[i]+container+"には"]),subject+"が",inside];
        const focus=disclose(0,answer),foil=disclose(1,rival);
        const lines=Array.from({length:n},(_,i)=>i===source?focus:i===role?holder:foil);
        direct=[adjective[0],container+"には","なにが",inside+"か"];
        link=[lead+"の",container+"には","なにが",inside+"か"];
        return {lines,ask:connected?link:direct,answer,rival,evidence:connected?[source+1,role+1].sort():[source+1],key,theme:key+":"+container};
      }
      const [place,objects,obtain,how,follow]=pick(episodes);
      const [object,rival]=shuffled(objects.split(" "));
      theme=obtain+follow;
      const start=[name+"は",...(long?["きょう"]:[]),place+"へ","{行|い}きました"];
      const action=source===0?[name+"は",...(long?[place+"で"]:[]),object+"を",obtain]:
        [...(long?[name+"は"]:[]),"そこで",object+"を",obtain];
      const next=[...(long?["そのあと、"]:[]),"それを",how,follow];
      direct=[...(source===0?[name+"は"]:[]),"なにを",obtain+"か"];
      // 「読みました」→「読んだのは」は、活用ごとに明示する。
      const done={"{入|い}れました":"{入|い}れた","{読|よ}みました":"{読|よ}んだ","{食|た}べました":"{食|た}べた",
        "{見|み}せました":"{見|み}せた","さしました":"さした","あらいました":"あらった",
        "かざりました":"かざった","{飲|の}みました":"{飲|の}んだ","かきました":"かいた"};
      link=[how,done[follow]+"のは","なんですか"];
      const lines=n===2?[action,next]:source===0?[action,next,endingOf(how,follow)]:[start,action,next];
      return {lines,ask:connected?link:direct,answer:object,rival,
        evidence:connected?[source+1,source+2]:[source+1],key,theme:key+":"+theme};
    } else if (key==="where") {
      const [place]=shuffled(meetAt);
      const rival=pick(["{教室|きょうしつ}","{駅|えき}","{公園|こうえん}","{図書館|としょかん}","{体育館|たいいくかん}"].filter(o=>o!==place&&!(o==="{図書館|としょかん}"&&place==="{図書室|としょしつ}")));
      const start=[lead+"は",...(long?["ほうかごに"]:[]),rival+"を","{出|で}ました"];
      if(source===n-1){
        const going=[lead+"は",...(long?["きょう"]:[]),"まちあわせに","{行|い}きました"];
        const tell=[...(long&&n===3?["ふたりの"]:[]),"まちあわせの","{場所|ばしょ}は",place+"です"];
        const plan=[lead+"と",name+"は",...(long?["ほうかごに"]:[]),"まちあわせをします"];
        const arrived=[lead+"が",...(long?["すこし"]:[]),"さきに","つきました"];
        const lines=n===2?[going,tell]:[plan,arrived,tell];
        direct=["まちあわせの","{場所|ばしょ}は","どこですか"];
        link=[lead+"が",...(n===2?["{行|い}ったのは"]:["さきに","ついたのは"]),"どこですか"];
        return {lines,ask:connected?link:direct,answer:place,rival,
          evidence:connected?[n-1,n]:[n],key,theme:key+":"+place};
      }
      const waiting=[name+"は",place+"で",...(long?[lead+"を"]:[]),"まっています"];
      const next=[...(long?["やがて、"]:[]),"そこへ",lead+"が","{来|き}ました"];
      const onward=["ふたりは",...(long?["いっしょに"]:[]),rival+"へ","{行|い}きました"];
      const lines=n===2?[waiting,next]:source===0?[waiting,next,onward]:[start,waiting,next];
      direct=[name+"は","どこで","まっていますか"];
      link=[lead+"は","どこへ","{来|き}ましたか"];
      return {lines,ask:connected?link:direct,answer:place,rival,
        evidence:connected?[source+1,source+2]:[source+1],key,theme:key+":"+place};
    } else if (key==="when") {
      const [place,act]=pick(classActions);
      theme=act;
      answers=shuffled(["{午前|ごぜん}","{午後|ごご}"]);
      clues=both.map(i=>[teams[i]+"は",answers[i]+"に",...(long?[place+"で"]:[]),act]);
      last=long?[lead+"の","{組|くみ}は",team+"です"]:[lead+"は",team+"です"];
      direct=[team+"は","いつ",act+"か"];
      link=[lead+"の","{組|くみ}は","いつ",act+"か"];
    } else {
      const [place,a,b]=pick(competitions);
      answers=shuffled([a,b]);
      clues=both.map(i=>[teams[i]+"は",...(long?[place+"で"]:[]),answers[i]]);
      last=long?[lead+"の","{組|くみ}は",team+"です"]:[lead+"は",team+"です"];
      direct=[team+"は","なにを","していますか"];
      link=[lead+"の","{組|くみ}は","なにを","していますか"];
    }
    const facts=clues.slice(0,n-1);
    const lines=facts.slice();
    lines.splice(role,0,last);
    const evidence=connected?[source+1,role+1].sort():[source+1];
    return {lines,ask:connected?link:direct,answer:answers[target],rival:answers[1-target],evidence,key,
      theme:key+":"+(theme||answers[target])};
  }
  function createStories(conf,seed) {
    const {count,pages,kind}=conf;
    let state=seed>>>0;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const pick=xs=>xs[Math.floor(random()*xs.length)];
    const shuffled=xs=>{
      const copy=xs.slice();
      for (let i=copy.length-1;i>0;i--) {
        const j=Math.floor(random()*(i+1));
        [copy[i],copy[j]]=[copy[j],copy[i]];
      }
      return copy;
    };
    const salt=variant(seed,kind,conf.sentences);
    const plans=[], seen=new Set(),side=balanced(salt),position=balanced(salt^0x38bc6127,conf.sentences);
    const spread=kind==="mix"?planFor(typesFor(3),conf.kinds,count,shuffled):null;
    for(let page=0;page<pages;page++) {
      const items=[],plan=spread?.();
      for(let i=0;i<count;i++) {
        const key=plan?plan[i]:kind;
        const source=position();
        for(let attempt=0;attempt<500;attempt++){
          const story=makeStory(key,conf,pick,shuffled,source);
          const signature=story.lines.map(line=>text(line.join(""),true)).join("。");
          if(seen.has(signature)||items.some(s=>(key!=="when"&&s.answer===story.answer)||s.theme===story.theme)) continue;
          seen.add(signature);
          story.options=side()?[story.rival,story.answer]:[story.answer,story.rival];
          items.push(story);
          break;
        }
        if(items.length!==i+1) throw new Error("お話を組み合わせられませんでした。");
      }
      plans.push(items);
    }
    return plans;
  }
  // 会話、内容の照合、手順、根拠。本文と問いの共通の情報からだけ解答を作る。
  // 会話は「短いせりふ / 長いせりふの前半 / 後半」の組。3人とも異なる発言にする。
  const conversations=[
    ["あそぼう/いっしょに/あそぼう","いいよ/もちろん/いいよ","まぜて/わたしも/まぜて"],
    ["おはよう/みんな/おはよう","はやいね/きょうは/はやいね","いこう/そろそろ/いこう"],
    ["おめでとう/たんじょうび/おめでとう","ありがとう/みんな/ありがとう","うたおう/いっしょに/うたおう"],
    ["かして/えんぴつを/かして","どうぞ/これを/どうぞ","もういっぽんあるよ/もういっぽん/あるよ"],
    ["みて/そらを/みて","にじだ/おおきな/にじだ","きれいだね/とても/きれいだね"],
    ["あめだ/つよい/あめだ","ぬれちゃう/ふくが/ぬれちゃう","いそごう/おうちまで/いそごう"],
    ["ついたよ/こうえんに/ついたよ","ひろいね/ここは/ひろいね","はしろう/むこうまで/はしろう"],
    ["おしろをつくろう/おしろを/つくろう","ほるね/あなを/ほるね","はこぶよ/すなを/はこぶよ"],
    ["できたよ/ごはんが/できたよ","いいにおい/すごく/いいにおい","たべよう/みんなで/たべよう"],
    ["さむいね/きょうは/さむいね","ゆきだ/そとは/ゆきだ","でよう/そとに/でよう"],
    ["かにがいた/かにを/みつけた","ちいさいね/とても/ちいさいね","にげたよ/いわのかげに/にげたよ"],
    ["どうしたの？/なにか/あったの？","なくしたの/かぎを/なくしたの","さがそう/いっしょに/さがそう"],
    ["のどがかわいた/のどが/かわいたよ","おちゃをのもう/おちゃを/のもう","やすもう/ここで/やすもう"],
    ["おおきなきだ/このきは/おおきいね","たかいね/すごく/たかいね","とりがいるよ/えだに/とりがいるよ"],
    ["やった/やった/できたよ","すごいね/ほんとうに/すごいね","おしえて/やりかたを/おしえて"],
    ["ばいばい/みんな/ばいばい","またね/あした/またね","きをつけて/かえりみちに/きをつけて"],
    ["いいくつだね/そのくつ/いいな","かったよ/きのう/かったよ","にあうよ/よく/にあうよ"],
    ["さくかな？/あした/さくかな？","たのしみだね/はなが/たのしみだね","みずをあげよう/みずを/あげよう"],
    ["たこがとんだ/たこが/とんだよ","あがったね/たかく/あがったね","ひっぱって/いとを/ひっぱって"],
    ["いらっしゃい/おみせに/ようこそ","りんごください/りんごを/ください","みかんもかおう/みかんも/かおう"],
    ["だいじょうぶ？/けがは/だいじょうぶ？","いたいよ/ひざが/いたいよ","よぼう/せんせいを/よぼう"],
    ["おいしいね/このぱんは/おいしいね","やわらかいね/ふわふわで/やわらかいね","ほしいな/もうひとつ/ほしいな"],
    ["いいてんき/きょうは/いいてんき","さんぽしよう/みんなで/さんぽしよう","いきたい/かわに/いきたい"],
    ["よんで/えほんを/よんで","まってね/ちょっと/まってね","すわろう/ここに/すわろう"]
  ].map(row=>row.map(quote=>quote.split("/")));

  // それぞれ「入手→色や数の確認→同じものの扱い」。異なる主張は値のみ変更する。
  const factScenarios=[
    ["おみせ","かさ かばん ぼうし うわぎ くつ てぶくろ","{買|か}いました","かぞくに","{見|み}せました","{色|いろ}",["{赤|あか}","{青|あお}","{白|しろ}","{黄色|きいろ}","みどり","むらさき"]],
    ["{教室|きょうしつ}","おりがみ {紙|かみ}","もらいました","はんぶんに","{折|お}りました","{色|いろ}",["{赤|あか}","{青|あお}","{白|しろ}","{黄色|きいろ}","みどり"]],
    ["おみせ","りんご みかん いちご もも","{買|か}いました","かごに","{入|い}れました","{数|かず}"],
    ["{公園|こうえん}","どんぐり まつぼっくり {石|いし}","ひろいました","ふくろに","{入|い}れました","{数|かず}"],
    ["にわ","きゅうり なす いちご","とりました","{水|みず}で","あらいました","{数|かず}"],
    ["おまつり","くじ","{引|ひ}きました","おみせの{人|ひと}に","{見|み}せました","{番号|ばんごう}",["１{番|ばん}","２{番|ばん}","３{番|ばん}","４{番|ばん}","５{番|ばん}"]]
  ];
  const quantities=["{一|ひと}つ","{二|ふた}つ","{三|みっ}つ","{四|よっ}つ","{五|いつ}つ","{六|むっ}つ"];
  const numberWord=n=>"０１２３"[n];
  // 手順は行の順番に意味がある生活場面に限る。最後の動詞は「～ました／～た」の共通部分。
  const sequences=[
    ["ちいさな/たねを/まき","やさしく/つちを/かぶせ","じょうろで/{水|みず}を/やり"],
    ["しろい/{紙|かみ}を/{出|だ}し","えんぴつで/{絵|え}を/かき","えのぐで/{色|いろ}を/ぬり"],
    ["つくえに/びんせんを/ひろげ","えんぴつで/{手紙|てがみ}を/{書|か}き","ふうとうに/{手紙|てがみ}を/{入|い}れ"],
    ["ほんだなから/{本|ほん}を/{出|だ}し","ちいさな/いすに/すわり","ゆっくり/{本|ほん}を/{読|よ}み"],
    ["しっかり/{手|て}を/ぬらし","せっけんで/{手|て}を/あらい","はんかちで/{手|て}を/ふき"],
    ["きれいな/さらを/{出|だ}し","さらに/おかしを/のせ","みんなで/おかしを/{食|た}べ"],
    ["あかい/りんごを/あらい","たおるで/りんごを/ふき","かごに/りんごを/{入|い}れ"],
    ["ふわふわの/ぱんを/やき","ぱんに/はちみつを/ぬり","ゆっくり/ぱんを/{食|た}べ"],
    ["おおきな/ふくろを/ひろげ","ふくろに/どんぐりを/{入|い}れ","ひもで/ふくろを/しばり"],
    ["ひろばで/{雪|ゆき}を/あつめ","ころころ/{雪|ゆき}を/まるめ","ふたつの/{雪玉|ゆきだま}を/かさね"],
    ["すこし/まどを/{開|あ}け","ほうきで/ゆかを/はき","ぞうきんで/ゆかを/ふき"],
    ["おふろで/{髪|かみ}を/あらい","たおるで/{髪|かみ}を/ふき","くしで/{髪|かみ}を/とかし"],
    ["そとで/ちょうを/{見|み}つけ","あみで/ちょうを/つかまえ","そっと/ちょうを/にがし"],
    ["あおい/おりがみを/えらび","おりがみで/ふねを/{折|お}り","{水|みず}に/ふねを/うかべ"],
    ["かばんから/ふでばこを/{出|だ}し","ふでばこから/えんぴつを/{取|と}り","ていねいに/{名前|なまえ}を/{書|か}き"],
    ["きれいな/はっぱを/あつめ","おおきな/はっぱを/えらび","{紙|かみ}に/はっぱを/はり"],
    ["おでかけの/ふくを/えらび","へやで/ふくを/{着|き}","げんかんで/くつを/はき"],
    ["あかい/ぼうしを/かぶり","おともだちと/こうえんに/{行|い}き","すなばで/やまを/{作|つく}り"],
    ["つくえの/ひきだしを/{開|あ}け","ひきだしから/けしごむを/{出|だ}し","けしごむで/{字|じ}を/{消|け}し"],
    ["そっと/はこを/{開|あ}け","はこから/つみきを/{出|だ}し","つみきで/おしろを/{作|つく}り"],
    ["しろい/こっぷを/ならべ","こっぷに/おちゃを/{入|い}れ","みんなで/おちゃを/{飲|の}み"],
    ["あかい/くれよんを/えらび","がようしに/りんごを/かき","はこに/くれよんを/もどし"],
    ["ひろい/すなばに/{行|い}き","すなばに/あなを/ほり","あなに/{水|みず}を/{入|い}れ"],
    ["おみせで/みかんを/{買|か}い","ていねいに/かわを/むき","おいしく/みかんを/{食|た}べ"]
  ].map(seq=>seq.map(step=>step.split("/")));
  const pastEndings={"き":"いた","ぎ":"いだ","い":"った","み":"んだ","び":"んだ","り":"った","し":"した"};
  function past(verb) {
    if(verb==="{行|い}き") return "{行|い}った";
    return pastEndings[verb.at(-1)]?verb.slice(0,-1)+pastEndings[verb.at(-1)]:verb+"た";
  }

  function specials(conf,seed) {
    // 一巡するまで、同じ会話や手順をできるだけ繰り返さない。
    const {sentences:n,format,band,count,pages}=conf, long=band==="long";
    let state=(seed^0x6d2b79f5)>>>0;
    function random(){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      return ((state^(state>>>16))>>>0)/4294967296;
    }
    const pick=xs=>xs[Math.floor(random()*xs.length)];
    const shuffle=xs=>{
      const arr=xs.slice();
      for(let i=arr.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [arr[i],arr[j]]=[arr[j],arr[i]];
      }
      return arr;
    };
    const decks=new Map();
    const nextFrom=(key,source)=>{
      let deck=decks.get(key);
      if(!deck?.length){ deck=shuffle(source); decks.set(key,deck); }
      return deck.pop();
    };
    const facts=factScenarios.flatMap(([spot,topics,got,how,action,attr,values])=>
      topics.split(" ").map(topic=>({spot,topic,got,how,action,attr,values:values||quantities})));
    const indices=Array.from({length:n},(_,i)=>i);
    const seen=new Set(), printSet=[];
    const salt=variant(seed,format,n);
    const sideFor=balanced(salt),targetFor=balanced(salt^0x6b0313e1,n);
    function design(index,truth){
      const people=namesApart(shuffle(names)).slice(0,n);
      const other=pick(indices.filter(i=>i!==index));
      let lines,ask,answer,rival,explain="",theme,family;
      if(format==="voice"){
        const phrases=nextFrom("dialogue",conversations);
        theme=phrases[0][1]+phrases[0][2];
        const quote=(i)=>{
          const [short,a,b]=phrases[i];
          return long?["「"+a,b+"」と"]:["「"+short+"」と"];
        };
        lines=people.map((person,i)=>[person+"は",...quote(i),"{言|い}いました"]);
        ask=[...quote(index),"{言|い}ったのは","だれですか"];
        answer=people[index]; rival=people[other];
      } else if(format==="match"){
        const {spot,topic,got,how,action,attr,values}=nextFrom("facts",facts);
        const [actual,contrary]=shuffle(values);
        theme=topic; family=attr;
        // 色・個数・番号を単独の文にした場合と、動作の中に入れた場合を組み合わせる。
        const counted=attr==="{数|かず}", numbered=attr==="{番号|ばんごう}";
        const attribute=numbered||actual==="みどり"||actual==="むらさき"?actual+"の":actual+"い";
        const explicit=v=>long?[topic+"の",attr+"は",v+"です"]:[topic+"は",v+"です"];
        const start=[people[0]+"は",...(long?[spot+"で"]:[])];
        const first=[...start,topic+"を",got];
        const detailed=counted?
          [...start,topic+"を",...(long?[actual,got]:[actual+got])]:
          [...start,...(long?[attribute,topic+"を"]:[attribute+topic+"を"]),got];
        const next=[...(long?["その",topic+"を"]:["それを"]),how,action];
        const finish=numbered?["けいひんを","もらいました"]:
          spot==="{教室|きょうしつ}"?["つくえに","{置|お}きました"]:
          spot==="にわ"?["かごに","{入|い}れました"]:
          attr==="{色|いろ}"?["みんなが","ほめてくれました"]:["おうちに","もちかえりました"];
        if(index===0)lines=[detailed,next,[...(long?["それから、"]:[]),...finish]].slice(0,n);
        else if(index===1)lines=[first,explicit(actual),next].slice(0,n);
        else lines=[first,next,explicit(actual)];
        ask=explicit(truth?actual:contrary);
        answer=truth?"○":"×"; rival=truth?"×":"○";
        explain=actual;
      } else {
        const steps=nextFrom("sequences",sequences);
        theme=steps[0].slice(1).join("")+steps[1][1];
        lines=steps.slice(0,n).map(([detail,thing,verb],i)=>{
          const lead=i===0?[people[0]+"は"]:i===1?["つぎに、"]:["さいごに、"];
          return [...lead,...(long?[detail]:[]),thing,verb+"ました"];
        });
        const [,thing,verb]=steps[index];
        if(format==="order"){
          ask=[thing,past(verb)+"のは","なんばんめですか"];
        } else {
          ask=[thing.endsWith("に")?"どこに":"なにを",verb+"ましたか"];
          explain=thing.slice(0,-1);
        }
        answer=numberWord(index+1); rival=numberWord(other+1);
      }
      return {lines,ask,answer,rival,theme,family,explain,evidence:[index+1],key:format};
    }
    for(let p=0;p<pages;p++){
      const sheet=[];
      for(let i=0;i<count;i++){
        const target=targetFor(),side=sideFor();
        for(let retry=0;retry<400;retry++){
          const result=design(target,side===0);
          const signature=result.lines.map(line=>text(line.join(""),true)).join("。");
          if(seen.has(signature)||sheet.some(x=>x.theme===result.theme||(x.family&&x.family===result.family)))continue;
          seen.add(signature);
          result.options=format==="match"?["○","×"]:side?[result.rival,result.answer]:[result.answer,result.rival];
          sheet.push(result);
          break;
        }
        if(sheet.length!==i+1) throw new Error("お話の組合せを作れませんでした。");
      }
      printSet.push(sheet);
    }
    return printSet;
  }
  return {text,create,createStories,specials,typesFor,addComma};
})();
if (typeof module!=="undefined" && module.exports) module.exports=ReadingItems;
