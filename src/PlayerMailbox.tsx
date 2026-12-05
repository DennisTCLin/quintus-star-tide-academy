import ConquestRaid from './ConquestRaid';
import {unreadRaidReports} from './conquest-enemy';
import type {SharedConquestController} from './conquest-cloud';
import './conquest.css';
import {useContext,useEffect,useRef,useState,type CSSProperties} from 'react';
import {request} from './cloud';
import type {PlayerId} from './game-view';
import {ReadingContext,annotateTree} from './readability';
import SocialDialog from './SocialDialog';
import {speak,stopVoice} from './voice';
import './coin-gift-notification.css';
type Gift={id:string;name:string;amount:number;createdAt:string};
type Inbox={gift:Gift|null;remaining:number;through:string|null};
export default function PlayerMailbox({player,csrf,enabled,reduced,onArrival,controller,onHistory,onOpenChange}:{player:PlayerId;csrf:string;enabled:boolean;reduced:boolean;onArrival:()=>void;controller:SharedConquestController;onHistory:()=>void;onOpenChange:(open:boolean)=>void}){
 const {grade}=useContext(ReadingContext),[inbox,setInbox]=useState<Inbox>({gift:null,remaining:0,through:null}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [visible,setVisible]=useState(!document.hidden),[open,setOpen]=useState(false),[tab,setTab]=useState<'gifts'|'reports'>('gifts'),[selectedGift,setSelectedGift]=useState<string|null>(null);
 useEffect(()=>{onOpenChange(open);return()=>onOpenChange(false);},[open,onOpenChange]);
 useEffect(()=>{if(!enabled)setOpen(false);},[enabled]);
 const [loaded,setLoaded]=useState(false),[loadFailed,setLoadFailed]=useState(false),[reload,setReload]=useState(0);
 const [notice,setNotice]=useState('');
 const bulkBatch=useRef<{through:string|null;reports:string[]}|null>(null);
 const pending=useRef(false),epoch=useRef(0),seen=useRef(new Set<string>()),arrival=useRef(onArrival);arrival.current=onArrival;
 useEffect(()=>{const update=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
 useEffect(()=>{
  if(!enabled||!visible)return;let active=true,fetching=false;
  const load=async()=>{if(fetching||pending.current)return;fetching=true;const generation=epoch.current;
   try{const result=await request<Inbox>(`coin-gifts/notifications?player=${player}`);if(active&&generation===epoch.current){setInbox(result);setLoaded(true);setLoadFailed(false);if(result.gift&&!seen.current.has(result.gift.id)){seen.current.add(result.gift.id);arrival.current();}}}catch{if(active)setLoadFailed(true);}finally{fetching=false;}
  };void load();const timer=setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer);};
 },[enabled,visible,player,csrf,reload]);
 async function dismiss(){
  if(pending.current||!inbox.gift)return;pending.current=true;epoch.current++;setBusy(true);setError('');stopVoice();
  try{setInbox(await request<Inbox>('coin-gifts/read',{player,receipt:inbox.gift.id},csrf));setSelectedGift(null);}
  catch{setError('還沒確認成功，請再試一次。');}finally{pending.current=false;setBusy(false);}
 }
 async function markAllRead(){
  if(pending.current)return;
  const batch=bulkBatch.current??{through:inbox.through,reports:controller.snapshot?unreadRaidReports(controller.snapshot.state).map(r=>r.id):[]};
  bulkBatch.current=batch;pending.current=true;epoch.current++;setBusy(true);setError('');setNotice('');stopVoice();
  const results=await Promise.allSettled([
   batch.through?request<Inbox>('coin-gifts/read-all',{player,through:batch.through},csrf).then(result=>{setInbox(result);setSelectedGift(null);batch.through=null;}):Promise.resolve(),
   batch.reports.length?controller.markReportsRead(batch.reports).then(()=>{batch.reports=[];}):Promise.resolve(),
  ]);
  if(results.some(result=>result.status==='rejected'))setError('部分信件尚未確認，請按「全部已讀」重試。');
  else{bulkBatch.current=null;setNotice('信件已標記為已讀。');}
  pending.current=false;setBusy(false);
 }
 const gift=inbox.gift,raidCount=controller.snapshot?unreadRaidReports(controller.snapshot.state).length:0,total=inbox.remaining+raidCount;
 const close=()=>{stopVoice();setOpen(false);setSelectedGift(null);setError('');};
 return <div className="player-mailbox">
  <button className="mailbox-trigger" disabled={!enabled} aria-label={`信箱 · ${loaded?total:'…'} 封未讀`} aria-haspopup="dialog" onClick={()=>{setTab(inbox.remaining?'gifts':'reports');setSelectedGift(null);setNotice('');setOpen(true);}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 6 9 7 9-7"/></svg>{total>0&&<b className="mailbox-count">{total>99?'99+':total}</b>}</button>
  {open&&annotateTree(<SocialDialog title="信箱" onClose={close} wide scrollBody>
   {loadFailed&&<p role="status">信箱暫時無法同步 <button onClick={()=>setReload(n=>n+1)}>重新整理</button></p>}
   <div className="mailbox-actions"><button type="button" className="mailbox-read-all" disabled={busy||controller.busy||!loaded||(!total&&!bulkBatch.current)} onClick={()=>void markAllRead()}>{busy?'確認中…':'全部已讀'}</button></div>
   {notice&&<p role="status">{notice}</p>}
   {error&&<p role="alert">{error}</p>}
   <div className="mailbox-tabs" role="group" aria-label="信件分類"><button aria-pressed={tab==='gifts'} onClick={()=>{stopVoice();setTab('gifts');}}>星幣禮物 · {inbox.remaining}</button><button aria-pressed={tab==='reports'} onClick={()=>{stopVoice();setTab('reports');}}>守城戰報 · {raidCount}</button></div>
   {tab==='reports'&&(controller.snapshot?<ConquestRaid state={controller.snapshot.state} player={controller.snapshot.me} now={controller.now()} serverNow={controller.now} connected={controller.connected&&!busy} onReadReports={controller.markReportsRead}/>:<p>正在讀取戰報…</p>)}
   {tab==='gifts'&&<>
    {!gift&&loaded&&<p>沒有未讀的星幣禮物</p>}
    {gift&&selectedGift!==gift.id&&<button className="mailbox-gift-letter" onClick={()=>setSelectedGift(gift.id)}><span aria-hidden="true">🎁</span><span><strong>{gift.name} 送你 {gift.amount.toLocaleString()} 星幣</strong><small>打開禮物</small></span></button>}
    {gift&&selectedGift===gift.id&&
  <section key={gift.id} className={`coin-gift-celebration ${reduced?'is-still':''}`} aria-label="星幣禮物">
   <div className="gift-coin-rain" aria-hidden="true">{Array.from({length:12},(_,n)=><i key={n} style={{'--n':n} as CSSProperties}>✦</i>)}</div>
   <div className="gift-coin-emblem" aria-hidden="true">★</div>
   <p className="gift-sender"><strong>{gift.name}</strong> 送你</p>
   <p className="gift-amount"><strong>+{gift.amount.toLocaleString()}</strong><span>星幣</span></p>
   <p>已經存進你的星幣了！</p>
   <div className="gift-celebration-actions"><button className="f-primary" disabled={busy||!!bulkBatch.current} onClick={()=>void dismiss()}>{busy?'確認中…':'知道了'}</button><button onClick={()=>speak(`${gift.name}送你${gift.amount}星幣`,setError)}>🔊 聽一聽</button></div>
   {inbox.remaining>1&&<p className="gift-more">還有 {inbox.remaining-1} 份禮物</p>}
  </section>}
   <button className="mailbox-history" onClick={()=>{close();onHistory();}}>收送紀錄</button>
   </>}
 </SocialDialog>,grade)}</div>;
}
