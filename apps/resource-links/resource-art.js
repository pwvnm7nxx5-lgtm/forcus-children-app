// Original, illustrative thumbnails only. Do not fetch logos or screenshots.
window.ResourceArt = (() => {
  const icons = {
    back: '<path d="M10 5l-7 7 7 7M4 12h17"/>',
    open: '<path d="M11 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-6M12 12 21 3M14 3h7v7"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    star: '<path d="m12 2.7 3 6 6.4 1-4.8 4.6 1.2 6.6-5.8-3.1-5.8 3.1 1.2-6.6-4.8-4.6 6.4-1Z"/>',
    bookmark: '<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z"/>',
    print: '<path d="M6 8V3h12v5M7 17H3V8h18v9h-4M7 13h10v8H7zM17 10.5h1"/>',
    web: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3M2 8h20"/>',
    video: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 9 5 3-5 3Z"/>',
    support: '<path d="M20 12 12 20 4 12C-1 7 6 0 12 6 18 0 25 7 20 12Z"/>'
  };
  function addIcons(root) {
    root.querySelectorAll("[data-icon]").forEach(node => {
      node.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' + icons[node.dataset.icon] + '</svg>';
    });
  }
  addIcons(document);
  addIcons(document.querySelector("#resourceTemplate").content);

  const blue = ["#215da6","#e3efff"];
  const teal = ["#0b7066","#ddf3ed"];
  const plum = ["#765095","#f2e9fb"];
  const rose = ["#994964","#fde9ec"];
  const amber = ["#9a531e","#fceddc"];
  const green = ["#3e7040","#e5f2df"];
  const dark = "#243f5a", faint = "#aac0cf", light = "#e5eff7", white = "#fff";
  const path = (d, stroke = dark, width = 2, fill = "none") => '<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+width+'" fill="'+fill+'"/>';
  const rect = (x, y, w, h, fill = white, stroke = "none", rx = 0) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" rx="'+rx+'"/>';
  const dot = (x, y, r, fill, stroke = "none") => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
  const label = (x, y, s, size, color = dark) => '<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+color+'" font-size="'+size+'" font-weight="600">'+s+'</text>';
  const line = (y, color = faint) => path("M25 "+y+"h54", color, 1.3);
  const sheet = rect(13,9,80,102,"#c4d4e1","none",5)+rect(12,6,80,102,white,"#c7d6e1",5);
  const screen = (inside, video) => rect(6,19,92,75,"#cbcfdc","none",6) + rect(6,17,92,74,white,"#a4b6c7",6) +
    (video ? path("M14 81h76",faint,2)+path("M14 81h31",blue[0],2)+dot(45,81,3.5,blue[0]) : path("M7 31H97",faint,1)+dot(15,24,2,rose[0])+dot(22,24,2,amber[0])+dot(29,24,2,teal[0])) +
    inside + path("M52 92v7M38 100h28",dark,3.8);
  function face(x,y,c,happy) {
    return dot(x,y,14,c) +dot(x-5,y-2,1.6,dark)+dot(x+5,y-2,1.6,dark)+path("M"+(x-5)+" "+(y+(happy?3:7))+(happy?"q5 7 10 0":"q5-7 10 0"),dark,1.7);
  }
  function clock(draw) {
    let c = dot(52,49,29,"#f7fbff",blue[0]);
    for (let i=1; i<=12; ++i) {
      const a = i * Math.PI / 6;
      c += i%3 === 0 ? label(52+21*Math.sin(a),52.5-21*Math.cos(a),i,9) : dot(52+24*Math.sin(a),49-24*Math.cos(a),1.4,"#719dc8");
    }
    return c + (draw ? "" : path("M41 41.3 52 49 68.5 39.5",blue[0],2.9)) + dot(52,49,2.7,amber[0]) + label(52,96,draw ? "３時 00分" : "□ 時 □ 分",12,blue[0]);
  }
  function kanji(id) {
    const letters = id.includes("week")?"月火水":id.includes("body")?"目耳口":id.includes("number")?"一二三":id.includes("action")?"見入出":id.includes("state")?"大小白":id.includes("grade3")?"海橋道":"山川空";
    return [0,1,2].map(i => {
      const y = 15+i*28;
      return rect(24,y,28,28,white,faint)+rect(52,y,28,28,white,faint)+label(38,y+22,letters[i],22,teal[0])+label(66,y+22,letters[i],22,"#bdcdd7");
    }).join("");
  }
  function graph() {
    return path("M22 23v60h60",dark,1.5)+rect(29,55,11,27,"#8db7e6")+rect(47,32,11,50,teal[0])+rect(65,43,11,39,"#eaa34c")+label(52,96,"ア　イ　ウ",10);
  }
  function ruler() {
    let art=rect(21,54,62,25,"#ffedbd","#bea066",1)+path("M23 33H67L79 39 67 45H23Z",amber[0],1,"#efae53")+path("M67 34v10",amber[0],1);
    for(let i=0;i<=15;++i)art+=path("M"+(22+i*4)+" 55v"+(i%5?6:11),dark,1);
    return art+label(52,95,"□ cm",13);
  }
  function choose(item) {
    const id = item.id, t = [item.title,item.unit,item.subject,...(item.subjects||[])].join(" ");
    const web = item.media?.includes("web"), video = item.media?.includes("video");
    const pairs = face(34,54,"#ffda8b",true)+face(70,54,"#adcdef",false);
    const tree = path("M21 71 40 40 52 55 65 34 84 71Z","#518664",1.7,"#bfe2bc")+dot(76,36,7,"#ffbe60");
    const map = path("M20 42 41 36 62 42 83 36V75L62 81 41 75 20 81Z",green[0],1.7,"#eef7e7")+path("M41 36v39M62 42v39",green[0],1.1)+path("M21 73C45 43 50 76 82 53","#719dc8",3.6)+dot(54,58,5,"#e68a66");
    const book=path("M19 37Q35 31 52 40Q68 31 85 37V76Q68 70 52 79Q35 70 19 76Z",teal[0],1.7,"#f3fbf7")+path("M52 40v39M26 47l17 3M26 55l17 3M61 50l17-3M61 58l17-3",teal[0],1.5);
    const mug = rect(24,34,27,52,white,blue[0],2)+rect(25,57,25,28,"#b6daf7")+rect(59,47,22,39,white,blue[0],2)+rect(60,63,20,22,"#b6daf7")+path("M24 43h8M24 57h8M24 71h8M59 56h7M59 70h7",blue[0],1.2);
    if (id==="tsa" || id==="tsukushi") {
      const kana = ["あ","い","う","え","お"].map((s,i)=>rect(10+i*17,39,15,20,teal[1],"#9bcabd",3)+label(17.5+i*17,54,s,12,teal[0])).join("");
      return [teal,screen(kana+path("M38 69h4l5-5v14l-5-5h-4Z",teal[0],1.5,teal[0])+path("M52 67q4 4 0 8M56 64q7 7 0 14",teal[0],2),false)];
    }
    if(id==="mno") {
      return [amber,sheet+dot(42,43,20,"#f4f7fb","#95adbf")+dot(63,64,16,"#ffe4c2","#c5884d")+label(42,47,"100",13)+label(63,69,"10",13,amber[0])+label(52,96,"□ 円",12)];
    }
    if(id==="mny"){
      return [teal,screen(rect(12,40,33,41,"#e6f5ee","none",3)+rect(59,40,33,41,"#f1f1fb","none",3)+label(28,53,"いま",10,teal[0])+label(75,53,"つぎ",10,plum[0])+path("M48 62h8l-3-3m3 3-3 3",dark,1.8)+label(28,73,"あ",16)+label(75,73,"１",16),false)];
    }
    if (id==="tse") {
      return [rose,sheet+dot(29,36,10,"#eb775d")+dot(29,76,10,"#ffbd50")+path("M28 27l4-6m-4 46 4-5",green[0],2.5)+dot(44,36,1.6,dark)+dot(44,76,1.6,dark)+dot(58,36,1.6,dark)+dot(58,76,1.6,dark)+label(74,39,"みかん",9)+label(74,79,"りんご",9)+path("M44 36 58 76",rose[0],1.4)];
    }
    if(id==="dnk"){
      return [rose,screen(rect(17,37,30,21,teal[1],"none",3)+rect(57,37,30,21,rose[1],"none",3)+rect(17,62,30,21,amber[1],"none",3)+rect(57,62,30,21,blue[1],"none",3)+label(32,51,"はい",11)+label(72,51,"いいえ",9)+label(32,76,"もう一度",7)+label(72,76,"おわり",9),false)];
    }
    if(id==="masma"){
      let bars = "";
      for(let n=0;n<=1;n++) for(let i=0;i<4;i++) bars+=rect(22+15*i,25+35*n,15,20,i<2+n?"#f8ba68":"#fff",amber[0]);
      return [amber,sheet+bars+line(92)];
    }
    if(id==="propoly" || id==="proguru")return [plum,screen(path("M28 53 52 39 76 53V77H28Z",plum[0],2.5,plum[1])+dot(28,77,4,plum[0]),false)];
    if(id==="jmab")return [blue,screen(path("M35 50a9 9 0 0 1 0-18 14 14 0 0 1 26-1 10 10 0 0 1 7 19Z",blue[0],1.8,blue[1])+path("M35 57l-4 10M48 57l-4 10M61 57l-4 10M74 57l-4 10",blue[0],2.8),true)];
    if (/SST|対人|気持ち|気もち|自立活動|友だち|きもち|心の|人間関係/.test(t)) {
      return [rose,web||video ? screen(pairs+(video?path("M47 28l10 5-10 5Z",rose[0],1,rose[0]):""),video) : sheet+pairs+path("M25 31v-9h23v9h-7l-6 5v-5Z",rose[0],1.6,rose[1])+line(86)];
    }
    if(id==="osagomi"){
      const truck=path("M19 38H60V63H19Z",teal[0],1,teal[1])+path("M60 45H74L82 57V63H60Z",teal[0],1,teal[0])+dot(32,66,5,dark)+dot(69,66,5,dark)+label(39,55,"ごみ",12,teal[0]);
      return [teal,screen(truck,true)];
    }
    if(id==="osakacity")return [green,screen(tree,true)];
    if (/地図|社会|都道府県|国土|地理/.test(t)) return [green, web||video ? screen(map,video) : sheet+map+line(92)];
    if (/理科|植物|自然|観察/.test(t)) return [green, web||video ? screen(tree,video) : sheet+tree+line(85)];
    if (/体育|運動/.test(t)) {
      const run=dot(57,37,6,blue[0])+path("M33 47 46 42 65 52 76 42M53 46 43 62 61 65 68 76M43 62 33 72H23",blue[0],4.3);
      return [blue,web||video?screen(run,video):sheet+run+line(88)];
    }
    if (/英語|外国語/.test(t)) return [plum,(web||video ? screen(label(52,66,"A b c",24,plum[0]),video) : sheet+label(52,52,"A b c",23,plum[0])+line(61)+label(52,84,"a b c",19,"#a091bc")+line(90))];
    if (web || video) {
      const inside=video ? dot(52,50,18,plum[0])+path("M47 42l13 8-13 8Z",white,1,white) : /国語|ことば|読み|読解|絵本/.test(t)?book : /算数|計算/.test(t)?label(52,66,"８＋３＝□",14,blue[0]): tree;
      return [video?plum:teal,screen(inside,video)];
    }
    if (/時計|時間|時刻/.test(t)) return [blue,sheet+clock(id.includes("draw"))];
    if (/漢字|つくプリ/.test(t)) return [teal,sheet+kanji(id)];
    if (/語|絵本|読解/.test(t)) return [teal,sheet+book+line(92)];
    if (/グラフ|データ|平均/.test(t)) return [plum,sheet+graph()];
    if (/長さ/.test(t)) return [amber,sheet+ruler()];
    if (/水のかさ|かさく/.test(t)) return [blue,sheet+mug];
    if (/図形|三角|正方形/.test(t)) return [plum,sheet+path("M24 51 39 22 54 51Z",plum[0],1.5,"#dac4ec")+rect(50,58,27,27,"#a9d4f5",blue[0])+line(94)];
    if (/分数/.test(t)) return [amber,sheet+dot(52,45,25,"#ffedcb",amber[0])+path("M52 45V20A25 25 0 0 1 77 45Z",amber[0],1,"#f3a84d")+path("M52 20v50M27 45h50",amber[0],1)+label(52,94,"１／４",15,amber[0])];
    if (/重さ/.test(t)) return [green,sheet+rect(21,48,62,37,"#e2f3e9",green[0],5)+rect(31,56,42,18,white,green[0],2)+label(52,69,"100 g",12)+dot(51,35,12,"#df6952")+path("M51 24q1-8 9-8",green[0],3)+path("M22 47H82",dark,3)];
    if (/いくつ/.test(t)) return [amber,sheet+[0,1,2,3,4].map(i=>dot(32+i%3*20,35+Math.floor(i/3)*19,7,i%2?"#7aa9d5":"#f3a84d")).join("")+label(52,87,"□ こ",15)];
    const op=/九九|かけ算/.test(t)?"×":/わり算/.test(t)?"÷":"＋";
    const rows=op==="×"?["２×３","３×４","４×５"]:op==="÷"?["６÷３","８÷２","９÷３"]:/小数/.test(t)?["0.1＋0.2","0.2＋0.5","0.3＋0.4"]:["２＋５","９－６","４＋３"];
    return [op==="×"?plum:blue, sheet+rows.map((s,i)=>label(52,33+i*26,s+"＝□",s.length>4?12:13)+line(40+i*26)).join("")];
  }

  function paint(card, item) {
    const [[ink,tint], content] = choose(item);
    card.style.setProperty("--tone", ink);
    card.style.setProperty("--tint", tint);
    card.querySelector(".thumb").innerHTML = '<svg viewBox="0 0 104 114" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">'+content+'</svg>';
  }
  return { paint };
})();
