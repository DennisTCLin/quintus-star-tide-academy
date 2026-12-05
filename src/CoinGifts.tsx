import {ReadingContext,annotateTree} from './readability';
import {useContext,useEffect,useRef,useState} from 'react';
import {request,CloudError} from './cloud';
import {clientId} from './client-id';
import type {PlayerId} from './game-view';
type Gift={id:string;incoming:boolean;name:string;amount:number;createdAt:string};
type View={balance:number;friends:{key:string;name:string}[];gifts:Gift[]};
type Command={player:PlayerId;commandId:string;friend:string;amount:number};
export default function CoinGifts({player,account,csrf,initialFriend='',onChanged}:{player:PlayerId;account:string;csrf:string;initialFriend?:string;onChanged:()=>void}){
 const {grade}=useContext(ReadingContext);
 const key=`star-tide.coin-gift.${location.pathname.startsWith('/adult')?'adult':'child'}.${account}.${player}`;
 const [state,setState]=useState<View|null>(null),[friend,setFriend]=useState(initialFriend),[amount,setAmount]=useState(''),[confirm,setConfirm]=useState(false),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [pending,setPending]=useState<Command|null>(()=>{try{return JSON.parse(sessionStorage.getItem(key)??'null');}catch{return null;}}),flight=useRef(false);
 useEffect(()=>{let active=true;const load=()=>{if(document.hidden)return;void request<View>(`coin-gifts?player=${player}`).then(s=>{if(active)setState(s);}).catch(e=>{if(active)setNotice((e as Error).message);});};load();const timer=setInterval(load,10000);return()=>{active=false;clearInterval(timer);};},[player,csrf]);
 const value=Number(amount),valid=!!state&&state.friends.some(f=>f.key===friend)&&Number.isSafeInteger(value)&&value>0&&value<=state.balance,locked=busy||!!pending;
 async function send(){
  if(flight.current||(!pending&&(!valid||!confirm)))return;flight.current=true;setBusy(true);setNotice('');
  try{const body=pending??{player,commandId:clientId(),friend,amount:value};sessionStorage.setItem(key,JSON.stringify(body));setPending(body);
   const result=await request<View>('coin-gifts',body,csrf);sessionStorage.removeItem(key);setPending(null);setState(result);setConfirm(false);setAmount('');setNotice('星幣已送出');onChanged();
  }catch(e){setNotice((e as Error).message);if(e instanceof CloudError&&[400,403,404,409].includes(e.status)){sessionStorage.removeItem(key);setPending(null);setConfirm(false);}}
  finally{flight.current=false;setBusy(false);}
 }
 return annotateTree(<section aria-label="贈送星幣" className="coin-gifts">
  <p>可用星幣：<b>{state?.balance.toLocaleString()??'…'}</b></p>
  {!pending&&<form onSubmit={e=>{e.preventDefault();if(valid)setConfirm(true);}}>
   <label className="form-label">選擇好友<select required disabled={locked||confirm} value={friend} onChange={e=>setFriend(e.target.value)}><option value="">選擇好友</option>{state?.friends.map(f=><option key={f.key} value={f.key}>{f.name}</option>)}</select></label>
   <label className="form-label">贈送金額<input type="number" inputMode="numeric" min="1" max={state?.balance??0} step="1" required disabled={locked||confirm} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   {!confirm&&<button disabled={!valid||locked}>下一步</button>}
   {confirm&&<div role="group" aria-label="確認贈送"><p>送給 {state?.friends.find(f=>f.key===friend)?.name}：<b>{value.toLocaleString()}</b> 星幣</p><p>送出後會直接入帳，無法取消。</p><button type="button" className="f-primary" disabled={locked||!valid} onClick={()=>void send()}>確認贈送</button><button type="button" disabled={locked} onClick={()=>setConfirm(false)}>取消</button></div>}
  </form>}
  {state&&!state.friends.length&&<p>先邀請好友一起玩</p>}
  {pending&&<div><p>上次贈送尚待確認，請重試確認結果。</p><button disabled={busy} onClick={()=>void send()}>確認上次贈送</button></div>}
  {notice&&<p role="status">{notice}</p>}
  <h3>收送紀錄</h3><ul className="crew-requests">{state?.gifts.map(g=><li key={g.id}><strong>{g.incoming?'收到':'送出'} · {g.name}</strong><span>{g.incoming?'+':'−'}{g.amount.toLocaleString()} 星幣</span><time dateTime={g.createdAt}>{new Date(g.createdAt).toLocaleString('zh-TW')}</time></li>)}</ul>
  {state&&!state.gifts.length&&<p>還沒有收送紀錄</p>}
 </section>,grade);
}
