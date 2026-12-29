import test from 'node:test';
import assert from 'node:assert/strict';
import fixtures from './routes.json' with { type: 'json' };
import { cards, orders, initial, preview, step, draw, kind } from '../reference/rules.mjs';

// 所有失败均带需求、动作或牌号。保留输入副本，以免原地修改掩盖差异。
function equal(actual, expected, label) {
  assert.deepStrictEqual(actual, expected, label +
    '\n期望 ' + JSON.stringify(expected) + '\n实值 ' + JSON.stringify(actual));
}

const play = id => ({ type: 'play', id });
const swap = id => ({ type: 'swap', id });
const buy = (id, tx) => ({ type: 'buy', id, tx });
const remove = (id, tx) => ({ type: 'remove', id, tx });
const next = { type: 'next' };
const work = () => initial(7, 'workshop');
const first = [play('W1'), play('B'), play('E')];

function apply(state, action, label, accepted = true) {
  const before = structuredClone(state);
  const at = label + ' ' + JSON.stringify(action);
  const result = step(state, action);
  equal(state, before, at + ' 输入不变');
  equal(result.ok, accepted, at + ' ' + result.reason);
  if (!accepted) {
    equal(result.state, before, at + ' 拒绝后状态不变');
    equal(Boolean(result.reason), true, at + ' 给出理由');
  }
  const s = result.state;
  equal(new Set(s.owned).size, s.owned.length, at + ' 牌号唯一');
  if (s.phase !== 'shop') {
    equal([...s.hand, ...s.pile, ...s.discard].sort(), [...s.owned].sort(), at + ' 全副牌守恒');
  }
  return s;
}

function run(label, start, ...actions) {
  return actions.reduce((s, action, i) => apply(s, action, label + ' 第' + (i + 1) + '步'), start);
}

// changes 只列出预期变化的字段，其余字段继承上一步的期望，而非程序输出。
function replay(label, fixture, branch = []) {
  let expected = fixture.start;
  let s = initial(expected.seed, expected.scenario);
  equal(s, expected, label + ' 第0步 初始状态');
  const frames = [s];
  for (const [i, { action, changes, reject }] of [...fixture.steps, ...branch].entries()) {
    const at = label + ' 第' + (i + 1) + '步 ' + JSON.stringify(action);
    s = apply(JSON.parse(JSON.stringify(s)), action, at, !reject);
    expected = { ...expected, ...changes };
    equal(s, expected, at);
    frames.push(s);
  }
  return frames;
}

test('R01 首手可追踪到实体，三个目标与十二种牌齐备', () => {
  equal(initial(), fixtures.campaign.start, 'R01 默认开局');
  equal(work(), fixtures.workshop.start, 'R01 固定商店');
  equal(['W1', 'W2', 'S', 'S2'].map(kind), ['W', 'W', 'S', 'S'], 'R01 同名牌');
  equal(orders.map(o => [o.name, o.heat, o.glaze, o.reward]),
    [['抱月瓶',6,1,5], ['莲口盏',5,2,5], ['梅瓶',7,2,8]], 'R01 订单');
  equal(Object.keys(cards).sort(), [...'WBVESPFTMRGC'].sort(), 'R01 牌种');
  equal(['S','P','F','T','M','R','G','C'].map(id => cards[id].cost),
    [3,2,1,3,2,2,3,3], 'R01 价格');
  const a = initial();
  a.hand.pop();
  a.owned.pop();
  equal(initial(), fixtures.campaign.start, 'R01 重开无残留');
});

test('R02 十二种效果与条件边界，预览不得修改输入', () => {
  // 每组分别是牌号、初始温釉、预期温釉。缺少后两项代表拒绝。
  for (const [id, heat, glaze, h, g] of [
    ['W1',5,0,8,0], ['W2',6,0,9,0], ['B',1,1,0,2], ['B',0,1],
    ['V',2,0,0,0], ['V',1,0], ['E',1,3,5,3], ['E',2,0,3,0],
    ['S',3,0], ['S',4,0,3,2], ['S2',6,1,5,3], ['S',7,0],
    ['P',4,0,8,0], ['F',3,1,3,2], ['T',4,0,5,1], ['M',3,1,5,1],
    ['R',2,0], ['R',3,0,0,1], ['G',3,0], ['G',3,1,4,2],
    ['C',4,0], ['C',5,0,5,2]
  ]) {
    const hand = [id, ...['W1','V','B'].filter(other => other !== id).slice(0,2)];
    const state = { ...initial(), heat, glaze, owned: [...hand], hand };
    const before = structuredClone(state);
    const at = 'R02 ' + id + ' 温' + heat + '釉' + glaze;
    const p = preview(state, id);
    equal(state, before, at + ' 预览只读');
    equal([p.ok, p.heat, p.glaze], [h !== undefined, h ?? heat, g ?? glaze], at + ' 预览');
    const s = apply(state, play(id), at, h !== undefined);
    if (h !== undefined) {
      equal([s.heat,s.glaze,s.remaining,s.phase], [h,g,2,h > 8 ? 'lost' : 'play'], at);
    }
  }
});

test('R02 炉温8仍可操作，9立刻结束，非法操作保留全部状态', () => {
  const atEight = run('R02 升温', initial(), play('W1'), play('W2'));
  equal([atEight.heat, atEight.phase], [8,'play'], 'R02 温8');
  const start = run('R02 购松枝', work(), remove('W1','a'), buy('P','b'), next);
  const burnt = run('R02 过热', start, play('P'), play('W2'));
  equal([burnt.heat,burnt.remaining,burnt.phase,burnt.coins], [9,1,'lost',1], 'R02 第二次就过热');
  for (const action of [play('V'), swap('B'), next, buy('F','c'), remove('E','d')]) {
    apply(burnt, action, 'R02 失败后', false);
  }
  const zero = run('R02 温0', initial(), play('V'));
  for (const action of [play('B'), play('V'), play('W'), next, null, {}, buy('P','x')]) {
    apply(zero, action, 'R02 非法操作', false);
  }
});

test('R03 跳过移除，靠换牌补齐末炉，换牌不耗行动', () => {
  apply(initial(), swap('B'), 'R03 两堆皆空', false);
  const s = run('R03 购青盐', initial(), ...first, buy('S','a'), next,
    play('W2'), play('E'), play('S'), next);
  equal([s.hand,s.pile,s.discard,s.seed,s.swaps],
    [['W1','V','W2','B','S'],['E'],[],73,2], 'R03 第三炉首手');
  const a = apply(s, swap('V'), 'R03 第一次换牌');
  equal([a.hand,a.pile,a.discard,a.seed,a.swaps,a.remaining],
    [['W1','W2','B','S','E'],[],['V'],73,1,3], 'R03 抽出余烬');
  const b = apply(a, swap('B'), 'R03 第二次换牌');
  equal([b.hand,b.pile,b.discard,b.seed,b.swaps,b.remaining],
    [['W1','W2','S','E','V'],['B'],[],29,0,3], 'R03 洗回');
  apply(b, swap('W1'), 'R03 第三次换牌', false);
  for (const hand of [a,b]) {
    const end = run('R03 末炉', hand, play('W2'), play('S'), play('E'));
    equal([end.phase,end.coins], ['won',15], 'R03 换牌后通关');
  }
});

test('R04 交易重发、编号冲突、售罄、余额与最低牌数', () => {
  const s = run('R04 购青盐', work(), buy('S','a'));
  for (const action of [buy('P','a'), remove('W1','a'), remove('W','b'),
    buy('S','b'), buy('G','c'), buy('P',''), buy('P'), play('W1'), swap('E')]) {
    apply(s, action, 'R04 无效交易或阶段', false);
  }
  const paid = apply(s, remove('W2','cut'), 'R04 移除另一张添柴');
  equal(paid.owned, ['W1','B','V','E','S'], 'R04 保留W1');
  apply(paid, buy('F','x'), 'R04 余额为零', false);
  const opened = apply(paid, next, 'R04 开炉');
  for (const action of [buy('S','a'), remove('W2','cut')]) {
    equal(apply(opened, action, 'R04 跨阶段重发'), opened, 'R04 迟到回执 ' + action.tx);
  }
  const few = run('R04 只剩三张', work(), remove('W1',1), remove('W2',2));
  apply({ ...few, coins: 5 }, remove('V',3), 'R04 禁止低于三张', false);
  const three = apply(few, next, 'R04 不足五张也可开炉');
  // 此存档先抽 V，只有 [B,E] 两张需洗回，故随机数只推进一次。
  equal([three.hand,three.seed], [['V','E','B'],162], 'R04 抽满仅有的三张');
  const stock = run('R04 多炉同名', initial(), ...first, buy('S',1), next,
    play('W2'), play('E'), play('S'), buy('S2',2), remove('S',3));
  equal(stock.owned, ['W1','B','V','E','W2','S2'], 'R04 同名青盐只留第二张');
});

function* permutations(ids) {
  if (!ids.length) yield [];
  for (const id of ids) {
    for (const rest of permutations(ids.filter(other => other !== id))) yield [id,...rest];
  }
}

test('R04 跨堆抽牌 2 × 120 × 6 = 1440 组，逐次核对余牌、顺序及种子', () => {
  let count = 0;
  for (const cut of ['W1','W2']) {
    const s = run('R04 准备分堆', work(), remove(cut,1), buy('S',2));
    for (const ids of permutations(s.owned)) {
      for (let split = 0; split <= 5; split++) {
        const pile = ids.slice(0,split);
        const discard = ids.slice(split);
        const input = { ...s, pile, discard };
        const before = structuredClone(input);
        const label = 'R04 第' + (++count) + '组 移除' + cut + ' [' + pile + '] [' + discard + ']';
        const fixed = fixtures.shufflesAt7[discard.length];
        const hand = [...pile,...fixed.indices.map(i => discard[i])];
        const expected = { ...input, hand, pile: [], discard: [], seed: fixed.seed };
        equal(draw(input,5), expected, label + ' 一次抽五张');
        equal(input, before, label + ' 原分堆不变');
        let one = input;
        for (let i = 1; i <= 5; i++) {
          one = draw(one,1);
          const recycled = i > split;
          equal([one.hand,one.pile,one.discard,one.seed],
            [hand.slice(0,i),recycled ? hand.slice(i) : pile.slice(i),recycled ? [] : discard,
              recycled ? fixed.seed : 7], label + ' 第' + i + '抽');
        }
        equal(one, expected, label + ' 逐张抽五次');
        equal(draw(one), expected, label + ' 已无牌可抽');
      }
    }
  }
  equal(count,1440,'R04 组合总数');
});

test('R04 → R05 从商店逐步重放，非法青盐后走通正反例', () => {
  const w = fixtures.workshop;
  const win = replay('R04/R05 合格', w, w.win);
  const lose = replay('R04/R05 未达标', w, w.lose);
  equal(win.slice(0,-2), lose.slice(0,-2), 'R05 打出添柴之前及当步完全相同');
  apply(win.at(-1), play('V'), 'R05 完成后禁止继续', false);
});

test('R05 三种购牌各60条路线，共180组，唯一成功是买青盐再打 W2 S E', () => {
  // 固定答案按 [W2,V,E,购入牌,B] 枚举，头牌固定后，按上序取第二、第三张并跳过重复牌。
  const category = { X: 'illegal', H: 'burnt', '-': 'lost', '+': 'won' };
  const wins = [];
  let count = 0;
  for (const purchase of ['S','P','F']) {
    const start = run('R05 购' + purchase, work(), remove('W1','a'), buy(purchase,'b'), next);
    const ids = ['W2','V','E',purchase,'B'];
    equal(start.hand, ids, 'R05 首手 ' + purchase);
    const result = { illegal:0, burnt:0, lost:0, won:0 };
    for (const a of ids) {
      let slot = 0;
      for (const b of ids) for (const c of ids) {
        if (new Set([a,b,c]).size !== 3) continue;
        const path = [a,b,c];
        const label = 'R05 第' + (++count) + '组 购' + purchase + ' 出牌' + path.join(' ');
        let s = start;
        let actual;
        for (const [i,id] of path.entries()) {
          const before = structuredClone(s);
          const out = step(s, play(id));
          const at = label + ' 第' + (i + 1) + '步 ' + id;
          equal(s,before,at + ' 原状态不变');
          if (!out.ok) {
            equal(out.state,before,at + ' 非法拒绝');
            actual = 'illegal';
            break;
          }
          s = out.state;
          if (s.heat > 8) {
            equal(s.phase,'lost',at + ' 立即过热');
            actual = 'burnt';
            break;
          }
          if (i < 2) equal(s.phase,'play',at + ' 未提前结算');
          actual = s.phase;
        }
        equal(actual,category[fixtures.byFirstCard[purchase][a][slot++]],label);
        result[actual]++;
        if (actual === 'won') wins.push([purchase,...path]);
      }
      equal(slot,12,'R05 首牌' + a + ' 对应12条路线');
    }
    equal(result,fixtures.outcomes[purchase],'R05 购' + purchase + ' 结果分布');
  }
  equal(count,180,'R05 组合总数');
  equal(wins,[['S','W2','S','E']],'R05 成功路线');
});

test('R06 三炉全程逐步快照，种子及操作一致即可重放', () => {
  const a = replay('R06 首次', fixtures.campaign);
  const b = replay('R06 重放', fixtures.campaign);
  equal(a,b,'R06 逐帧一致');
});

test('R06 三个种子、两套构筑均可通关，洗牌顺序随种子改变', () => {
  const hands = new Set();
  for (const seed of [7,42,99]) {
    const label = 'R06 种子' + seed;
    const shop = run(label, initial(seed), ...first);
    const second = run(label + ' 青盐路线', shop, remove('W1','x'), buy('S','y'), next);
    hands.add(second.hand.join(','));
    const salt = run(label + ' 青盐路线', second, play('W2'), play('E'), play('S'), next,
      play('W2'), play('S'), play('E'));
    equal([salt.phase,salt.coins], ['won',13],label + ' 青盐通关');
    const gold = run(label + ' 金砂路线', shop, remove('W2',1), buy('T',2), next,
      play('W1'), play('T'), play('B'), remove('V',3), buy('G',4), next,
      play('W1'), play('T'), play('G'));
    equal([gold.phase,gold.coins], ['won',8],label + ' 金砂通关');
  }
  equal(hands.size,3,'R06 三种第二炉发牌顺序');
});
