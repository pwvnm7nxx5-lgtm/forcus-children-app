const test = require('node:test');
const assert = require('node:assert/strict');
const {create, typesFor, text} = require('../items.js');

for (let length=2;length<=5;length++) {
  for (const kind of [...typesFor(length),'mix']) {
    test(length+'区切り / '+kind, () => {
      for(const seed of [0,11,42,98731,4294967295]) {
        const config={length,kind,count:4,pages:30};
        const base=create({...config,level:'write'},seed);
        assert.equal(base.length,30);
        const sentences=base.flat().map(i=>text(i.words.join(''),true));
        assert.equal(new Set(sentences).size,120);
        for(const mode of ['choice','reverse']) {
          const pages=create({...config,level:mode},seed);
          assert.deepEqual(pages.flat().map(i=>i.words),base.flat().map(i=>i.words));
          assert.deepEqual(pages.flat().map(i=>i.answer),base.flat().map(i=>i.answer));
          assert.equal(pages.flat().filter(i=>i.options[0]===i.answer).length,60);
          for(const page of pages) {
            assert.equal(page.length,4);
            assert.equal(new Set(page.map(i=>i.person)).size,4);
            for(const item of page) {
              assert.equal(item.words.length,length);
              if(kind!=='mix') assert.equal(item.key,kind);
              assert.ok(item.words.some(w=>w.startsWith(item.answer)));
              assert.equal(item.options.filter(o=>o===item.answer).length,1);
              assert.equal(new Set(item.options.map(o=>text(o,true))).size,2);
              assert.ok(item.ask.at(-1).endsWith('か'));
              for(const s of [...item.ask,...item.words,...item.options]) {
                assert.match(text(s,true),/^[ぁ-ゖー]+$/u);
              }
            }
          }
        }
      }
    });
  }
}
test('枚数を増やしても作成済みの問題を保持する',()=>{
  for(const count of [1,2,3,4]) {
    const c={length:5,kind:"mix",count,level:"choice"};
    assert.deepEqual(create({...c,pages:1},8)[0],create({...c,pages:30},8)[0]);
    assert.equal(create({...c,pages:1},8)[0].length,count);
  }
});

const {createStories}=require('../items.js');
for(const sentences of [2,3]){
  for(const band of ['short','long']){
    for(const kind of [...typesFor(3),'mix']){
      test(sentences+'文 / '+band+' / '+kind,()=>{
        for(const seed of [0,42,13579,4294967295]) {
          const c={count:2,pages:30,sentences,kind,band};
          const direct=createStories({...c,depth:'direct'},seed);
          const link=createStories({...c,depth:'link'},seed);
          assert.equal(link.length,30);
          assert.equal(new Set(link.flat().map(s=>text(s.lines.flat().join(''),true))).size,60);
          assert.equal(link.flat().filter(s=>s.options[0]===s.answer).length,30);
          for(let p=0;p<30;p++){
            assert.equal(link[p].length,2);
            assert.notEqual(link[p][0].theme,link[p][1].theme);
            for(let i=0;i<2;i++){
              const item=link[p][i],other=direct[p][i];
              assert.deepEqual(item.lines,other.lines);
              assert.deepEqual(item.options,other.options);
              assert.equal(item.answer,other.answer);
              assert.notDeepEqual(item.ask,other.ask);
              assert.equal(item.lines.length,sentences);
              const found=item.key==="who"&&sentences===2;
              assert.equal(other.evidence.length,1);
              assert.equal(item.evidence.length,2);
              assert.ok(item.evidence[0]<item.evidence[1]);
              assert.ok(item.evidence.includes(other.evidence[0]));
              const target=other.evidence[0]-1;
              const relation=item.evidence.find(k=>k!==target+1)-1;
              assert.ok(relation>=0&&relation<sentences);
              const clue=item.lines[relation], fact=item.lines[target];
              assert.ok(fact.join('').includes(item.answer));
              if(sentences===3&&!["what","where"].includes(item.key)){
                const foil=item.lines.find((l,k)=>k!==target&&k!==relation);
                assert.ok(foil.join('').includes(item.rival));
              }
              if(item.key==="what"){
                if(clue.includes("それを")){
                  assert.ok(clue.includes(item.ask[0]));
                  assert.equal(target+1,relation);
                } else {
                  assert.match(fact.join(""),/には/);
                  assert.ok(clue.join('').includes(item.ask[0].slice(0,-1)));
                  if(sentences===3)assert.ok(item.lines.flat().join('').includes(item.rival));
                }
                assert.equal(text(item.lines.flat().join(''),true).includes('おどって'),false);
                if(text(item.answer,true)==='どんぐり'){
                  assert.match(text(item.lines.flat().join(''),true),/どんぐりをひろいました.*それをふくろにいれました/u);
                }
              }
              if(item.key==="where"){
                assert.ok(!item.lines[0].join('').startsWith('ふたり'));
                assert.ok(clue.join('').includes(item.ask[0].slice(0,-1)));
                if(clue.includes('そこへ'))assert.equal(relation,target+1);
                else assert.ok(fact.includes("まちあわせの"));
              }
              if(["when","verb"].includes(item.key)){
                assert.ok(clue.join('').includes(fact[0].slice(0,-1)));
              }
              if(found){
                assert.ok(clue.join("").includes(item.rival));
                assert.equal(clue[1+(band==='long')].startsWith(fact[0]),true);
                assert.equal(item.ask[0],item.rival+"が");
                assert.notEqual(item.rival[0],item.answer[0]);
              } else if(item.key==='who')assert.ok(clue.includes(fact[0]));
              assert.equal(new Set(item.options.map(o=>text(o,true))).size,2);
              assert.equal(item.options.filter(o=>o===item.answer).length,1);
              for(const line of item.lines) assert.ok(band==='short'?line.length>=2&&line.length<=3:line.length>=3&&line.length<=5);
              for(const seq of [...item.lines,item.ask,other.ask,item.options]){
                assert.match(text(seq.join(''),true),/^[ぁ-ゖー、]+$/u);
              }
              assert.ok(item.ask.at(-1).endsWith('か'));
              assert.ok(other.ask.at(-1).endsWith('か'));
            }
          }
        }
      });
    }
  }
}

const {specials}=require('../items.js');
for (const format of ['voice','match','order','evidence']) {
  for (const sentences of [2,3]) {
    for(const band of ['short','long']) {
      test(format+' / '+sentences+'文 / '+band,()=>{
        for(const seed of [0,3,175,4011111111]){
          for(const count of [1,2]){
            const conf={format,sentences,band,count,pages:30};
            const pages=specials(conf,seed);
            const rows=pages.flat();
            assert.equal(rows.length,30*count);
            assert.equal(new Set(rows.map(item=>text(item.lines.flat().join(""),true))).size,rows.length);
            assert.equal(rows.filter(item=>item.answer===item.options[0]).length,rows.length/2);
            for(const page of pages){
              assert.equal(new Set(page.map(item=>item.theme)).size,count);
              for(const item of page){
                assert.equal(item.lines.length,sentences);
                for(const line of item.lines){
                  assert.ok(band==="short"?line.length>=2&&line.length<=3:line.length>=3&&line.length<=5);
                }
                for(const line of [...item.lines,item.ask,item.options]){
                  assert.match(text(line.join(""),true),/^[ぁ-ゖー、「」？０-９○×]+$/u);
                }
                assert.ok(!text(item.lines.flat().join(''),true).includes("undefined"));
                const t=item.evidence[0]-1;
                assert.ok(t>=0&&t<sentences);
                assert.equal(item.options.filter(x=>x===item.answer).length,1);
                assert.equal(new Set(item.options.map(x=>text(x,true))).size,2);
                const line=item.lines[t];
                if(format==="voice"){
                  const quote=line.slice(1,-1).join('');
                  assert.equal(item.lines.filter(x=>x.join('').includes(quote)).length,1);
                  assert.ok(item.ask.join('').startsWith(quote));
                  assert.equal(item.answer,line[0].slice(0,-1));
                }
                if(format==="match") {
                  assert.ok(line.join('').includes(item.explain));
                  const statement=item.ask.at(-1);
                  assert.equal(item.explain+"です"===statement,item.answer==="○");
                  assert.ok(line.join('').includes(item.ask[0].slice(0,-1)));
                  if(t!==0)assert.deepEqual(item.ask.slice(0,-1),line.slice(0,-1));
                  else assert.ok(!line.join('').includes(item.ask.at(-1)));
                }
                if(format==="order"||format==="evidence"){
                  assert.equal(item.answer,"１２３"[t]);
                  assert.equal(item.lines[1][0],"つぎに、");
                  if(sentences===3)assert.equal(item.lines[2][0],"さいごに、");
                  assert.equal(new Set(item.lines.map(line=>text(line.at(-1),true))).size,sentences);
                  if(format==="order")assert.equal(item.ask[0],line.at(-2));
                  else{
                    assert.equal(item.ask.at(-1),line.at(-1)+"か");
                    assert.equal(item.explain,line.at(-2).slice(0,-1));
                  }
                }
              }
            }
          }
        }
      });
    }
  }
}

test("会話のかぎかっこ内に自動で読点を足さない",()=>{
  const {addComma}=require('../items.js');
  assert.equal(addComma('「けがは',1),false);
  assert.equal(addComma('「ひざが',0),false);
  assert.equal(addComma('「きょうは',0),false);
  assert.equal(addComma('けいさんは',0),true);
});
test("どんぐりの話は集めた物としまい先をつなぐ",()=>{
  for(const sentences of [2,3])for(const band of ['short','long']){
    const conf={count:2,pages:30,kind:'what',depth:'link',sentences,band};
    const cases=[0,1,7,10,23].flatMap(seed=>createStories(conf,seed).flat()).filter(s=>s.answer==='どんぐり');
    assert.ok(cases.length>0);
    for(const s of cases){
      const [a,b]=s.evidence;
      assert.equal(a+1,b);
      assert.match(text(s.lines[a-1].join(""),true),/どんぐりをひろいました$/);
      assert.match(text(s.lines[b-1].join(""),true),/それをふくろにいれました$/);
      assert.equal(text(s.ask.join(""),true),'ふくろにいれたのはなんですか');
    }
  }
});

test("上下の正解位置と根拠は形式別に分散。各用紙に必ず片方ずつの規則を作らない",()=>{
  for(const seed of [0,10,712,292141,4294967295])for(const sentences of [2,3]){
    const sideSignatures=new Set(),positions=new Set();
    for(const format of ['voice','match','order','evidence',...typesFor(3)]){
      const conf={sentences,pages:30,count:2,band:'short',kind:format,format,depth:'direct'};
      const sheets=typesFor(3).includes(format)?createStories(conf,seed):specials(conf,seed);
      const rows=sheets.flat(), side=i=>i.options.indexOf(i.answer);
      const sequence=rows.map(side).join("");
      const pos=rows.map(i=>i.evidence[0]);
      assert.ok(sheets.some(([a,b])=>side(a)===side(b)));
      assert.ok(sheets.some(([a,b])=>side(a)!==side(b)));
      assert.equal(rows.filter(i=>side(i)===0).length,30);
      assert.doesNotMatch(sequence,/0000|1111/);
      assert.ok(!sideSignatures.has(sequence));
      sideSignatures.add(sequence);
      assert.ok(!positions.has(pos.join('')));
      positions.add(pos.join(''));
      for(let i=1;i<=sentences;i++)assert.ok(Math.abs(pos.filter(v=>v===i).length-60/sentences)<=2);
      if(format==='match'){
        for(const [a,b] of sheets)assert.notEqual(a.family,b.family);
        for(let k=1;k<=sentences;k++)assert.ok(new Set(rows.filter(i=>i.evidence[0]===k).map(i=>i.answer)).size===2);
      }
    }
  }
});

test("選択肢の意味を比べる：図書館で「読書」「読んでいる」を同時に正解にしない",()=>{
  const semanticGroups=[
    ["読書しています","読んでいます"],["本","絵本"],
    ["本","ずかん"],["本","まんが"],["絵","ねこ"],["絵","うさぎ"],
    ["おもちゃ","ぬいぐるみ"],["くつした","ふく"],["音楽","歌"]
  ];
  let reading=0;
  for(const seed of [10,0,1,87,172910])for(const length of [2,3,4,5])for(const kind of length===2?['verb']:['what','verb']){
    for(const i of create({length,kind,pages:30,count:4,level:"write"},seed).flat()){
      const options=i.options.map(o=>text(o));
      for(const group of semanticGroups)assert.ok(!options.every(o=>group.includes(o)));
      if(text(i.answer)==="読書しています"){
        reading++;assert.ok(options.includes("字を書いています"));
      }
      if(i.words.includes("{食|た}べています")&&kind==="what")assert.ok(options.every(o=>["りんご","みかん","いちご","ごはん"].includes(o)));
    }
  }
  assert.ok(reading>0);
});

test("混ぜる：選んだ問い以外は使わず、１枚の中で可能な限り異なる問いを使う",()=>{
  const base=typesFor(3);
  for(let mask=1;mask<32;mask++){
    const kinds=base.filter((_,i)=>mask&(1<<i));
    for(let sentences=1;sentences<=3;sentences++){
      for(let count=1;count<=(sentences===1?4:2);count++){
        const config={kind:"mix",kinds,count,pages:10,sentences,length:3,band:"short",level:"write",depth:"direct"};
        const gen=sentences===1?create:createStories;
        const pages=gen(config,73);
        assert.deepEqual(pages.slice(0,2),gen({...config,pages:2},73));
        assert.equal(new Set(pages.flat().map(i=>i.key)).size,kinds.length);
        for(const sheet of pages){
          assert.equal(sheet.length,count);
          assert.equal(new Set(sheet.map(i=>i.key)).size,Math.min(count,kinds.length));
          assert.ok(sheet.every(i=>kinds.includes(i.key)));
        }
      }
    }
  }
  const n2=create({kind:"mix",kinds:["who","verb"],pages:10,count:4,length:2},96);
  assert.ok(new Set(n2.map(p=>p.map(i=>i.key).join("-"))).size>=3);
});
