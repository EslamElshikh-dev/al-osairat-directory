import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { createSearchJourney } = load('../lib/search-journey.ts', import.meta.url);

function setup(t) {
  const store = new Map();
  const location = new URL('https://usayrat.online/directory?q=private&contact=call');
  globalThis.window = {location, sessionStorage: {setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)}};
  t.after(()=>{delete globalThis.window;});
  let now = 10000;
  t.mock.method(Date, 'now', () => now);
  return { location, store, tick:ms=>{now+=ms;}, id:crypto.randomUUID(), route:createSearchJourney() };
}

test('results match the current filters, expire and only transfer the selected listing once', t=>{
  const { location, store, tick, id, route } = setup(t);
  route.start(id);
  assert.equal(route.fromResults(),id);
  location.hash='#reach-options';
  assert.equal(route.fromResults(),id);
  location.search='?q=private&contact=map';
  assert.equal(route.fromResults(),undefined);
  route.start(id);
  route.choose('/listing/مركز?other=private');
  assert.doesNotMatch(JSON.stringify([...store]),/private|contact|other/);
  location.href='https://usayrat.online/listing/'+encodeURIComponent('مركز');
  const destination = createSearchJourney();
  tick(1200);
  assert.equal(destination.arrive(),id);
  assert.equal(createSearchJourney().arrive(),undefined);
  assert.equal(destination.fromDetail(),id);
  assert.equal(destination.fromResults(),undefined);
  tick(600000);
  assert.equal(destination.fromDetail(),undefined);
});

test('suggestions, abandoned navigation and unrelated listings cannot leak selection context', t=>{
  const { location, tick, id, route } = setup(t);
  for(const href of ['https://elsewhere.invalid/listing/a','/admin','/listing/b','/listing/a%2Fb','/listing/%zz']){
    route.start(id,href);
    location.pathname='/listing/a';
    assert.equal(route.arrive(),undefined);
  }
  route.start(id,'/listing/a');
  assert.equal(route.fromResults(),undefined);
  tick(30000);
  assert.equal(route.arrive(),undefined);
  route.start(id,'/listing/a');
  assert.equal(route.arrive(),id);
  location.pathname='/listing/b';
  assert.equal(route.fromDetail(),undefined);
  route.arrive();
  route.start(id);
  route.start();
  assert.equal(route.fromResults(),undefined);
  route.start(id);
  tick(600000);
  assert.equal(route.fromResults(),undefined);
});
