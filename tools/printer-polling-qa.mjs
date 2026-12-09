import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source=readFileSync(process.env.QA_PRINTER_SOURCE || 'printer-monitor.js','utf8');
const context=source.match(/const context = \(\) => \(([\s\S]*?)\);/)[1];
const cadence=source.slice(source.indexOf('  function etaAt('),source.indexOf('  const stale ='));
const scheduler=source.slice(source.indexOf('  function cancelPoll('),source.indexOf('  function openTrackingSettings('));
assert.ok(cadence && scheduler,'Use the real cadence and polling functions');

const clock={now:600000};
const fixture=vm.createContext({
  AbortController, Date:class extends Date { static now(){return clock.now;} },
  navigator:{onLine:true}, setTimeout, clearTimeout,
  document:{querySelectorAll:()=>[]},
});
vm.runInContext(`
  const MINUTE_MS=60000;
  let scope='workspace:user',generation=1,polling=false,pollAbort=null,
    cursor=0,nextPollAt=0,trackingEnabled=null,snapshot={devices:{}},message='';
  let currentUser={id:'user'},sb={},cloudReady=true,loadingCloud=false,
    STAFF_REPORT_MODE=false,STAFF_RECEIVING_MODE=false,curPage='dashboard',view='live';
  const cloudWorkspaceId=()=>'workspace',canAccess=()=>true,context=()=>(${context});
  const calls=[],render=()=>{},renderPin=()=>{},pumpRequiredAlerts=()=>{},closeRequiredAlert=()=>{},closeSystemNotificationPopup=()=>{};
  let delayed=false,release,latestSignal,backlog=false,fail=false;
  const receive=data=>{snapshot=data.state||snapshot;cursor=data.cursor||cursor;if(typeof data.trackingEnabled==='boolean')trackingEnabled=data.trackingEnabled;};
  async function request(body,signal){
    calls.push({action:body.action,cursor:body.cursor});
    latestSignal=signal;
    if(delayed){delayed=false;await new Promise(resolve=>release=resolve);}
    if(fail)throw new Error('Unavailable');
    const moreEvents=backlog;backlog=false;
    return {connected:true,trackingEnabled:trackingEnabled!==false,state:snapshot,cursor:cursor+1,moreEvents};
  }
  const device=(remainingMinutes,phase='RUNNING')=>({phase,online:true,lastReport:new Date(Date.now()).toISOString(),remainingMinutes});
  ${cadence}
  ${scheduler}
`,fixture);
const run=code=>vm.runInContext(code,fixture);
assert.equal(run('trackingInterval([device(20),device(180)])'),300000);
assert.equal(run('trackingInterval([device(90)])'),600000);
assert.equal(run('trackingInterval([device(180)])'),1200000);
assert.equal(run('trackingInterval([device(0,"IDLE")])'),900000);
assert.equal(run('trackingInterval([device(undefined)])'),600000);
assert.equal(run('trackingInterval([{...device(20),online:false},device(180)])'),1200000);
run('cloudReady=false;loadingCloud=true');await run('poll({initial:true,force:true})');assert.equal(run('calls.length'),0);
run('cloudReady=true;loadingCloud=false;snapshot={devices:{a:device(20)}}');
await run('poll({initial:true,force:true})');assert.equal(run('calls[0].action'),'sample');
clock.now+=299999;await run('poll()');assert.equal(run('calls.length'),1);
clock.now+=1;run('backlog=true');await run('poll()');
assert.equal(run('calls.map(call=>call.action).join(",")'),'sample,sample,read');
assert.equal(run('calls[2].cursor'),2,'Catch-up reads the next event page without collecting again');
run('fail=true');await run('poll({force:true})');await run('poll()');
assert.equal(run('calls.length'),4,'A failed sample does not spin on the next tick');
run('fail=false;delayed=true');const pending=run('poll({force:true})');
run('applyTrackingPreference(false)');assert.equal(run('latestSignal.aborted'),true);
run('release()');await pending;assert.equal(run('trackingEnabled'),false,'Stale inflight response cannot re-enable tracking');
clock.now+=1200000;await run('poll()');assert.equal(run('calls.length'),5,'Off stops background calls');
await run('poll({force:true})');assert.equal(run('calls.at(-1).action'),'read','Off still permits reading history');
run('applyTrackingPreference(true)');await Promise.resolve();await Promise.resolve();
assert.equal(run('calls.at(-1).action'),'sample','Enable starts a new check');
console.log('PASS printer sampling: ETA cadence, startup, cursor catch-up, retry, cancellation and history while disabled');
