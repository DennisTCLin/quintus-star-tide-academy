import {randomUUID} from 'node:crypto';
import {ensureSchema} from './schema-migration.mjs';
import {resolveWorldContact,worldContacts,socialGuard} from './world-identity.mjs';
import {validateFamily} from '../build/game.mjs';
const need=(v,message,status=400)=>{if(!v)throw Object.assign(Error(message),{status});};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export async function createCoinGiftService({pool,transaction,lockSession,limit}){
 await ensureSchema(pool,'coin-gifts-v1',`CREATE TABLE IF NOT EXISTS coin_gifts(sender uuid NOT NULL REFERENCES player_logins(id),id uuid NOT NULL,recipient uuid NOT NULL REFERENCES player_logins(id),recipient_key text NOT NULL,receipt_id uuid NOT NULL UNIQUE,sender_name text NOT NULL,recipient_name text NOT NULL,amount bigint NOT NULL CHECK(amount>0 AND amount<=9007199254740991),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(sender,id),CHECK(sender<>recipient)); CREATE INDEX IF NOT EXISTS coin_gift_received ON coin_gifts(recipient,created_at DESC);`);
 await ensureSchema(pool,'coin-gifts-notifications-v1',`ALTER TABLE coin_gifts ADD COLUMN IF NOT EXISTS read_at timestamptz; CREATE INDEX IF NOT EXISTS coin_gift_unread ON coin_gifts(recipient,created_at,receipt_id) WHERE read_at IS NULL;`);
 async function actor(db,user,player){need(!user.member_id||user.player_id===player,'只能使用自己的星幣',403);const m=(await db.query('SELECT * FROM player_logins WHERE account_id=$1 AND player_id=$2',[user.id,player])).rows[0];need(m,'請使用玩家帳號',403);return m;}
 async function view(db,me){
  const peers=(await db.query(`SELECT id,display_name FROM player_logins m WHERE id<>$1 AND (account_id=$2 OR EXISTS(SELECT 1 FROM player_friendships f WHERE f.member_id=$1 AND f.friend_id=m.id)) ORDER BY display_name,id`,[me.id,me.account_id])).rows;
  const rows=(await db.query(`SELECT g.*,g.sender_name AS saved_sender_name,g.recipient_name AS saved_recipient_name FROM coin_gifts g WHERE sender=$1 OR recipient=$1 ORDER BY created_at DESC,id DESC LIMIT 50`,[me.id])).rows;
  const contacts=await worldContacts(db,me.id,[...peers.map(p=>p.id),...rows.map(r=>r.sender===me.id?r.recipient:r.sender)]);
  const family=(await db.query('SELECT family FROM game_states WHERE account_id=$1',[me.account_id])).rows[0]?.family;
  return {balance:family?.profiles[me.player_id]?.coins??0,friends:peers.filter(p=>!contacts.get(p.id)?.hidden).map(p=>({key:contacts.get(p.id)?.key??p.id,name:contacts.get(p.id)?.name??p.display_name})),gifts:rows.map(r=>{const incoming=r.recipient===me.id,c=contacts.get(incoming?r.sender:r.recipient);return{id:r.receipt_id,incoming,name:c?.hidden?'星海航海員':c?.name??(incoming?r.saved_sender_name:r.saved_recipient_name),amount:Number(r.amount),createdAt:r.created_at.toISOString()};})};
 }
 async function notifications(db,me){
  const r=(await db.query('SELECT *,count(*) OVER() AS unread_count,first_value(receipt_id) OVER(ORDER BY created_at DESC,receipt_id DESC) AS through FROM coin_gifts WHERE recipient=$1 AND read_at IS NULL ORDER BY created_at,receipt_id LIMIT 1',[me.id])).rows[0];
  if(!r)return{gift:null,remaining:0,through:null};
  const contact=(await worldContacts(db,me.id,[r.sender])).get(r.sender);
  return{gift:{id:r.receipt_id,name:contact?.hidden?'星海航海員':contact?.name??r.sender_name,amount:Number(r.amount),createdAt:r.created_at.toISOString()},remaining:Number(r.unread_count),through:r.through};
 }
 return {
  notifications:async(user,player)=>notifications(pool,await actor(pool,user,player)),
  markAllRead:async(user,b)=>{
   need(b&&Object.keys(b).every(k=>['player','through'].includes(k))&&uuid(b.through),'通知資料無效');
   return transaction(async db=>{await lockSession(db,user);const me=await actor(db,user,b.player);
    const boundary=(await db.query('SELECT receipt_id FROM coin_gifts WHERE receipt_id=$1 AND recipient=$2',[b.through,me.id])).rows[0];
    need(boundary,'找不到自己的通知',404);
    await db.query('UPDATE coin_gifts SET read_at=now() WHERE recipient=$1 AND read_at IS NULL AND (created_at,receipt_id)<=(SELECT created_at,receipt_id FROM coin_gifts WHERE receipt_id=$2 AND recipient=$1)',[me.id,b.through]);
    return notifications(db,me);
   });
  },
  markRead:async(user,b)=>{
   need(b&&Object.keys(b).every(k=>['player','receipt'].includes(k))&&uuid(b.receipt),'通知資料無效');
   return transaction(async db=>{await lockSession(db,user);const me=await actor(db,user,b.player);
    const result=await db.query('UPDATE coin_gifts SET read_at=COALESCE(read_at,now()) WHERE receipt_id=$1 AND recipient=$2 RETURNING receipt_id',[b.receipt,me.id]);
    need(result.rowCount===1,'找不到自己的通知',404);return notifications(db,me);
   });
  },
  read:async(u,p)=>view(pool,await actor(pool,u,p)),command:async(user,b)=>{
  need(b&&Object.keys(b).every(k=>['player','commandId','friend','amount'].includes(k))&&uuid(b.commandId)&&typeof b.friend==='string'&&b.friend.length<=100&&Number.isSafeInteger(b.amount)&&b.amount>0,'請輸入有效的整數金額');await limit('coin-gift:'+user.id,60,600);
  return transaction(async db=>{
   await lockSession(db,user);const me=await actor(db,user,b.player);
   await db.query("SELECT pg_advisory_xact_lock(hashtext('star-tide-coin-gifts'))");
   const previous=(await db.query('SELECT * FROM coin_gifts WHERE sender=$1 AND id=$2',[me.id,b.commandId])).rows[0];
   if(previous){need(previous.recipient_key===b.friend&&Number(previous.amount)===b.amount,'操作識別碼已使用',409);return view(db,me);}
   const recipient=await resolveWorldContact(db,me.id,b.friend);need(uuid(recipient)&&recipient!==me.id,'不能送給自己');
   const other=(await db.query(`SELECT * FROM player_logins m WHERE id=$1 AND (account_id=$2 OR EXISTS(SELECT 1 FROM player_friendships f WHERE f.member_id=$3 AND f.friend_id=m.id))`,[recipient,me.account_id,me.id])).rows[0];need(other,'只能送給家人或已確認的好友',403);
   await socialGuard(db,me.id,other.id,need,{invite:false,busy:false});
   const rows=(await db.query('SELECT account_id,family FROM game_states WHERE account_id=ANY($1::uuid[]) ORDER BY account_id FOR UPDATE',[[me.account_id,other.account_id]])).rows;
   const a=rows.find(r=>r.account_id===me.account_id)?.family.profiles[me.player_id],c=rows.find(r=>r.account_id===other.account_id)?.family.profiles[other.player_id];need(a&&c,'帳本暫時無法讀取',409);
   need(Number.isSafeInteger(a.coins)&&a.coins>=b.amount,'星幣不足',409);need(Number.isSafeInteger(c.coins+b.amount),'對方星幣已達上限',409);
   a.coins-=b.amount;c.coins+=b.amount;
   for(const row of rows){row.family.revision++;await db.query('UPDATE game_states SET family=$2,updated_at=now() WHERE account_id=$1',[row.account_id,validateFamily(row.family)]);}
   const publicPair=(await db.query('SELECT 1 FROM world_links WHERE (member_id=$1 AND friend_id=$2) OR (member_id=$2 AND friend_id=$1)',[me.id,other.id])).rowCount;
   const aliases=publicPair?(await db.query('SELECT member_id,nickname FROM world_profiles WHERE member_id=ANY($1::uuid[])',[[me.id,other.id]])).rows:[];
   const display=m=>publicPair?aliases.find(r=>r.member_id===m.id)?.nickname??'星海航海員':m.display_name;
   await db.query('INSERT INTO coin_gifts(sender,id,recipient,recipient_key,amount,receipt_id,sender_name,recipient_name) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[me.id,b.commandId,other.id,b.friend,b.amount,randomUUID(),display(me),display(other)]);return view(db,me);
  });
 }};
}
