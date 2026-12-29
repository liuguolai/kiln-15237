// 只规定边界，不包含玩法实现。可扩展字段。
export function createState(seed,data){
  return {seed,round:1,phase:'play',heat:2,glaze:0,remaining:3,coins:0,swaps:2,
    owned:[],hand:[],pile:[],discard:[],stock:[],receipts:[],reason:''};
}
// action.type = play | swap | buy | remove | next；交易另带唯一 tx，牌用实体 id。
export function transition(state,action){
  return {ok:false,state,reason:'尚未实现'};
}
