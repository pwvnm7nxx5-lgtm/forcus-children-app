window.LauncherCardUi = (() => {
  // Display groups do not replace the existing grade, category or search filters.
  // Each entry: section, quick prompt, caption, foreground, page tint.
  const data = {
    'calculation-problem-set': ['算数', '学年を選ぶ', '1〜5年生の計算練習に', '#225fae', '#e3efff'],
    'custom-calculation-problem-builder': ['算数', '条件を細かく決める', '桁数・小数の位を指定。手入力も可', '#7155a3', '#f0ebfb'],
    'reading-print': ['国語', '文章を読む', '1〜3文の短いお話', '#04746b', '#dcf3ef'],
    'kanji-print': ['国語', '文字をなぞる', '読み仮名つきの練習', '#147360', '#e0f1e6'],
    'picture-word-matching': ['国語', '絵とことばを結ぶ', 'ひらがな・カタカナ', '#996019', '#fdf0d9'],
    'sentence-picture-matching': ['その他', '絵と文を合わせる', '文節数を選べる482題', '#147360', '#e0f1e6'],
    'dot-copy-print': ['その他', '見本を写す', '点と点を結ぶ練習', '#9a5524', '#f9eadd'],
    'renrakucho': ['その他', '連絡を書く', '連絡帳に合わせた薄い見本', '#30658f', '#e1eff5']
  };
  const icon = {
    star: '<svg aria-hidden="true" class="mini-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.9 5.9 6.5 1-4.7 4.6 1.1 6.4L12 18l-5.8 2.9 1.1-6.4-4.7-4.6 6.5-1z"/></svg>',
    flag: '<svg aria-hidden="true" class="mini-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z"/></svg>',
  };

  // SVGs contain only fixed, non-personal examples. Never insert user text here.

  const label = (x,y,v,sz=12,c='#244155',wt=600,attr='') => '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+sz+'" fill="'+c+'" font-weight="'+wt+'" '+attr+'>'+v+'</text>';

  const path = (d,color,w=1,att='') => '<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round" stroke-linecap="round" '+att+'/>';

  const rect = (x,y,w,h,c,r=0,st='none') => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+st+'"/>';

  const circle = (x,y,r,c) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';

  const vertical = (x,y,v,sz=12,c='#244155',wt=600) => label(x,y,v,sz,c,wt,'style="writing-mode:vertical-rl;text-orientation:upright"');

  const dark = '#203e55', rule='#b7ccdc';

  function paper(id, ink) {
    let art = '';
    let sheet = rect(12,7,100,114,'#fff',5,'#c4d5e0');
    if (id === 'calculation-problem-set') {
      sheet = rect(22,11,96,112,'white',5,'#aabece')+rect(15,7,96,112,'white',5,'#aabece')+rect(8,3,96,112,'white',5,'#aabece');
      art = rect(17,12,34,16,ink,3)+label(34,23.8,'２年',10,'white',700)+path('M59 23H94',rule);
      ['23 ＋ 4 ＝','38 − 6 ＝','42 ＋ 5 ＝'].forEach((q,i) => {
        art += label(45,47+i*26,q,11.5,dark,600)+rect(76,36+i*26,14,14,'#fff',1,'#9ebed4')+path('M17 '+(54+i*26)+'h78',rule,.8);
      });
    } else if (id === 'custom-calculation-problem-builder') {
      art = rect(22,16,46,15,ink,3)+label(45,27,'筆算',10,'white',700)+path('M75 27h25',rule);
      for (let n=0; n < 5; n++) art += path('M'+(22+n*20)+' 40v60',rule,.9);
      for (let n=0; n < 4; n++) art += path('M22 '+(40+n*20)+'h80',rule,.9);
      art += label(72,56,'4',16)+label(92,56,'7',16)+label(32,76,'×',16,ink)+label(92,76,'3',16)+path('M20 80h84',dark,1.8);
      for (let n=0; n < 3; n++) art += rect(76+n*9,21,6,2,ink,1);
    } else if (id === 'reading-print') {
      art = vertical(92,61,'ねこが ねています。',10,ink)+path('M75 19v89',rule,.95,'stroke-dasharray="2 3"')+vertical(56,66,'なにが ねていますか。',10)+vertical(34,60,'（　　　）',14,dark,400);
    } else if (id === 'kanji-print') {
      for (let n=0; n < 2; n++) {
        const x = 22+n*40;
        for (let j=0; j < 2; j++) {
          const y = 27+j*40;
          art += rect(x,y,40,40,'none',0,'#92bba9')+path('M'+(x+20)+' '+y+'v40m-20 -20h40','#bed8cc',.85,'stroke-dasharray="2 2"');
        }
        art += label(x+20,23,n?'やま':'かわ',8,ink,600)+label(x+20,58,n?'山':'川',32,dark,500)+label(x+20,99,n?'山':'川',32,'#adc2c8',500);
      }
    } else if (id === 'picture-word-matching') {
      art = '<path d="M31 28C16 22 17 42 24 48Q28 52 32 50Q41 53 44 38Q46 24 34 28Z" fill="#df5d4d"/>'+path('M31 30q1-7 5-9','#755432',1.8)+'<path d="M32 26q-8 1-8-8 8 0 8 8Z" fill="#688f49"/>'+path('M24 34q-2 3-1 6','#ffd4bb',1.8)+circle(32,88,12,'#f6a62b')+path('M22 86q1-4 4-5','#ffeab3',1.8)+'<path d="M31 77q-2-8 11-8-2 9-11 8Z" fill="#5c9144"/>';
      art += path('M48 37L66 89','#916532',1.8)+[37,89].map(y => circle(48,y,2.1,dark)+circle(66,y,2.1,dark)).join('')+label(87,41,'みかん',11)+label(87,93,'りんご',11);
    } else if (id === 'sentence-picture-matching') {
      art = rect(20,18,40,52,'#fff',1,'#9fb4b6')+rect(64,18,40,52,'#fff',1,'#9fb4b6')
        +path('M20 29h40M64 29h40','#9fb4b6',1)
        +'<image href="data:image/webp;base64,UklGRtoDAABXRUJQVlA4IM4DAAAQFACdASpOADMAPoE6lkglI6IhKbVckKAQCWkAE9f4x2qnLbkUtTbtRkHiS0ps6z/h+PH83/yXsEfrL1mf2Q9nv9ij0657bGMIaNPWzMISAM6cQ4hsfE/Yi4A268zdXvEXOLXKumbNfy4OD3QoTRc/ksbBPTC8Wy4hAlvXgWnQhe4fazydK/ptWy0G67fA7WXne3EG/+XsOKoWxvf2/wbM8weZCIQFUcAAAP7+wqAleGw0/wGBeYjsdmqZivJnwJb46jCOFdqLWQ6ULDD51MqXr/tD2Za+U0uSRH658l/0L4bQo5KXOWNOs48SGN5IK4ZjGzsIyzl33FEvohCe6E4x4tJcZV8XViP7dEvgPXzeq8KLIGe3EPX1C0Ae+hLfsJ239b3pLOWNOx/kqhEYXabuDhQb6jfp/EmcEFC/ykwzkAscTRwh2nt56KcbXn+yUjr3WwoK6Ck6N+iff6Vj8teAlrz4bn2L9Yv3y0iwnxtp7TZS8mDcTqADSier/6UM7KSwvvFrMPB/2hN5PMxRiTGoUfST0zZEckPebr1K+FJaG7R8fWwl6QWpXL3N9BX9iZAbZXP/sQ4jxFX7doutoXog/k25MhMxjT8TQvgBAHCe8G+6BowY42596YbYzlZHpo18+GD8b9OCO95GZy4vZcYTBuPhBK4+DEG1xeGaBGh9jfHySRrbu7/bTgy/hHIKrTzeAA2k3Ld8jmGZYhH+iqu6FA969+Xl/ZnH8HWnIiQw2KpR8rK8TnHda4SmMhD2TUSYud1fEv3giEBxOajFx2EPB9/qM3FXkLiJUJtEz/Ys9+pPN5MOo3Fra7LPnOpiU5mv3Gb3MZWjv1RUmGmD1eHs7NLUq8K4IpRVqC6kIs8f8IO6evumqD9yzIjmp4xzFNnxmypnbnOPWekB7w7fVsoyD2OpfpCn46QnKyHvzr9lxvbirDmMkCYvKPIi9TETJ2zD90EUMbcPboJ+Dm3DuwqBGHhwWcSRrWfOrIj2HjryeXHcEb4VleoW1DCpwZlWEkXQ1kWmfnfNkRINzR7nCo2xtdqqj4laFM5dscET+jfmcPOkNXw+wj3zqkG5+KrOfe1I/lYjVlh5WniTHmb1uF12cUOM+IVDsgvcx78UctGaCTnciPS1rvl1XQYZwPveeKxBhHwiWnLwLNgURalr5uXmB8sYJ8JtzTomfaFa13ITRRWay5ZviaK55cT0WGK9WgZw/mBBfWrilU/dqJNEW+jYCkVqw+tI5J+sfGPgXZn6XJ7KA+i2muU1In8X8f8wx9DEBJ7TFPkofhcgAAAAAA==" x="22" y="31" width="36" height="37" preserveAspectRatio="xMidYMid meet"/>'
        +'<image href="data:image/webp;base64,UklGRnADAABXRUJQVlA4IGQDAAAQDwCdASpOACsAPoE0lkilIqIhKrZsyKAQCWkAEgT6K/iMh7f9lXtdNJjSNTRvHj9C+wTuszTn8BoB09pX2gQzEWt1+cuB/z7cH6KdJd4+b6KlEOrttkkkZm6AsvpiDT5NrP8AvmhIV3ZaL6qJYLhJguxG02NdejXRZBuVwVGe7+AA/v8yRSeKeZ7clE10kxn902sWXbzCpwlQl/aIo7zm//pDBVC2ayfh2bOMzwzHgjhbgEAXzXVFxvyX3Q267kWphlgbAcU36lbnaQH8GAWHDecR0ez4MKbSF3EgA7zsNPPx1xS/Fzw1de9HExG0r9Qs7kk3lyM5qBQIlZ6XSG3WGrwUV2eHDtC8GI+KDFEldA84Oq1+zuB/xNGOnU/ItoHRt1dhgOXAzGcFOHb8gW0Ku/1jn3QEHLQsvuIyXg5OPajzrZkNgjO4WKEEy0mHvEYdk+M/boPJRTNS3eJVAN2gpeugYWudqQ/OFcfaPsQ+0tjVez7EcPdh0PSPgz4gFm3x+8F6jj+5VeUoZROBo+wNjIZ0D/LtnWUhZwaLlxCMcwtYugU62G4OkscIK0G+n2zlCdMUs9ue352mUcWd8JFf8QQi3Q//SpmJUq7H+0IkK0k5eoJ+YR0IAMkKH70wk39La8CxVS6lI+h1EnS6xpRjKSuRi1TSa2+q+p2CvWsYklHljHDbMrVQtaNf2cKPVDz/TotZTxK3g+d9AuglZMaSPpbrOasYBFCO9L/Nuw0WSbP7h41jAuZ3FEs3Ol1F84ll6IkH+nyw1Ubahcqrx2yRdlq9fMENrnv0j1K6bIHob93t/OOX+8t6xwV6Ea2bIo+Su/wPsw1pHAgL//RruP5fjaF+0wUUWcc/90CUV+TT4E60/FgHr++dNrJQpSKl8d65LScoMpVLuVl5g4YZUwE5Y+P3IN4WdnIFihXJjpGYy1ztaDfyDV+LbjKpCg0upzGO9KvH8bpMYo56IpB5J1dUGkIw1gCHpr3PYIhoFoL33KZNMHe2D49jsFO4l3906eUIJ0oyUxB3f6X8zulpLbbDCsl8dp5vW2K4mqyWiqsyi3hR/i2gWOda0x7qR9psuf7oScHDgb+GB5KiapRW/0lnrhwO/9mRumvirUiA3oux+Csj1bsHIrR9MpPoywEgNdBUAAAA" x="66" y="31" width="36" height="37" preserveAspectRatio="xMidYMid meet"/>'
        +path('M20 76h84','#9fb4b6',1)
        +rect(22,81,10,10,'#fff',1,'#9fb4b6')+label(27,89,'1',8,dark)
        +label(63,89,'ねこが ねる',8,dark,600)
        +rect(22,99,10,10,'#fff',1,'#9fb4b6')+label(27,107,'2',8,dark)
        +label(68,107,'いぬが はしる',8,dark,600);
    } else if (id === 'dot-copy-print') {
      sheet = rect(2,19,120,90,'white',5,'#c4d5e0');
      art = path('M62 27v74',rule,1.1,'stroke-dasharray="3 3"')+path('M12 57 32 37 52 57V91H12ZM12 57H52',ink,2.7);
      for (let y of [37,57,74,91]) for (let x of [12,32,52,72,92,112]) art += circle(x,y,2.35,dark);
    } else if (id === 'renrakucho') {
      art = rect(22,17,80,94,'none',1,'#8eacbc')+rect(23,18,78,18,'#edf6fb')+path('M22 36h80M42 36v75M62 17v94M82 36v75','#9fb6c8',.9)+label(82,30,'月',11,ink)+label(42,30,'日',11,ink)+vertical(92,62,'宿題',13,'#7b92a5')+vertical(72,73,'音読',13,'#8fa3b4')+vertical(52,65,'持ち物',13,'#7b92a5')+vertical(32,79,'水筒',13,'#8fa3b4');
    }
    return '<svg aria-hidden="true" class="art-paper" viewBox="0 0 124 128">'+sheet+art+'</svg>';
  }

  function makeAppCard({ app, gradeLabel, favoriteButton, bookmarkButton }) {
    const [, verb, help, ink, bg] = data[app.id] || [
      'その他', app.actionLabel || '開く', gradeLabel, '#08786f', '#def5f3',
    ];
    const article = document.createElement('article');
    article.className = 'app-card';
    article.style.setProperty('--ink', ink);
    article.style.setProperty('--tint', bg);

    const link = document.createElement('a');
    link.className = 'launch-link';
    link.href = app.href;
    link.setAttribute('aria-label', [app.title, verb, app.actionLabel].filter(Boolean).join('：'));
    link.innerHTML = '<div class="thumb">' + paper(app.id, ink) + '</div>' +
      '<div class="copy"><div class="verb"></div><h3></h3><p></p></div>' +
      '<svg class="enter-arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none" width="20" height="20">' +
      '<path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>';
    const title = link.querySelector('h3');
    title.textContent = app.title;
    const suffix = 'マッチング作成';
    if (app.title.endsWith(suffix)) {
      const tail = document.createElement('span');
      tail.textContent = suffix;
      title.textContent = app.title.slice(0, -suffix.length);
      title.append(tail);
    }
    link.querySelector('.verb').textContent = verb;
    link.querySelector('p').textContent = help;

    // Keep action buttons outside the stretched link; preserve handlers and ARIA.
    const buttons = document.createElement('div');
    buttons.className = 'marks';
    favoriteButton.innerHTML = icon.star;
    bookmarkButton.innerHTML = icon.flag;
    for (const button of [favoriteButton, bookmarkButton]) {
      button.title = button.getAttribute('aria-label');
    }
    buttons.append(favoriteButton, bookmarkButton);
    article.append(link, buttons);
    return article;
  }

  function groupCards(list, makeCard) {
    const groups = [];
    for (const name of ['算数', '国語', 'その他']) {
      const entries = list.filter(app => (data[app.id]?.[0] || 'その他') === name);
      if (!entries.length) continue;
      const group = document.createElement('section');
      group.className = 'subject';
      const heading = document.createElement('h2');
      heading.textContent = name === 'その他' ? 'そのほか' : name;
      const deck = document.createElement('div');
      deck.className = 'deck';
      deck.append(...entries.map(makeCard));
      group.append(heading, deck);
      groups.push(group);
    }
    return groups;
  }

  return { makeAppCard, groupCards };
})();
