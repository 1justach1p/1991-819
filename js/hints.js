/* 1991 · 八一九 —— 提示：局势建议（游戏中按 H）与结局复盘
   第一次失败之后解锁。只读状态，不改变任何数值。 */
(function (root) {
'use strict';
const D = root.D, C = root.C;
/* 人数：一万以下写整数，一万以上写“1.2 万人” */
const ppl = n => (n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万人' : n + ' 人');

/* 本回合结束时判定人群用的门槛（与 core.js 的 endTurn 一致） */
const crowdLine = s => {
  const t = s.turn + 1;
  if (t < 5) return 0;
  return t >= 13 && !s.assaultDone ? 10000 : 6000;
};
const nightNext = s => !!(D.TURNS[s.turn] && D.TURNS[s.turn].night);

/* 某个行动现在还指望得上吗：地点在地图上、没用过（一次性的）、前提满足。冷却和指令不算 */
const usable = (s, locId, actId) => {
  const l = C.loc(locId);
  if (!l || !C.visible(s, l)) return false;
  const a = C.acts(s, l).find(x => x.id === actId);
  if (!a) return false;
  if (a.once && s.used[C.actKey(l, a)]) return false;
  return !a.req || !!a.req(s);
};
const list = parts => parts.filter(Boolean).join('、');

/* ---------- 局势建议：返回 [{ c: 'b'|'w'|'g', t }]，按紧急程度排序 ---------- */
C.advice = function (s) {
  const out = [], add = (c, t) => out.push({ c, t });
  const gk = C.isGK(s);
  const line = crowdLine(s);
  const a = C.atk(s), d = C.dfn(s);
  if (!gk && s.f.finale) {
    add('g', '委员会已经垮了。剩下的是收场：凌晨三点什么也不会发生，然后是撤军、非常会议、飞往福罗斯。这几个回合白宫不会再有危险。' +
      (usable(s, 'republics', 'treaty') ? '还来得及“承诺重开联盟条约谈判”。' : ''));
  } else if (!gk) {
    if (line && s.crowd < line * 1.7)
      add(s.crowd < line * 1.2 ? 'b' : 'w', '白宫前只有 ' + ppl(s.crowd) + '。本回合结束时少于 ' + ppl(line) + '，人群就会散去。' +
        (nightNext(s) ? '夜里会走掉三成多的人。' : '') + '对策：去莫斯科市政府“号召市民上街”，在白宫“分发食物和雨衣”。');
    if (s.leg <= 25) add(s.leg <= 15 ? 'b' : 'w', '合法性只剩 ' + s.leg + '，降到 10 就输了。' +
      list(['签署总统令', '在华盛顿“接受CNN采访”', usable(s, 'kremlin', 'medical') && '在克里姆林宫“要求公布总统病历”']) + '都能补回来。');
    if (!s.assaultDone && s.turn < 14 && s.storm >= 70)
      add('b', '强攻准备已经 ' + s.storm + '。夜里到了 100，委员会会提前动手。' +
        list(['联络“阿尔法”军官', usable(s, 'mod', 'grachev') && '争取格拉乔夫', usable(s, 'mvd', 'gromov') && '争取格罗莫夫']) + '都能压低它。');
    if (!s.assaultDone && s.turn >= 8 && s.turn <= 14) {
      if (a >= C.REFUSE) add('w', '如果今晚强攻，进攻力量是 ' + a + '（不到 ' + C.REFUSE + ' 就没人执行）。卢比扬卡的倾向超过 20 能让进攻力量减 10；格罗莫夫、格拉乔夫、沙波什尼科夫各减一点。');
      else add('g', '进攻力量 ' + a + '，低于 ' + C.REFUSE + '：就算下令，特种部队也会拒绝。');
      if (a >= C.REFUSE && d < a) add('w', '防御力量 ' + d + '：人群（每六千人 +1）、工事、倒戈的坦克和第60号总统令（科贝茨，+8）都算数。');
    }
    if (!s.f.intel && s.turn >= 2 && !s.assaultDone) add('w', '你还看不到“雷霆”评估。去卢比扬卡“启用内线”。');
    if (s.voice < 15) add('w', '舆论只有 ' + s.voice + '，人群来得慢。' +
      list([usable(s, 'wh', 'radio') && '架设白宫电台（之后每回合 +3）', s.f.echoOff ? '在莫斯科回声“恢复播出”' : '在莫斯科回声“现场连线白宫”', '争取奥斯坦基诺的技术人员']) + '。');
    if (s.turn >= 16 && s.res <= 30 && !s.win) add('g', '委员会决心已经降到 ' + s.res + '：可以在福罗斯派代表团，直接结束政变。');
    else if (s.turn >= 12 && s.res > 60) add('w', '委员会决心还有 ' + s.res + '。撑到最后时如果还高于 60，部队会再强攻一次。');
    if (s.f.reserve) {
      const age = C.reserveAge(s);
      if (age < C.URAL_AGE) add('n', '乌拉尔的备用指挥所还要 ' + (C.URAL_AGE - age) + ' 个回合才接得通各州的线路；在那之前白宫失守，它帮不上忙。');
      else if (s.leg < C.URAL_LEG) add('w', '合法性只有 ' + s.leg + '：低于 ' + C.URAL_LEG + '，外省不会认乌拉尔的备用政府。');
    }
  } else {
    if (s.res <= 35) add(s.res <= 20 ? 'b' : 'w', '委员会决心只剩 ' + s.res + '，归零就失败。在克里姆林宫召开委员会会议、去国防部给亚佐夫打气。');
    if (line) {
      if (s.crowd < line * 1.6) add('g', '白宫前只有 ' + ppl(s.crowd) + '：本回合结束时少于 ' + ppl(line) + '，人群就散了——这本身就是你的胜利。夜里用宵禁、巡逻和最后通牒。');
      else if (s.crowd > 40000) add('w', '白宫前有 ' + ppl(s.crowd) + '。人越多，街垒越牢，强攻越难；切断市政府的供应、查封回声电台能让来的人变少。');
    }
    if (s.leg <= 25) add('g', '白宫的合法性只剩 ' + s.leg + '：降到 10，外省就会倒向你。继续' +
      list(['播放拥护电报', !s.dec.gVoid && '宣布俄罗斯总统令无效']) + '。');
    if (!s.assaultDone && s.turn <= 14) {
      // 没有书面命令就下令，执行者会犹豫：按下令之后的局面估算
      const pen = !s.f.written && D.GKS && D.GKS.nowrit;
      const c = pen ? C.after(s, pen) : s, a2 = C.atk(c), d2 = C.dfn(c);
      const p = Math.round((1 - C.holdChance(c)) * 100);
      const note = pen ? '（没有书面命令：下令时强攻准备先降 15，进攻力量约 ' + a2 + '）' : '';
      if (a2 < C.REFUSE) add('b', '进攻力量 ' + a + note + '，低于 ' + C.REFUSE + '：现在下令，“阿尔法”会拒绝。给“阿尔法”军官做工作（卢比扬卡倾向越低越好）、调部队进城' + (pen ? '，并拿到书面命令' : '') + '。');
      else add(p >= 60 ? 'g' : 'w', '若强攻：进攻 ' + a2 + ' 对防御 ' + d2 + note + '，拿下白宫的把握约 ' + p + '%。凌晨三点由你下令；夜里强攻准备到 100，部队会提前动手。');
    }
    if (s.f.party && s.hard >= 35) add(s.hard >= 55 ? 'b' : 'w', '强硬派的分量 ' + s.hard + '：到了 60，就算赢了，掌权的也不再是你们；到了 100，他们会自己动手。' +
      (usable(s, 'oldsq', 'calm') ? '老广场可以“让书记处转为观望”。' : '别再让老广场发电报、组织集会了。'));
    if (s.f.lukyanov || s.f.soyuz || s.dec.gSoviet) {
      const miss = [!s.f.lukyanov && '卢基扬诺夫的决定（克里姆林宫）', !s.dec.gSoviet && '“提请最高苏维埃确认”（委员会决定）', !s.f.soyuz && '“联盟”议员团（老广场）'].filter(Boolean);
      add('w', '想撑到8月26日的最高苏维埃会议：' + (miss.length ? '还缺 ' + miss.join('、') + '；' : '') + '最后一回合结束时委员会决心要达到 50，而且街上没有流过血。');
    }
  }
  if (s.f.repShown && s.sep >= 55) {
    const fix = gk ? (usable(s, 'republics', 'promise') ? '“答应联盟条约照常谈”能让它回落。' : '')
      : usable(s, 'republics', 'nazarbayev') ? '“请纳扎尔巴耶夫表态”能让它回落。'
      : usable(s, 'republics', 'treaty') ? '“承诺重开联盟条约谈判”能让它回落。' : '';
    add(s.sep >= 80 ? 'b' : 'w', '离心倾向 ' + s.sep + '：到了 100，各共和国就不再等了，两边都输。' +
      (gk ? '流血、长时间的僵持和对共和国施压都会推高它。' : '长时间的僵持、委员会对各共和国的施压和被击退的强攻都会推高它。') + fix);
  }
  if (s.orders > 0 && out.length < 4) add('n', '本回合还有 ' + s.orders + ' 条指令。');
  const dec = C.decrees(s).filter(x => C.decStatus(s, x).ok).length;
  if (dec && s.orders > 0) add('n', '有 ' + dec + ' 份' + (gk ? '委员会决定' : '总统令') + '可以签署（按 D）。');
  if (!out.length) add('g', '局势暂时稳定。');
  const order = { b: 0, w: 1, g: 2, n: 3 };
  return out.sort((x, y) => order[x.c] - order[y.c]);
};

/* ---------- 规则要点（提示面板下半部分） ---------- */
C.rules = function (s) {
  return C.isGK(s) ? [
    '失败：委员会决心归零；或者白宫撑过了最后一回合（那时决心不高于 60——高于 60，部队会再强攻一次）。',
    '胜利：白宫被强攻拿下；白宫前的人散了（19日晚起少于六千，20日夜里强攻前少于一万）；白宫的合法性降到 10；扣押叶利钦；让戈尔巴乔夫签字。',
    '8月21日凌晨三点由你决定是否执行“雷霆”；夜里强攻准备到 100，部队会提前动手。进攻力量不到 20，特种部队会拒绝；没有书面命令就下令，强攻准备会先降 15。巷战的运气是正负 35。',
    '委员会议而不决也会垮：一整个回合不下任何指令，决心减 ' + C.IDLE_RES + '。',
  ] : [
    '失败：白宫被强攻拿下；白宫前的人散了（19日晚起少于六千，20日夜里强攻前少于一万）；合法性降到 10。',
    '胜利：委员会决心归零（8月20日夜里以后归零，对局不会马上结束，还要把撤军、非常会议、飞往福罗斯走完，这期间白宫不会再输）；或者8月21日中午以后决心降到 30 或更低时派代表团飞往福罗斯；或者撑到最后（那时决心不高于 60）。',
    '8月21日凌晨三点，强攻准备达到 50 就会动手（夜里到 100 会提前）；进攻力量不到 20，特种部队会拒绝执行。防御力量 = 工事 ×0.3 + 每六千人 1（最多算十五万人）+ 倒戈坦克 ×0.6 + 科贝茨 8，巷战的运气是正负 35。',
  ];
};

/* ---------- 结局复盘：返回若干段文字 ---------- */
const HINTS = {
  union: '有一个结局，需要福罗斯的电话、各共和国的信任，以及一个没有人死去的夜晚。',
  noblood: '隧道里的那一夜，不一定非要有人死。',
  ural: '白宫不是俄罗斯政府唯一的地方。留意第62号总统令——备用指挥所要趁早启用，外省也得还认俄罗斯政府。',
  split: '莫斯科之外还有十四个共和国。它们不会永远等下去。',
  soviet: '最高苏维埃定于8月26日开会。如果委员会能撑到那一天……',
  junta: '老广场上的人比你们更强硬。他们的分量太重，会发生什么？',
};
C.review = function (s, id, found) {
  const gk = C.isGK(s), out = [];
  // 尾声的结局：说明这一段怎么判定，再数一数这个尾声的结局找到了几个
  if (s.ep && s.ep.end) {
    const E = C.epiDef(s), pre = 'ep_' + s.ep.id + '_';
    out.push(...E.review(s));
    const all = Object.keys(E.endings), got = all.filter(x => found.includes(pre + x) || x === s.ep.end);
    out.push(E.name + '：已发现 ' + got.length + ' / ' + all.length + ' 个结局。');
    const next = all.find(x => !got.includes(x));
    if (next && E.clues && E.clues[next]) out.push('线索：' + E.clues[next]);
    return out;
  }
  if (!gk) {
    if (id === 'lose_crowd' || (id === 'ural' && s.lose === 'lose_crowd'))
      out.push('人群散去了。19日晚上起，每回合结束时白宫前少于六千人就会失败；20日夜里、强攻之前要有一万人。夜里一回合会走掉三成多的人，下雨和宵禁走得更多。对策：莫斯科市政府“号召市民上街”（白天 +4500）；夜里用“分发食物和雨衣”、市府食堂留住人；舆论越高，来的人越多——白宫电台、回声电台、让坦克上的演讲上《时间》节目。');
    if (id === 'lose_storm' || (id === 'ural' && s.lose === 'lose_storm'))
      out.push('白宫被攻陷了（进攻 ' + (s.th ? s.th.a : '?') + '，防御 ' + (s.th ? s.th.d : '?') + '）。强攻在21日凌晨三点发生（强攻准备达到 50 时），夜里强攻准备到 100 也会提前发生。最好的办法是让进攻力量低于 20——特种部队会拒绝执行：把卢比扬卡的倾向拉到 20 以上（进攻力量减 10），争取格罗莫夫、格拉乔夫、沙波什尼科夫；同时压低委员会决心和强攻准备。防御靠工事、人群、倒戈坦克和第60号总统令。');
    if (s.f.reserve && id !== 'ural' && (s.lose === 'lose_storm' || s.lose === 'lose_crowd'))
      out.push('乌拉尔的备用指挥所没能接上：' + (C.reserveAge(s) < C.URAL_AGE ? '它启用得太晚，各州的线路还没有接通（启用之后要过 ' + C.URAL_AGE + ' 个回合）。' : '白宫失守时合法性只有 ' + s.leg + '，低于 ' + C.URAL_LEG + '，外省不认这个政府。'));
    if (id === 'lose_leg')
      out.push('合法性降到了 10。委员会每回合都在宣传，合法性高于 55 以后还会自然回落。第59号总统令（+6）、CNN采访、要求公布总统病历、支持索布恰克、白宫的紧急会议都能补；别去美国大使馆。');
    if (id === 'split') out.push('离心倾向到了 100。长时间的僵持（委员会决心一直很高）、委员会对各共和国的施压、被击退的强攻都会推高它，声援波罗的海也会。请纳扎尔巴耶夫表态、承诺重开条约谈判能让它回落。');
  } else {
    if (id === 'lose') out.push({
      collapse: '委员会决心归零了。白宫前的人群、舆论、军队的动摇和合法性都在消耗它；在克里姆林宫开会、给亚佐夫打气能补回来。',
      held: '白宫撑过了最后一回合，而委员会的决心已经不高于 60。决心高于 60 时，部队会在最后再强攻一次。',
      refused: '强攻的命令没有人执行：进攻力量低于 20。给“阿尔法”军官做工作、把卢比扬卡的倾向压低、调部队进城、召回瓦连尼科夫；下令之前先拿到书面命令。',
      repelled: '强攻被打退了：防御太强。先用宵禁、巡逻、最后通牒让人群变少，切断市政府的供应让工事变弱，再动手。',
    }[s.win] || '委员会撑不下去了。');
    if (id === 'junta') out.push('强硬派的分量太重了（' + s.hard + '）。密电、集会、召回瓦连尼科夫都会让它上升；老广场的“让书记处转为观望”能把它压下去。');
    if (id === 'split') out.push('离心倾向到了 100。要求各共和国实行紧急状态、流血和长时间的僵持都会推高它；“答应联盟条约照常谈”能让它回落。');
  }
  const all = C.HIDDEN[gk ? 'gk' : 'wh'];
  const got = all.filter(x => found.includes(x) || x === id);
  out.push('隐藏结局：已发现 ' + got.length + ' / ' + all.length + '。');
  if (C.epiAvail(s)) out.push('这个结局后面还有尾声：结局页上的“尾声”可以接着玩下去。');
  const next = all.find(x => !got.includes(x));
  if (next) out.push('线索：' + HINTS[next]);
  return out;
};

})(typeof window !== 'undefined' ? window : globalThis);
