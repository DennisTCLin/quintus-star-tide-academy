import { randomUUID } from 'node:crypto';
import { collectionWeekStart, taipeiDay, independentSuccess, questionById, deploymentBlock, currentUnit, advanceConquest, expeditionRoster } from '../build/game.mjs';
import { ensureSchema } from './schema-migration.mjs';
import { socialGuard, worldContacts, resolveWorldContact } from './world-identity.mjs';
import { findRallyCrew, rallyCrew, rallyCrewSeat } from './rally-crew.mjs';

const dayMs = 86400000;
const targets = ['霧礁燈塔', '沉星哨站', '望潮燈塔', '黑沙港哨站'];
const uuid = v => typeof v === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v);
const need = (value, message, status = 400) => { if (!value) throw Object.assign(Error(message), {status}); };
export function weeklyTarget(now) {
  const week = collectionWeekStart(taipeiDay(new Date(now)));
  const rotation = Math.floor(Date.parse(week) / (7 * dayMs)) % targets.length;
  return {week, name:targets[rotation], defense:3 + rotation % 2,
    endsAt:Date.parse(week + 'T00:00:00+08:00') + 7 * dayMs};
}
const lockWorld = db => db.query("SELECT pg_advisory_xact_lock(hashtext('star-tide-shared-conquest-v1'))");

export async function ensureRallies(pool) {
  await ensureSchema(pool, 'weekly-dark-tide-rallies-v1', `
    CREATE TABLE IF NOT EXISTS conquest_rallies (
      id uuid PRIMARY KEY, week text NOT NULL, captain uuid NOT NULL REFERENCES player_logins(id) ON DELETE CASCADE,
      invited uuid[] NOT NULL, status text NOT NULL CHECK (status IN ('open','settled','cancelled')),
      report jsonb, UNIQUE(id,week));
    CREATE INDEX IF NOT EXISTS conquest_rallies_week ON conquest_rallies(week,status);
    CREATE TABLE IF NOT EXISTS conquest_rally_seats (
      room uuid NOT NULL, week text NOT NULL, member uuid NOT NULL REFERENCES player_logins(id) ON DELETE CASCADE,
      seat smallint NOT NULL CHECK (seat BETWEEN 1 AND 4), unit jsonb, supplies text[] NOT NULL DEFAULT '{}',
      joined_at bigint NOT NULL, PRIMARY KEY(member,week), UNIQUE(room,seat),
      FOREIGN KEY(room,week) REFERENCES conquest_rallies(id,week) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS conquest_rally_commands (
      member uuid NOT NULL REFERENCES player_logins(id) ON DELETE CASCADE, id uuid NOT NULL, payload jsonb NOT NULL,
      PRIMARY KEY(member,id));
    ALTER TABLE conquest_rallies ADD COLUMN IF NOT EXISTS npc_crew text;
  `);
}

async function actor(db, user, player) {
  need(!user.member_id || user.player_id === player, '只能操作自己的集結', 403);
  const me = (await db.query('SELECT id FROM player_logins WHERE account_id=$1 AND player_id=$2',[user.id,player])).rows[0];
  need(me, '請使用已建立的玩家身分', 403);
  return me.id;
}
async function friends(db, member) {
  const peers = (await db.query(`SELECT m.id,m.display_name FROM player_friendships f
    JOIN player_friendships back ON back.member_id=f.friend_id AND back.friend_id=f.member_id
    JOIN player_logins m ON m.id=f.friend_id
    WHERE f.member_id=$1 AND NOT EXISTS(SELECT 1 FROM world_mutes WHERE
      (member_id=$1 AND muted_id=m.id) OR (member_id=m.id AND muted_id=$1))
    AND NOT EXISTS(SELECT 1 FROM world_profiles WHERE member_id=m.id AND NOT receive_invites)
    AND NOT EXISTS(SELECT 1 FROM adult_game_enrollments WHERE member_id=m.id AND approved_at IS NULL)
    ORDER BY m.display_name,m.id`,[member])).rows;
  const contacts = await worldContacts(db, member, peers.map(p=>p.id));
  return peers.filter(p=>!contacts.get(p.id)?.hidden).map(p=>({id:p.id,key:contacts.get(p.id)?.key??p.id,name:contacts.get(p.id)?.name??p.display_name}));
}
async function checkPair(db, captain, peer, invite) {
  const found = await db.query(`SELECT 1 FROM player_friendships a JOIN player_friendships b
    ON a.member_id=b.friend_id AND a.friend_id=b.member_id WHERE a.member_id=$1 AND a.friend_id=$2`,[captain,peer]);
  need(found.rowCount, '請先互相加為好友', 403);
  await socialGuard(db,captain,peer,need,{invite,busy:false});
}
async function visibleInvite(db, room, me) {
  try { await checkPair(db,room.captain,me,true); return true; }
  catch(e) { if(e.status===403 || e.status===409)return false; throw e; }
}
// Membership persists across logout. Revoked consent and mutes still apply to live contributions.
async function crewAvailable(db,captain,members) {
  const check=await db.query(`SELECT
    NOT EXISTS(SELECT 1 FROM world_mutes WHERE member_id=ANY($2) AND muted_id=ANY($2)) AND
    NOT EXISTS(SELECT 1 FROM adult_game_enrollments WHERE member_id=ANY($2) AND approved_at IS NULL) AND
    NOT EXISTS(SELECT 1 FROM unnest($2::uuid[]) peer WHERE peer<>$1 AND
      (NOT EXISTS(SELECT 1 FROM player_friendships WHERE member_id=$1 AND friend_id=peer) OR
       NOT EXISTS(SELECT 1 FROM player_friendships WHERE member_id=peer AND friend_id=$1))) AS ok`,[captain,members]);
  return check.rows[0].ok;
}
async function seatsOf(db,id) {
  const seats=(await db.query(`SELECT s.*,c.state->'enrollment' AS enrollment,
    g.family->'profiles'->m.player_id->'owned' AS owned
    FROM conquest_rally_seats s JOIN player_logins m ON m.id=s.member
    LEFT JOIN conquest_players c ON c.account_id=m.account_id AND c.player_id=m.player_id
    LEFT JOIN game_states g ON g.account_id=m.account_id WHERE s.room=$1 ORDER BY seat`,[id])).rows;
  // A traded last copy is unavailable at launch, even when its former owner went offline.
  for(const seat of seats)if(seat.unit&&!expeditionRoster(seat.owned??{},seat.enrollment).some(c=>c.id===seat.unit.id))seat.unit=null;
  return seats;
}
const publicSeat = s => ({seat:s.seat,unit:s.unit,crates:s.supplies.length});
const strength = s => (s.unit?.power??0) + s.crates;
export async function rallyReservation(db,member,now) {
  if(!member)return null;
  const row = (await db.query(`SELECT s.unit->>'id' AS id FROM conquest_rally_seats s JOIN conquest_rallies r ON r.id=s.room
    WHERE s.member=$1 AND s.week=$2 AND r.status='open'`,[member,weeklyTarget(now).week])).rows[0];
  return row?.id??null;
}
export function supplyQuestion(command,before,after,result) {
  const i=command.index;
  if(command.type==='review-answer'){
    const session=after.learning.study?.session, id=session?.questions[i];
    if(id && session.answers[i] && !session.assisted && independentSuccess(after.learning,questionById(id)))return id;
  }
  if(command.type==='answer' && result===true && !before.run?.assisted && !before.run?.wrong.length){
    const id=before.run?.questions[i];
    if(id && (!after.learning.adaptive || independentSuccess(after.learning,questionById(id))))return id;
  }
  if(command.type==='island-answer' && result?.correct && result.points>0){
    const run=before.mathIsland?.run;
    if(run && run.mode!=='learn' && run.help?.index!==i)return 'island:'+run.items[i].id;
  }
  return null;
}
export async function creditSupply(db,user,player,question,answeredAt) {
  // Called only by the authenticated answer transaction, in the same world lock order as dispatch.
  const week = weeklyTarget(answeredAt).week;
  const params = [user.id,player,week,question,answeredAt];
  const eligible = `FROM conquest_rally_seats s JOIN conquest_rallies r ON r.id=s.room
    JOIN player_logins m ON m.id=s.member WHERE m.account_id=$1 AND m.player_id=$2 AND s.week=$3
    AND r.status='open' AND cardinality(s.supplies)<3 AND NOT ($4=ANY(s.supplies)) AND s.joined_at<=$5`;
  if(!(await db.query('SELECT 1 '+eligible,params)).rowCount)return;
  await lockWorld(db);
  if(weeklyTarget(Date.now()).week!==week)return;
  const current=(await db.query('SELECT r.id,r.captain '+eligible,params)).rows[0];
  if(!current || !await crewAvailable(db,current.captain,(await seatsOf(db,current.id)).map(s=>s.member)))return;
  await db.query(`UPDATE conquest_rally_seats SET supplies=array_append(supplies,$4)
    WHERE (room,member) IN (SELECT s.room,s.member ${eligible})`,params);
}

export function rallyService({transaction,lockSession}) {
  async function overview(db,me,now) {
    const target=weeklyTarget(now);
    const contacts=await friends(db,me);
    const rooms=(await db.query(`SELECT r.*,s.seat AS my_seat FROM conquest_rallies r LEFT JOIN conquest_rally_seats s
      ON s.room=r.id AND s.member=$1 WHERE r.week=$2 AND r.status='open' AND (s.member IS NOT NULL OR $1=ANY(r.invited)) ORDER BY r.id`,[me,target.week])).rows;
    const invites=[];
    let active=null;
    for(const room of rooms) {
      if(room.my_seat) {
        const seats=await seatsOf(db,room.id);
        const available=await crewAvailable(db,room.captain,seats.map(s=>s.member));
        const members=available?[...seats.map(s=>({...publicSeat(s),name:s.member===me?'你':contacts.find(p=>p.id===s.member)?.name})),...rallyCrewSeat(room.npc_crew)]:[];
        active={id:room.id,seat:room.my_seat,available,members,npc:available?room.npc_crew:null,
          canInviteNpc:room.invited.length<3,waitingForFriend:room.invited.length>0&&seats.length<2};
      } else if(await visibleInvite(db,room,me) && await crewAvailable(db,room.captain,[...(await seatsOf(db,room.id)).map(s=>s.member),me])) {
        invites.push({id:room.id,captain:contacts.find(p=>p.id===room.captain)?.name??'好友'});
      }
    }
    const reports=(await db.query(`SELECT r.report FROM conquest_rally_seats s JOIN conquest_rallies r ON r.id=s.room
      WHERE s.member=$1 AND r.status='settled' ORDER BY r.week DESC`,[me])).rows.map(r=>r.report);
    return {target,active,invites,reports,friends:contacts.map(({key,name})=>({key,name})),npcCrew:rallyCrew};
  }
  return {
    read:(user,player)=>transaction(async db=>{
      await lockSession(db,user);
      const me=await actor(db,user,player);
      await lockWorld(db);
      return overview(db,me,Date.now());
    }),
    command:(user,b)=>transaction(async db=>{
      const fields={create:['friends','npc'],join:[],leave:[],dispatch:['unit'],recall:[],launch:[],cancel:[],npc:['npc']};
      need(b && Object.hasOwn(fields,b.type) && uuid(b.commandId) && uuid(b.room)
        && Object.keys(b).every(k=>['type','commandId','room','week','player',...fields[b.type]].includes(k)), '集結指令無效');
      await lockSession(db,user);
      const me=await actor(db,user,b.player);
      await lockWorld(db);
      const now=Date.now(),target=weeklyTarget(now);
      const receipt=await db.query('SELECT payload=$3::jsonb AS same FROM conquest_rally_commands WHERE member=$1 AND id=$2',[me,b.commandId,JSON.stringify(b)]);
      if(receipt.rowCount){need(receipt.rows[0].same,'操作識別碼已使用',409);return overview(db,me,now);}
      need(b.week===target.week,'本週據點已更替，請更新集結',409);
      const mine=(await db.query('SELECT room FROM conquest_rally_seats WHERE member=$1 AND week=$2',[me,target.week])).rows[0];
      if(b.type==='create'){
        need(!mine,'本週已參加集結',409);
        need(b.npc==null||findRallyCrew(b.npc),'系統航員無效');
        const npc=b.npc??null;
        need(Array.isArray(b.friends)&&b.friends.every(uuid)&&b.friends.length+Number(!!npc)>=1
          &&b.friends.length+Number(!!npc)<=3,'請選擇一至三位隊員');
        const ids=[];
        for(const key of b.friends){
          const peer=await resolveWorldContact(db,me,key);
          need(peer!==me&&!ids.includes(peer),'請選不同的好友');
          await checkPair(db,me,peer,true);
          need(await crewAvailable(db,me,[me,peer]),'目前無法邀請這位好友',403);ids.push(peer);
        }
        const inserted=await db.query("INSERT INTO conquest_rallies(id,week,captain,invited,status,npc_crew) VALUES($1,$2,$3,$4,'open',$5) ON CONFLICT DO NOTHING",[b.room,target.week,me,ids,npc]);
        need(inserted.rowCount,'集結已建立，請查看名單',409);
        await db.query('INSERT INTO conquest_rally_seats(room,week,member,seat,joined_at) VALUES($1,$2,$3,1,$4)',[b.room,target.week,me,now]);
      } else {
        const r=(await db.query("SELECT * FROM conquest_rallies WHERE id=$1 AND week=$2 AND status='open'",[b.room,target.week])).rows[0];
        need(r && (r.captain===me||r.invited.includes(me)), '找不到可操作的集結',404);
        const seats=await seatsOf(db,r.id);
        if(b.type==='join'){
          need(!mine,'本週已參加集結',409);
          await checkPair(db,r.captain,me,true);
          need(await crewAvailable(db,r.captain,[...seats.map(s=>s.member),me]),'目前無法參加這次集結',403);
          const position=(r.npc_crew?[2,3]:[2,3,4]).find(index=>seats.every(s=>s.seat!==index));
          need(position,'集結人數已滿',409);
          await db.query('INSERT INTO conquest_rally_seats(room,week,member,seat,joined_at) VALUES($1,$2,$3,$4,$5)',[r.id,target.week,me,position,now]);
        } else {
          need(mine?.room===r.id,'請先加入這次集結',403);
          if(b.type==='cancel'){
            need(r.captain===me,'只有隊長能解散集結',403);
            await db.query("UPDATE conquest_rallies SET status='cancelled' WHERE id=$1",[r.id]);
            await db.query('DELETE FROM conquest_rally_seats WHERE room=$1',[r.id]);
          } else if(b.type==='leave'){
            need(r.captain!==me,'隊長可以解散集結',409);
            await db.query('DELETE FROM conquest_rally_seats WHERE room=$1 AND member=$2',[r.id,me]);
          } else if(b.type==='npc'){
            need(r.captain===me,'只有隊長能更換系統航員',403);
            need(b.npc===null||findRallyCrew(b.npc),'系統航員無效');
            need(r.invited.length<3,'已為三位好友保留席位',409);
            need(await crewAvailable(db,r.captain,seats.map(s=>s.member)),'目前無法更換系統航員',403);
            await db.query('UPDATE conquest_rallies SET npc_crew=$2 WHERE id=$1',[r.id,b.npc]);
          } else if(b.type==='dispatch' || b.type==='recall'){
            let unit=null;
            if(b.type==='dispatch'){
              need(await crewAvailable(db,r.captain,seats.map(s=>s.member)),'目前無法參加這次集結',403);
              need(typeof b.unit==='string'&&b.unit.length<=100,'夥伴無效');
              const row=(await db.query(`SELECT c.state,w.tiles,c.id,c.player_id,g.family->'profiles'->c.player_id AS profile
                FROM conquest_players c JOIN conquest_worlds w ON w.id='global' JOIN game_states g ON g.account_id=c.account_id
                WHERE c.account_id=$1 AND c.player_id=$2`,[user.id,b.player])).rows[0];
              need(row?.state.enrollment,'請先加入群島聯盟',409);
              const source=expeditionRoster(row.profile.owned,row.state.enrollment,row.profile.growth?.xp).find(c=>c.id===b.unit);
              need(source,'這位夥伴不在你的遠征隊',400);
              const state=advanceConquest({...row.state,playerId:row.id,shared:true,tiles:row.tiles},now);
              const blocked=deploymentBlock(state,source);
              need(!blocked,blocked,409);
              const guard=currentUnit(state,source);
              unit={id:source.id,name:source.name,power:2+Math.min(2,Math.floor(guard.level/10))};
            }
            await db.query('UPDATE conquest_rally_seats SET unit=$3 WHERE room=$1 AND member=$2',[r.id,me,unit]);
          } else {
            need(r.captain===me,'只有隊長能出發',403);
            need(!r.invited.length||seats.length>=2,'等好友加入後再出發',409);
            const members=[...seats.map(publicSeat),...rallyCrewSeat(r.npc_crew)];
            need(members.length>=2 && members.every(s=>strength(s)>0),'至少兩位隊員加入，每位都要派夥伴或送一箱補給',409);
            need(await crewAvailable(db,r.captain,seats.map(s=>s.member)),'目前無法一起出發',403);
            const power=members.reduce((n,s)=>n+strength(s),0);
            const report={id:randomUUID(),week:target.week,target:target.name,at:now,defense:target.defense,power,won:power>=target.defense,members};
            await db.query("UPDATE conquest_rallies SET status='settled',report=$2 WHERE id=$1",[r.id,report]);
          }
        }
      }
      await db.query('INSERT INTO conquest_rally_commands(member,id,payload) VALUES($1,$2,$3)',[me,b.commandId,b]);
      return overview(db,me,now);
    })
  };
}
