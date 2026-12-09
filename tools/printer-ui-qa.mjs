import {waitForAppReady} from './app-ready-qa.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import {assertPrinterAlerts} from './printer-alerts-probe.mjs';
import {assertPrinterMotion} from './printer-motion-probe.mjs';
import {checkSurfaces} from './surface-contract-qa.mjs';
const out=resolve('qa-results/printers');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const profiles=[{width:320,height:740,touch:true},{width:390,height:844,touch:true},{width:640,height:360},{width:640,height:900},{width:1099,height:900},{width:1100,height:900},{width:1280,height:900}].filter(p=>!process.env.QA_PRINTER_WIDTH||p.width===Number(process.env.QA_PRINTER_WIDTH));
assert.ok(profiles.length,'Requested printer viewport exists');
async function assertUniformCards(page){
 await checkSurfaces(page,'native printer cards/details','#page-printer-monitor');
 assert.ok(await page.evaluate(()=>{const cards=[...document.querySelectorAll('.pm-machine')];return cards.every((card,i)=>{const r=card.getBoundingClientRect(),peer=cards[i-i%2+1]?.getBoundingClientRect();return (!peer||Math.abs(r.height-peer.height)<1)&&card.scrollWidth<=card.clientWidth+1;});}),'Paired printer cards have equal height despite different names, files and issues');
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.pm-machine')].every(card=>{const media=card.querySelector('.pm-media'),machine=card.querySelector('.pm-machine-image').getBoundingClientRect(),job=card.querySelector('.pm-job-image').getBoundingClientRect();if(!media)return false;const style=getComputedStyle(media),gap=parseFloat(style.gap);return style.gridTemplateColumns.split(' ').length>1?Math.abs(machine.top-job.top)<1&&Math.abs(job.left-machine.right-gap)<1:Math.abs(machine.left-job.left)<1&&Math.abs(job.top-machine.bottom-gap)<1;})),'Machine and batch images remain a compact top-aligned group instead of spreading with card height');
}
async function assertDetailLifecycle(page){
 const panel=page.locator('.pm-detail');
 await page.evaluate(()=>{window.pmDetailOriginal=structuredClone(pmFixture);window.pmDetailFetch=fetch;pmFixture.history[0].linked_models=[{modelId:'model-1',modelName:'Model mẻ cũ',qty:6,image:'https://qa.invalid/old.png'}];PlatePrinterMonitor.receive(pmFixture);});
 await page.locator('.pm-machine[data-device="machine-0"] .pm-file').click();assert.match(await panel.locator('.pm-model-links').textContent(),/Model mẻ cũ/,'Clicking the card opens confirmed links');
 await page.evaluate(()=>{pmFixture.state.devices['machine-0'].run={id:'run-new',thumbnail:'https://qa.invalid/new.png'};PlatePrinterMonitor.receive({...pmFixture,events:[]});});
 await page.waitForFunction(()=>document.querySelector('.pm-detail-read-status').textContent.includes('đúng mẻ'));
 assert.doesNotMatch(await panel.locator('.pm-model-links').textContent(),/Model mẻ cũ/,'Same filename but new run ID cannot reuse previous model links');assert.equal(await panel.locator('.pm-detail-image').getAttribute('data-image-url'),'https://qa.invalid/new.png');
 await page.evaluate(()=>{window.pmNewRun={id:'run-new',data:{...pmDetailOriginal.history[0].data,id:'run-new'},linked_models:[{modelId:'model-2',modelName:'Model mẻ mới',qty:3}],links_revision:new Date().toISOString()};window.fetch=async(url,options)=>{const body=JSON.parse(options.body);return body.action==='read'&&body.runId==='run-new'?new Response(JSON.stringify({run:pmNewRun}),{headers:{'Content-Type':'application/json'}}):pmDetailFetch(url,options);};});
 await panel.locator('[data-pm-action="detail-retry"]').click();await page.waitForFunction(()=>document.querySelector('.pm-detail .pm-model-links').textContent.includes('Model mẻ mới'));assert.doesNotMatch(await panel.locator('.pm-model-links').textContent(),/Model mẻ cũ/);
 await panel.locator('[data-pm-action="close-detail"]').click();
 await page.locator('.pm-machine[data-device="machine-1"] .pm-file').click();await page.waitForFunction(()=>document.querySelector('.pm-detail-read-status').textContent.includes('đúng mẻ'));assert.equal(await panel.locator('[data-pm-action="ignore"]').count(),0,'Error cannot be ignored in detail');assert.match(await panel.locator('.pm-detail-facts').textContent(),/Dự kiến xongChưa xác định/,'Machine errors cannot imply a reliable finish estimate');
 await page.evaluate(()=>{window.fetch=async(url,options)=>{const body=JSON.parse(options.body);if(body.action==='read'&&body.runId==='run-1'){await new Promise(resolve=>window.pmFinishDetail=resolve);return new Response(JSON.stringify({run:{id:'run-1',data:{...pmDetailOriginal.history[0].data,id:'run-1',deviceId:'machine-1'},linked_models:[],links_revision:new Date().toISOString()}}),{headers:{'Content-Type':'application/json'}});}return pmDetailFetch(url,options);};});
 await panel.locator('[data-pm-action="detail-retry"]').click();await page.waitForFunction(()=>!!window.pmFinishDetail);await panel.locator('[data-pm-action="close-detail"]').click();await page.evaluate(()=>pmFinishDetail());await page.waitForTimeout(100);assert.equal(await panel.isVisible(),false,'Late detail response never reopens a closed panel');
 await page.evaluate(()=>{fetch=pmDetailFetch;pmFixture=pmDetailOriginal;PlatePrinterMonitor.receive(pmFixture);});
 await page.locator('.pm-machine[data-device="machine-0"] [data-pm-action="machine"]').click();await page.evaluate(()=>{canAccess=()=>false;PlatePrinterMonitor.render();});assert.equal(await panel.isVisible(),false,'Permission removal immediately hides detail');await page.evaluate(()=>{canAccess=()=>true;PlatePrinterMonitor.render();});
}
async function seed(page,theme,alertDevices={}){await page.evaluate(({theme,alertDevices})=>{
 document.documentElement.dataset.theme=theme;document.head.insertAdjacentHTML('beforeend','<style>#auth-ov{display:none!important}</style>');cloudReady=true;loadingCloud=false;currentUser={id:'qa-user'};activeWorkspace={workspace_id:'11111111-1111-4111-8111-111111111111',owner_user_id:'qa-user'};isWorkspaceOwner=()=>true;canAccess=()=>true;
 operations={events:[],printPlans:[],deliveryBatches:[]};normalizeOperations();models=[{id:'model-1',name:'Flower Coasters — Tên model dài',images:['https://qa.invalid/model.png'],parts:[{name:'Lót ly hoa'}],variants:[{id:'large',name:'Bản lớn'}]}];
 const now=new Date().toISOString(),modelsList=['A1','A1','P1S','P1S','P2S','H2S'],devices={};
 modelsList.forEach((model,i)=>{const id='machine-'+i;devices[id]={id,name:i===0?'Mỹ Mỹ — Biệt danh dài để kiểm tra xuống dòng':'Máy '+i,model,phase:i===5?'PAUSE':'RUNNING',percent:45,layer:26,totalLayers:200,remainingMinutes:30,nozzle:220,bed:55,lastReport:now,online:true,issues:i===0?[{severity:'warning',code:'0300010000030001',text:'Cảnh báo ví dụ để kiểm tra hành vi, không phải dữ liệu xưởng.',original:'Original example text.',episode:'2026-10-10T00:00:00Z'}]:i===1?[{severity:'error',code:'0300010000020001',text:'Lỗi kiểm thử.',episode:'2026-10-10T00:00:00Z'}]:[],fileName:'Flower_Coasters.3mf',run:{id:'run-'+i,thumbnail:'https://qa.invalid/batch.png'}};});
 for(const [id,patch] of Object.entries(alertDevices))devices[id]={...devices[id],...patch,run:{...devices[id].run,...patch.run},lastReport:now};
 window.pmFixture={connected:true,state:{devices},updatedAt:now,events:[],history:[{id:'run-0',data:{id:'run-0',deviceId:'machine-0',machineName:'Mỹ Mỹ',machineModel:'A1',fileName:'Flower_Coasters.3mf',firstObservedAt:now,startedObservedAt:null,endedObservedAt:null,printingMs:60000,pausedMs:30000,gap:true,result:'running',thumbnail:'https://qa.invalid/batch.png'},linked_models:[],links_revision:now}],moreHistory:false};window.pmReads=0;window.pmSaveFailure=false;window.pmAuthCalls=0;
 sb={auth:{getSession:async()=>({data:{session:{access_token:'qa-no-real-token'}}})}};
 window.fetch=async(url,options)=>{if(!String(url).includes('/bambu-monitor'))throw new Error('Blocked unrelated network request');const body=JSON.parse(options.body);if(body.action==='tracking'){if(typeof body.enabled==='boolean')pmFixture.trackingEnabled=body.enabled;return new Response(JSON.stringify({trackingEnabled:pmFixture.trackingEnabled!==false}),{headers:{'Content-Type':'application/json'}});}if(body.action==='read'||body.action==='sample'){pmReads++;window.pmLastOffset=Number(body.offset)||0;if(body.runId)return new Response(JSON.stringify({run:pmFixture.history[0]}),{headers:{'Content-Type':'application/json'}});if(body.offset)return new Response(JSON.stringify({...pmFixture,history:[],moreHistory:false}),{headers:{'Content-Type':'application/json'}});return new Response(JSON.stringify(pmFixture),{headers:{'Content-Type':'application/json'}});}if(body.action==='stream')return new Response('{"busy":true}',{headers:{'Content-Type':'application/json'}});if(body.action==='models'){if(pmSaveFailure)return new Response('{"error":"Mẻ đã đổi trên thiết bị khác. Giữ lựa chọn."}',{status:409,headers:{'Content-Type':'application/json'}});pmFixture.history[0].linked_models=body.models;return new Response('{"ok":true}',{headers:{'Content-Type':'application/json'}});}if(body.action==='connect'){pmAuthCalls++;await new Promise(resolve=>{window.pmFinishAuth=resolve});return new Response('{"error":"Đọc danh sách máy: Bambu từ chối yêu cầu · mã 987."}',{status:502,headers:{'Content-Type':'application/json'}});}throw new Error('Unexpected action '+body.action);};
 goPage('printer-monitor',{historyMode:'none'});
 document.querySelector('[data-pm-action="retry"]')?.click();
 },{theme,alertDevices});await page.waitForFunction(()=>pmReads>0&&document.querySelectorAll('.pm-machine').length===6);}
try{for(const profile of profiles)for(const theme of ['light','dark']){
 const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:!!profile.touch,isMobile:!!profile.touch,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await context.route(/^https?:/,route=>route.abort());
 page.setDefaultTimeout(30000);
 await page.goto(pathToFileURL(resolve('plate-studio.html')).href,{waitUntil:'domcontentloaded'});
 await waitForAppReady(page);await page.waitForFunction(()=>!!window.PlatePrinterMonitor);await seed(page,theme);
 assert.equal(await page.locator('.page.active .production-mode').count(),3);assert.equal(await page.locator('#sidebar [data-sidebar-page="production"].active').count(),1);
 await page.waitForTimeout(250);const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,inside:[...document.querySelectorAll('.pm-machine')].every(el=>el.getBoundingClientRect().right<=innerWidth+1),touch:[...document.querySelectorAll('.pm-toolbar button')].filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44)}));assert.deepEqual(geometry,{overflow:false,inside:true,touch:true},'Native layout and touch targets');
 assert.ok(await page.evaluate(()=>{const cards=[...document.querySelectorAll('.pm-machine')].map(el=>el.getBoundingClientRect());return Math.abs(cards[0].top-cards[1].top)<1&&cards[1].left>=cards[0].right&&cards[2].top>=Math.max(cards[0].bottom,cards[1].bottom)&&[...document.querySelectorAll('.pm-machine')].every(el=>el.scrollWidth<=el.clientWidth+1);}), 'Two printers per row without overflowing cards on every viewport');
 if([390,1280].includes(profile.width)){
  await page.evaluate(()=>{
    pmFixture.state.devices['machine-0'].progressCheck={expected:55,actual:45,difference:-10};
    PlatePrinterMonitor.receive(pmFixture);
  });
  assert.match(await page.locator('.pm-machine[data-device="machine-0"] .pm-seen').textContent(),/Chậm hơn dự kiến · Thực tế 45% \/ Ước tính 55%/);
  await page.evaluate(()=>PlatePrinterMonitor.openSettings());
  const settings=page.getByRole('dialog',{name:'Cài đặt hệ thống'});
  const toggle=settings.getByRole('switch',{name:'Theo dõi máy in'});
  await settings.getByText('Đang bật cho cả xưởng.').waitFor();
  assert.equal(await toggle.isChecked(),true);
  const settingsGeometry=await settings.evaluate(el=>({right:el.getBoundingClientRect().right,viewport:innerWidth,touch:el.querySelector('label').getBoundingClientRect().height}));
  assert.ok(settingsGeometry.right<=settingsGeometry.viewport && settingsGeometry.touch>=44,JSON.stringify(settingsGeometry));
  await toggle.focus();await page.keyboard.press('Space');
  await settings.getByText('Đã tắt cho cả xưởng.').waitFor();
  assert.equal(await toggle.isChecked(),false);
  await page.keyboard.press('Escape');
  assert.match(await page.locator('.pm-connection').textContent(),/đang tắt/);
  await page.locator('[data-pm-action="history"]').click();
  assert.equal(await page.locator('.pm-run[data-run="run-0"]').count(),1,'History remains accessible while disabled');
  await page.locator('[data-pm-action="live"]').click();
  await page.evaluate(()=>PlatePrinterMonitor.openSettings());
  await settings.getByText('Đã tắt cho cả xưởng.').waitFor();
  assert.equal(await toggle.isChecked(),false);
  await toggle.click();await settings.getByText('Đang bật cho cả xưởng.').waitFor();
  await settings.getByRole('button',{name:'Đóng'}).click();
 }
 await assertUniformCards(page);
 const rename=page.locator('.pm-machine[data-device="machine-0"] [data-pm-action="rename"]');
 assert.ok(await rename.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),icon=el.querySelector('svg').getBoundingClientRect();return s.backgroundImage==='none'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.boxShadow==='none'&&r.width>=44&&r.height>=44&&Math.abs((r.left+r.right-icon.left-icon.right)/2)<.51&&Math.abs((r.top+r.bottom-icon.top-icon.bottom)/2)<.51;}),'Real printer rename action uses the centered bare icon primitive');
 await rename.click();assert.match(await page.getByRole('textbox',{name:'Biệt danh máy'}).inputValue(),/Mỹ Mỹ/);await page.keyboard.press('Escape');assert.equal(await page.locator('.pm-rename').isVisible(),false);
 const machineOpen=page.locator('.pm-machine[data-device="machine-0"] [data-pm-action="machine"]');
 assert.equal(await machineOpen.count(),1,'Demo interaction: each machine has a keyboard-accessible detail action');
 await machineOpen.focus();await page.keyboard.press('Enter');
 const panel=page.locator('.pm-detail');await panel.waitFor({state:'visible'});
 assert.match(await panel.textContent(),/Mỹ Mỹ/);assert.match(await panel.textContent(),/giữa mẻ/);assert.match(await panel.textContent(),/khoảng trống/);assert.match(await panel.textContent(),/Chưa ghép model/);
 await page.evaluate(()=>{window.pmKeptDetail=document.querySelector('.pm-detail');window.pmKeptDetailImage=document.querySelector('.pm-detail-image');window.pmDetailScroll=document.querySelector('.pg-content')?.scrollTop;pmFixture.state.devices['machine-0'].percent=48;PlatePrinterMonitor.receive({...pmFixture,events:[]});});
 assert.equal(await panel.locator('.pm-detail-percent').textContent(),'48%');assert.ok(await page.evaluate(()=>pmKeptDetail===document.querySelector('.pm-detail')&&pmKeptDetailImage===document.querySelector('.pm-detail-image')&&Math.abs(pmDetailScroll-document.querySelector('.pg-content').scrollTop)<1),'Telemetry preserves the selected panel, image frame and scroll');
 await assertUniformCards(page);
 assert.ok(await panel.evaluate(el=>{const r=el.getBoundingClientRect(),list=document.querySelector('.pm-live').getBoundingClientRect();return el.scrollWidth<=el.clientWidth+1&&r.right<=innerWidth+1&&(innerWidth>=1100?r.left>=list.right:r.top<=list.top);}), 'Detail sits beside desktop grid or above mobile grid without horizontal overflow');
 const detailViewport=await panel.evaluate(el=>({title:el.querySelector('h2').getBoundingClientRect().top,navBottom:document.querySelector('.page.active .production-navigation-slot').getBoundingClientRect().bottom,panelTop:el.getBoundingClientRect().top,offset:el.style.getPropertyValue('--pm-nav-offset'),clipScroll:el.parentElement.scrollTop,pageScroll:document.querySelector('.pg-content').scrollTop}));
 assert.ok(detailViewport.title>=detailViewport.navBottom,'Opening detail must not hide the machine title behind sticky navigation: '+JSON.stringify({profile,theme,...detailViewport}));
 await page.screenshot({path:resolve(out,`${profile.width}-${profile.height}-${theme}-detail.png`)});
 await page.keyboard.press('Escape');assert.equal(await panel.isVisible(),false);assert.equal(await machineOpen.evaluate(el=>el===document.activeElement),true,'Escape returns focus to selected machine');
 if(profile.width===1280&&theme==='light'){await assertDetailLifecycle(page);await seed(page,theme);}
 await assertPrinterMotion(page,profile,theme,out);
 const search=page.getByRole('searchbox',{name:'Tìm máy hoặc mẻ in'});await search.fill('my my');assert.equal(await page.locator('.pm-machine').count(),1,'Shared unaccented search');await search.fill('');
 await page.evaluate(()=>{window.pmKeptInput=document.querySelector('.pm-toolbar input');window.pmKeptCard=document.querySelector('.pm-machine');window.pmKeptImage=document.querySelector('.pm-machine-image');document.querySelector('.pm-toolbar input').focus();pmFixture.state.devices['machine-0'].percent=46;PlatePrinterMonitor.receive({...pmFixture,events:[]});});
 assert.ok(await page.evaluate(()=>pmKeptInput===document.activeElement&&pmKeptCard===document.querySelector('.pm-machine')&&pmKeptImage===document.querySelector('.pm-machine-image')),'Telemetry preserves search, cards and media frames');
 const details=page.locator('.pm-machine[data-device="machine-0"] .pm-issues');await details.locator(':scope > summary').click();assert.match(await details.textContent(),/Cảnh báo/);assert.match(await page.locator('.pm-machine[data-device="machine-0"] .pm-status').textContent(),/Đang in/);
 await page.evaluate(()=>{pmFixture.state.devices['machine-2'].fileName='10x15 cm, différentes options disponibles, miniature couples — Tên mẻ in dài không được cắt mất thông tin';PlatePrinterMonitor.receive({...pmFixture,events:[]});});
 await assertUniformCards(page);assert.equal(await details.evaluate(el=>el.open),true,'Telemetry keeps expanded issues open');
 assert.ok(await details.evaluate(el=>{const card=el.closest('.pm-machine').getBoundingClientRect(),r=el.getBoundingClientRect();return r.bottom<=card.bottom&&el.scrollWidth<=el.clientWidth+1;}),'Expanded issues remain readable inside naturally growing cards');
 // Real transition events enter the existing popup family, not business records.
 await page.evaluate(()=>{const issue=pmFixture.state.devices['machine-0'].issues[0];const event={id:'machine-0:1',type:'printer_warning',title:'Mỹ Mỹ · Cảnh báo',detail:issue.text,deviceId:'machine-0',...issue,createdAt:new Date().toISOString()};PlatePrinterMonitor.receive({...pmFixture,events:[{seq:1,data:event}]});});
 const warning=page.locator('.system-notification-popup[data-event-id="printer:machine-0:1"]');assert.equal(await warning.count(),0,'Warning on a running machine stays passive');assert.equal(await page.evaluate(()=>PlatePrinterMonitor.events().some(event=>event.type==='printer_warning')),true,'Passive warning remains in notification history');
 await page.screenshot({path:resolve(out,`${profile.width}-${profile.height}-${theme}-warning.png`)});
 await details.getByRole('button',{name:'Bỏ qua cảnh báo',exact:true}).click();await page.waitForTimeout(300);assert.match(await details.textContent(),/Đã bỏ qua/);assert.equal(await details.getByRole('button',{name:'Hiện lại',exact:true}).count(),1);
 await page.evaluate(()=>{const issue=pmFixture.state.devices['machine-1'].issues[0];PlatePrinterMonitor.receive({...pmFixture,events:[{seq:2,data:{id:'machine-1:2',type:'printer_error',title:'Máy 1 · Lỗi',detail:'Lỗi kiểm thử',deviceId:'machine-1',...issue,createdAt:new Date().toISOString()}}]});});
 const error=page.locator('.system-notification-popup[data-event-id="printer:machine-1:2"]');assert.equal(await error.count(),0,'An error code while the machine is still running cannot imply a stop');assert.equal(await page.getByRole('alertdialog').count(),0);assert.equal(await page.locator('.pm-machine[data-device="machine-1"] [data-pm-action="ignore"]').count(),0,'Errors cannot use ignore warning');
 await page.evaluate(()=>{showSystemNotificationPopup(PlatePrinterMonitor.events().find(e=>e.id==='printer:machine-0:1'),{sound:false});});assert.equal(await warning.count(),0,'Ignored warning does not re-popup');assert.equal(await page.evaluate(()=>operations.events.length),0,'Printer messages never mutate operations history');
 await page.evaluate(()=>document.querySelectorAll('.system-notification-popup').forEach(closeSystemNotificationPopup));await page.waitForTimeout(250);
 await assertPrinterAlerts(page,profile,theme,seed);
 await page.locator('[data-pm-action="history"]').click();const historyRun=page.locator('.pm-run[data-run="run-0"]');assert.match(await historyRun.textContent(),/Có khoảng trống dữ liệu/);assert.match(await historyRun.textContent(),/Chưa ghép model/);
 assert.ok(await historyRun.locator('.pm-model-links').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Unmapped-model explanation wraps inside history on narrow screens');
 assert.ok(await historyRun.locator('.pm-model-links>small').evaluate(el=>{const s=getComputedStyle(el);return s.whiteSpace==='normal'&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1;}),'History explanation cannot be truncated by shared text styles');
 await historyRun.locator('[data-pm-action="run"]').click();assert.equal(await panel.isVisible(),true);assert.match(await panel.locator('.pm-detail-file').textContent(),/Flower_Coasters/);assert.equal(await panel.locator('.pm-detail-percent').textContent(),'','Historical run never inherits current machine progress');await panel.locator('[data-pm-action="close-detail"]').click();
 await page.screenshot({path:resolve(out,`${profile.width}-${profile.height}-${theme}-history.png`)});
 await historyRun.locator('[data-pm-action="models"]').click();const picker=page.locator('.pm-picker');await picker.getByRole('searchbox',{name:'Tìm model để ghép'}).fill('lot ly hoa');assert.equal(await picker.locator('.pm-model-option').count(),1);await picker.locator('[data-add][data-variant="large"]').click();assert.match(await picker.locator('.pm-picked').textContent(),/Bản lớn/);
 await picker.locator('[data-plus]').focus();await page.evaluate(()=>{window.pmKeptStepper=document.querySelector('.pm-picked input');window.pmKeptThumb=document.querySelector('.pm-picked img');});await picker.locator('[data-plus]').click();assert.equal(await picker.locator('[data-qty]').inputValue(),'2');assert.ok(await page.evaluate(()=>pmKeptStepper===document.querySelector('.pm-picked input')&&pmKeptThumb===document.querySelector('.pm-picked img')),'Picker quantities preserve existing DOM/images');
 await page.evaluate(()=>{pmSaveFailure=true;});await picker.locator('[data-save]').click();await page.waitForFunction(()=>document.querySelector('.pm-save-status')?.textContent.includes('đổi'));assert.equal(await picker.locator('[data-qty]').inputValue(),'2','Failed save keeps draft');
 page.once('dialog',dialog=>dialog.dismiss());await page.keyboard.press('Escape');assert.equal(await picker.isVisible(),true,'Escape cannot discard a dirty selection silently');
 await page.evaluate(()=>{pmSaveFailure=false;});await picker.locator('[data-save]').click();await picker.waitFor({state:'hidden'});
 await page.locator('[data-pm-action="live"]').click();await page.screenshot({path:resolve(out,`${profile.width}-${profile.height}-${theme}-live.png`)});
 await page.locator('[data-pm-action="connect"]').click();const connect=page.locator('.pm-connect');assert.match(await connect.textContent(),/Điều khiển máy chưa được/);assert.equal(await connect.locator('input[type="password"]').count(),0);
 assert.ok(await connect.locator('[autocomplete="one-time-code"]').evaluate(el=>{const label=el.closest('label'),send=label.previousElementSibling;return label.getBoundingClientRect().top>=send.getBoundingClientRect().bottom;}),'Code field occupies its own row, not beside send button');
 await connect.getByRole('textbox',{name:'Email Bambu',exact:true}).fill('qa@example.invalid');await connect.getByRole('textbox',{name:'Mã email',exact:true}).fill('123456');await connect.locator('[data-login]').click();await page.waitForFunction(()=>pmAuthCalls===1);
 assert.equal(await connect.locator('[data-email]').isDisabled(),true,'Cannot send another code during login');assert.equal(await connect.locator('[data-login]').isDisabled(),true,'No duplicate login request');
 await page.evaluate(()=>pmFinishAuth());await page.waitForFunction(()=>document.querySelector('.pm-auth-status')?.textContent.includes('Đọc danh sách máy'));
 assert.equal(await connect.getByRole('textbox',{name:'Mã email',exact:true}).inputValue(),'123456','Failed login retains code input without storing it');assert.equal(await connect.locator('[data-login]').isEnabled(),true,'Retry available after rejection');
 await page.screenshot({path:resolve(out,`${profile.width}-${profile.height}-${theme}-connect.png`)});
 await page.keyboard.press('Escape');assert.equal(await connect.isVisible(),false);
 await page.evaluate(()=>{canAccess=permission=>permission==='kiot.import';isWorkspaceOwner=()=>false;});assert.equal(await page.evaluate(()=>PlatePrinterMonitor.events().length),0,'Removing permissions immediately hides printer events');await page.evaluate(()=>goPage('printer-monitor',{historyMode:'none'}));assert.equal(await page.evaluate(()=>curPage),'dashboard','Unauthorized route blocked');
 await page.reload({waitUntil:'domcontentloaded'});
 await waitForAppReady(page);await page.waitForFunction(()=>!!window.PlatePrinterMonitor);await seed(page,theme);assert.equal(await page.locator('.pm-machine[data-device="machine-0"] [data-pm-action="restore"]').count(),1,'Warning ignore survives reload');assert.match(await page.locator('.pm-machine[data-device="machine-1"] .pm-status').textContent(),/Có lỗi/,'Ignoring warning never suppresses errors');
 if(profile.width===1280&&theme==='light'){await page.evaluate(()=>{pmFixture.moreHistory=true;PlatePrinterMonitor.receive(pmFixture);});await page.locator('[data-pm-action="history"]').click();await page.locator('[data-pm-action="more"]').click();await page.waitForFunction(()=>pmLastOffset===50);await page.evaluate(()=>{activeWorkspace={...activeWorkspace,workspace_id:'22222222-2222-4222-8222-222222222222'};});await page.waitForFunction(()=>pmLastOffset===0&&document.querySelector('.pm-more')?.hidden===false);await page.locator('[data-pm-action="more"]').click();await page.waitForFunction(()=>pmLastOffset===50);assert.equal(await page.evaluate(()=>pmLastOffset),50,'Changing workspace resets the history page cursor');}
 assert.deepEqual(errors,[]);await context.close();console.log(`PASS printer UI ${profile.width}x${profile.height} ${theme}`);
}}finally{await browser.close();}
