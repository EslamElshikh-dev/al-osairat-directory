import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { reviewGap, reportParams } = load('../lib/admin-audience.ts', import.meta.url);
const { markSearchIntent, takeSearchIntent, observeActiveReading, safeAnalyticsTerm, isMeasuredPath }
  = load('../lib/operational-analytics.ts', import.meta.url);
const { villages } = load('../lib/data/base.ts', import.meta.url);
const { POST } = load('../app/api/analytics/events/route.ts', import.meta.url);

test('only supported time windows, scopes and directory villages reach reporting', () => {
  const params = query => reportParams(new URLSearchParams(query));
  assert.equal(params('').p_engaged, true);
  assert.equal(params('').p_days, 30);
  assert.equal(params('days=7&scope=all').p_engaged, false);
  for (const query of ['days=0', 'days=365', 'scope=all-users', 'village=unknown']) assert.equal(params(query), null);
  assert.equal(params('village=' + villages[0].name).p_village, villages[0].name);
});

test('recheck distinguishes coverage, filtering, missing contact, unknown and resolved results', () => {
  const village = villages.find(v => v.localities.length);
  const sample = { id:'fixture',slug:'fixture',title:'مركز الخياطة',village:village.name,category:'crafts',location:'شارع تجريبي' };
  const gap = {query:'الخياطة',filterVillage:'all',category:'all',village:'all',contact:'all',destination:'all',vehicle:'all'};
  for (const missing of [null, []]) assert.equal(reviewGap(gap, missing).current, null);
  assert.equal(reviewGap(gap,[sample]).status,'resolved');
  assert.equal(reviewGap({...gap,category:'education'},[sample]).status,'filters');
  const call = reviewGap({...gap,contact:'call'},[sample]);
  assert.equal(call.status,'contact');
  assert.match(call.href,/contact=call/);
  const place = reviewGap({...gap,query:village.localities[0],village:village.name},[sample]);
  assert.equal(place.status,'place');
  assert.doesNotMatch(place.href,/village=/, 'inferred geography cannot alter the original filters');
  assert.equal(reviewGap({...gap,query:'خدمة تجريبية غير مسجلة'},[sample]).status,'check');
  const trip=reviewGap({...gap,category:'transport',vehicle:'bus',destination:'local'},[sample]);
  assert.match(trip.href,/directory\/transport\?.*vehicle=bus&destination=local/);
});

test('sensitive phrases, private paths, previews and invalid counts never reach storage', async t => {
  for (const term of ['٠١٠ ١٢٣-٤٥٦٧٨', '۰١٢ (۳۴) ٥٦', 'x@example.invalid', 'https://example.invalid']) assert.equal(safeAnalyticsTerm(term),'');
  for (const path of ['/admin','/API/a','//other','/%61dmin','/directory?q=x','/%zz']) assert.equal(isMeasuredPath(path),false);
  const writes = [];
  t.mock.method(globalThis,'fetch',async (_url, init) => {
    writes.push(JSON.parse(init.body));
    return new Response('', { status:201 });
  });
  const send = (changes={}, agent='Mozilla/5.0', host='usayrat.online', headers={}) => POST(new Request('https://' + host + '/api/analytics/events', {
    method:'POST', headers:{origin:'https://' + host,'user-agent':agent, ...headers},
    body:JSON.stringify({eventType:'directory_search',eventId:crypto.randomUUID(),sessionId:'session_test',visitorId:'visitor_test',
      searchTerm:'سباك',searchKind:'intent',resultCount:0,sourcePath:'/directory',pageUrl:'https://usayrat.online/directory?q=secret',
      referrer:'https://www.google.com/?q=secret',utmTerm:'010 1234 5678', ...changes}),
  }));
  for (const changes of [{resultCount:null},{resultCount:undefined},{resultCount:'0'},{resultCount:-1},{resultCount:0,searchKind:'suggestion'},
    {sourcePath:'/admin'},{searchTerm:'٠١٠ ١٢٣٤ ٥٦٧٨',village:villages[0].name}]) {
    assert.equal((await send(changes)).status,202);
  }
  for (const agent of ['Googlebot','HeadlessChrome','facebookexternalhit/1.1','curl/8']) assert.equal((await send({},agent)).status,202);
  assert.equal((await send({},undefined,'preview.vercel.app')).status,202);
  assert.equal((await send({},undefined,undefined,{'sec-purpose':'prefetch'})).status,202);
  assert.equal((await send({},undefined,undefined,{origin:'https://elsewhere.invalid'})).status,403);
  assert.equal(writes.length,0);
  assert.equal((await send({contact:'call'})).status,201);
  assert.equal(writes[0].search_kind,'intent');
  assert.equal(writes[0].search_contact,'call');
  assert.equal(writes[0].result_count,0);
  assert.equal(writes[0].referrer,'https://www.google.com');
  assert.equal(writes[0].page_url,'https://usayrat.online/directory');
  assert.equal(writes[0].utm_term,null);
  assert.equal((await send({eventType:'engaged_visit',listingId:'ignored'})).status,201);
  assert.equal(writes[1].search_term,null);
  assert.equal(writes[1].listing_id,null);
  assert.equal(writes[1].result_count,null);
  assert.ok(!('search_kind' in writes[1]));

  const { listings } = load('../lib/data.ts', import.meta.url);
  const id=crypto.randomUUID();
  const post=async changes=>{
    assert.equal((await send(changes)).status,201);
    return writes.at(-1).origin_search_id;
  };
  const tracked={eventId:id,linkActions:true,resultCount:2};
  assert.equal(await post(tracked),id);
  assert.equal(await post({...tracked,searchKind:'suggestion'}),id);
  for(const extra of [{searchKind:'navigation'},{resultCount:0},{linkActions:false},{searchTerm:'س'}]){
    assert.equal(await post({...tracked,...extra}),undefined);
  }
  const click={eventType:'maps_click',listingId:listings[0].id,originSearchId:id};
  for(const eventType of ['phone_click','whatsapp_click','maps_click','view_listing']){
    assert.equal(await post({...click,eventType}),id);
  }
  for(const extra of [{eventType:'page_view'},{eventType:'favorite_add'},{eventId:id},{listingId:''},
    {originSearchId:id+'x'},{originSearchId:123},{originSearchId:'secret'}]){
    assert.equal(await post({...click,...extra}),undefined);
  }
});

test('engagement requires trusted input and ten visible seconds, intent is single-use', t => {
  let now=0, timer, count=0;
  const handlers = new Map();
  const location = new URL('https://usayrat.online/directory?q=example');
  t.mock.method(performance,'now',()=>now);
  globalThis.window = {location,clearTimeout(){timer=undefined},setTimeout(cb,ms){timer={cb,ms};return 1}};
  globalThis.document = {visibilityState:'visible',addEventListener:(type,cb)=>handlers.set(type,cb),
    removeEventListener:type=>handlers.delete(type)};
  t.after(()=>{delete globalThis.window;delete globalThis.document});
  markSearchIntent(location.href,false); assert.equal(takeSearchIntent(),false);
  markSearchIntent(location.href,true); assert.equal(takeSearchIntent(),true);assert.equal(takeSearchIntent(),false);
  markSearchIntent(location.href,true);location.search='?q=other';assert.equal(takeSearchIntent(),false);
  markSearchIntent(location.href+'&page=2',true);assert.equal(takeSearchIntent(),false);
  const stop=observeActiveReading(()=>count++);
  now=3000;
  handlers.get('wheel')({isTrusted:false});assert.equal(timer,undefined);
  handlers.get('keydown')({isTrusted:true});assert.equal(timer.ms,7000);
  now=4000;document.visibilityState='hidden';handlers.get('visibilitychange')();assert.equal(timer,undefined);
  now=49000;document.visibilityState='visible';handlers.get('visibilitychange')();assert.equal(timer.ms,6000);
  assert.equal(count,0);
  now+=6000;timer.cb();assert.equal(count,1);
  assert.equal(handlers.size,0);stop();
});
