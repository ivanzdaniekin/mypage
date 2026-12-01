import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ATTRIBUTION_NOTICE,ATTRIBUTION_TAGS,attributionLink,attributionFromSearch,normalizeAttribution,saveDigestFields} from '../assets/attribution.js';
import {handle,hmac,validate,verifySaveReceipt} from '../backend/worker.mjs';
import {reconciliationPlan} from '../backend/reconciliation.mjs';
import {harness} from './apps-harness.mjs';
import {signedReceipt} from './receipt-fixture.mjs';
const id='00000000-0000-4000-8000-000000000008';
const lead={requestId:id,name:'Synthetic Candidate',contact:'@synthetic_candidate',city:'Synthetic City',job:'Synthetic job',consent:true,privacyVersion:'test-v2'};
const attribution=attributionFromSearch('?utm_source=FB&utm_medium=SOCIAL&utm_campaign=pl_general&utm_content=bio&utm_term=housing');
function service(enabled=true) {
 const h=harness();h.ctx.setupAttribution();h.props.MYPAGE_ATTRIBUTION_ENABLED=enabled?'true':'false';
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../backend/schema.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>stmt.run(...args)}}}}};
 const env={DB,ATTRIBUTION_ENABLED:enabled?'true':'false',ENABLED:'true',PRIVACY_APPROVED:'true',PRIVACY_VERSION:'test-v2',SIGNING_SECRET:h.props.MYPAGE_SIGNING_SECRET,HASH_SECRET:'offline',TURNSTILE_SECRET:'offline',APPS_SCRIPT_URL:'https://script.google.com/macros/s/offline/exec'};
 const request=(change={})=>new Request('https://offline.invalid/applications',{method:'POST',headers:{Origin:'https://ivanzdaniekin.github.io','CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},body:JSON.stringify({...lead,attribution,turnstileToken:'offline',...change})});
 let calls=0;
 const transport=async(url,opts)=>{
  if(String(url).includes('siteverify'))return Response.json({success:true,hostname:'ivanzdaniekin.github.io',action:'candidate'});
  calls++;return Response.json(JSON.parse(h.ctx.doPost({postData:{contents:opts.body}}).getContent()));
 };
 return {h,db,env,request,transport,calls:()=>calls};
}
test('all supported sources, explicit direct and missing/duplicate source',()=>{
 for(const source of ['facebook','instagram','threads','google','direct','unknown'])assert.equal(attributionFromSearch('?utm_source='+source).utm_source,source);
 assert.equal(attributionFromSearch('').utm_source,'unknown');
 assert.equal(attributionFromSearch('?utm_source=facebook&utm_source=google').utm_source,'unknown');
 assert.equal(attributionFromSearch('?fbclid=do-not-store&gclid=do-not-store').utm_source,'unknown');
 assert.equal(attributionFromSearch('?utm_source=Ig').utm_source,'instagram');
});
test('URL/current-page parser excludes PII, URLs, controls, unknown tags and excessive values',()=>{
 for(const invalid of ['Synthetic Person','synthetic@example.invalid','https://example.invalid','+48123456789','=SUM(1)','pl_general\n','x'.repeat(49),'pl_123456789','\u200bpl_general','pl_general%40']){
  const a=attributionFromSearch('?utm_campaign='+encodeURIComponent(invalid)+'&utm_term='+encodeURIComponent(invalid));assert.equal(a.utm_campaign,'');assert.equal(a.utm_term,'');
 }
 assert.equal(attributionFromSearch('?utm_source='+encodeURIComponent('facebook\n')).utm_source,'unknown');
 assert.equal(attributionFromSearch('?utm_source=facebook&x='+'x'.repeat(4096)).utm_source,'unknown');
 assert.deepEqual(Object.keys(attribution),['noticeVersion','consent','utm_source','utm_medium','utm_campaign','utm_content','utm_term']);
});
test('Worker and actual Code.gs normalization match for all fields and hostile inputs',()=>{
 const h=harness();
 for(const value of [undefined,'facebook','FB','instagram','ig','threads','google','direct','unknown','social','paid-social','pl_general','recruiter_promotion','bio','housing','https://invalid','Synthetic Person','x'.repeat(500),'a\n','\u202efacebook']){
  const input={noticeVersion:ATTRIBUTION_NOTICE,consent:true,...Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].map(k=>[k,value]))};
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.normalizeAttribution(input))),normalizeAttribution(input));
 }
 for(const input of [null,[],{}, {...attribution,consent:false},{...attribution,noticeVersion:'old'}])assert.throws(()=>normalizeAttribution(input));
});
test('additive setup does not backfill or change old headers and is idempotent',()=>{
 const h=harness();h.post(lead);const before=JSON.stringify(h.data);
 h.ctx.setupAttribution();const old=JSON.parse(before);for(const key of Object.keys(old))assert.deepEqual(h.data[key],old[key]);
 assert.equal(h.data.MypageAttributionV1.length,1);const after=JSON.stringify(h.data);h.ctx.setupAttribution();assert.equal(JSON.stringify(h.data),after);
 h.props.MYPAGE_ATTRIBUTION_ENABLED='true';assert.throws(()=>h.ctx.setupAttribution());
});
test('real Worker signer → actual Code.gs → separate source row → signed confirmation → D1',async()=>{
 const s=service();const response=await handle(s.request(),s.env,s.transport);assert.equal(response.status,200);assert.deepEqual(await response.json(),{saved:true,requestId:id,attributionSaved:true});
 assert.equal(s.h.data['Лист1'][1][5],'mypage / '+id);assert.equal(s.h.data['Лист1'][1].length,7);
 const a=s.h.data.MypageAttributionV1[1];assert.equal(a[0],id);assert.equal(a[1],'facebook');assert.equal(a[3],'pl_general');assert.equal(a[6],'true');assert.equal(a[7],ATTRIBUTION_NOTICE);assert.ok(Date.parse(a[8]));
 assert.equal(s.h.data.MypageJournalV2[1][8],'SAVED');assert.equal(s.db.prepare('SELECT saved FROM receipts').get().saved,1);assert.equal(s.h.notifications(),0);
 assert.equal((await handle(s.request(),s.env,s.transport)).status,200);assert.equal(s.calls(),2);assert.equal(s.h.data.MypageAttributionV1.length,2);
 assert.equal((await handle(s.request({attribution:{...attribution,utm_source:'threads'}}),s.env,s.transport)).status,409);
});
test('contact dedupe ignores attribution and cannot create campaign-specific duplicate candidates',()=>{
 const s=service();assert.equal(s.h.post({...lead,attribution}).saved,true);
 assert.equal(s.h.post({...lead,requestId:'00000000-0000-4000-8000-000000000009',attribution:{...attribution,utm_source:'threads'}}).code,'DUPLICATE');
 assert.equal(s.h.data['Лист1'].length,2);assert.equal(s.h.data.MypageAttributionV1.length,2);
});
test('no attribution remains valid with both gates off and preserves legacy signed format',async()=>{
 const s=service(false);assert.equal((await handle(s.request({attribution:undefined}),s.env,s.transport)).status,200);
 assert.equal(s.h.data.MypageAttributionV1.length,1);assert.equal(s.h.data['Лист1'].length,2);
 assert.equal((await handle(s.request(),s.env,s.transport)).status,503);
 const h=harness();assert.equal(h.post({...lead,attribution}).saved,false);assert.equal(h.post(lead).saved,true);
});
test('untagged or declined attribution is unknown, never inferred direct',async()=>{
 const s=service();assert.equal((await handle(s.request({attribution:undefined}),s.env,s.transport)).status,200);
 assert.equal(s.h.data.MypageAttributionV1[1][1],'unknown');assert.equal(s.h.data.MypageAttributionV1[1][6],'false');
 assert.match(s.h.ctx.detailedNotificationText_(s.h.data.MypageJournalV2[1]),/Источник \(UTM\): unknown/);
});
test('ambiguous attribution write recovers at same row, no duplicate; conflicting row never confirms',()=>{
 const s=service();s.h.fail('attribution-write');assert.equal(s.h.post({...lead,attribution}).saved,false);assert.equal(s.h.data.MypageJournalV2[1][8],'PREPARED');
 assert.equal(s.h.post({...lead,attribution}).saved,true);assert.equal(s.h.data['Лист1'].length,2);assert.equal(s.h.data.MypageAttributionV1.length,2);
 s.h.data.MypageAttributionV1[1][3]='conflict';assert.equal(s.h.post({...lead,attribution}).saved,false);
});
test('missing metadata schema prevents SAVED for attributed lead but legacy remains supported while gated off',()=>{
 const h=harness();h.props.MYPAGE_ATTRIBUTION_ENABLED='true';assert.equal(h.post({...lead,attribution}).saved,false);assert.equal(h.data.MypageJournalV2[1][8],'PREPARED');
 assert.equal(h.notifications(),0);
});
test('lost acknowledgement does not double-write and requires signed attribution proof',async()=>{
 const s=service();let lose=true;
 const transport=async(url,options)=>{const response=await s.transport(url,options);if(!String(url).includes('siteverify')&&lose){lose=false;throw Error('lost receipt')}return response;};
 assert.equal((await handle(s.request(),s.env,transport)).status,502);assert.equal(s.db.prepare('SELECT saved FROM receipts').get().saved,0);
 assert.equal((await handle(s.request(),s.env,transport)).status,200);assert.equal(s.h.data['Лист1'].length,2);assert.equal(s.h.data.MypageAttributionV1.length,2);
 const receipt=await signedReceipt('offline',{...lead,attribution},id);await verifySaveReceipt(receipt,'offline',id,{...lead,attribution});
 await assert.rejects(()=>verifySaveReceipt(receipt,'offline',id,{...lead,attribution:{...attribution,utm_source:'google'}}));
 const legacy=await signedReceipt('offline',lead,id);await assert.rejects(()=>verifySaveReceipt(legacy,'offline',id,{...lead,attribution}));
});
test('read-only reconciliation covers metadata and refuses missing/conflicting source rows',async()=>{
 const s=service();await handle(s.request(),s.env,s.transport);s.h.props.MYPAGE_ENABLED='false';s.h.props.MYPAGE_ALLOW_PROBE='true';
 const nonce='c'.repeat(64),before=JSON.stringify(s.h.data),evidence=s.h.post({operation:'receipt',requestId:id,nonce});
 const plan=await reconciliationPlan({evidence,lead:{...lead,attribution},nonce,signingSecret:s.env.SIGNING_SECRET,hashSecret:s.env.HASH_SECRET});assert.ok(plan.sql);assert.equal(JSON.stringify(s.h.data),before);
 s.h.data.MypageAttributionV1[1][1]='threads';assert.equal(s.h.post({operation:'receipt',requestId:id,nonce}).saved,false);
});
test('Telegram includes only normalized source/campaign; erasure removes all new managed copies',()=>{
 const s=service();s.h.post({...lead,attribution});const r=s.h.data.MypageJournalV2[1];
 const text=s.h.ctx.detailedNotificationText_(r);assert.match(text,/Источник \(UTM\): facebook/);assert.match(text,/Кампания: pl_general/);assert.ok(!text.includes('utm_content'));assert.equal(s.h.notifications(),0);
 s.h.props.MYPAGE_RETENTION_ENABLED='true';s.h.ctx.queuePrivacyRequest(id,'withdrawal');s.h.ctx.privacyMaintenance_();
 assert.ok(s.h.data['Лист1'][1].every(v=>v===''));assert.ok(s.h.data.MypageAttributionV1[1].every(v=>v===''));assert.equal(s.h.data.MypageJournalV2[1][8],'ERASED');assert.equal(s.h.data.MypageJournalV2[1][5],'');
});
test('source-only withdrawal scrubs metadata/payload, retains application and cannot resurrect from D1 cache',async()=>{
 const s=service();await handle(s.request(),s.env,s.transport);
 const original=JSON.stringify(s.h.data['Лист1']);
 s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_REQUEST_ID=id;
 assert.throws(()=>s.h.ctx.withdrawOwnerAttribution());
 s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_ALLOWED='true';
 const result=s.h.ctx.withdrawOwnerAttribution();assert.equal(result.applicationRetained,true);
 assert.equal(JSON.stringify(s.h.data['Лист1']),original);assert.equal(s.h.data.MypageJournalV2[1][8],'SAVED');
 assert.equal(JSON.parse(Buffer.from(s.h.data.MypageJournalV2[1][5],'base64')).attribution,undefined);
 assert.equal(s.h.data.MypageAttributionV1[1][6],'withdrawn');assert.ok(!JSON.stringify(s.h.data.MypageAttributionV1).includes('pl_general'));
 assert.equal(s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_ALLOWED,'false');assert.match(s.h.ctx.detailedNotificationText_(s.h.data.MypageJournalV2[1]),/Источник \(UTM\): unknown/);
 const response=await handle(s.request(),s.env,s.transport);assert.equal(response.status,409);assert.equal((await response.json()).code,'ATTRIBUTION_WITHDRAWN');assert.equal(s.h.notifications(),0);
 s.h.props.MYPAGE_RETENTION_ENABLED='true';s.h.ctx.queuePrivacyRequest(id,'withdrawal');s.h.ctx.privacyMaintenance_();assert.ok(s.h.data.MypageAttributionV1[1].every(v=>v===''));
});
test('new source data expires with application, not before six months',()=>{
 const s=service();s.h.post({...lead,attribution});s.h.props.MYPAGE_RETENTION_ENABLED='true';
 const before=JSON.stringify(s.h.data.MypageAttributionV1);s.h.ctx.privacyMaintenance_();assert.equal(JSON.stringify(s.h.data.MypageAttributionV1),before);
 s.h.data.MypageJournalV2[1][3]=new Date(Date.now()-230*86400000).toISOString();s.h.ctx.privacyMaintenance_();assert.ok(s.h.data.MypageAttributionV1[1].every(v=>v===''));assert.equal(s.h.notifications(),0);
});
test('parallel request-ID recovery and lock contention cannot duplicate source rows',async()=>{
 const s=service();const receipts=await Promise.all(Array.from({length:4},()=>Promise.resolve().then(()=>s.h.post({...lead,attribution}))));assert.ok(receipts.every(r=>r.saved));assert.equal(s.h.data.MypageAttributionV1.length,2);
 s.h.setLocked(true);assert.equal(s.h.post({...lead,attribution}).saved,false);s.h.setLocked(false);assert.equal(s.h.data.MypageAttributionV1.length,2);
 const unknown=normalizeAttribution({...attribution,utm_campaign:'=SUM(1)',utm_content:'synthetic@example.invalid'});assert.equal(unknown.utm_campaign,'');assert.equal(unknown.utm_content,'');
});
test('operator source withdrawal clears its one-shot permission after lock contention',()=>{
 const s=service();s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_REQUEST_ID=id;s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_ALLOWED='true';s.h.setLocked(true);
 assert.throws(()=>s.h.ctx.withdrawOwnerAttribution());assert.equal(s.h.props.MYPAGE_ATTRIBUTION_WITHDRAW_ALLOWED,'false');s.h.setLocked(false);assert.equal(s.h.data['Лист1'].length,1);
});

test('bounded campaign taxonomy is identical in browser, Worker and Apps Script',()=>{
 const h=harness();
 assert.deepEqual(ATTRIBUTION_TAGS.utm_campaign,['recruiter_promotion','pl_general']);
 for(const campaign of [...ATTRIBUTION_TAGS.utm_campaign,'candidate_123','summer_2027']) {
  const a=attributionFromSearch('?utm_campaign='+campaign);
  assert.equal(a.utm_campaign,ATTRIBUTION_TAGS.utm_campaign.includes(campaign)?campaign:'');
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.normalizeAttribution(a))),a);
  assert.deepEqual(validate({...lead,attribution:a},lead.privacyVersion).attribution,a);
 }
});
test('navigation carries only approved common tags and never consent, IDs or hash-only links',()=>{
 const current='https://ivanzdaniekin.github.io/mypage/?utm_source=ig&utm_campaign=recruiter_promotion&fbclid=do-not-copy&email=synthetic%40example.invalid#application';
 const result=new URL(attributionLink('/mypage/uk/vakansii/#application',current),current);
 assert.equal(result.search,'?utm_source=instagram&utm_campaign=recruiter_promotion');assert.equal(result.hash,'#application');
 for(const href of ['#application','#contacts','https://outside.invalid/','mailto:synthetic@example.invalid','/mypage/privacy/','/mypage/manual-form-test/'])assert.equal(attributionLink(href,current),href);
 assert.equal(attributionLink('/mypage/vakansii/','https://ivanzdaniekin.github.io/mypage/?utm_campaign=Synthetic%20Person&fbclid=anything'),'/mypage/vakansii/');
 assert.equal(attributionLink('/mypage/uk/','https://ivanzdaniekin.github.io/mypage/'),'/mypage/uk/');
 assert.equal(attributionLink('/mypage/uk/','https://ivanzdaniekin.github.io/mypage/?utm_source=facebook&utm_source=google'),'/mypage/uk/');
 for(const source of ['facebook%0A','https%3A%2F%2Fexample.invalid','Synthetic%20Person'])assert.equal(attributionLink('/mypage/uk/','https://ivanzdaniekin.github.io/mypage/?utm_source='+source),'/mypage/uk/');
});
test('staged installation and feature-only rollback preserve ordinary applications and Telegram formatting',async()=>{
 for(const [worker,apps,metadata] of [[false,false,false],[false,false,true],[false,true,true],[true,true,true],[false,false,true]]) {
  const s=service(worker);s.h.props.MYPAGE_ATTRIBUTION_ENABLED=String(apps);
  if(!metadata)delete s.h.data.MypageAttributionV1;
  const response=await handle(s.request({attribution:undefined}),s.env,s.transport);
  assert.equal(response.status,200);assert.equal((await response.json()).saved,true);
  assert.equal(s.h.data.MypageJournalV2[1][8],'SAVED');assert.equal(s.db.prepare('SELECT saved FROM receipts').get().saved,1);
  assert.match(s.h.ctx.detailedNotificationText_(s.h.data.MypageJournalV2[1]),/Источник \(UTM\): unknown/);assert.equal(s.h.notifications(),0);
 }
 const s=service();await handle(s.request(),s.env,s.transport);
 s.h.props.MYPAGE_ATTRIBUTION_ENABLED='false';s.env.ATTRIBUTION_ENABLED='false';
 assert.match(s.h.ctx.detailedNotificationText_(s.h.data.MypageJournalV2[1]),/Кампания: pl_general/);
 s.h.props.MYPAGE_RETENTION_ENABLED='true';s.h.data.MypageJournalV2[1][3]=new Date(Date.now()-230*86400000).toISOString();s.h.ctx.privacyMaintenance_();
 assert.ok(s.h.data.MypageAttributionV1[1].every(v=>v===''));assert.equal(s.h.notifications(),0);
});

test('incompatible upstream flag never acknowledges attributed save; normal application remains available',async()=>{
 const s=service();s.h.props.MYPAGE_ATTRIBUTION_ENABLED='false';
 const response=await handle(s.request(),s.env,s.transport);assert.equal(response.status,502);assert.equal((await response.json()).saved,false);
 assert.equal(s.h.data['Лист1'].length,1);assert.equal(s.db.prepare('SELECT saved FROM receipts').get().saved,0);
 const normal=service();normal.h.props.MYPAGE_ATTRIBUTION_ENABLED='false';
 assert.equal((await handle(normal.request({attribution:undefined}),normal.env,normal.transport)).status,200);
});
test('legacy-only upstream confirmation cannot acknowledge the extended attribution contract',async()=>{
 const s=service();
 const transport=async(url,options)=>String(url).includes('siteverify')?s.transport(url,options):Response.json(s.h.post(lead));
 const response=await handle(s.request(),s.env,transport);assert.equal(response.status,502);assert.equal((await response.json()).saved,false);
 assert.equal(s.h.data['Лист1'].length,2);assert.equal(s.h.data.MypageJournalV2[1][8],'SAVED');assert.equal(s.db.prepare('SELECT saved FROM receipts').get().saved,0);
 assert.equal(s.h.notifications(),0);
});
