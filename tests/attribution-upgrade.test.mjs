// Offline upgrade checks against the immutable Git baseline verified as deployed v6.
// Requires local history containing ccd7eec; never fetches code or calls live services.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {harness} from './apps-harness.mjs';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const v6=execFileSync('git',['show','ccd7eec:backend/Code.gs'],{cwd,encoding:'utf8'});
const workerV6=execFileSync('git',['show','ccd7eec:backend/worker.mjs'],{cwd,encoding:'utf8'});
const legacyWorker=await import('data:text/javascript;base64,'+Buffer.from(workerV6).toString('base64'));
const updated=readFileSync(new URL('../backend/Code.gs',import.meta.url),'utf8');
const lead={requestId:'00000000-0000-4000-8000-000000000088',name:'Synthetic Candidate',contact:'@synthetic_candidate',city:'Synthetic City',job:'Synthetic job',consent:true,privacyVersion:'test-v2'};
const upgrade=h=>vm.runInContext(updated,h.ctx);

test('v6 Git fixture matches the SHA256 read from the deployed immutable version',()=>{
 assert.equal(createHash('sha256').update(v6).digest('hex'),'5d02ff448994a9b76daf4dc316fc27b32e19eb1f516e94953be1fd71a35e4ad0');
});
test('existing v6 SAVED request retries through new Code.gs with unchanged digest and no duplicate',()=>{
 const h=harness({source:v6});const original=h.post(lead);assert.equal(original.saved,true);
 const before=JSON.stringify(h.data);upgrade(h);const next=h.post(lead);assert.equal(next.saved,true);
 assert.equal(next.requestId,lead.requestId);assert.equal(JSON.stringify(h.data),before);
 const oldProof=JSON.parse(original.confirmation.payload),newProof=JSON.parse(next.confirmation.payload);
 assert.equal(newProof.protocol,'mypage-save-v1');assert.equal(newProof.digest,oldProof.digest);assert.equal(newProof.attributionSaved,undefined);
 assert.equal(h.post({...lead,requestId:'00000000-0000-4000-8000-000000000089'}).code,'DUPLICATE');
 assert.equal(h.data['Лист1'].length,2);assert.equal(h.notifications(),0);
});
test('v6 PREPARED ambiguous row recovers under the new code at the same target without attribution enabled',()=>{
 const h=harness({source:v6});h.fail('lead-write');assert.equal(h.post(lead).saved,false);
 assert.equal(h.data.MypageJournalV2[1][8],'PREPARED');const target=h.data.MypageJournalV2[1][4];
 upgrade(h);assert.equal(h.post(lead).saved,true);assert.equal(h.data.MypageJournalV2[1][8],'SAVED');
 assert.equal(h.data.MypageJournalV2[1][4],target);assert.equal(h.data['Лист1'].length,2);assert.equal(h.notifications(),0);
});
test('setupAttribution preserves v6 rows and every property and never accesses triggers or network',()=>{
 const h=harness({source:v6});h.post(lead);
 Object.assign(h.props,{MYPAGE_NOTIFICATIONS_ENABLED:'true',MYPAGE_TELEGRAM_ACTIVATED_AT:'2026-11-05T14:01:18.126Z',MYPAGE_TELEGRAM_DETAILS_FROM:'2026-11-05T20:51:30.702Z',TELEGRAM_BOT_TOKEN:'offline',UNRELATED_PROPERTY:'retain'});
 const before=structuredClone(h.data),properties=JSON.stringify(h.props);let triggerCalls=0;
 h.ctx.ScriptApp=new Proxy({}, {get(){triggerCalls++;throw Error('must not change triggers')}});
 upgrade(h);h.ctx.setupAttribution();h.ctx.setupAttribution();
 for(const name of Object.keys(before))assert.deepEqual(h.data[name],before[name]);
 assert.equal(h.data.MypageAttributionV1.length,1);assert.equal(h.data.MypageAttributionV1[0].length,10);
 assert.equal(JSON.stringify(h.props),properties);assert.equal(triggerCalls,0);assert.equal(h.notifications(),0);
});
test('new Head handles the v6 pending queue before metadata setup: one delivery or needs_review, never an ambiguous retry',()=>{
 for(const result of ['ok','unknown']){
  const h=harness({source:v6});h.post(lead);const rows=JSON.stringify(h.data['Лист1']);
  Object.assign(h.props,{MYPAGE_NOTIFICATIONS_ENABLED:'true',MYPAGE_TELEGRAM_ACTIVATED_AT:new Date(Date.now()-60000).toISOString(),TELEGRAM_BOT_TOKEN:'offline',MYPAGE_TELEGRAM_CHAT_ID:'offline'});
  if(result==='ok')h.telegramOK();
  upgrade(h);h.ctx.retryTelegram();h.ctx.retryTelegram();
  assert.equal(h.notifications(),1);assert.equal(h.data.MypageJournalV2[1][9],result==='ok'?'sent':'needs_review');
  assert.equal(JSON.stringify(h.data['Лист1']),rows);assert.equal(h.data.MypageAttributionV1,undefined);
 }
});
test('actual legacy Worker verifies new Code.gs no-UTM save before and after additive setup',async()=>{
 for(const metadata of [false,true]){
  const h=harness({source:v6});upgrade(h);if(metadata)h.ctx.setupAttribution();
  const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../backend/schema.sql',import.meta.url),'utf8'));
  const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>stmt.run(...args)}}}}};
  const env={DB,ENABLED:'true',PRIVACY_APPROVED:'true',PRIVACY_VERSION:'test-v2',SIGNING_SECRET:h.props.MYPAGE_SIGNING_SECRET,HASH_SECRET:'offline',TURNSTILE_SECRET:'offline',APPS_SCRIPT_URL:'https://script.google.com/macros/s/offline/exec'};
  const transport=async(url,options)=>String(url).includes('siteverify')?Response.json({success:true,hostname:'ivanzdaniekin.github.io',action:'candidate'}):Response.json(JSON.parse(h.ctx.doPost({postData:{contents:options.body}}).getContent()));
  const request=()=>new Request('https://offline.invalid/applications',{method:'POST',headers:{Origin:'https://ivanzdaniekin.github.io','CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},body:JSON.stringify({...lead,turnstileToken:'offline'})});
  assert.equal((await legacyWorker.handle(request(),env,transport)).status,200);
  assert.equal((await legacyWorker.handle(request(),env,transport)).status,200);
  assert.equal(db.prepare('SELECT saved FROM receipts').get().saved,1);assert.equal(h.data['Лист1'].length,2);assert.equal(h.data.MypageJournalV2[1][8],'SAVED');assert.equal(h.notifications(),0);db.close();
 }
});
