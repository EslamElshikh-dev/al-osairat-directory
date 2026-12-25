import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { listings, villages } = load('../lib/data/index.ts', import.meta.url);
const { identifyLocality, localityCoverage, isListingInLocality } = load('../lib/directory-places.ts',import.meta.url);
const { contributionScope, contributionHref } = load('../lib/directory-contribution.ts',import.meta.url);
const { readDirectoryParams, queryDirectoryListings } = load('../lib/directory-query.ts',import.meta.url);
const { recoveryOptions } = load('../lib/directory-recovery.ts',import.meta.url);
const { rememberMemberReturnFromHash, consumeMemberReturn } = load('../lib/auth/member-return.ts',import.meta.url);
const { reviewGap } = load('../lib/admin-audience.ts',import.meta.url);
const { isFamilyQuery, searchFamilyRegistry } = load('../lib/family-search.ts',import.meta.url);
const example = { village:'أولاد حمزة', category:'crafts', title:'نشاط تجريبي', location:'أولاد حمزة' };

test('every reviewed locality opens exactly the listings counted in the coverage index',()=>{
  const coverage = localityCoverage(listings);
  assert.equal(coverage.length, villages.reduce((sum,v)=>sum+v.localities.length,0));
  for(const row of coverage){
    const { q, village }=readDirectoryParams({q:row.name, village:row.village});
    const scope = identifyLocality(q,village);
    assert.equal(scope?.place.name,row.name);
    assert.equal(scope.service,'');
    assert.equal(scope.conflict,false);
    const result=queryDirectoryListings(listings,{query:q,village});
    assert.equal(result.total,row.total,row.name);
    assert.ok(result.items.every(item=>item.village===row.village));
  }
  assert.ok(localityCoverage(listings,example.village).every(row=>row.village===example.village));
});

test('a landmark or a personal name cannot become the address of a different hamlet',()=>{
  const {place}=identifyLocality('النبافوة الغربية');
  assert.equal(place.name,'النبافوة الغربي');
  assert.equal(identifyLocality('عباس'),undefined);
  assert.equal(isListingInLocality({...example,locality:'النبافوة الشرقية'},place),false);
  assert.equal(isListingInLocality({...example,location:'أمام مدرسة النبافوة الغربي'},place),false);
  assert.equal(isListingInLocality({...example,location:'قرية أولاد حمزة، النبافوة الغربي، شارع المدرسة'},place),true);
  assert.equal(isListingInLocality({...example,location:'نجع النبافوة الغربي، شارع المدرسة',locality:'الطوخ الغربي'},place),false);
  const data=[{...example,village:'أولاد بهيج',title:'مسجد عمر',location:'نجع الشيخ يوسف'}];
  assert.equal(queryDirectoryListings(data,{query:'نجع عمر'}).total,0);
  assert.equal(identifyLocality('نجع عمر','أولاد بهيج').conflict,true);
  assert.equal(readDirectoryParams({q:'نجع عمر',village:'أولاد بهيج'}).village,'أولاد بهيج');
  assert.equal(identifyLocality('صيدلية في نجع عباس').service,'صيدلية');
  assert.equal(readDirectoryParams({q:'رقم صيدلية في نجع عباس'}).village,'أولاد جبارة');
});

test('service matches require affirmative evidence in the right field and section',()=>{
  const data = [
    {...example,id:1,title:'ورشة خياطة رجالي'},
    {...example,id:2,category:'shops',title:'ملابس جاهزة',description:'تفاصيل العنوان',location:'بجوار ترزي'},
    {...example,id:3,category:'doctors',title:'عيادة علاج طبيعي',subCategory:'سمنة ونحافة'},
    {...example,id:4,category:'doctors',title:'عيادة التغذية العلاجية'},
    {...example,id:5,category:'education',title:'مدرسة',description:'تغذية علاجية'},
  ];
  const ids=query=>queryDirectoryListings(data,{query}).items.map(item=>item.id);
  assert.deepEqual(ids('ترزي'),[1]);
  assert.deepEqual(ids('تفصيل'),[1]);
  assert.deepEqual(ids('خياط حريمي'),[]);
  assert.deepEqual(ids('جلابية'),[]);
  assert.deepEqual(ids('تغذية'),[4]);
  assert.deepEqual(ids('تغذية علاجية'),[4]);
  assert.deepEqual(ids('تخسيس'),[3]);
  assert.equal(isFamilyQuery('العائلات'),true);
  const entries=searchFamilyRegistry({slug:'example',sections:[{id:'sec',heading:'العائلات',entries:[{name:'آل النور'},{name:'آل الوفا'}]}]},'العائلات النور');
  assert.deepEqual(entries.map(row=>row.title),['آل النور']);
});

test('fallback links preserve contact and category without manufacturing a local result',()=>{
  const scope={query:'خياط في النبافوة الغربي',village:example.village,contact:'call',category:'crafts'};
  const records=[
    {...example, title:'ترزي',locality:'أولاد علي',phone:'01000000000'},
    {...example, title:'ترزي',locality:'النبافوة الغربي'},
    {...example, title:'خياط',village:'الشهداء',phone:'01000000000'},
  ];
  const result=queryDirectoryListings(records,scope);
  assert.equal(result.total,0);
  assert.equal(result.counts.all,1);
  const recovery=recoveryOptions(records,scope);
  assert.deepEqual(recovery.links.map(link=>link.total),[1,2]);
  for(const link of recovery.links){
    const url=new URL(link.href,'https://example.invalid');
    assert.equal(url.pathname,'/directory/crafts');
    assert.equal(url.searchParams.get('contact'),'call');
    assert.equal(url.searchParams.get('q'),'خياط');
    assert.equal(queryDirectoryListings(records,{...scope,query:'خياط',village:url.searchParams.get('village')}).total,link.total);
  }
  assert.equal(recoveryOptions([],scope).links.length,0);
  assert.equal(result.total,0);
});

test('login retains only known area and category once, with no search or arbitrary redirect',()=>{
  const safe={village:example.village,locality:'النبافوة الغربي',category:'crafts',service:'tailoring'};
  const unsafe={...safe,q:'private',email:'test@example.invalid',next:'https://example.invalid'};
  const href=contributionHref(unsafe,true);
  assert.deepEqual(contributionScope(unsafe),safe);
  assert.doesNotMatch(href,/private|example|next/);
  assert.deepEqual(contributionScope({village:'الشهداء',locality:safe.locality,category:'emergency',service:'constructor'}),{village:'الشهداء'});
  const values=new Map();
  globalThis.window={location:new URL(href,'https://example.invalid'),sessionStorage:{
    setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k),removeItem:k=>values.delete(k),
  }};
  try {
    rememberMemberReturnFromHash();
    assert.equal(consumeMemberReturn(),href);
    assert.equal(consumeMemberReturn(),'/account');
    values.set('osairat.memberReturn','/account?next=https://example.invalid&category=government#business-submissions');
    assert.equal(consumeMemberReturn(),'/account#business-submissions');
  } finally { delete globalThis.window; }
});

test('administration separates published resources and invites only for genuine gaps',()=>{
  const info={query:'العائلات',village:'all',filterVillage:'all',category:'all',contact:'all',vehicle:'all',destination:'all'};
  const family=reviewGap(info,[example]);
  assert.equal(family.status,'resource');
  assert.equal(family.invitation,null);
  const local=reviewGap({...info,query:'نجع عمر'},[example]);
  assert.equal(local.status,'place');
  assert.deepEqual(local.invitation,{village:'عوامر العسيرات',locality:'نجع عمر'});
  assert.equal(reviewGap({...info,query:'خياط'},[example]).invitation.service,'tailoring');
  assert.equal(reviewGap({...info,query:'خياط'},null).invitation,null);
  assert.equal(reviewGap({...info,query:'خياط'},[{...example,title:'ترزي'}]).invitation,null);
});
