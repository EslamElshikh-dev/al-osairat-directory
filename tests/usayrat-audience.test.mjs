import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, replayMigrations, asRole, denied } from './helpers/supabase-postgres.mjs';

test('Cairo audience, engagement and service demand stay private and deduplicated', {timeout:90000}, async()=>{
  const db=await fresh();
  try {
    await replayMigrations(db);
    const admin='77770000-0000-4000-8000-000000000001', member='77770000-0000-4000-8000-000000000002';
    await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4)',[admin,'metrics@example.invalid',member,'other@example.invalid']);
    await db.query('insert into public.admin_members(user_id) values ($1)',[admin]);
    await db.query("insert into directory_internal.settings(owner_id,measurement_started_at) values ($1,now()-interval '40 days')",[admin]);
    const report="select public.get_usayrat_audience($1,$2,$3,$4) as data";
    const args=[30,true,'all',JSON.stringify({'نجع تجريبي':'قرية تجريبية'})];
    const run=async(...params)=>(await asRole(db,'authenticated',admin,report,params.length?params:args)).rows[0].data;
    await denied(db,'anon',null,report,args);
    await denied(db,'authenticated',member,report,args);
    await denied(db,'authenticated',admin,'select * from public.directory_analytics_events');
    assert.deepEqual((await run()).services,[]);
    await assert.rejects(()=>run(99,true,'all','{}'),e=>e.code==='22023');
    const insert=`insert into public.directory_analytics_events(event_type,visitor_id,session_id,event_id,source_path,page_url,search_term,result_count,search_kind,search_contact,created_at)
      values ($1,$2,$3,gen_random_uuid(),$4,'https://usayrat.online'||$4,$5,$6,$7,$8,
        ((now() at time zone 'Africa/Cairo')::date-1)::timestamp at time zone 'Africa/Cairo' + interval '12 hours' + make_interval(secs=>$9))`;
    const add=(visitor,session,seconds,path='/',kind='page_view',term=null,count=null,mode=null,contact=null)=>
      db.query(insert,[kind,'visitor_'+visitor,'session_'+session,path,term,count,mode,contact,seconds]);
    const signal="insert into public.directory_analytics_events(event_type,visitor_id,session_id,event_id,source_path,page_url) values ('engaged_visit','visitor_test','session_test',gen_random_uuid(),$1,'https://usayrat.online/')";
    const policies = await db.query("select policyname from pg_policies where schemaname='public' and tablename='directory_analytics_events' and cmd='INSERT'");
    assert.deepEqual(policies.rows.map(p=>p.policyname),['directory_analytics_insert_only']);
    await denied(db,'anon',null,signal,['/admin']);
    await denied(db,'anon',null,signal.replace('source_path,page_url','source_path,search_term,page_url').replace('$1,',"$1,'text',"),['/']);
    await asRole(db,'authenticated',member,signal,['/directory']);
    await asRole(db,'anon',null,signal.replace('engaged_visit','page_view').replaceAll('visitor_test','visitor_outside').replace('https://usayrat.online/','https://preview.invalid/'),['/']);
    await asRole(db,'anon',null,signal,['/']);
    assert.equal((await run()).audience.visitors,0,'orphan signal never creates a visit');
    await add(1,1,1);await add(1,1,22); // Refresh of the same path.
    await add(2,2,1);await add(2,2,3,'/news'); // Two quick opens.
    await add(3,3,1);await add(3,3,7,'/directory');
    await add(3,3,8,'/directory','directory_search','خياط',0);
    await add(3,3,9,'/directory','directory_search','خَيّاط',0);
    await add(3,3,12,'/directory','directory_search','ترزي',0);
    await add(3,3,14,'/directory','directory_search','نجع تجريبي',0);
    await add(3,3,17,'/directory','directory_search',null,0);
    await add(3,3,19,'/directory','directory_search','٠١٠ ١٢٣ ٤٥٦ ٧٨',0);
    await add(3,4,20);await add(3,4,21,'/directory','directory_search','مترجم',0); // Passive second session.
    await add(4,5,1);await add(4,5,2,'/','whatsapp_click');
    await add(5,6,1);await add(5,6,12,'/','engaged_visit');
    await add(6,7,1);await add(6,7,2,'/directory','directory_search','خياط',0,'intent','call');
    await add(6,7,3,'/directory','directory_search','خياط',1,'intent','all');
    await add(7,8,1);await add(7,8,2,'/directory','directory_search','طبيب',2,'navigation');
    await add(8,9,1,'/admin');await add(9,10,1,'/api/news');
    const result=await run();
    assert.deepEqual(result.audience,{visitors:7,engaged:4,sessions:8,activeSessions:4});
    assert.equal(result.dailySeries.length,30);
    assert.equal(result.dailySeries.at(-2).engaged,4);
    assert.equal(result.dailySeries.at(-1).visitors,0);
    assert.equal(result.actions[0].whatsapp,1);
    assert.equal(result.search.raw,6);
    assert.equal(result.search.searches,5);
    assert.equal(result.search.missed,4);
    assert.equal(result.search.filters,1);
    assert.equal(result.search.missedVisitors,2);
    assert.deepEqual(result.services[0],{service:'الخياطة والتفصيل',visitors:2,searches:4,missed:3,missedVisitors:2});
    assert.equal(result.gaps.find(g=>g.query==='نجع تجريبي').village,'قرية تجريبية');
    assert.equal((await run(7,true,'قرية تجريبية',args[3])).search.searches,1);
    const raw=await run(7,false,'all',args[3]);
    assert.equal(raw.search.navigation,1);assert.equal(raw.search.searches,6);
    assert.equal((await run(1,true,'all','{}')).search.searches,0);
    assert.doesNotMatch(JSON.stringify(result),/visitor_|session_|٠١٠|مترجم/);
    await add(3,11,-86400);await add(3,11,-86380,'/news');
    assert.equal((await run()).audience.engaged,4,'do not sum daily uniques');

    // A successful search with a different contact filter, a navigation or a
    // legacy open cannot confirm that the old zero has since returned results.
    const observed = async () => (await run()).gaps.find(g=>g.service==='الخياطة والتفصيل' && g.contact==='call').laterVisitors;
    assert.equal(await observed(),0);
    const attempt=async(v,s,t,mode,count,term='خياط',contact='call')=>{
      await add(v,s,t-1);
      await add(v,s,t,'/directory','directory_search',term,count,mode,contact);
    };
    await attempt(10,20,30,'navigation',2);
    await add(10,20,31,'/directory','engaged_visit');
    await attempt(10,21,34,null,2);
    await add(10,21,35,'/directory','engaged_visit');
    await attempt(10,22,38,'intent',2,'خياط','map');
    assert.equal(await observed(),0);
    await attempt(10,23,42,'intent',2);
    await attempt(10,24,45,'suggestion',2,'خَيّاط');
    assert.equal(await observed(),1);
    await attempt(11,25,49,'intent',2);
    assert.equal(await observed(),2);
    await attempt(11,26,55,'intent',0);
    assert.equal(await observed(),0,'a more recent miss resets the positive evidence');
    await attempt(11,27,60,'intent',0,'جلابية','all');
    await attempt(12,28,65,'intent',0,'جلاليب','all');
    await attempt(11,29,70,'intent',0,'تفصيل جلابية','all');
    const services=(await run()).services;
    assert.deepEqual(services.find(s=>s.service==='الجلابيات'),
      {service:'الجلابيات',visitors:2,searches:2,missed:2,missedVisitors:2});
    assert.equal(services.find(s=>s.service==='الخياطة والتفصيل').visitors,4);
    assert.equal((await run()).journey.searches,0,'older searches have no action coverage');

    const track = async session => (await db.query(`
      update public.directory_analytics_events set origin_search_id=event_id
      where session_id=$1 and event_type='directory_search' returning event_id`,['session_'+session])).rows[0].event_id;
    for (const session of [20,21,26]) await assert.rejects(()=>track(session),e=>e.code==='23514');
    const action = (id,kind,seconds,visitor=null,session=null) => db.query(`
      insert into public.directory_analytics_events
        (event_type,visitor_id,session_id,listing_id,source_path,page_url,created_at,event_id,origin_search_id)
      select $2,coalesce($4,visitor_id),coalesce($5,session_id),'fixture_listing','/directory',
        'https://usayrat.online/directory',created_at+make_interval(secs=>$3),gen_random_uuid(),event_id
      from public.directory_analytics_events where event_id=$1`,[id,kind,seconds,visitor,session]);
    const suggestion=await track(24), direct=await track(23), ignored=await track(25);
    await action(suggestion,'view_listing',1);
    await action(suggestion,'maps_click',2);
    await action(suggestion,'maps_click',3);
    await action(direct,'phone_click',5);await action(direct,'phone_click',15);
    await action(direct,'whatsapp_click',30);
    await action(ignored,'phone_click',1,'visitor_10');
    await action(ignored,'maps_click',1,null,'session_23');
    await action(ignored,'view_listing',600);
    await action(ignored,'phone_click',-1);
    await assert.rejects(()=>action(ignored,'favorite_add',1),e=>e.code==='23514');
    const journey=(await run()).journey;
    const counts={searches:3,visitors:2,opened:1,maps:1,phone:1,whatsapp:1,contacted:1,direct:1,inactive:1,pending:0};
    assert.deepEqual(journey,{...counts,services:[{...counts,service:'الخياطة والتفصيل'}]});
    assert.equal((await run(7,true,'قرية تجريبية',args[3])).journey.searches,0);
    assert.ok(!JSON.stringify(await run()).includes(suggestion));
    await add(10,23,90,'/directory','directory_search','خياط',0,'intent','call');
    assert.equal((await run()).journey.contacted,0,'a later attempt replaces the exact session search');
    const newId=crypto.randomUUID();
    const visitor="insert into public.directory_analytics_events(event_type,visitor_id,session_id,event_id,source_path,page_url";
    const identity="'visitor_anon','session_anon'";
    await asRole(db,'anon',null,`${visitor}) values ('page_view',${identity},gen_random_uuid(),'/','https://usayrat.online/')`);
    await asRole(db,'anon',null,`${visitor},search_term,result_count,search_kind,origin_search_id)
      values ('directory_search',${identity},$1,'/directory','https://usayrat.online/directory','طبيب',3,'intent',$1)`,[newId]);
    assert.equal((await run()).journey.pending,1);
    await asRole(db,'anon',null,`${visitor},listing_id,origin_search_id)
      values ('phone_click',${identity},gen_random_uuid(),'/directory','https://usayrat.online/directory','fixture_listing',$1)`,[newId]);
    assert.equal((await run()).journey.pending,0);
    await db.query("update public.directory_analytics_events set source_path='/listing/example' where origin_search_id=$1 and event_type='phone_click'",[newId]);
    assert.equal((await run()).journey.direct,0);
    assert.equal((await run()).journey.contacted,1);

  } finally {await db.close();}
});
