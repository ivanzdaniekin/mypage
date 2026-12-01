// Isolated HTTP preview + fake Turnstile/API only. No production requests.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405);res.end();return;}
  let rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/mypage\//,'');
  if(!rel||rel.endsWith('/'))rel+='index.html';
  const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}
  try {const body=fs.readFileSync(file);res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,base=origin+'/mypage/';
 const {ATTRIBUTION_NOTICE}=await import('../assets/attribution.js');
 const engine=process.argv.includes('--webkit')?'webkit':'chrome';
 const browser=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 let cases=0;
 try {
 for(const route of ['','vakansii/','uk/','uk/vakansii/']) for(const mode of ['facebook','instagram','threads','google','direct','none','invalid','declined','legacy','internal','language','lost-ack','network-timeout','withdrawn','layout320','layout1440']) {
  const width=mode==='layout320'?320:mode==='layout1440'?1440:390;
  const context=await browser.newContext({viewport:{width,height:700}});
  const page=await context.newPage();let posts=0,body;
  await context.route('**/*',async r=>{
   const request=r.request(),url=request.url();
   if(new URL(url).pathname.endsWith('/assets/leads-config.js'))return r.fulfill({contentType:'text/javascript',body:`export const config={enabled:true,privacyApproved:true,privacyVersion:'mypage-privacy-2026-11-05-v2',endpoint:'https://offline.invalid/applications',turnstileSiteKey:'offline',attributionEnabled:${mode!=='legacy'}};`});
   if(url.includes('challenges.cloudflare.com'))return r.fulfill({contentType:'text/javascript',body:`window.turnstile={render(s,o){queueMicrotask(()=>o.callback('offline-token'));return 1},reset(){}};`});
   if(url==='https://offline.invalid/applications'){
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'};
    if(request.method()==='OPTIONS')return r.fulfill({status:204,headers});
    assert.equal(request.method(),'POST');posts++;body=JSON.parse(request.postData());
    if(mode==='network-timeout')return r.abort();
    return r.fulfill({status:mode==='withdrawn'?409:200,headers,contentType:'application/json',body:JSON.stringify(mode==='withdrawn'?{saved:false,requestId:body.requestId,code:'ATTRIBUTION_WITHDRAWN'}:{saved:true,requestId:body.requestId,...(body.attribution&&mode!=='lost-ack'?{attributionSaved:true}:{})})});
   }
   if(url.startsWith(base)&&request.method()==='GET')return r.continue();
   throw Error('Unexpected nonlocal request blocked: '+new URL(url).origin);
  });
  const source=['facebook','instagram','threads','google','direct'].includes(mode)?mode:'facebook';
  let query='?utm_source='+source+'&utm_medium=social&utm_campaign=pl_general&utm_content=bio&utm_term=housing';
  if(mode==='none')query='';
  if(mode==='invalid')query='?utm_source='+encodeURIComponent('https://invalid.example')+'&utm_campaign='+encodeURIComponent('Synthetic Person')+'&utm_content='+'x'.repeat(100)+'&utm_term='+encodeURIComponent('synthetic@example.invalid');
  await page.goto(base+route+query+(mode==='direct'?'#application':''));
  if(mode==='internal'){
   await page.locator(route.endsWith('vakansii/')?'header a[href="'+(route.startsWith('uk/')?'/mypage/uk/':'/mypage/')+'"]':'.card-link a').click();
   assert.equal(new URL(page.url()).search,'');
  }
  if(mode==='language'){
   await page.locator('.language-switch a:not([aria-current])').click();assert.equal(new URL(page.url()).search,'');
  }
  if(mode!=='direct')await page.locator('a[href="#application"]').first().click();
  const form=page.locator('#candidate-form');await form.waitFor({state:'visible'});
  for(const [name,value] of Object.entries({name:'Synthetic Candidate',phoneNumber:'123456789',city:'Synthetic City',job:'Synthetic job'}))await form.locator('[name="'+name+'"]').fill(value);
  await form.locator('[name="consent"]').check();
  const choice=form.locator('[name="attributionConsent"]');
  if(mode==='legacy')assert.equal(await choice.count(),0);
  else {assert.equal(await choice.isChecked(),false);assert.equal(await choice.getAttribute('required'),null);if(mode!=='declined')await choice.check();}
  assert.equal(await page.locator('#application').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  if(mode==='facebook'&&['','uk/'].includes(route))await page.screenshot({path:'/private/tmp/mypage-utm-'+engine+'-'+(route?'uk':'ru')+'.png'});
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(()=>!/Ожидаем|Очікуємо/.test(document.querySelector('#application-status').textContent));
  await form.evaluate(e=>e.requestSubmit());assert.equal(posts,1);
  assert.equal(body.consent,true);assert.equal(body.privacyVersion,'mypage-privacy-2026-11-05-v2');
  if(['declined','legacy'].includes(mode))assert.equal(body.attribution,undefined);
  else {
   const expected=['none','invalid','internal','language'].includes(mode)?'unknown':source;
   assert.equal(body.attribution.utm_source,expected);assert.equal(body.attribution.noticeVersion,ATTRIBUTION_NOTICE);assert.equal(body.attribution.consent,true);
   assert.equal(body.attribution.utm_campaign,['none','invalid','internal','language'].includes(mode)?'':'pl_general');
   if(mode==='invalid'){assert.equal(body.attribution.utm_content,'');assert.equal(body.attribution.utm_term,'');}
  }
  const status=await page.locator('#application-status').textContent();
  if(['lost-ack','network-timeout'].includes(mode)){assert.ok(status.includes(body.requestId));assert.equal(await form.isVisible(),true);assert.equal(await form.locator('[name="name"]').inputValue(),'Synthetic Candidate');}
  else if(mode==='withdrawn'){assert.match(status,/відкликано|отозвано/);assert.equal(await form.isVisible(),true);}
  else assert.match(status,/Заявка сохранена|Заявку збережено/);
  assert.deepEqual(await page.evaluate(()=>[Object.keys(localStorage),Object.keys(sessionStorage),document.cookie]),[[],[],'']);
  await context.close();cases++;
 }
 console.log('PASS '+engine+': '+cases+' isolated RU/UK attribution cases; one POST per case, no production requests.');
 } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exit(1)});
