// 在原游戏中运行。固定期望值只取自题面，不调用待测规则生成答案。
const find = selector => document.querySelector(selector);
const frame = find('iframe');
const buttons = Array.from(document.querySelectorAll('[data-size]'));
const rows = find('#steps');
const verdict = find('#verdict');
const note = find('#note');
const count = find('#count');
let passed = 0;
let busy = false;
let api;
let suite;

// 缩放仅用于预览。事件坐标与 Three.js 拾取均使用子窗口自身的 CSS 像素。
function fit() {
  const stage = find('#stage');
  const scale = Math.min(1, stage.parentElement.clientWidth / Number(frame.width), 840 / Number(frame.width));
  stage.style.width = Number(frame.width) * scale + 'px';
  stage.style.height = Number(frame.height) * scale + 'px';
  frame.style.transform = 'scale(' + scale + ')';
}
new ResizeObserver(fit).observe(find('.aside'));

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function ready() {
  const end = performance.now() + 40000;
  while (performance.now() < end) {
    const game = frame.contentWindow.kilnGame;
    const methods = ['read', 'selected', 'point', 'restart', 'act', 'seek'];
    if (game && methods.every(k => typeof game[k] === 'function') && frame.contentDocument.querySelector('#table canvas')) {
      api = game;
      return '游戏与牌桌就绪';
    }
    await wait(80);
  }
  throw new Error('40 秒内未就绪，请检查本地服务、Three.js 依赖和 WebGL 2');
}

function result(name, expected, actual) {
  const pass = expected === actual;
  const pos = String(passed + 1).padStart(2, '0') + ' · ' + suite;
  const tr = rows.insertRow();
  tr.dataset.suite = suite;
  tr.dataset.result = pass ? 'pass' : 'fail';
  const title = tr.insertCell();
  const mark = document.createElement('small');
  mark.textContent = pos;
  title.append(mark, name);
  tr.insertCell().textContent = expected;
  tr.insertCell().textContent = String(actual);
  const flag = tr.insertCell();
  flag.className = pass ? 'ok' : 'bad';
  flag.textContent = pass ? '通过' : '失败';
  if (!pass) {
    tr.className = 'fail';
    throw new Error(pos + '　' + name + '。期望「' + expected + '」，实值「' + actual + '」。');
  }
  count.textContent = '已通过 ' + (++passed) + ' 项';
}

async function check(name, expected, run) {
  note.textContent = suite + '　' + name;
  let actual;
  try { actual = await run(); }
  catch (e) { actual = '异常 · ' + (e?.message || String(e)); }
  result(name, expected, actual);
}

function element(selector) {
  const el = frame.contentDocument.querySelector(selector);
  if (!el) throw new Error('缺少 ' + selector);
  return el;
}

function press(selector) {
  const button = element(selector);
  if (button.disabled) throw new Error(selector + ' 按钮不可用');
  button.click();
}

function pick(id) {
  const win = frame.contentWindow;
  const canvas = element('#table canvas');
  const {x, y} = api.point(id) || {};
  const box = canvas.getBoundingClientRect();
  if (!(Number.isFinite(x) && Number.isFinite(y) &&
      x >= box.left && x < box.right && y >= box.top && y < box.bottom)) {
    throw new Error(id + ' 牌心超出画布 (' + x + ', ' + y + ')');
  }
  canvas.dispatchEvent(new win.MouseEvent('click', {
    view: win, bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y
  }));
  return api.selected();
}

function numberKey(n) {
  const win = frame.contentWindow;
  win.dispatchEvent(new win.KeyboardEvent('keydown', {
    key: String(n), code: 'Digit' + n, bubbles: true, cancelable: true
  }));
  return api.selected();
}

const list = ids => ids.length ? ids.join(' ') : '空';
function shop() {
  const s = api.read();
  return '钱 ' + s.coins + ' · 回执 ' + s.receipts.length + '\n牌库 ' + list(s.owned);
}
function deal() {
  const s = api.read();
  return '手牌 ' + list(s.hand) + '\n抽 ' + list(s.pile) + ' · 弃 ' + list(s.discard) + '\n种子 ' + s.seed;
}
const status = {play:'烧制', shop:'商店', won:'合格', lost:'失败'};
function reading() {
  const s = api.read();
  return (status[s.phase] || s.phase) + ' · 温 ' + s.heat + ' · 釉 ' + s.glaze +
    '\n余 ' + s.remaining + ' 手 · 钱 ' + s.coins + '\n弃 ' + list(s.discard);
}

// 比较整份快照，失败时只展开第一个变化的状态字段。
function compare(ref) {
  const s = api.read();
  for (const k of new Set([...Object.keys(ref), ...Object.keys(s)])) {
    const before = JSON.stringify(ref[k]);
    const after = JSON.stringify(s[k]);
    if (before !== after) return k + ' 从 ' + before + ' 变为 ' + after;
  }
  return '完整状态一致';
}

async function verify() {
  suite = '启动';
  await check('连接参考成品', '游戏与牌桌就绪', ready);
  await check('游戏视口', frame.width + ' × ' + frame.height, () =>
    frame.contentWindow.innerWidth + ' × ' + frame.contentWindow.innerHeight);
  suite = 'R04';
  await check('重置教学商店', '钱 5 · 回执 0\n牌库 W1 W2 B V E', () => {
    api.restart(7, 'workshop');
    return shop();
  });
  await check('只移除 W1', '钱 3 · 回执 1\n牌库 W2 B V E', () => {
    press('button[data-remove="W1"]');
    return shop();
  });
  await check('购买青盐 S', '钱 0 · 回执 2\n牌库 W2 B V E S', () => {
    press('button[data-buy="S"]');
    return shop();
  });
  const purchased = api.read();
  await check('重发同笔购买', '完整状态一致', () => {
    const receipt = purchased.receipts.find(r => r.type === 'buy' && r.id === 'S');
    if (receipt?.tx == null) throw new Error('缺少青盐交易编号');
    api.act({type:'buy', id:'S', tx:receipt.tx});
    return compare(purchased);
  });
  await check('开炉并跨堆抽五张', '手牌 W2 V E S B\n抽 空 · 弃 空\n种子 36', () => {
    press('#next');
    return deal();
  });
  const start = api.read();
  await check('第三炉起始读数', '第 3 炉 · 换 2\n烧制 · 温 2 · 釉 0\n余 3 手 · 钱 0\n弃 空', () =>
    '第 ' + start.round + ' 炉 · 换 ' + start.swaps + '\n' + reading());
  await wait(90);

  suite = 'R05';
  await check('依次点五张牌心', 'W2 V E S B', () =>
    ['W2','V','E','S','B'].map(id => pick(id) ?? '未选').join(' '));
  await check('数字键 1 至 5', 'W2 V E S B', () =>
    [1,2,3,4,5].map(n => numberKey(n) ?? '未选').join(' '));
  await check('数字键 1 选首牌', 'W2', () => numberKey(1));
  await check('再次点同一张牌', 'W2', () => pick('W2'));
  await check('只选牌不扣行动', '完整状态一致', () => compare(start));
  await check('选中青盐', 'S', () => pick('S'));
  await check('温 2 时拒绝青盐', '完整状态一致', () => {
    // 禁用按钮或点击后拒绝均可。再从动作入口独立核对一次拒绝路径。
    element('#play').click();
    const first = compare(start);
    if (first !== '完整状态一致') return first;
    api.act({type:'play', id:'S'});
    return compare(start);
  });

  const play = (name, id, expected) => check(name, expected, () => {
    const selected = pick(id);
    if (selected !== id) return '射线选中 ' + (selected ?? '空');
    press('#play');
    return reading();
  });
  const wood = '烧制 · 温 5 · 釉 0\n余 2 手 · 钱 0\n弃 W2';
  await play('正序 1 · 添柴 W2', 'W2', wood);
  const firstMove = api.read();
  await check('少一张后重排', 'V E S B', () => list(firstMove.hand));
  await check('重排后点击与按键', 'V E S B\nV E S B', () =>
    ['V','E','S','B'].map(id => pick(id) ?? '未选').join(' ') + '\n' +
    [1,2,3,4].map(n => numberKey(n) ?? '未选').join(' '));
  await check('回退至开炉', '完整状态一致', () => {
    press('#back');
    return compare(start);
  });
  await check('重放添柴', '完整状态一致', () => {
    press('#ahead');
    return compare(firstMove);
  });
  await play('正序 2 · 青盐 S', 'S', '烧制 · 温 4 · 釉 2\n余 1 手 · 钱 0\n弃 W2 S');
  await play('正序 3 · 余烬 E', 'E', '合格 · 温 7 · 釉 2\n余 0 手 · 钱 8\n弃 W2 S E');
  const win = api.read();
  await check('从第 0 步复原开炉', '完整状态一致', () => {
    api.seek(3);
    return compare(start);
  });
  await check('重放至正序终局', '完整状态一致', () => {
    api.seek(6);
    return compare(win);
  });
  await check('回第 3 步另走分支', '完整状态一致', () => {
    api.seek(3);
    return compare(start);
  });
  await wait(90);
  await play('改序 1 · 添柴 W2', 'W2', wood);
  await play('改序 2 · 余烬 E', 'E', '烧制 · 温 6 · 釉 0\n余 1 手 · 钱 0\n弃 W2 E');
  await play('改序 3 · 青盐 S', 'S', '失败 · 温 5 · 釉 2\n余 0 手 · 钱 0\n弃 W2 E S');
  const loss = api.read();
  await check('重放新分支终局', '完整状态一致', () => {
    api.seek(3);
    api.seek(6);
    return compare(loss);
  });
  await check('还原教学开炉', '完整状态一致', () => {
    api.seek(3);
    return compare(start);
  });
}

async function run(size) {
  if (busy) return;
  busy = true;
  document.body.dataset.result = 'running';
  rows.replaceChildren();
  passed = 0;
  count.textContent = '已通过 0 项';
  verdict.textContent = '验收中';
  for (const b of buttons) {
    b.disabled = true;
    b.setAttribute('aria-pressed', String(b.dataset.size === size));
  }
  frame.inert = true;
  frame.width = size === 'mobile' ? '390' : '1440';
  frame.height = size === 'mobile' ? '844' : '900';
  fit();
  try {
    await wait(100);
    await verify();
    verdict.textContent = '全部通过';
    note.textContent = '已验证跨堆抽牌与两条出炉分支。画面停在第三炉开局。';
    document.body.dataset.result = 'pass';
  } catch (e) {
    verdict.textContent = '首处失败';
    note.textContent = e?.message || String(e);
    document.body.dataset.result = 'fail';
  } finally {
    frame.inert = false;
    busy = false;
    for (const b of buttons) b.disabled = false;
  }
}

for (const b of buttons) b.addEventListener('click', () => run(b.dataset.size));
run('desktop');
