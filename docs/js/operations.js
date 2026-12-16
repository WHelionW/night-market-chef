/* 店務手冊。裝潢按店面保存，派駐人員於開店時決定，收入在打烊時結清。 */
(function (D) {
  'use strict';
  const banquets = {
    temple:{name:'廟埕平安宴', days:3, tables:3, interval:42, limit:70, reward:600,
      menu:['veg','clam','cabbage'], text:'廟口戲台一開鑼，就從青菜開始上桌。'},
    wedding:{name:'囍宴・花好月圓', days:10, tables:4, interval:34, limit:65, reward:1800,
      menu:['shrimp','cabbage','clam','rice_garlic'], text:'新人逐桌敬茶，蒜香炒飯壓軸。'},
    yearend:{name:'尾牙・海味滿堂', days:25, tables:5, interval:27, limit:58, reward:4500,
      menu:['f_shrimp_pepsalt','s_clam','shrimp_garlic','rice_garlic','st_clam_garlic'], text:'炸、蒸、炒、燉接力，最後一盅熱湯送舊迎新。'}
  };
  const stories = {
    night:{name:'末班車的便當', pair:['ahsheng','azhong'], menu:['veg','rice_garlic'],
      intro:'阿勝趕不上末班車，阿忠從車窗探出頭，說自己正好順路。兩個人約好下班再來吃飯。',
      ending:'阿忠把車錶關了。阿勝拆開一雙竹筷，笑說：「這頓換我載你。」桌上留下兩人畫的夜市路線圖。', keepsake:'手繪夜市路線圖'},
    tide:{name:'菜籃裡的潮汐', pair:['meiyu','haibo'], menu:['cabbage','clam'],
      intro:'美玉姨說高麗菜要等露水乾，海伯卻說蛤蜊得趕在退潮時挖。兩人要比一比誰的食材更甜。',
      ending:'最後一口湯汁都讓高麗菜吸了去。海伯把潮汐表塞進菜籃，預約下一趟清早的市場。', keepsake:'有菜香的潮汐表'},
    desk:{name:'值夜班的小老師', pair:['xiaofang','xiaoan'], menu:['rice_shrimp','cabbage_garlic'],
      intro:'小安把功課攤在隔壁桌。小芳剛下夜班，拿了兩支筷子，示範怎麼把炒飯分成等份。',
      ending:'小安考卷背面多了一張手寫菜單。第一行是「給小芳姐姐，加菜不用錢」。', keepsake:'鉛筆寫的菜單'}
  };
  const decor = {
    wall:['牆面','原木','青瓷','胭脂'],
    table:['桌椅','經典','薄荷綠','琥珀金'],
    lamp:['燈光','自然','金色燈串','紅燈籠'],
    sign:['招牌','簡樸','熱炒上桌','有呷有保庇'],
    tank:['魚缸','海藍','翡翠','珊瑚'],
    ornament:['擺飾','留白','招財貓','雙喜花']
  };
  const jobs = {
    helper:['清潔阿姨','洗碗加快 25%','收桌時間減半'],
    waiter:['外場幫手','送菜加快 25%','優先救急桌'],
    cook2:['二廚','快炒加速 20%','完美率提高到 70%']
  };
  const make = () => ({rooms:{}, unlocks:[], jobs:{}, branches:{}, medals:{}, stories:{}, invite:null});
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const known = (dict,key) => typeof key === 'string' && Object.hasOwn(dict,key);
  const index = k => D.LOCS.some((_,i) => String(i) === k);
  const valid = x => obj(x) && ['rooms','jobs','branches','medals','stories'].every(k => obj(x[k])) &&
    Array.isArray(x.unlocks) && x.unlocks.every(k => Object.keys(decor).some(d => k === d+'2')) &&
    Object.entries(x.rooms).every(([i,r]) => index(i) && obj(r) && Object.entries(r).every(([k,v]) =>
      known(decor,k) && [0,1,2].includes(v) && (v !== 2 || x.unlocks.includes(k+'2')))) &&
    Object.entries(x.jobs).every(([k,v]) => known(jobs,k) && [0,1,2].includes(v)) &&
    Object.entries(x.branches).every(([k,v]) => known(jobs,k) && Number.isInteger(v) && !!D.LOCS[v]) &&
    Object.entries(x.medals).every(([k,v]) => known(banquets,k) && Number.isSafeInteger(v) && v>=0) &&
    Object.entries(x.stories).every(([k,v]) => known(stories,k) && v === true) &&
    (x.invite === null || known(stories,x.invite));
  const affinity = (s,story) => story.pair.every(k => (s.regulars[k]?.aff || 0) >= 3);
  function configure(s,c,available,banquetId) {
    const x=s.ops;
    c.room=x.rooms[s.loc] || {};
    c.specialties={};
    c.dispatch=[];
    for (const k of Object.keys(jobs)) {
      if (!s.up[k]) continue;
      const to=x.branches[k];
      if (s.locs.includes(4) && s.locs.includes(to) && to !== s.loc) {
        c.dispatch.push({k,to,level:s.up[k]});
        c[k]=0;
      } else c.specialties[k]=x.jobs[k] || 0;
    }
    c.helperTip=D.helperTip(c);
    if (c.dispatch.length) c.tipMul += c.helperTip - D.helperTip(s.up);
    if (banquetId !== undefined && !known(banquets,banquetId)) return false;
    const b=banquets[banquetId];
    if (b) {
      if (!known(banquets,banquetId) || s.day < b.days || !b.menu.every(k=>available.includes(k)) || s.boost) return false;
      c.tableLv=Math.max(1,c.tableLv);
      c.banquet={...b,id:banquetId};
      c.menu=b.menu.slice();
      c.featured=[]; // 辦桌固定菜單，當天規劃的主打菜不適用（2026-12-16 交互檢查）
      c.event=null;
      c.regulars=[];
      c.dayLen=D.DAY_LEN;
      c.patMul=1;
      c.difficulty='standard';
      c.winMul=D.curve.winMul(c.day);
    } else {
      const story=stories[x.invite];
      if (story && !x.stories[x.invite] && affinity(s,story) && story.menu.every(k=>available.includes(k))) {
        c.tableLv=Math.max(1,c.tableLv);
        c.invite={...story,id:x.invite};
        c.menu=[...new Set([...story.menu,...c.menu])];
      }
    }
    return true;
  }
  function settle(s,c,r) {
    const lines=[];
    let bonus=0;
    if (c.banquet) {
      const b=c.banquet, count=r.flow.served;
      if (count === b.tables) {
        const marks=s.ops.medals;
        marks[b.id]=(marks[b.id] || 0)+1;
        bonus+=b.reward;
      }
      lines.push(b.name+' · 完席 '+count+'/'+b.tables+' 桌'+(bonus ? ' · 賞金 $'+bonus : ' · 未達全席'));
    }
    if (c.invite && r.storyDone && !s.ops.stories[c.invite.id]) {
      s.ops.stories[c.invite.id]=true;
      s.ops.invite=null;
      lines.push('收到紀念品「'+c.invite.keepsake+'」，回店務手冊讀後續。');
    }
    for (const {k,to,level} of c.dispatch) {
      const value=Math.round(Math.min(r.earned * .08, 20*r.served) * D.LOCS[to].price * level / 10)*10;
      bonus+=value;
      lines.push(D.LOCS[to].name+' · '+jobs[k][0]+' +$'+value);
    }
    s.coins+=bonus;
    return {bonus,lines};
  }
  D.ops={make,valid,configure,settle,affinity,banquets,stories,decor,jobs};
})(window.NM);
