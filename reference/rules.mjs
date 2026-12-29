import data from '../assets/data.json' with { type: 'json' };

// 唯一随机源是存档中的 seed。展示层的帧数、镜头和输入速度都不参与计算。
const { campaign, workshop, random, limits } = data;
for (const value of [...Object.values(data.cards), ...data.orders]) Object.freeze(value);
export const cards = Object.freeze(data.cards);
export const orders = Object.freeze(data.orders);
export const kind = id => typeof id === 'string' ? id[0] : undefined;

export function initial(seed = 7, scenario = 'campaign') {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new RangeError('种子需为非负安全整数');
  if (!['campaign', 'workshop'].includes(scenario)) throw new RangeError('存档类型未知');
  const checkpoint = scenario === 'workshop';
  const owned = [...(checkpoint ? workshop.owned : campaign.owned)];
  const completed = orders[workshop.round - 1];
  return {
    scenario, seed: seed % random.modulus, phase: checkpoint ? 'shop' : 'play',
    round: checkpoint ? workshop.round : 1,
    heat: checkpoint ? completed.heat : limits.startHeat,
    glaze: checkpoint ? completed.glaze : limits.startGlaze,
    remaining: checkpoint ? 0 : limits.actions,
    swaps: checkpoint ? 0 : limits.swaps,
    coins: checkpoint ? workshop.coins : 0,
    owned, hand: checkpoint ? [] : [...owned], pile: [], discard: [],
    stock: checkpoint ? [...workshop.stock] : [], receipts: [], reason: ''
  };
}

// 以下带 InPlace 后缀的函数只操作已经复制的状态。牌堆从数组左侧依次抽取。
function shuffleInPlace(s) {
  for (let i = s.pile.length - 1; i > 0; i--) {
    s.seed = (random.multiplier * s.seed + random.increment) % random.modulus;
    const j = s.seed % (i + 1);
    [s.pile[i], s.pile[j]] = [s.pile[j], s.pile[i]];
  }
}

function drawInPlace(s, count) {
  for (let i = 0; i < count; i++) {
    if (s.pile.length === 0) {
      if (s.discard.length === 0) break;
      s.pile = s.discard;
      s.discard = [];
      shuffleInPlace(s);
    }
    s.hand.push(s.pile.shift());
  }
}

// 供验收页在任意分堆位置独立重放。不会因刚好抽完一堆而提前消耗随机数。
export function draw(state, count = 1) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('抽牌数量无效');
  const next = structuredClone(state);
  drawInPlace(next, count);
  return next;
}

function openInPlace(s) {
  s.phase = 'play';
  s.round++;
  s.heat = limits.startHeat;
  s.glaze = limits.startGlaze;
  s.remaining = limits.actions;
  s.swaps = limits.swaps;
  s.stock = [];
  s.hand = [];
  if (s.scenario === 'workshop') {
    // 教学存档保留跨堆边界。优先区按给定牌号排列，其余牌维持购入顺序。
    s.pile = workshop.pilePriority.filter(id => s.owned.includes(id));
    s.discard = s.owned.filter(id => !s.pile.includes(id));
  } else {
    s.pile = [...s.owned];
    s.discard = [];
    shuffleInPlace(s);
  }
  drawInPlace(s, limits.hand);
}

export function preview(state, id) {
  let { heat, glaze } = state;
  const deny = reason => ({ ok: false, reason, heat: state.heat, glaze: state.glaze });
  if (state.phase !== 'play') return deny('当前不能出牌');
  if (!state.hand.includes(id)) return deny('手里没有这张牌');
  switch (kind(id)) {
    case 'W': heat += 3; break;
    case 'B': heat--; glaze++; break;
    case 'V': heat -= 2; break;
    case 'E': heat += 1 + glaze; break;
    case 'S':
      if (heat < 4 || heat > 6) return deny('青盐需要炉温在4至6之间');
      heat--; glaze += 2; break;
    case 'P': heat += 4; break;
    case 'F': glaze++; break;
    case 'T': heat++; glaze++; break;
    case 'M': heat += 2; break;
    case 'R': heat -= 3; glaze++; break;
    case 'G':
      if (!glaze) return deny('金砂需要至少一层釉');
      heat++; glaze++; break;
    case 'C':
      if (heat < 5) return deny('铜绿需要炉温至少为5');
      glaze += 2; break;
    default: return deny('未知牌种');
  }
  if (heat < 0) return deny('炉温不能低于0');
  // 过热是合法出牌的失败结果，允许玩家承担风险。
  return { ok: true, reason: heat > limits.maxHeat ? '会烧坏器物' : '', heat, glaze };
}

function settleInPlace(s) {
  const order = orders[s.round - 1];
  if (s.heat > limits.maxHeat) {
    s.phase = 'lost';
    s.reason = '炉温超过8，器物烧坏';
  } else if (s.remaining === 0) {
    if (s.heat !== order.heat || s.glaze !== order.glaze) {
      s.phase = 'lost';
      s.reason = '行动用尽，温度或釉层未达订单要求';
      return;
    }
    s.coins += order.reward;
    if (s.round === orders.length) {
      s.phase = 'won';
      s.reason = '梅瓶出炉，烧制完成';
      return;
    }
    // 商店只用 owned 确认可售及可移除实体，下一炉重新发牌。
    s.phase = 'shop';
    s.hand = [];
    s.pile = [];
    s.discard = [];
    s.swaps = 0;
    s.stock = campaign.shops[s.round - 1].map(base => {
      let id = base;
      for (let n = 2; s.receipts.some(tx => tx.type === 'buy' && tx.id === id); n++) {
        id = base + n;
      }
      return id;
    });
  }
}

const accept = (state, reason = '') => ({ ok: true, reason, state });
const deny = (state, reason) => ({ ok: false, reason, state });

function transact(state, { type, id, tx }) {
  if (!(typeof tx === 'string' && tx.trim()) && !Number.isSafeInteger(tx)) {
    return deny(state, '缺少有效的交易编号');
  }
  // 先读回执再检查阶段。换炉后收到的同一笔请求也不能再次扣钱或加牌。
  const receipt = state.receipts.find(item => item.tx === tx);
  if (receipt) {
    return receipt.type === type && receipt.id === id
      ? accept(state, '交易已处理') : deny(state, '交易编号已用于其他操作');
  }
  if (state.phase !== 'shop') return deny(state, '当前不在商店');
  const buying = type === 'buy';
  if (buying && !state.stock.includes(id)) return deny(state, '商店没有这张牌');
  if (!buying && !state.owned.includes(id)) return deny(state, '牌库没有这张牌');
  if (!buying && state.owned.length <= limits.minOwned) return deny(state, '至少保留三张牌');
  const cost = buying ? cards[kind(id)].cost : limits.removeCost;
  if (state.coins < cost) return deny(state, '钱币不足');
  const s = structuredClone(state);
  s.coins -= cost;
  if (buying) {
    s.stock.splice(s.stock.indexOf(id), 1);
    s.owned.push(id);
  } else {
    s.owned.splice(s.owned.indexOf(id), 1);
  }
  s.receipts.push({ tx, type, id, cost, round: s.round });
  return accept(s);
}

export function step(state, action) {
  const { type, id } = action ?? {};
  if (type === 'buy' || type === 'remove') return transact(state, action);
  if (type === 'next') {
    if (state.phase !== 'shop') return deny(state, '当前不能开下一炉');
    const s = structuredClone(state);
    openInPlace(s);
    return accept(s);
  }
  if (type !== 'play' && type !== 'swap') return deny(state, '未知操作');
  if (state.phase !== 'play') return deny(state, '当前不能操作手牌');
  if (!state.hand.includes(id)) return deny(state, '手里没有这张牌');
  if (type === 'swap') {
    if (state.swaps === 0) return deny(state, '本炉换牌次数已用尽');
    if (!state.pile.length && !state.discard.length) return deny(state, '两个牌堆都已空');
  }
  const result = type === 'play' ? preview(state, id) : null;
  if (result && !result.ok) return deny(state, result.reason);
  const s = structuredClone(state);
  s.hand.splice(s.hand.indexOf(id), 1);
  s.discard.push(id);
  if (type === 'swap') {
    s.swaps--;
    drawInPlace(s, 1);
  } else {
    s.heat = result.heat;
    s.glaze = result.glaze;
    s.remaining--;
    settleInPlace(s);
  }
  return accept(s);
}
