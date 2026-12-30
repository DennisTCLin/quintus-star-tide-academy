import {afterAll,beforeAll,beforeEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createCloudApi} from '../../server/cloud.mjs';
import {createAppServer} from '../../server.mjs';
import {weeklyTarget,supplyQuestion} from '../../server/conquest-rallies.mjs';
import {provisionChildAccount} from '../../server/child-account.mjs';
import {newFamily,startRun,questionById,taipeiDay} from '../../build/game.mjs';
import {prepareProfile} from './helpers/adaptive-fixture.mjs';

it('rolls the same world target at Monday midnight in Taipei across the year',()=>{
  const before=weeklyTarget(Date.parse('2027-01-03T15:59:59.999Z'));
  const after=weeklyTarget(before.endsAt);
  expect(before.week).toBe('2026-12-28');
  expect(after.week).toBe('2027-01-04');
  expect(after.name).not.toBe(before.name);
});
it('requires an independent correct study answer even when the command itself succeeded',()=>{
  const p=newFamily().profiles.quintus;
  const run={index:0,questions:['unknown'],answers:[false],assisted:false};
  p.learning.study={session:run};
  const cmd={type:'review-answer',index:0};
  expect(supplyQuestion(cmd,p,p,true)).toBeNull();
  run.answers=[true];run.assisted=true;
  expect(supplyQuestion(cmd,p,p,true)).toBeNull();
  expect(supplyQuestion({type:'capture-answer'},p,p,true)).toBeNull();
});

const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('weekly Dark Tide friends rally',()=>{
  let api,server,url,users=[],week,room,initialWorld,initialPlayers;
  async function open(){
    api=await createCloudApi({connectionString:process.env.TEST_DATABASE_URL,production:false,npcRaidsEnabled:false});
    server=createAppServer({api});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    url='http://127.0.0.1:'+server.address().port;
  }
  async function call(path,body,u,csrf=true){
    const res=await fetch(url+'/api/'+path,{method:body?'POST':'GET',headers:{Origin:url,...(body?{'Content-Type':'application/json'}:{}),...(u?{Cookie:u.cookie,...(csrf?{'X-CSRF-Token':u.csrf}:{})}:{})},body:body?JSON.stringify(body):undefined});
    return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  }
  const read=i=>call('conquest/rally?player=quintus',null,users[i]);
  const env=(type,extra={})=>({room,week,type,player:'quintus',commandId:randomUUID(),...extra});
  const act=(i,type,extra={})=>call('conquest/rally',env(type,extra),users[i]);
  const expectOK=async pending=>{const r=await pending;expect(r.status,JSON.stringify(r.data)).toBe(200);return r.data;};
  const snapshots=async()=>(await api.pool.query('SELECT account_id,family,verified FROM game_states WHERE account_id=ANY($1::uuid[]) ORDER BY account_id',[users.map(u=>u.accountId)])).rows;
  async function normal(i,type,extra){
    const u=users[i],s=await expectOK(call('conquest?player=quintus',null,u));
    return call('conquest',{player:'quintus',type,commandId:randomUUID(),revision:s.revision,season:s.state.season,...extra},u);
  }
  async function login(u){const s=await call('login',{username:u.username,password:'0042'});expect(s.status).toBe(200);Object.assign(u,{cookie:s.cookie,csrf:s.data.csrf});}
  async function form(ids=[1]){
    await expectOK(act(0,'create',{friends:ids.map(i=>users[i].memberId)}));
    for(const i of ids)await expectOK(act(i,'join'));
  }
  beforeAll(async()=>{
    await open();
    for(let i=0;i<5;i++){
      const username='rally_'+randomUUID().replaceAll('-','').slice(0,14);
      const u=await provisionChildAccount(api.pool,{username,password:'0042',displayName:'航員'+i,grade:4});
      u.username=username;users.push(u);await login(u);
      await expectOK(normal(i,'join',{alliance:'light',hero:'hero-elf'}));
      if(i>0&&i<4)await api.pool.query('INSERT INTO player_friendships(member_id,friend_id) VALUES($1,$2),($2,$1)',[users[0].memberId,u.memberId]);
    }
    initialWorld=(await api.pool.query("SELECT tiles FROM conquest_worlds WHERE id='global'")).rows[0].tiles;
    initialPlayers=(await api.pool.query('SELECT id,state FROM conquest_players WHERE account_id=ANY($1::uuid[])',[users.map(u=>u.accountId)])).rows;
  },30000);
  beforeEach(async()=>{
    await api.pool.query('DELETE FROM conquest_rallies WHERE captain=ANY($1::uuid[])',[users.map(u=>u.memberId)]);
    await api.pool.query("UPDATE conquest_worlds SET tiles=$1 WHERE id='global'",[JSON.stringify(initialWorld)]);
    for(const row of initialPlayers)await api.pool.query('UPDATE conquest_players SET state=$1 WHERE id=$2',[row.state,row.id]);
    await api.pool.query('DELETE FROM request_limits');week=weeklyTarget(Date.now()).week;room=randomUUID();
  });
  afterAll(async()=>{if(server)await new Promise(r=>server.close(r));await api?.close();});
  it('lets a player and a labelled NPC sail after the human contributes, without creating a player account',async()=>{
    const kept=await snapshots();
    const loginCount=(await api.pool.query('SELECT count(*) FROM player_logins')).rows[0].count;
    const roster=(await expectOK(read(0))).npcCrew;
    expect(new Set(roster.map(c=>c.id)).size).toBe(4);
    expect((await act(0,'create',{friends:[],npc:'invented'})).status).toBe(400);
    const created=await expectOK(act(0,'create',{friends:[],npc:'he'}));
    expect(created.active.members).toContainEqual({seat:4,name:'阿禾',npc:true,unit:null,crates:1});
    expect((await act(0,'launch')).status).toBe(409);
    await expectOK(act(0,'dispatch',{unit:'tideglow'}));
    const board=await expectOK(act(0,'launch'));
    expect(board.reports[0].members).toMatchObject([
      {seat:1,unit:{id:'tideglow',power:2},crates:0},
      {seat:4,name:'阿禾',npc:true,unit:null,crates:1},
    ]);
    expect(board.reports[0].power).toBe(3);
    expect((await expectOK(read(1))).reports).toEqual([]);
    expect((await api.pool.query('SELECT count(*) FROM player_logins')).rows[0].count).toBe(loginCount);
    expect(await snapshots()).toEqual(kept);
  });
  it('reserves invited friends’ places and shares the NPC report with real teammates',async()=>{
    expect((await act(0,'create',{npc:'lan',friends:[1,2,3].map(i=>users[i].memberId)})).status).toBe(400);
    await expectOK(act(0,'create',{npc:'lan',friends:[1,2].map(i=>users[i].memberId)}));
    await expectOK(act(0,'dispatch',{unit:'tideglow'}));
    expect((await act(0,'launch')).status).toBe(409);
    await expectOK(act(1,'join'));
    await expectOK(act(2,'join'));
    expect((await act(1,'npc',{npc:null})).status).toBe(403);
    expect((await act(0,'npc',{npc:'lu',power:99})).status).toBe(400);
    const switched=await expectOK(act(0,'npc',{npc:'lu'}));
    expect(switched.active.members.map(s=>s.seat)).toEqual([1,2,3,4]);
    expect(switched.active.members[3]).toMatchObject({name:'露露',npc:true,unit:{power:1}});
    for(const i of [0,1,2])await expectOK(act(i,'dispatch',{unit:'tideglow'}));
    const launched=await expectOK(act(0,'launch'));
    expect((await expectOK(read(1))).reports).toEqual(launched.reports);
    expect(launched.reports[0].power).toBe(7);
  });
  it('allows one to three selected friends, hides outsiders, enforces CSRF, consent and minimum turnout',async()=>{
    const kept=await snapshots();
    expect((await call('conquest/rally?player=quintus')).status).toBe(401);
    expect((await call('conquest/rally?player=feifei',null,users[0])).status).toBe(403);
    expect((await call('conquest/rally',env('create',{friends:[users[1].memberId]}),users[0],false)).status).toBe(403);
    expect((await act(0,'create',{friends:users.slice(1).map(u=>u.memberId)})).status).toBe(400);
    expect((await act(0,'create',{friends:[users[4].memberId]})).status).toBe(403);
    await expectOK(act(0,'create',{friends:[users[1].memberId]}));
    expect((await read(4)).data.invites).toEqual([]);
    expect((await act(4,'join')).status).toBe(404);
    expect((await act(0,'launch')).status).toBe(409);
    await expectOK(act(1,'join'));
    expect((await act(1,'launch')).status).toBe(403);
    expect((await act(1,'dispatch',{unit:'missing'})).status).toBe(400);
    expect((await act(1,'dispatch',{unit:'tideglow',power:999})).status).toBe(400);
    expect((await act(1,'supply',{correct:true})).status).toBe(400);
    expect(await snapshots()).toEqual(kept);
  });
  it('settles once with four staggered contributors; logout and server restart preserve the identical battle report',async()=>{
    const baseline=await snapshots();await form([1,2,3]);
    for(let i=0;i<4;i++)await expectOK(act(i,'dispatch',{unit:'tideglow'}));
    await expectOK(call('logout',{},users[1]));
    const body=env('launch');
    const replies=await Promise.all([call('conquest/rally',body,users[0]),call('conquest/rally',body,users[0])]);
    const board=await expectOK(replies[0]);expect((await expectOK(replies[1])).reports).toEqual(board.reports);
    const report=board.reports[0];expect(report.won).toBe(true);expect(report.members).toHaveLength(4);
    expect(board.active).toBeNull();expect((await act(0,'create',{room:randomUUID(),friends:[users[1].memberId]})).status).toBe(409);
    expect((await read(4)).data.reports).toEqual([]);expect(JSON.stringify(report)).not.toContain(users[1].memberId);
    await new Promise(r=>server.close(r));await api.close();await open();await login(users[1]);
    expect((await read(1)).data.reports[0]).toEqual(report);
    expect(await snapshots()).toEqual(baseline);
  });
  it('holds dispatched companions out of regular conquest, releases on withdrawal and rejects a stationed companion',async()=>{
    await form();await expectOK(act(0,'dispatch',{unit:'tideglow'}));
    const team=['tideglow','seasprout','kelpcub'];
    expect((await normal(0,'claim',{team,tileId:'0,0'})).status).toBe(409);
    await expectOK(act(0,'recall'));
    const result=await expectOK(normal(0,'claim',{team,tileId:'0,0'}));expect(result.result.state.lastBattle.won).toBe(true);
    const guard=result.result.state.tiles.find(t=>t.id==='0,0').guards[0];
    expect((await act(0,'dispatch',{unit:guard.id})).status).toBe(409);
    await expectOK(act(1,'leave'));await expectOK(act(0,'cancel'));
    expect((await read(1)).data.invites).toEqual([]);
  });
  it('hides live crew after a mute, blocks new contributions and enables exit',async()=>{
    await form();
    await api.pool.query('INSERT INTO world_mutes(member_id,muted_id) VALUES($1,$2)',[users[1].memberId,users[0].memberId]);
    try{
      const b=await expectOK(read(0));expect(b.active.members).toEqual([]);expect(b.active.available).toBe(false);
      expect(b.friends.map(f=>f.key)).not.toContain(users[1].memberId);
      expect((await act(0,'dispatch',{unit:'kelpcub'})).status).toBe(403);await expectOK(act(1,'leave'));
    }finally{await api.pool.query('DELETE FROM world_mutes WHERE member_id=$1',[users[1].memberId]);}
  });
  it('excludes a last copy traded away before launch and permits a replacement',async()=>{
    const row=(await api.pool.query('SELECT family FROM game_states WHERE account_id=$1',[users[1].accountId])).rows[0];
    const f=structuredClone(row.family);f.profiles.quintus.owned.aetherdragon=1;
    await api.pool.query('UPDATE game_states SET family=$1 WHERE account_id=$2',[f,users[1].accountId]);
    try{
      await form();await expectOK(act(0,'dispatch',{unit:'tideglow'}));await expectOK(act(1,'dispatch',{unit:'aetherdragon'}));
      await api.pool.query('UPDATE game_states SET family=$1 WHERE account_id=$2',[row.family,users[1].accountId]);
      expect((await read(1)).data.active.members[1].unit).toBeNull();
      expect((await act(0,'launch')).status).toBe(409);
      await expectOK(act(1,'dispatch',{unit:'tideglow'}));await expectOK(act(0,'launch'));
    }finally{await api.pool.query('UPDATE game_states SET family=$1 WHERE account_id=$2',[row.family,users[1].accountId]);}
  });
  it('refuses stale weeks, removes expired reservations and retains old reports',async()=>{
    const stale='2000-01-03';
    expect((await act(0,'create',{week:stale,friends:[users[1].memberId]})).status).toBe(409);
    const previous=randomUUID();
    await api.pool.query("INSERT INTO conquest_rallies(id,week,captain,invited,status) VALUES($1,$2,$3,'{}','open')",[previous,stale,users[0].memberId]);
    await api.pool.query("INSERT INTO conquest_rally_seats(room,week,member,seat,unit,joined_at) VALUES($1,$2,$3,1,$4,0)",[previous,stale,users[0].memberId,{id:'tideglow',name:'潮光獸',power:2}]);
    expect((await read(0)).data.active).toBeNull();
    expect((await call('conquest?player=quintus',null,users[0])).data.state.rallyReserved).toBeUndefined();
    await form();
    expect((await act(0,'launch',{room:previous,week:stale})).status).toBe(409);
  });
  it('launch accepts a supply-only friend; a real correct answer credits one crate across simultaneous retries',async()=>{
    const u=users[1],f=newFamily();prepareProfile(f.profiles.quintus,4);startRun(f,'quintus','math','rally-learning',1,false,taipeiDay());
    await api.pool.query('UPDATE game_states SET family=$2 WHERE account_id=$1',[u.accountId,f]);
    await form();await expectOK(act(0,'dispatch',{unit:'kelpcub'}));
    const p=f.profiles.quintus,cmd={id:randomUUID(),revision:f.revision,command:{player:'quintus',type:'answer',runId:p.run.id,index:0,choice:questionById(p.run.questions[0]).answer}};
    const results=await Promise.all([call('command',cmd,u),call('command',cmd,u)]);for(const r of results)await expectOK(r);
    const board=await expectOK(read(1));expect(board.active.members[1]).toMatchObject({unit:null,crates:1});
    const afterLearning=await snapshots();const done=await expectOK(act(0,'launch'));
    expect(done.reports[0].members[1]).toMatchObject({unit:null,crates:1});expect(await snapshots()).toEqual(afterLearning);
  });
});
