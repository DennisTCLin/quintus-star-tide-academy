import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createCloudApi} from '../../server/cloud.mjs';
import {createAppServer} from '../../server.mjs';
import {provisionChildAccount} from '../../server/child-account.mjs';
import {newFamily} from '../../build/game.mjs';
const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('player coin gifts: atomic balances and durable receipts',()=>{
 let api,server,url,a,b,c;
 async function call(path,body,user,csrf=true){const r=await fetch(url+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:url,...(body===undefined?{}:{'Content-Type':'application/json'}),...(user?{Cookie:user.cookie,...(csrf?{'X-CSRF-Token':user.csrf}:{})}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
 const send=(user,friend,amount,id=randomUUID(),extra={})=>call('coin-gifts',{player:'quintus',commandId:id,friend,amount,...extra},user);
 const snapshot=async()=> (await api.pool.query('SELECT account_id,family,verified FROM game_states WHERE account_id=ANY($1::uuid[]) ORDER BY account_id',[[a.accountId,b.accountId,c.accountId]])).rows;
 async function balances(){const rows=await snapshot();return[a,b,c].map(u=>rows.find(r=>r.account_id===u.accountId).family.profiles.quintus.coins);}
 beforeAll(async()=>{
  api=await createCloudApi({connectionString:process.env.TEST_DATABASE_URL,production:false,npcRaidsEnabled:false});server=createAppServer({api});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}`;
  async function make(){const username='gift_'+randomUUID().replaceAll('-','').slice(0,12),u=await provisionChildAccount(api.pool,{username,password:'0042',displayName:'Gift QA',grade:4});const f=newFamily();f.profiles.quintus.coins=100;await api.pool.query('UPDATE game_states SET family=$2 WHERE account_id=$1',[u.accountId,f]);const s=await call('login',{username,password:'0042'});expect(s.status).toBe(200);return{...u,cookie:s.cookie,csrf:s.data.csrf};}
  a=await make();b=await make();c=await make();await api.pool.query('INSERT INTO player_friendships(member_id,friend_id) VALUES($1,$2),($2,$1)',[a.memberId,b.memberId]);
 },30000);
 afterAll(async()=>{await new Promise(r=>server.close(r));await api.close();});
 it('requires login, CSRF and ownership; rejects strangers and self',async()=>{
  const before=await snapshot();expect((await call('coin-gifts?player=quintus')).status).toBe(401);
  expect((await call('coin-gifts',{player:'quintus',commandId:randomUUID(),friend:b.memberId,amount:1},a,false)).status).toBe(403);
  expect((await send(a,b.memberId,1,randomUUID(),{player:'feifei'})).status).toBe(403);
  expect((await send(a,c.memberId,1)).status).toBe(403);expect((await send(a,a.memberId,1)).status).toBe(400);expect(await snapshot()).toEqual(before);
 });
 it('rejects invalid amounts, unknown fields and insufficient balance without mutation',async()=>{
  const before=await snapshot();for(const value of[0,-1,0.5,'10',null,Number.MAX_SAFE_INTEGER+1])expect((await send(a,b.memberId,value)).status).toBe(400);
  expect((await send(a,b.memberId,101)).status).toBe(409);expect((await send(a,b.memberId,1,randomUUID(),{coins:1000})).status).toBe(400);expect(await snapshot()).toEqual(before);
 });
 it('moves exactly once under simultaneous retries and preserves all non-currency player data',async()=>{
  const id=randomUUID(),before=await snapshot();const result=await Promise.all([send(a,b.memberId,30,id),send(a,b.memberId,30,id)]);expect(result.map(r=>r.status)).toEqual([200,200]);expect(await balances()).toEqual([70,130,100]);
  const after=await snapshot();for(let i=0;i<before.length;i++){const x=structuredClone(after[i]),y=structuredClone(before[i]);if(x.account_id!==c.accountId){expect(x.family.revision).toBe(y.family.revision+1);x.family.revision=y.family.revision;x.family.profiles.quintus.coins=y.family.profiles.quintus.coins;}expect(x).toEqual(y);}
  expect((await send(a,b.memberId,31,id)).status).toBe(409);expect((await send(a,b.memberId,30,id)).status).toBe(200);expect(await snapshot()).toEqual(after);
  const incoming=(await call('coin-gifts?player=quintus',undefined,b)).data;expect(incoming.gifts[0]).toMatchObject({incoming:true,amount:30});expect(JSON.stringify(incoming)).not.toContain('learning');
 });
 it('serializes competing spends and never overdraws',async()=>{
  const result=await Promise.all([send(a,b.memberId,50),send(a,b.memberId,50)]);expect(result.map(r=>r.status).sort()).toEqual([200,409]);expect(await balances()).toEqual([20,180,100]);
 });
 it('supports simultaneous opposing transfers without losing money',async()=>{
  expect((await Promise.all([send(a,b.memberId,10),send(b,a.memberId,10)])).map(r=>r.status)).toEqual([200,200]);expect(await balances()).toEqual([20,180,100]);
 });
 it('supports two different players in one household with one revision increment',async()=>{
  const peer=randomUUID();await api.pool.query(`INSERT INTO player_logins(id,account_id,player_id,username,display_name,password_hash) SELECT $1,account_id,'feifei',username||'_peer','Household QA',password_hash FROM player_logins WHERE id=$2`,[peer,a.memberId]);
  const before=await snapshot();expect((await send(a,peer,5)).status).toBe(200);const after=await snapshot(),x=after.find(r=>r.account_id===a.accountId),y=before.find(r=>r.account_id===a.accountId);expect(x.family.revision).toBe(y.family.revision+1);expect(x.family.profiles.quintus.coins).toBe(15);expect(x.family.profiles.feifei.coins).toBe(y.family.profiles.feifei.coins+5);
 });
 it('respects blocked contacts',async()=>{
  await api.pool.query('INSERT INTO world_mutes(member_id,muted_id) VALUES($1,$2)',[b.memberId,a.memberId]);const before=await snapshot();expect((await send(a,b.memberId,1)).status).toBe(403);expect(await snapshot()).toEqual(before);await api.pool.query('DELETE FROM world_mutes WHERE member_id=$1 AND muted_id=$2',[b.memberId,a.memberId]);
 });
 it('keeps public identities private even after the world link is removed',async()=>{
  const keys=[randomUUID(),randomUUID()],names=['Public '+keys[0],'Public '+keys[1]];
  for(let i=0;i<2;i++)await api.pool.query('INSERT INTO world_profiles(member_id,public_id,nickname,avatar) VALUES($1,$2,$3,$4)',[[a,b][i].memberId,keys[i],names[i],'star']);
  await api.pool.query('INSERT INTO world_links(member_id,friend_id) VALUES($1,$2),($2,$1)',[a.memberId,b.memberId]);expect((await send(a,keys[1],1)).status).toBe(200);
  await api.pool.query('DELETE FROM world_links WHERE member_id=ANY($1::uuid[])',[[a.memberId,b.memberId]]);
  for(const [u,name]of[[a,names[1]],[b,names[0]]]){const gift=(await call('coin-gifts?player=quintus',undefined,u)).data.gifts[0];expect(gift.name).toBe(name);expect(gift.id).not.toContain(a.memberId);expect(gift.id).not.toContain(b.memberId);}
 });
 it('rolls back both balances if the receipt cannot be saved',async()=>{
  await api.pool.query(`CREATE FUNCTION gift_qa_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.amount=7 THEN RAISE EXCEPTION 'synthetic receipt failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER gift_qa_failure BEFORE INSERT ON coin_gifts FOR EACH ROW EXECUTE FUNCTION gift_qa_failure()`);
  try{const before=await snapshot();expect((await send(a,b.memberId,7)).status).toBe(503);expect(await snapshot()).toEqual(before);}finally{await api.pool.query('DROP TRIGGER gift_qa_failure ON coin_gifts; DROP FUNCTION gift_qa_failure()');}
 });
 it('rejects recipient overflow and transactionally retains both balances',async()=>{
  const row=(await api.pool.query('SELECT family FROM game_states WHERE account_id=$1',[b.accountId])).rows[0];row.family.profiles.quintus.coins=Number.MAX_SAFE_INTEGER;await api.pool.query('UPDATE game_states SET family=$2 WHERE account_id=$1',[b.accountId,row.family]);const before=await snapshot();expect((await send(a,b.memberId,1)).status).toBe(409);expect(await snapshot()).toEqual(before);
 });
 it('retains history and idempotency after service restart',async()=>{
  const saved=(await call('coin-gifts?player=quintus',undefined,a)).data;await new Promise(r=>server.close(r));await api.close();api=await createCloudApi({connectionString:process.env.TEST_DATABASE_URL,production:false,npcRaidsEnabled:false});server=createAppServer({api});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}`;expect((await call('coin-gifts?player=quintus',undefined,a)).data).toEqual(saved);const receipt=(await api.pool.query('SELECT * FROM coin_gifts WHERE sender=$1 AND amount=30',[a.memberId])).rows[0],before=await snapshot();expect((await send(a,receipt.recipient_key,Number(receipt.amount),receipt.id)).status).toBe(200);expect(await snapshot()).toEqual(before);
 });
 it('keeps an incoming unread queue beyond the 50-entry history limit',async()=>{
  for(let n=0;n<51;n++)await api.pool.query('INSERT INTO coin_gifts(sender,id,recipient,recipient_key,amount,receipt_id,sender_name,recipient_name) VALUES($1,$2,$3,($3::uuid)::text,1,$4,$5,$6)',[a.memberId,randomUUID(),c.memberId,randomUUID(),'Public gift sender','Gift QA']);
  const before=await snapshot(),inbox=(await call('coin-gifts/notifications?player=quintus',undefined,c)).data;
  expect(inbox.remaining).toBe(51);expect(inbox.gift).toMatchObject({name:'Public gift sender',amount:1});expect(JSON.stringify(inbox)).not.toContain(a.memberId);
  expect((await call('coin-gifts?player=quintus',undefined,c)).data.gifts).toHaveLength(50);expect(await snapshot()).toEqual(before);
 });
 it('only the recipient can acknowledge the exact notification, with CSRF and idempotency',async()=>{
  const before=await snapshot(),old=(await call('coin-gifts/notifications?player=quintus',undefined,c)).data,body={player:'quintus',receipt:old.gift.id};
  expect((await call('coin-gifts/notifications?player=quintus')).status).toBe(401);
  expect((await call('coin-gifts/notifications?player=feifei',undefined,c)).status).toBe(403);
  expect((await call('coin-gifts/read',body,c,false)).status).toBe(403);expect((await call('coin-gifts/read',body,a)).status).toBe(404);
  expect((await call('coin-gifts/read',{...body,all:true},c)).status).toBe(400);
  const responses=await Promise.all([call('coin-gifts/read',body,c),call('coin-gifts/read',body,c)]);expect(responses.map(r=>r.status)).toEqual([200,200]);expect(responses.map(r=>r.data.remaining)).toEqual([50,50]);expect(responses[0].data.gift.id).not.toBe(old.gift.id);
  expect((await call('coin-gifts/read',body,c)).data.remaining).toBe(50);expect(await snapshot()).toEqual(before);
 });
 it('keeps read notifications consumed after restart without touching currency',async()=>{
  const before=await snapshot(),inbox=(await call('coin-gifts/notifications?player=quintus',undefined,c)).data;
  await new Promise(r=>server.close(r));await api.close();api=await createCloudApi({connectionString:process.env.TEST_DATABASE_URL,production:false,npcRaidsEnabled:false});server=createAppServer({api});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}`;
  expect((await call('coin-gifts/notifications?player=quintus',undefined,c)).data).toEqual(inbox);expect(await snapshot()).toEqual(before);
 });

 it('requires login, CSRF, player ownership and an owned bulk-read boundary',async()=>{
  const inbox=(await call('coin-gifts/notifications?player=quintus',undefined,c)).data,body={player:'quintus',through:inbox.through},before=await snapshot();
  expect((await call('coin-gifts/read-all',body)).status).toBe(401);
  expect((await call('coin-gifts/read-all',body,c,false)).status).toBe(403);
  expect((await call('coin-gifts/read-all',{...body,player:'feifei'},c)).status).toBe(403);
  expect((await call('coin-gifts/read-all',body,a)).status).toBe(404);
  expect((await call('coin-gifts/read-all',{...body,through:randomUUID()},c)).status).toBe(404);
  for(const bad of[{...body,through:null},{...body,all:true}])expect((await call('coin-gifts/read-all',bad,c)).status).toBe(400);
  expect((await call('coin-gifts/notifications?player=quintus',undefined,c)).data).toEqual(inbox);expect(await snapshot()).toEqual(before);
 });
 it('bulk-reads all older gifts beyond the history limit, preserves other players and leaves later gifts unread on retry',async()=>{
  async function seed(){const id=randomUUID();await api.pool.query('INSERT INTO coin_gifts(sender,id,recipient,recipient_key,amount,receipt_id,sender_name,recipient_name) VALUES($1,$2,$3,($3::uuid)::text,1,$4,$5,$6)',[a.memberId,randomUUID(),c.memberId,id,'Public gift sender','Gift QA']);return id;}
  await seed();await seed();const before=await snapshot(),other=(await call('coin-gifts/notifications?player=quintus',undefined,b)).data;
  const inbox=(await call('coin-gifts/notifications?player=quintus',undefined,c)).data;expect(inbox.remaining).toBe(52);const body={player:'quintus',through:inbox.through};
  const result=await Promise.all([call('coin-gifts/read-all',body,c),call('coin-gifts/read-all',body,c)]);
  for(const r of result){expect(r.status).toBe(200);expect(r.data).toEqual({gift:null,remaining:0,through:null});}
  const later=await seed();const retried=await call('coin-gifts/read-all',body,c);expect(retried.data.remaining).toBe(1);expect(retried.data.gift.id).toBe(later);
  expect((await call('coin-gifts/notifications?player=quintus',undefined,b)).data).toEqual(other);expect(await snapshot()).toEqual(before);
  expect((await call('coin-gifts?player=quintus',undefined,c)).data.gifts).toHaveLength(50);
  await new Promise(r=>server.close(r));await api.close();api=await createCloudApi({connectionString:process.env.TEST_DATABASE_URL,production:false,npcRaidsEnabled:false});server=createAppServer({api});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}`;
  expect((await call('coin-gifts/notifications?player=quintus',undefined,c)).data).toEqual(retried.data);expect(await snapshot()).toEqual(before);
 });

});
