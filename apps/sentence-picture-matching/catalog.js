/* Original vector illustrations created for this worksheet. The catalog is
   deliberately independent of the printing UI so that 学びのにわ can reuse it. */
(function (root) {
  'use strict';
  const ink='#26353c', skin='#f6d8bd', hair='#475168', blue='#b2d7e9', coral='#f6b8a5', green='#c0dbb4', ochre='#edcf8c', white='#fff';
  const line=(d,fill='none',sw=2.6)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round" stroke-linecap="round"/>';
  const ellipse=(x,y,rx,ry,fill,sw=2.2)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+sw+'"/>';
  const rect=(x,y,w,h,fill,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="2.2"/>';
  const circle=(x,y,r,fill=ink,sw=0)=>ellipse(x,y,r,r,fill,sw);
  const group=(t,inside)=>'<g transform="'+t+'">'+inside+'</g>';
  const floor=(x=19,w=162,y=137)=>line('M'+x+' '+y+'h'+w,'none',1.4);
  const head=(mood='calm')=>{
    const eyes=mood==='sleep'?line('M-13 1q4 4 8 0M7 1q4 4 8 0','none',2):mood==='laugh'?line('M-13 -1q4 -5 8 0M7 -1q4 -5 8 0','none',2):circle(-9,0,2.5)+circle(9,0,2.5);
    const mouth=mood==='laugh'?line('M-7 9Q0 19 7 9Z','#86493f',1.5):mood==='cry'?line('M-7 13Q0 3 7 13','none',2):mood==='sleep'?line('M-4 10q4 2 8 0','none',1.5):line('M-5 8q5 5 10 0','none',1.8);
    return ellipse(-22,1,4,7,skin)+ellipse(22,1,4,7,skin)+ellipse(0,0,22,23,skin)+line('M-22 -2Q-26 -20 -9 -25Q15 -31 23 -11L19 0Q9 -5 3 -14Q-3 -6 -10 -4L-17 0Z',hair,2.2)+eyes+mouth;
  };
  const torso=(fill=blue)=>line('M-15 -5Q0 -10 15 -5L20 27Q0 32 -20 27Z',fill);
  const limb=(d,color,w=12)=>line(d,'none',w+3)+('<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>');
  const hand=(x,y)=>circle(x,y,5.6,skin,1.7);
  const shoe=(x,y,r=0)=>group('translate('+x+' '+y+') rotate('+r+')',ellipse(2,0,9,4.8,hair,1.5));
  const cat=ellipse(103,109,49,22,ochre)+line('M145 111Q177 116 168 90Q160 77 151 95','none',7)+line('M45 100L44 70L65 83L88 69L88 91',ochre)+ellipse(66,105,27,23,ochre)+line('M53 104q5 4 10 0M73 104q5 4 10 0M64 112q5 4 10 0','none',1.8)+line('M40 111l-11 -3M41 116l-12 3M92 111l11 -3','none',1.3)+ellipse(77,127,12,5,ochre)+floor(30,148,135)+line('M110 85q9 3 12 10M133 86q8 6 8 14','none',2);
  const dog=floor()+line('M48 88Q28 87 27 64','none',7)+ellipse(95,80,43,25,ochre)+limb('M67 95L48 112L23 108',ochre,11)+limb('M81 98L100 119L122 122',ochre,11)+limb('M117 91L138 113L157 104',ochre,11)+limb('M126 81L148 88L170 80',ochre,11)+ellipse(141,59,31,24,ochre)+ellipse(173,65,17,13,ochre)+ellipse(187,61,5,4,ink)+line('M124 46Q106 32 110 61Q116 79 131 71Z','#b1936f')+circle(151,51,2.8)+line('M162 74q8 4 16 -1','none',1.8)+line('M8 69h24M13 82h18M19 96h13','none',1.8);
  const bird=line('M42 95L12 76L43 73L63 86Z',blue)+ellipse(99,80,50,23,blue)+line('M80 81Q51 47 48 12Q83 24 114 66Q141 38 167 22Q160 54 125 83Z','#e6d7a8')+ellipse(142,64,18,18,blue)+circle(147,59,2.5)+line('M160 62l21 8l-21 5Z',ochre)+line('M116 96l8 7M109 99l6 7','none',2)+line('M12 115h32M154 117h34','none',1.5);
  const rabbit=floor()+ellipse(94,79,31,29,white)+circle(65,82,10,white,2)+line('M83 96q-2 23 27 25l16 -8q-25 -5 -22 -19',white)+limb('M117 82L130 104',white,9)+ellipse(124,57,25,24,white)+group('rotate(-17 117 32)',ellipse(117,23,8,26,white)+ellipse(117,21,3,16,coral,0))+group('rotate(10 135 32)',ellipse(135,23,8,26,white)+ellipse(135,21,3,16,coral,0))+circle(133,53,2.7)+circle(147,62,3,coral,1.3)+line('M139 68q4 4 7 -2','none',1.5)+line('M48 117q12 -11 14 -20M39 106l6 -10','none',1.8);
  const fish=line('M56 75L16 43L16 107Z',coral)+ellipse(111,75,56,33,blue)+line('M75 46Q96 17 127 41Z',blue)+line('M91 101L110 122L129 103Z',blue)+line('M99 73L76 87L108 94Z',white)+circle(147,65,3)+line('M156 83q6 3 12 -2','none',1.8)+circle(177,46,5,white,1.8)+circle(187,33,3,white,1.5)+line('M9 20q10 -5 20 0t20 0t20 0M128 124q10 -4 20 0t20 0t20 0','none',1.5);
  const elephant=floor()+limb('M69 101L54 126','#b9ccd3',21)+limb('M91 107L99 134','#b9ccd3',21)+limb('M123 100L143 134','#b9ccd3',21)+limb('M147 93L160 119','#b9ccd3',21)+ellipse(89,80,52,37,'#b9ccd3')+line('M39 76q-17 9 -15 30','none',4)+line('M23 105l-6 5','none',4)+ellipse(143,62,30,29,'#b9ccd3')+line('M161 71Q174 85 173 105Q173 116 184 111L190 105L190 115Q174 134 159 120Q148 111 150 78Z','#b9ccd3')+ellipse(128,66,21,26,'#cedde2')+circle(155,54,2.6)+line('M159 77q8 0 13 8','none',1.6);
  const centered=(mood,fill=blue)=>floor(55,90,138)+group('translate(100 85)',limb('M-10 24v22',hair,13)+limb('M10 24v22',hair,13)+shoe(-12,50)+shoe(10,50)+limb('M-15 2l-15 20',skin,8)+limb('M15 2l15 20',skin,8)+hand(-30,23)+hand(30,23)+torso(fill)+group('translate(0 -32)',head(mood)));
  const laughs=centered('laugh',green)+line('M61 26L50 18M140 26l12 -9M65 13l-6 -8M136 13l6 -8','none',2.2);
  const cries=centered('cry',coral)+line('M88 55q-8 12 -3 17q7 1 8 -5Z','#b7d9ec',1.3)+line('M112 55q-7 12 -2 17q7 1 8 -5Z','#b7d9ec',1.3);
  const sits=floor(38,125,138)+rect(98,53,45,58,'#e7c99e',4)+rect(72,104,76,9,'#e7c99e',2)+line('M78 113v24M142 113v24','none',5)+limb('M103 91L70 105L56 132',hair,14)+limb('M111 96L83 111L77 134',hair,14)+shoe(52,134)+shoe(73,135)+group('translate(101 77)',torso(green)+group('translate(-4 -29)',head())+limb('M-12 3L-28 13L-39 25',skin,9)+hand(-39,25));
  const stands=floor(35,140,138)+rect(43,77,46,35,'#e7c99e',3)+line('M48 113v24M83 113v24','none',4)+limb('M105 98L93 111L100 133',hair,13)+limb('M120 99L134 111L130 133',hair,13)+shoe(100,135)+shoe(130,135)+group('translate(107 76) rotate(-10)',torso(blue)+group('translate(0 -31)',head())+limb('M-17 3L-26 25',skin,9)+hand(-26,25)+limb('M17 3L29 19',skin,9)+hand(29,19))+line('M162 107V52M152 63l10 -11l10 11','none',3);

  const dance=floor(48,110,137)+limb('M83 104L58 118L45 106',hair,12)+limb('M102 106L116 135',hair,13)+shoe(43,105,-15)+shoe(116,135)+group('translate(96 78) rotate(-15)',limb('M-17 2L-33 -15L-39 -33',skin,9)+limb('M17 2L34 -22L36 -36',skin,9)+hand(-39,-34)+hand(36,-36)+torso(coral)+group('translate(0 -31)',head('laugh')))+line('M43 65q-11 6 -13 17M156 61q15 9 16 18','none',1.8);
  const reading=floor(40,116,137)+group('translate(100 83)',limb('M-10 24l-33 24L-7 48',hair,13)+limb('M10 24l33 24L7 48',hair,13)+torso(green)+group('translate(0 -31)',head())+limb('M-15 3L-34 23L-20 26',skin,9)+limb('M15 3L34 23L20 26',skin,9)+line('M0 17L-33 6V41L0 51L33 41V6Z',white)+line('M0 17v34M-26 17l19 6M-26 25l19 6M8 23l18 -6M8 31l18 -6','none',1.4)+hand(-32,28)+hand(32,28));
  const writing=floor(25,150,138)+rect(32,88,125,8,'#e8cda4',2)+line('M41 95v42M149 95v42','none',5)+group('translate(86 68)',torso(blue)+group('translate(0 -27) rotate(15)',head())+limb('M-16 2L-21 21L-4 25',skin,9)+hand(-4,25)+limb('M17 5L31 23L38 12',skin,9)+hand(38,12))+line('M97 84L139 73L155 84L108 92Z',white)+line('M112 68L133 90','none',5)+line('M133 90l-3 -9l-6 6Z',ochre,1.2)+line('M117 83l8 -2','none',1.2);
  const drinking=floor(51,105,137)+group('translate(94 82)',limb('M-10 23v23',hair,13)+limb('M10 23v23',hair,13)+shoe(-10,52)+shoe(10,52)+torso(coral)+group('translate(0 -30) rotate(-10)',head())+limb('M-16 4l-14 21',skin,9)+limb('M16 3L43 -4L29 -27',skin,10)+group('translate(31 -22) rotate(-55)',line('M-11 -14H11L8 12H-8Z',blue)+line('M-7 2H7','none',1.3))+hand(38,-13));
  const eating=floor(41,118,138)+group('translate(92 82)',limb('M-10 24v22',hair,13)+limb('M10 24v22',hair,13)+shoe(-10,51)+shoe(10,51)+torso(green)+group('translate(0 -30)',head())+limb('M-15 3l-15 20',skin,9)+limb('M16 4L35 0L20 -20',skin,9)+circle(22,-16,11,'#e99b8d',2.1)+line('M22 -27q-3 -7 2 -9M24 -30q8 -7 12 -2q-3 4 -12 2',green,1.6)+hand(28,-9));
  const bowing=floor(43,122,138)+limb('M81 92L80 132',hair,14)+limb('M102 95L101 132',hair,14)+shoe(79,135)+shoe(102,135)+group('translate(104 83) rotate(63)',torso(blue)+limb('M14 5l5 24',skin,9)+hand(19,30)+group('translate(0 -31)',head()))+line('M153 26q19 8 19 28','none',2)+line('M166 46l6 9l5 -10','none',2);
  const climb=Array.from({length:5},(_,i)=>line('M134 '+(25+i*25)+'h34','none',3)).join('')+line('M134 12v126M168 12v126','none',5)+limb('M98 93l30 9L137 125',hair,13)+shoe(143,124)+limb('M104 93l10 -14L136 76',hair,13)+shoe(142,76)+group('translate(102 66) rotate(12)',torso(ochre)+group('translate(0 -32)',head())+limb('M15 1L31 -10L36 -40',skin,9)+limb('M-14 2l-11 18L36 18',skin,9))+hand(139,30)+hand(140,84)+floor(25,150,139);
  const rows=[
    ['cat-sleep','ねこが ねる',cat],['dog-run','いぬが はしる',dog],['bird-fly','とりが とぶ',bird],
    ['rabbit-hop','うさぎが はねる',rabbit],['fish-swim','さかなが およぐ',fish],['elephant-walk','ぞうが あるく',elephant],
    ['child-laugh','こどもが わらう',laughs],['child-cry','こどもが なく',cries],['child-sit','こどもが すわる',sits],
    ['child-stand','こどもが たつ',stands],['child-dance','こどもが おどる',dance],['child-read','こどもが よむ',reading],
    ['child-write','こどもが かく',writing],['child-drink','こどもが のむ',drinking],['child-eat','こどもが たべる',eating],
    ['child-bow','こどもが おじぎする',bowing],['child-climb','こどもが のぼる',climb]
  ];
  root.SentencePictureCatalog=Object.freeze(rows.map(([id,text,body]) => Object.freeze({id,text,level:1,art:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" role="img">'+body+'</svg>'})));
})(typeof window === 'undefined'?globalThis:window);
