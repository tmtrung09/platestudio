import {waitForAppReady} from './app-ready-qa.mjs';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=resolve('qa-results/proposals');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 for(const width of [390,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*.supabase.co/**',route=>route.abort());
  await page.route('**/supabase-js@2*',r=>r.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})}'}));
  await page.goto(pathToFileURL(resolve('plate-studio.html')).href,{waitUntil:'domcontentloaded'});
 await waitForAppReady(page);
  await page.waitForFunction(()=>typeof goPage==='function');
  await page.evaluate(theme=>{
   document.documentElement.dataset.theme=theme;
   document.head.insertAdjacentHTML('beforeend','<style>#auth-ov{display:none!important}</style>');
   cloudReady=false;currentUser=null;batchReports=[];fulfillmentCloudManualReports=[];
   fils=[{id:'red',name:'Đỏ',hex:'#c44'},{id:'blue',name:'Xanh',hex:'#48c'}];
   models=[{id:'m',name:'Hộp khăn giấy — Tên model dài để kiểm tra bố cục',images:['https://qa.invalid/missing.jpg'],parts:[{id:'body',name:'Thân',qtyPerModel:1,filamentIds:['red']}],variants:[{id:'s',name:'Nhỏ'},{id:'l',name:'Lớn'}]}];
   orders=['a','b','cancelled'].map(id=>({id,note:`Đơn ${id}`,status:id==='cancelled'?'cancelled':'waiting',items:[{id:'item-'+id,modelId:'m',qty:10,variantId:id==='b'?'l':'s'}]}));
   pitems=[{id:'p1',orderId:'a',orderItemId:'item-a',modelId:'m',variantId:'s',partId:'body',partName:'Thân',filamentId:'red',qty:10,qtyDone:2},{id:'p2',orderId:'b',orderItemId:'item-b',modelId:'m',variantId:'l',partId:'body',partName:'Thân',filamentId:'blue',qty:4,qtyDone:0},{id:'bad',orderId:'cancelled',modelId:'m',variantId:'s',partId:'body',filamentId:'red',qty:99,qtyDone:0}];
   operations={qualityIssues:[{id:'issue',partId:'p1',orderId:'a',modelId:'m',qty:3,status:'open'}],printPlans:[]};normalizeOperations();
   const machine=PRINT_MACHINES[0].id;
   operations.printPlans=[{id:'plan',date:localPlanDate(),shift:'night',machines:{[machine]:{plate:{id:'planned',items:[{modelId:'m',variantId:'s',partId:'body',filamentId:'red',qty:3}]}}}}];
   kiotViet={...kiotViet,catalog:Array.from({length:80},(_,i)=>({id:'sku-'+i,sku:'SKU-'+i,name:'Sản phẩm '+i,stock:0,minStock:2})),mappings:[{sku:'SKU-0',modelId:'m'}],salesImports:[{id:'report',period:{from:'2026-10-08',to:'2026-10-08'},sales:[{sku:'SKU-0',name:'Sản phẩm 0',qty:5,revenue:50000}]}]};
   productionNeedsState.source='all';productionNeedsState.status='all';productionNeedsState.query='';
   goPage('reminders',{historyMode:'none'});
  },theme);
  await page.evaluate(()=>{
   currentUser={id:'test-user'};activeWorkspace={workspace_id:'test-ws',owner_user_id:'test-user'};
   const state={files:[{name:'Hộp chuẩn',cover:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',id:'v1',plates:2,state:'ready'}],links:[],requests:[],owner:true,workers:0,seen:new Date().toISOString()};
   window.calls=[];
   sb={rpc:async(fn,{w,op,p})=>{
     if(fn==='workshop_floor')return {data:{seen:new Date().toISOString(),orders:{},runs:[],rows:[]}};
     if(fn==='workshop_control'){calls.push([op,p]);return {data:true}}if(fn!=='workshop_proposal'||w!=='test-ws')throw Error('wrong workspace');
     calls.push([op,p]);
     if(op==='list')return {data:structuredClone(state)};
     if(op==='link')state.links=[p];
     if(op==='unlink')state.links=[];
     if(op==='send')state.requests.push({...p,live:{tag:'a1',quantity:5,runs:[],canApprove:true,phase:'proposal',materials:[{model:'P1S',plate:1,slots:[{color:'#121212',name:'PLA'}],warnings:[]}]},title:'Hộp khăn giấy',created:state.seen,filename:'Hộp chuẩn',status:'finished',result:{rows:[{machine:'Mỹ Nam',model:'P1S',plate:1,sets:5,repeat:1,start:Date.now(),finish:Date.now()+3600000}],variants:[{plate:1,model:'P1S',sets:5,seconds:3600,grams:54}]}});
     return {data:true};
   }};
   renderProductionNeeds();
  });
  page.setDefaultTimeout(5500);
  await page.locator('[data-production-need="order:m:s"]').getByText('Tính tại xưởng').first().click();
  const box=page.locator('dialog.ps-dispatch');
  await box.locator('[data-kind=file]').click();await box.locator('[data-w=choose]').first().click();
  await box.locator('[data-w=link]').click();
  await page.waitForSelector('#wd-qty');
  assert.equal(await page.inputValue('#wd-qty'),'5');
  assert.match(await box.locator('[data-kind=variant]').innerText(),/Nhỏ/);
  assert(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await box.screenshot({path:out+'/configure-'+width+'-'+theme+'.png'});
  await page.fill('#wd-qty','6');await box.locator('[data-w=send]').click();
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='send').length),0);
  await page.fill('#wd-qty','5');await box.locator('[data-w=send]').click();
  await box.locator('.wd-slot').waitFor();
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='send').length),1);
  await box.screenshot({path:out+'/result-'+width+'-'+theme+'.png'});
  await box.locator('[data-w=review]').click();
  await box.locator('[data-op=approve]').click();
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='approve').length),0);
  await box.locator('#wd-confirm').check();
  await box.locator('[data-op=approve]').click();
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='approve').length),1);
  assert.match(await box.innerText(),/Chờ xưởng xác nhận/);
  await box.locator('[data-w=config]').click();
  await box.locator('[data-kind=file]').click();
  assert.equal(await box.locator('.wd-gallery img').count(),1);
  await box.locator('[data-w=close]').click();
  await page.evaluate(()=>{
    models.push(...Array.from({length:300},(_,k)=>({id:'m'+k,name:'Đèn '+k,images:['plate-studio-mark.svg'],variants:[]})));
    return openWorkshopProposals();
  });
  await box.locator('[data-w=config]').click();
  assert.equal(await box.locator('.wd-gallery button').count(),18);
  await page.fill('#wd-find','den 299');
  assert.equal(await box.locator('.wd-gallery button').count(),1);
  await box.locator('.wd-tile img').waitFor();
  await box.locator('.wd-tile').click();
  assert.equal(await box.locator('[data-kind=model] img').count(),1);
  assert.equal(await box.locator('select').count(),0);

  await box.locator('[data-w=close]').click();
  await page.evaluate(()=>viewModel('m'));
  await page.locator('#dlg-mv').getByText('Cấu hình sản xuất · 3MF').click();
  await box.locator('[data-kind=file]').waitFor();assert.match(await box.locator('[data-kind=file]').innerText(),/Chọn file/);
  await box.locator('[data-kind=variant]').click();await box.locator('[data-ref=s]').click();assert.match(await box.locator('[data-kind=file]').innerText(),/Hộp chuẩn/);

  await page.evaluate(()=>{
    const prev=sb.rpc;
    const order={id:'local',name:'Hộp khăn giấy',standard:'v1',qty:5,done:3,coverage:4,good:1,bad:1,issued:0,stock:1,plates:[{plate:1,done:3,planned:1,active:0,skipped:1,waiting:0,failed:1,photo:'a'}]};
    const f={orders:{local:order},seen:new Date().toISOString(),tag:'v1',bindings:{},origin:'https://dieu-phoi-xuong-29-12.betweenus57btuxuong.chatgpt.site',rows:[{label:'Hộp khăn giấy · Nắp',machine:'Mỹ Nữ',variant:'P1S',unit:'job@1',order:'local',start:Date.now(),end:Date.now()+3600000,material:'PLA · Trắng',photo:'a'}],runs:[{id:'run',machine:'Jessica',label:'Hộp khăn giấy',editable:true,percent:45,photo:'a'}]};
    sb.rpc=async(name,args)=>{
      if(name!=='workshop_floor')return prev(name,args);
      if(args.op==='photos')return {data:{a:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}};
      if(args.op==='list')return {data:structuredClone(f)};
      calls.push([args.op,args.p]);f.reply={nonce:args.p.nonce,message:'Đã xác nhận'};return {data:args.p.nonce};
    };
  });
  await box.locator('[data-w=floor]').click();
  const click=async selector=>box.locator(selector).first().click();
  await box.locator('[data-op=skip]').waitFor();
  assert.equal(await page.evaluate(()=>floorStock()[0].ready),1);
  assert.equal(await page.evaluate(()=>getProductionNeedRows().find(r=>r.id==='order:m:s').workshop.pending),2);
  assert.match(await box.locator('a').first().getAttribute('href'),/plate-file=job%401/);
  await click('[data-op=skip]');await click('[data-w=floor-back]');
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='skip').length),0);
  for(const [area,op] of [['rows','skip'],['runs','delay'],['orders','resize'],['orders','cancel'],['stock','qc'],['stock','issue']]){
    await click('[data-w=floor-tab][data-id='+area+']');
    await box.locator('[data-cover] img').first().waitFor();
    if(op==='qc')await box.screenshot({path:out+'/floor-'+width+'-'+theme+'.png'});
    assert(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await click('[data-op='+op+']');
    if(op==='resize')await page.fill('#f4-quantity','6');
    if(op==='qc'){
      await click('[data-w=floor-save]');
      assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='qc').length),0);
      await page.fill('#f4-good','1');
    }
    await click('[data-w=floor-save]');
    await box.locator('[data-w=floor-tab]').first().waitFor();
    assert.equal(await page.evaluate(op=>calls.filter(x=>x[0]===op&&x[1].confirmed).length,op),1);
  }
  await page.evaluate(()=>{activeWorkspace={workspace_id:'changed'}});
  assert.equal(await page.evaluate(()=>floorStock().length),0);
  assert.deepEqual(errors,[]);
  console.log('PASS proposals',width,theme);
  await context.close();
 }
}finally{await browser.close();}
