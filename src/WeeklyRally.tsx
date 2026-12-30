import { useEffect, useRef, useState } from 'react';
import { clientId } from './client-id';
import { CloudError, request } from './cloud';
import type { Companion } from './conquest';
import type { PlayerId } from './game-view';
import './weekly-rally.css';

type Seat = {seat:number; name?:string; npc?:boolean; unit:{id:string;name:string;power:number}|null; crates:number};
type Crew = {id:string;name:string;role:string;icon:string;greeting:string;ready:string};
type Report = {id:string;week:string;target:string;at:number;power:number;defense:number;won:boolean;members:Seat[]};
type Board = {
  target:{week:string;name:string;endsAt:number;defense:number};
  active:{id:string;seat:number;available:boolean;members:Seat[];npc?:string|null;canInviteNpc?:boolean;waitingForFriend?:boolean}|null;
  invites:{id:string;captain:string}[]; friends:{key:string;name:string}[]; reports:Report[];
  npcCrew?:Crew[];
};
type Props = {player:PlayerId;csrf:string;online:boolean;tick:number;units:Companion[];onLearn:()=>void;onChange:()=>void};
type Action = 'create'|'join'|'dispatch'|'recall'|'launch'|'leave'|'cancel'|'npc';
const strength = (s:Seat) => (s.unit?.power??0)+s.crates;
const station = (s:Seat) => s.seat===1?'隊長':`隊員 ${s.seat}`;
const seatLabel = (s:Seat) => s.npc?`${s.name}（系統航員）`:`${station(s)}${s.name ? `（${s.name}）` : ''}`;
function crewLine(s:Seat) {
  return [s.unit?.name, s.crates>0?`補給 ${s.crates} 箱`:null].filter(Boolean).join('、') || '準備中';
}
export default function WeeklyRally({player,csrf,online,tick,units,onLearn,onChange}:Props) {
  const [open,setOpen]=useState(false),[board,setBoard]=useState<Board|null>(null);
  const [friends,setFriends]=useState<string[]>([]),[unit,setUnit]=useState(''),[npc,setNpc]=useState('');
  const [readError,setReadError]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState<Action|null>(null);
  const alive=useRef(false),writing=useRef(false),seq=useRef(0),retry=useRef<Record<string,unknown>|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;seq.current++;};},[]);
  useEffect(()=>{
    if(!open||!online||writing.current||document.hidden)return;
    const seqNo=++seq.current,controller=new AbortController();
    request<Board>('conquest/rally?player='+player,undefined,undefined,false,controller.signal).then(b=>{
      if(seqNo===seq.current){setBoard(b);setReadError('');}
    }).catch(e=>{if(!controller.signal.aborted&&seqNo===seq.current)setReadError(e.message);});
    return()=>controller.abort();
  },[open,online,tick,player]);
  async function send(body:Record<string,unknown>) {
    if(writing.current||!online)return;
    writing.current=true;setBusy(true);setError('');seq.current++;retry.current=body;
    try{
      const next=await request<Board>('conquest/rally',body,csrf);
      if(!alive.current)return;
      retry.current=null;setBoard(next);setConfirm(null);setFriends([]);setUnit('');setNpc('');onChange();
    }catch(e){
      if(!alive.current)return;
      if(e instanceof CloudError && e.status>0 && e.status<500)retry.current=null;
      setError(e instanceof Error?e.message:'連線中斷，請確認上次操作');onChange();
    }finally{writing.current=false;if(alive.current)setBusy(false);}
  }
  function act(type:Action,room:string,extra:Record<string,unknown>={}) {
    if(!board||retry.current)return;
    void send({type,room,player,week:board.target.week,commandId:clientId(),...extra});
  }
  const disabled=busy||!online||!!retry.current;
  const active=board?.active, mine=active?.members.find(s=>s.seat===active.seat);
  const currentNpc=board?.npcCrew?.find(c=>c.id===active?.npc);
  const draftNpc=board?.npcCrew?.find(c=>c.id===npc);
  const ready=active?.members.every(s=>strength(s)>0);
  const currentReport=board?.reports.find(r=>r.week===board.target.week);
  const picked=units.find(c=>c.id===unit)?.id??units[0]?.id;
  return <section className="weekly-rally" aria-label="每週黯潮據點">
    <button type="button" className="rally-entry" aria-expanded={open} aria-controls="rally-dock" onClick={()=>setOpen(v=>!v)}>
      <span><strong>每週黯潮據點</strong><small>2–4 人集結</small></span><b>{open?'收起集結':'查看集結'}</b>
    </button>
    {open && <div id="rally-dock" className="rally-dock">
      {(error||readError) && <p role="alert">{error||readError}</p>}
      {retry.current && <button disabled={busy||!online} onClick={()=>void send(retry.current!)}>確認上次操作</button>}
      {!online && <p role="status">等待連線恢復</p>}
      {!board && online && !error && <p role="status">正在讀取本週據點…</p>}
      {board && <>
        <h2>{board.target.name}</h2><p>防守力 {board.target.defense} · 每週一 00:00（台北時間）更換據點。隊員可以分時準備，離線也會參戰。</p>
        {!active && !currentReport && <>
          {board.invites.map(invite=><div className="rally-invite" key={invite.id}><span>{invite.captain} 邀你集結</span><button disabled={disabled} onClick={()=>act('join',invite.id)}>加入集結</button></div>)}
          <fieldset disabled={disabled}><legend>邀請好友</legend>
            {board.friends.map(f=><label key={f.key}><input type="checkbox" checked={friends.includes(f.key)} disabled={!friends.includes(f.key)&&friends.length>=3-Number(Boolean(npc))} onChange={e=>setFriends(old=>e.target.checked?[...old,f.key]:old.filter(k=>k!==f.key))}/>{f.name}</label>)}
            {!board.friends.length&&<p>可以先選一位系統航員一起出發。</p>}
          </fieldset>
          {board.npcCrew?.length ? <fieldset disabled={disabled||friends.length>=3}>
            <legend>系統航員</legend>
            <label>選一位同行 <select value={npc} onChange={e=>setNpc(e.target.value)}>
              <option value="">不邀請</option>
              {board.npcCrew.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name} · {c.role}</option>)}
            </select></label>
            <p>{draftNpc ? `${draftNpc.name}：「${draftNpc.greeting}」` : '每隊最多一位，加入時提供 1 戰力。'}</p>
          </fieldset> : null}
          <button className="rally-primary" disabled={disabled||(!friends.length&&!npc)} onClick={()=>act('create',clientId(),{friends,...(npc?{npc}:{})})}>發起集結</button>
        </>}
        {active && !active.available && <div><p>好友連結已變更，這次集結暫停。</p><button disabled={disabled} onClick={()=>act(active.seat===1?'cancel':'leave',active.id)}>{active.seat===1?'解散集結':'退出集結'}</button></div>}
        {active && mine && <>
          <h3>集結名單 · {active.members.length} / 4 人</h3>
          <ul>{active.members.map(s=><li key={s.seat}><strong>{seatLabel(s)}</strong><span>{crewLine(s)}</span></li>)}</ul>
          {currentNpc && <p role="status">{currentNpc.icon} {currentNpc.name}：「{ready?currentNpc.ready:currentNpc.greeting}」</p>}
          {active.seat===1 && active.canInviteNpc && board.npcCrew?.length ? <label>調整系統航員 <select
            disabled={disabled} value={active.npc??''} onChange={e=>act('npc',active.id,{npc:e.target.value||null})}>
            <option value="">不邀請</option>
            {board.npcCrew.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name} · {c.role}</option>)}
          </select></label> : null}
          <label>派出夥伴 <select value={picked??''} disabled={disabled||!picked} onChange={e=>setUnit(e.target.value)}>
            {!units.length&&<option value="">目前沒有可派夥伴</option>}
            {units.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <div className="rally-actions"><button disabled={disabled||!picked||picked===mine.unit?.id} onClick={()=>act('dispatch',active.id,{unit:picked})}>派遣夥伴</button>
          {mine.unit && <button disabled={disabled} onClick={()=>act('recall',active.id)}>撤回夥伴</button>}
          <button disabled={disabled||mine.crates>=3} onClick={onLearn}>去解題補給</button></div>
          <p>獨立答對一題送一箱，每人最多三箱。同一題只計一次。每箱增加 1 戰力，夥伴提供 2–4 戰力。</p>
          <p><strong>集結戰力 {active.members.reduce((n,s)=>n+strength(s),0)} / {board.target.defense}</strong> · 達到防守力就能點亮燈塔。</p>
          {active.seat===1 && <button className="rally-primary" disabled={disabled||active.members.length<2||!ready||active.waitingForFriend} onClick={()=>setConfirm('launch')}>集結出發</button>}
          {active.seat===1 && (active.waitingForFriend ? <p>等好友加入後再出發。</p> :
            (active.members.length<2||!ready) && <p>至少兩位加入，每位派出夥伴或送一箱補給後，隊長就能出發。</p>)}
          <button disabled={disabled} onClick={()=>setConfirm(active.seat===1?'cancel':'leave')}>{active.seat===1?'解散集結':'退出集結'}</button>
          {confirm && <div className="rally-confirm" role="group" aria-label="確認集結操作"><p>{confirm==='launch'?'出發後會立即結算，本週戰果將保存。':confirm==='cancel'?'解散後會撤回全隊夥伴，清除本次集結補給。':'退出後會撤回你的夥伴與這次的補給。'}</p><button disabled={disabled} onClick={()=>act(confirm,active.id)}>確認{confirm==='launch'?'出發':confirm==='cancel'?'解散':'退出'}</button><button onClick={()=>setConfirm(null)}>返回名單</button></div>}
        </>}
        {board.reports.length>0 && <section className="rally-reports"><h3>集結戰報</h3>{board.reports.map(r=><details key={r.id} open={r.week===board.target.week||undefined}>
          <summary>{r.target} · {r.won?'已點亮燈塔':'突圍未成'} · {r.week}</summary>
          {r.won && <strong className="rally-badge"><span aria-hidden="true">✦</span> 燈塔徽記</strong>}
          <p>全隊戰力 {r.power}，據點防守力 {r.defense}。{r.won?'全隊獲得本週燈塔徽記。':'隊伍已安全返港。'}</p>
          <ul>{r.members.map(s=><li key={s.seat}><strong>{seatLabel(s)}</strong><span>{crewLine(s)} · 戰力 {strength(s)}</span></li>)}</ul>
        </details>)}</section>}
      </>}
    </div>}
  </section>;
}
