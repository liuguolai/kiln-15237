import {initial,step,preview,cards,orders,kind} from './rules.mjs';
import {makeTable,lightKiln} from './table.mjs';
const $=sel=>document.querySelector(sel);
const label=id=>cards[kind(id)].name+' '+id;
const names=ids=>ids.map(label).join('　')||'空';
const vessel=n=>'../assets/vessels/0'+n+'.svg';
const coin='<i class="coin"></i>';
const hot='<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1C10 8 16 9 9 13C10 10 8 9 7 8C0 17 8 23 12 23C21 23 23 12 17 7C17 10 15 11 15 11C17 6 14 3 12 1"/><path fill="#ffc46f" d="M12 22Q6 20 13 13Q18 21 12 22"/></svg>';
const cold='<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1C10 6 4 11 4 15a8 8 0 0 0 16 0C20 11 15 6 12 1"/><path stroke="#d1ffeb" stroke-width="2" fill="none" d="M8 14Q7 17 11 19"/></svg>';
const dialog=$('dialog'),overlay=$('#overlay');
let seed=7,scenario='campaign',s=initial(),chosen=null,history=[],cursor=0,serial=0;
let deck;
const readable={play:'打出',swap:'换走',buy:'购入',remove:'移除',next:'开下一炉'};
const stage={play:'烧制',shop:'商店',won:'通关',lost:'失败'};
const title=a=>readable[a.type]+(a.id?' '+label(a.id):'');
function trace(n,visit){
  let v=initial(seed,scenario);
  visit?.(v,0,'开局');
  for(let i=0;i<n;i++){
    const a=history[i],r=step(v,a);
    if(!r.ok)throw Error('第 '+(i+1)+' 步 '+title(a)+' 无法重放，'+r.reason);
    v=r.state;
    visit?.(v,i+1,title(a));
  }
  return v;
}
function seek(n){
  if(!Number.isInteger(n)||n<0||n>history.length)return;
  s=trace(n);cursor=n;chosen=null;dialog.close();refresh();
}
function restart(num=7,mode='campaign'){
  const next=initial(num,mode);
  seed=num;scenario=mode;s=next;history=[];serial=0;cursor=0;chosen=null;dialog.close();refresh();
}
function inform(text,warn=false){
  const slot=$('#notice')||$('#tip');
  slot.classList.toggle('warn',warn);
  slot.textContent=text;
}
function act(action){
  const result=step(s,action);
  if(!result.ok||s===result.state){inform(result.reason,!result.ok);return result.ok}
  history.length=cursor;history.push({...action});cursor++;s=result.state;chosen=null;
  refresh();
  if(action.type==='swap')inform('换走 '+label(action.id)+'，抽到 '+label(s.hand.at(-1)));
  if(action.tx)inform(title(action)+'，余 '+s.coins+' 枚钱');
  return true;
}
function select(id){
  if(s.phase!=='play'||dialog.open)return;
  if(id==='deck'){openPage('deck');return}
  chosen=s.hand.includes(id)?id:null;
  deck.show(s,chosen);
  $('#play').disabled=$('#swap').disabled=!chosen;
  if(!chosen){
    inform(cursor<history.length?'已回到第 '+cursor+' 步。打出或换牌将改写后续记录':'点选手牌或按 1–5，打满三手，温釉须恰好达标');
    return;
  }
  const p=preview(s,chosen);
  const result=p.ok?'温 '+p.heat+' · 釉 '+p.glaze+(p.reason?'，'+p.reason:''):p.reason;
  inform(label(chosen)+'  ·  '+cards[kind(chosen)].desc+'   →   '+result,!!p.reason);
}
function gauge(name,value,goal,cls,icon){
  return '<section class="'+cls+'"><div class="row">'+icon+name+'<strong>'+value+'</strong></div><div class="segments">'+Array.from({length:8},(_,i)=>'<i class="'+(i<value?'on ':'')+(goal===i+1?'goal':'')+'"></i>').join('')+'</div></section>';
}
function refresh(){
  const order=orders[s.round-1];
  $('#money').innerHTML=coin+s.coins;
  $('#progress').innerHTML=['第一炉','第二炉','第三炉'].map((name,i)=>'<span class="'+(s.round===i+1?'active':s.round>i+1?'past':'')+'">'+(s.round>i+1?'✓ ':'')+name+'</span>').join('<i></i>');
  $('#readings').innerHTML=gauge('炉温',s.heat,order.heat,'fire',hot)+gauge('釉层',s.glaze,order.glaze,'water',cold);
  $('#order').innerHTML='<small>◆ 本炉订单 ◆</small><div class="row"><img alt="" src="'+vessel(s.round)+'"><h2>'+order.name+'</h2></div><div class="total">温 '+order.heat+'　釉 '+order.glaze+'</div>';
  $('#left').innerHTML='<span class="compact">第 '+s.round+' 炉 · </span>余 '+s.remaining+' 手　'+Array.from({length:3},(_,i)=>'<i class="'+(i<s.remaining?'on':'')+'"></i>').join('');
  $('#back').disabled=cursor===0;
  $('#ahead').disabled=cursor===history.length;
  $('#swap').textContent='换牌 · '+s.swaps;
  $('#pile').textContent='抽牌堆 '+s.pile.length;
  $('#discard').textContent='弃牌堆 '+s.discard.length;
  overlay.hidden=s.phase==='play';
  overlay.innerHTML='';
  for(const part of document.querySelectorAll('main>section'))part.inert=!overlay.hidden;
  if(overlay.hidden){select(null);return}
  deck.show(s,null);
  if(s.phase==='shop')shop();else result(order);
  overlay.scrollTop=0;
}
const rewind='<button data-jump="-1">回退一步</button><button data-jump="1" '+(cursor===history.length?'disabled':'')+'>重放一步</button>';
function shop(){
  const o=orders[s.round];
  const opening=scenario==='workshop'?'末炉演练':'第 '+s.round+' 炉合格　+'+orders[s.round-1].reward+' 枚';
  const items=s.stock.map(id=>{
    const k=kind(id),card=cards[k];
    return '<button class="item" data-buy="'+id+'"><img src="../assets/cards/'+k+'.svg" alt=""><b>'+label(id)+'</b><span>'+card.desc+'</span><small>买入 · '+card.cost+' 枚</small></button>';
  }).join('');
  const owned=s.owned.map(id=>'<button data-remove="'+id+'" title="'+cards[kind(id)].desc+'">'+label(id)+' ×</button>').join('');
  overlay.innerHTML='<div class="panel"><h2>窑市 · 备料</h2><div class="heading"><span>'+opening+'</span><b>下炉 '+o.name+'　温 '+o.heat+' 釉 '+o.glaze+'</b><span>'+coin+' '+s.coins+' 枚</span></div><div class="grid">'+(items||'今日售罄')+'</div><h3>持有 '+s.owned.length+' 张 · 点击移除一张花 2 枚</h3><div class="owned">'+owned+'</div><p id="notice" role="status">至少保留 3 张，可跳过购买直接开炉</p><div class="row">'+(cursor?rewind:'')+'<button class="gold" id="next">开第 '+(s.round+1)+' 炉 →</button></div></div>';
}
function result(order){
  const ok=s.phase==='won';
  overlay.innerHTML='<div class="panel result"><img src="'+vessel(s.round)+'" alt=""><h2>'+(ok?'梅瓶出炉 · '+(scenario==='workshop'?'演练合格':'三炉圆满'):'第 '+s.round+' 炉 · 未合格')+'</h2><p>'+s.reason+'</p><div class="heading"><b>'+order.name+'</b>目标　温 '+order.heat+' 釉 '+order.glaze+'<br>实际　温 '+s.heat+' 釉 '+s.glaze+'<span>'+coin+' '+s.coins+' 枚</span></div><div class="row">'+rewind+'<button data-open="book">看手记</button></div><div class="row"><button id="retry">重烧本炉</button><button data-open="new" class="gold">重新开局</button></div></div>';
}
function openPage(which){
  let html='';
  if(which==='deck'||which==='book'){
    html='<h2>烧造手记</h2><p>'+(scenario==='workshop'?'末炉演练':'三炉挑战')+' · 起始种子 '+seed+' · 当前种子 '+s.seed+'</p><p>持有　'+names(s.owned)+'<br>手牌　'+names(s.hand)+'<br>抽牌堆　'+names(s.pile)+'<br>弃牌堆　'+names(s.discard)+'</p><h3>点一行回到对应步骤</h3><ol>';
    trace(history.length,(v,i,text)=>{
      html+='<li><button data-seek="'+i+'" class="'+(i===cursor?'current':'')+'">'+i+'　'+text+'　炉 '+v.round+' · '+stage[v.phase]+'　温 '+v.heat+' 釉 '+v.glaze+'　余 '+v.remaining+' 手　钱 '+v.coins+'　种 '+v.seed+'<br>手牌 '+(v.hand.join(' ')||'空')+'　抽 '+(v.pile.join(' ')||'空')+'　弃 '+(v.discard.join(' ')||'空')+'</button></li>';
    });
    html+='</ol><p>在旧步骤操作会替换后续记录。手记只保留到本次重开或刷新。</p>';
  }else if(which==='new'){
    html='<h2>重新开局</h2><p>开始新局会清空当前手记和交易记录。</p><p>起始种子　<select id="seed">'+[7,42,99].map(n=>'<option '+(n===seed?'selected':'')+'>'+n+'</option>').join('')+'</select></p><div class="row"><button id="workshop">末炉演练 · 种子 7</button><button class="gold" id="campaign">三炉挑战</button></div>';
  }else{
    html='<h2>烧造要诀</h2><h3>三手成器</h3><p>每炉温 2、釉 0 起步。打出三张牌，恰好达到订单的温度和釉层。白框为目标格。温度超过 8 立刻烧坏，低于 0 或条件不符会拒绝出牌。</p><p>点击手牌或按数字键 1–5 选牌，查看出牌后的温釉。按 Enter 打出，按 X 换牌，按 Esc 取消。余烬会用出牌前的釉层计算升温。</p><h3>牌堆与构筑</h3><p>每炉最多换两次，不耗行动。须至少有一张可抽或已弃的牌。换走的牌先进入弃牌堆，抽牌堆空时洗回弃牌，所以有可能抽回原牌。点两侧牌堆可查看顺序。</p><p>合格后进窑市，买牌或花两枚钱移除一张。按左上角牌号区分同名牌。每炉重洗整副牌，抽最多五张。</p><h3>复盘</h3><p>按 ← 回退、→ 重放。手记可定位任一步。重开可选种子，或从末炉前的窑市练习。</p>';
  }
  $('#info').innerHTML=html;
  dialog.showModal();dialog.scrollTop=0;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  const d=b.dataset;
  if(b.classList.contains('close'))return dialog.close();
  if(d.open)return openPage(d.open);
  if(d.seek!==undefined)return seek(Number(d.seek));
  if(d.jump)return seek(cursor+Number(d.jump));
  if(d.buy||d.remove)return act({type:d.buy?'buy':'remove',id:d.buy||d.remove,tx:'market-'+(++serial)});
  switch(b.id){
    case 'play':case 'swap':if(chosen)act({type:b.id,id:chosen});break;
    case 'next':act({type:'next'});break;
    case 'back':seek(cursor-1);break;
    case 'ahead':seek(cursor+1);break;
    case 'workshop':restart(7,'workshop');break;
    case 'campaign':restart(Number($('#seed').value));break;
    case 'retry':seek(history.slice(0,cursor).findLastIndex(a=>a.type==='next')+1);break;
  }
});
window.addEventListener('keydown',e=>{
  if(dialog.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();seek(cursor+(e.key==='ArrowLeft'?-1:1));return;
  }
  if(s.phase!=='play')return;
  if(/^[1-5]$/.test(e.key)){e.preventDefault();document.activeElement.blur();select(s.hand[Number(e.key)-1])}
  if(e.key==='Escape')select(null);
  if(chosen&&['Enter','x','X'].includes(e.key)){e.preventDefault();act({type:e.key==='Enter'?'play':'swap',id:chosen})}
});
try{
  lightKiln($('#scene'),()=>s);
  deck=await makeTable($('#table'),select);
  refresh();
  window.kilnGame=Object.freeze({read:()=>structuredClone(s),selected:()=>chosen,point:deck.point,act,seek,restart});
}catch(error){
  inform('牌桌未能加载，请确认 WebGL2 可用，并用 npm start 打开本机地址。',true);
  console.error(error);
}
