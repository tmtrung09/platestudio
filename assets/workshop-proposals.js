/* Owner commands require a fresh controller snapshot and a receipt. */
(()=>{
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const stamp=x=>x?new Date(x).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}):'—';
 const fold=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
 const machines=['A1','P1S','P2S','H2S'];
 function kits(row,model,variant){
   if(!row||!['order','outside'].includes(row.type))return 0;
   const parts=partsForVariant(model,variant);
   if(!parts.length)return 0;
   return Math.max(0,Math.min(...parts.map(p=>Math.floor(row.parts.filter(x=>x.partId===p.id).reduce((s,x)=>s+x.unplanned,0)/Math.max(1,Number(p.qtyPerModel)||1)))));
 }
 let stockCache;
 const identity=()=>[cloudWorkspaceId(),currentUser?.id].join('/');
 const supplyKey=(model,variant)=>JSON.stringify([model,variant||'']);
 function binding(d,o){
  if(o.model)return {model:o.model,variant:o.variant};
  if(o.external)return d.bindings?.[o.id];
  const name=d.files.find(f=>f.id===o.standard)?.name;
  const linked=d.links.filter(l=>name&&l.filename===name);
  return linked.length===1?linked[0]:null;
 }
 const freshFloor=f=>f?.seen&&Date.now()-Date.parse(f.seen)<90000;
 function saveSupply(f,data){
  const d={...f,files:data.files,links:data.links};
  const stock=new Map();
  for(const o of Object.values(f.orders||{})){
   const link=binding(d,o);if(!link||o.conflict)continue;
   const key=supplyKey(link.model,link.variant),v=stock.get(key)||{model:link.model,variant:link.variant,ready:0,planned:0};
   v.ready+=o.stock;
   v.planned+=Math.max(0,o.coverage-o.good-o.bad);
   stock.set(key,v);
  }
  stockCache={stock,identity:identity(),seen:f.seen};
 }
 window.floorStock=()=>freshFloor(stockCache)&&stockCache.identity===identity()&&canAccess('plates.plan')&&activeWorkspace?.owner_user_id===currentUser?.id?Array.from(stockCache.stock.values()):[];
 window.assignWorkshopSupply=rows=>{
  const supply=new Map(window.floorStock().map(v=>[supplyKey(v.model,v.variant),{...v}]));
  for(const row of rows){
   if(!['order','outside'].includes(row.type)||!row.model)continue;
   const v=row.parts[0]?.variantId||'',s=supply.get(supplyKey(row.model.id,v));if(!s)continue;
   const variant=row.model.variants?.find(x=>x.id===v);
   if(v&&!variant)continue;
   const parts=partsForVariant(row.model,variant),qty=kits(row,row.model,variant);
   if(!qty||!parts.every(p=>row.parts.filter(x=>x.partId===p.id&&(x.variantId||'')===v).length===1))continue;
   const ready=Math.min(s.ready,qty),pending=Math.min(s.planned,qty-ready);
   if(!(ready+pending))continue;
   s.ready-=ready;s.planned-=pending;
   row.workshop={ready,pending};
   for(const part of parts){
    const x=row.parts.find(x=>x.partId===part.id);
    const used=Math.min(x.unplanned,(ready+pending)*Math.max(1,Number(part.qtyPerModel)||1));
    x.unplanned-=used;x.planned+=used;
   }
  }
 };
 let stockLoading=false,lastCheck=0;
 window.refreshFloorStock=async()=>{
  if(stockLoading||!currentUser||activeWorkspace?.owner_user_id!==currentUser.id||!sb||!cloudWorkspaceId()||!canAccess('plates.plan')||Date.now()-lastCheck<30000)return;
  stockLoading=true;lastCheck=Date.now();
  const before=identity(),w=cloudWorkspaceId();
  try{
   const res=await sb.rpc('workshop_floor',{w,op:'list',p:{}});
   if(res.error||!res.data?.orders||before!==identity())return;
   const links=await sb.rpc('workshop_proposal',{w,op:'list',p:{offset:0}});
   if(links.error||before!==identity())return;
   const old=JSON.stringify(window.floorStock());
   saveSupply(res.data,links.data);
   if(curPage==='models'&&old!==JSON.stringify(window.floorStock()))patchModelSignals();
   if(old!==JSON.stringify(window.floorStock())&&curPage==='reminders'&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select'))renderProductionNeeds();
  }catch{}finally{stockLoading=false}
 };

 window.openWorkshopProposals=async function(modelId='',origin=''){
   if(!currentUser||!sb||!cloudWorkspaceId()||!canAccess('plates.plan'))return toast('Hãy đăng nhập workspace có quyền xếp plate.');
   if(document.querySelector('dialog.ps-dispatch'))return;
   const ws=cloudWorkspaceId(),uid=currentUser.id;
   let row=origin?getProductionNeedRows().find(x=>x.id===origin):null;
   if(origin&&!row?.model)return toast('Nhu cầu đã thay đổi. Hãy làm mới.');
   const modal=document.createElement('dialog');
   modal.className='ps-dispatch';modal.setAttribute('aria-label','Điều phối xưởng');
   modal.innerHTML=`<header><div><h2>Điều phối xưởng</h2><small id="wd-health">Đang lấy thư viện…</small></div><button class="btn-icon-only" data-w="close" aria-label="Đóng">${appIcon('close')}</button></header>
    <nav><button data-w="config">Tạo yêu cầu</button><button data-w="recent">Lịch & tiến độ</button><button data-w="floor" hidden>Toàn xưởng</button></nav>
    <p role="status"></p><section></section>`;
   document.body.append(modal);modal.showModal();
   const $=s=>modal.querySelector(s),note=t=>$('[role=status]').textContent=t;
   let model=row?.model?.id||modelId||'',variant=row?.parts?.[0]?.variantId||'',file='',qty='',selected=['P1S'],busy=false,page=0,
       data=null,view=model?'config':'recent',timer,search='',nonce='',last='';
   const valid=()=>modal.open&&cloudWorkspaceId()===ws&&currentUser?.id===uid&&canAccess('plates.plan');
   const current=()=>models.find(m=>m.id===model);
   const link=()=>data?.links.find(l=>l.model===model&&l.variant===variant);
   const ready=()=>data.files.find(f=>f.name===file&&f.state==='ready');
   const rpc=async(op,p={})=>{
     if(!valid())throw Error('Phiên đã thay đổi.');
     const r=await sb.rpc('workshop_proposal',{w:ws,op,p});
     if(!valid())throw Error('Phiên đã thay đổi.');
     if(r.error)throw Error(r.error.message||'Chưa kết nối được xưởng.');
     return r.data;
   };
   let picker=model?'':'model',limit=18,review='',reviewTag='';
   const cover=f=>f?.cover&&/^(?:iVBORw0KGgo|\/9j\/)/.test(f.cover)?'data:image/'+(f.cover.startsWith('iV')?'png':'jpeg')+';base64,'+f.cover:'';
   function picture(src,name){
     return `<span class="wd-photo">${appIcon('model')}${src?`<img loading="lazy" alt="${h(name)}" src="${h(src)}" onerror="this.remove()">`:''}</span>`;
   }
   const variantPic=(m,v)=>v?.images?.[0]||v?.image||m?.images?.[0]||'';
   const types={model:'Chọn model',variant:'Chọn biến thể',file:'Chọn file 3MF chuẩn'};
   const normalize=x=>fold(x||'').trim();
   function pickList(){
     const m=current(),isModel=picker==='model',isFile=picker==='file';
     const words=normalize(search).split(/\s+/);
     const candidates=isModel?models:isFile?data.files:[{id:'',name:'Mẫu gốc'},...(m?.variants||[])];
     const filtered=candidates.filter(x=>{
       const hay=normalize([x.name,...(x.cats||[]),...(x.parts||[]).map(p=>p.name),...(x.variants||[]).map(v=>v.name),x.id].join(' '));
       return words.every(w=>hay.includes(w));
     });
     const html=filtered.slice(0,limit).map(x=>{
       const id=isFile?x.name:x.id,chosen=id===(isModel?model:isFile?file:variant);
       const src=isFile?cover(x):isModel?x.images?.[0]:variantPic(m,x);
       const label=isFile?(x.state==='ready'?x.plates+' plate':'Đang đồng bộ'):isModel?[(x.variants?.length||0)+' biến thể',x.cats?.[0]].filter(Boolean).join(' · '):m.name;
       return `<button class="wd-tile" data-w="choose" data-ref="${h(id)}" aria-pressed="${chosen}" ${isFile&&x.state!=='ready'?'disabled':''}>${picture(src,x.name)}<b>${h(x.name)}</b><small>${h(label)}</small></button>`;
     }).join('');
     return `<small>${filtered.length?filtered.length+' kết quả':'Không tìm thấy. Thử tên khác hoặc bỏ bộ lọc.'}</small><div class="wd-gallery">${html}</div>${filtered.length>limit?'<button data-w="more">Xem thêm</button>':''}`;
   }
   function choice(kind,caption,title,src,lock){
     return `<button class="wd-choice" data-w="pick" data-kind="${kind}" ${lock?'disabled':''}>${picture(src,title)}<span><small>${caption}</small><b>${h(title)}</b></span>${lock?'':'<span aria-hidden="true">›</span>'}</button>`;
   }
   function config(){
     const m=current(),v=m?.variants?.find(x=>x.id===variant),bound=link(),f=ready();
     if(!m)picker='model';
     if(picker)return `<div class="wd-row"><b>${types[picker]}</b>${m?'<button data-w="back">Quay lại</button>':''}</div><input type="search" id="wd-find" placeholder="Tìm theo tên…" aria-label="${types[picker]}" value="${h(search)}"><div id="wd-list">${pickList()}</div>`;
     const need=kits(row,m,v);
     if(!qty)qty=String(need||1);
     const selectedFile=f&&bound?.filename===file;
     return `<div class="wd-choices">
       ${choice('model','Model',m.name,m.images?.[0],origin)}
       ${m.variants?.length?choice('variant','Biến thể',v?.name||'Mẫu gốc',variantPic(m,v),origin):''}
       ${choice('file','File 3MF chuẩn',file||'Chọn file từ xưởng',cover(f),!data.owner)}
     </div>
     ${file&&!f?'<small>Chưa thấy phiên bản sẵn sàng. Kiểm tra thư mục chuẩn rồi làm mới.</small>':''}
     ${!data.owner&&!bound?'<small>Chủ xưởng cần liên kết file chuẩn trước.</small>':''}
     ${data.owner&&f&&!selectedFile?'<button class="wd-go" data-w="link">Lưu liên kết</button>':''}
     ${selectedFile&&(!origin||need)?`<fieldset>
       <label>Thành phẩm<input type="number" id="wd-qty" min="1" max="${Math.min(1000,need||1000)}" value="${h(qty)}"></label>
       <small>${origin?'Còn '+need+' bộ chưa xếp.':'Mỗi file tương ứng một thành phẩm.'}</small>
       <b>Dòng máy</b><div class="wd-row">${machines.map(x=>`<label><input type="checkbox" value="${x}" ${selected.includes(x)?'checked':''}> ${x}</label>`).join('')}</div>
       <button class="wd-go" data-w="send">Tính lịch và slice</button></fieldset>`:origin&&!need?'<small>Chỉ thiếu một số part. Dùng Sắp vào máy để tránh in dư cả bộ.</small>':''}
     ${bound&&data.owner?'<details><summary>Quản lý liên kết</summary><button data-w="unlink">Gỡ liên kết</button></details>':''}`;
   }

   const online=()=>data.seen&&Date.now()-Date.parse(data.seen)<110000;
   const cmdLabel={approve:'Duyệt lịch',replan:'Tính lại lịch',delay:'Báo chậm 20 phút',failed:'Báo hỏng',done:'Xác nhận đã in xong'};
   const fmt=(x,opt)=>new Date(x).toLocaleString('vi-VN',{...opt,timeZone:'Asia/Ho_Chi_Minh'});
   function slot(t){
     const day={day:'2-digit',month:'2-digit'},clock={hour:'2-digit',minute:'2-digit',hour12:false};
     const a=fmt(t.start,day),b=fmt(t.finish,day);
     return `<div class="wd-slot"><b>${h(t.machine)} · ${h(t.model)}</b><span>${fmt(t.start,clock)} – ${fmt(t.finish,clock)} · ${a}${a===b?'':' → '+b}</span><small>Plate ${h(t.plate)} · ${h(t.sets)} bộ × ${h(t.repeat)} lượt</small></div>`;
   }
   function card(r){
     const l=r.live||{},a=r.result||{},m=models.find(x=>x.id===r.model),v=m?.variants?.find(x=>x.id===r.variant);
     const rows=l.rows||a.rows||[],runs=l.runs||[],test=r.origin?.startsWith('qa-'),approved=!!l.approvedAt||['scheduled','running','completed','cancelled'].includes(l.phase);
     const phase=r.command?'pending':test?'test':l.phase||r.status;
     const label=({test:'Bản thử',pending:'Chờ xưởng xác nhận',stale:'Cần tính lại',proposal:'Chờ duyệt',queued:'Đang chờ',working:'Đang xử lý',slicing:'Đang slice',finished:'Đã tính',partial:'Cần kiểm tra',failed:'Có lỗi',scheduled:'Đã vào lịch',running:'Đang in',completed:'Đã in đủ',cancelled:'Đã hủy',rejected:'Đã ẩn'})[phase]||'Đang cập nhật';
     const act=(op,run='')=>`<button data-w="command" data-op="${op}" data-run="${h(run)}" class="${op==='approve'||op==='replan'||op==='done'?'wd-go':''}" ${online()?'':'disabled'}>${cmdLabel[op]}</button>`;
     const manage=data.owner&&!test&&!r.command;
     const reviewing=review===r.id&&reviewTag===l.tag&&manage&&l.canApprove;
     const batch=rows.length>0&&phase!=='stale'&&phase!=='completed'&&phase!=='cancelled';
     return `<article data-id="${h(r.id)}">
     <div class="wd-title">${picture(variantPic(m,v)||cover(data.files.find(f=>f.id===r.version)),r.title)}
       <div><b>${h(r.title.replace(/^\[Thử liên thông\] /,''))}${v?' · '+h(v.name):''} × ${h(l.quantity??r.qty)}</b>
       <small>${stamp(r.created)}</small></div><em>${label}</em></div>
     ${approved?`<div class="wd-progress"><progress value="${Number(l.done)}" max="${Number(l.quantity)||1}"></progress><small>Đã in ${Number(l.done)} / ${Number(l.quantity)} bộ${l.deferred?' · '+l.deferred+' lượt chờ máy':''}</small></div>`:''}
     ${runs.map(t=>`<div class="wd-slot"><b>${h(t.machine)} · Plate ${h(t.plate)}</b><span>${t.canDone?'Chờ xác nhận':t.percent!=null?t.percent+'%':'Kiểm tra tại máy'}</span>
      ${manage&&t.editable?`<div class="wd-row">${t.canDone?act('done',t.id):act('delay',t.id)}${act('failed',t.id)}</div>`:''}</div>`).join('')}
     ${batch?rows.slice(0,reviewing?rows.length:1).map(slot).join(''):''}
     ${batch&&!reviewing&&rows.length>1?`<details><summary>Thêm ${rows.length-1} dòng lịch</summary>${rows.slice(1).map(slot).join('')}</details>`:''}
     ${r.reply&&!r.reply.ok?'<small class="wd-error">'+h(r.reply.message)+'</small>':''}
     ${!test&&!approved&&!l.canApprove&&a.message&&phase!=='stale'&&!r.command?'<small>'+h(a.message)+'</small>':''}
     ${manage&&l.canApprove?(reviewing?`<div class="wd-review"><b>Kiểm tra nhựa và lịch</b>
      ${l.materials.map(t=>`<div>${h(t.model)} · Plate ${h(t.plate)}${t.slots.map(s=>`<small><i style="background:${/^#[a-f0-9]{6,8}$/i.test(s.color)?s.color:'#888'}"></i> ${h(s.name)} · ${h(s.color)}</small>`).join('')}${t.warnings.map(w=>'<p class="wd-error">'+h(w)+'</p>').join('')}</div>`).join('')}
      <label><input id="wd-confirm" type="checkbox"> Tôi đã kiểm tra nhựa, cảnh báo và lịch cho ${h(l.quantity)} bộ.</label>
      <small>Duyệt sẽ đặt chỗ trong lịch chung. Người đứng máy gửi lệnh in riêng.</small>
      <div class="wd-row">${act('approve')}<button data-w="back-list">Quay lại</button></div></div>`:'<button class="wd-go" data-w="review">Xem và duyệt lịch</button>'):manage&&l.canReplan?act('replan'):''}
     <details><summary>Chi tiết${a.variants?.length?' · '+a.variants.length+' bản slice':''}</summary>
      <small>${h(r.filename)}.3mf · ${h(r.version.slice(0,8))} · ${h(r.machines.join(', '))}</small>
      ${(a.variants||[]).map(t=>`<div>P${h(t.plate)} · ${h(t.model)} · ${h(t.sets)} bộ · ${Math.ceil(t.seconds/60)} phút · ${Number(t.grams).toFixed(1)} g</div>`).join('')}
      ${(l.plates||[]).map(t=>`<small>Plate ${h(t.plate)} · ${h(t.done)} bộ đã in · ${h(t.active)} đang xử lý · ${h(t.failed)} lỗi</small>`).join('')}
      ${a.localId?'<small>Mã tra cứu tại xưởng · '+h(a.localId)+'</small>':''}</details></article>`;
   }
   function recent(){
     const list=review?data.requests.filter(r=>r.id===review):data.requests;
     return list.map(card).join('')+(!list.length?'<small>Chưa có phương án. Chọn Tạo yêu cầu để bắt đầu.</small>':'')+
       (!review&&(page||data.requests.length===12)?`<div class="wd-row"><button data-w="prev" ${page?'':'disabled'}>Trước</button>Trang ${page+1}<button data-w="next" ${data.requests.length===12?'':'disabled'}>Sau</button></div>`:'');
   }
   async function submitCommand(r,el){
     const op=el.dataset.op,run=el.dataset.run;
     if(op==='approve'&&(!$('#wd-confirm')?.checked||review!==r.id||reviewTag!==r.live.tag))return note('Hãy kiểm tra và đánh dấu xác nhận trước khi duyệt.');
     const target=r.live.runs?.find(x=>x.id===run);
     if(target&&!confirm(cmdLabel[op]+' · '+target.machine+' · Plate '+target.plate+' · '+target.sets+' bộ?'+(op==='failed'?' Máy và mẻ sẽ tạm giữ để kiểm tra.':'')))return;
     busy=true;el.disabled=true;
     try{
       const res=await sb.rpc('workshop_control',{w:ws,op,p:{nonce:crypto.randomUUID(),id:r.id,tag:r.live.tag,run,confirmed:true,materialsReviewed:op==='approve'}});
       if(res.error)throw Error(res.error.message);
       review='';r.command={op};draw();note('Đã gửi. Đang chờ xưởng xác nhận.');
     }catch(e){note(e.message+' Làm mới trước khi thử lại.');el.disabled=false}
     finally{busy=false}
   }

 let floor,area='rows',filter='',count=16,focus='',form,photos=new Map(),message='',waiting='',loading=false;
 const api=async(op,p={})=>{
  if(!valid()||!data?.owner)throw Error('Cần quyền chủ xưởng.');
  const result=await sb.rpc('workshop_floor',{w:ws,op,p});
  if(!valid()||result.error)throw Error(result.error?.message||'Phiên đã đổi.');
  return result.data;
 };
 async function readFloor(show=true){
  if(loading)return false;
  loading=true;
  try{
   const next=await api('list');
   if(!next?.orders)throw Error('Chưa có dữ liệu xưởng.');
   floor=next;saveSupply(floor,data);
   if(!waiting&&floor.reply?.message)message=floor.reply.message;
   if(waiting&&waiting===floor.reply?.nonce){message=floor.reply.message;waiting=''}
   if(waiting&&!next.pending&&next.reply?.nonce!==waiting){waiting='';message='Không thấy phản hồi cho lệnh cũ. Hãy đối chiếu lại.'}
   if(show&&view==='floor'&&!form){draw();note(message)}
   return true;
  }catch(e){if(show){note(e.message);if(view==='floor'&&!floor)$('section').innerHTML='<small>Chưa tải được lịch. Bấm Làm mới để thử lại.</small>'}}
  finally{loading=false}
 }
 const floorPic=(key,label)=>`<span class="wd-photo" data-cover="${h(key)}">${photos.has(key)?picture(photos.get(key),label):key?'…':'Chưa có ảnh'}</span>`;
 async function fillPhotos(){
  const nodes=[...modal.querySelectorAll('[data-cover]')],keys=[...new Set(nodes.map(x=>x.dataset.cover).filter(k=>k&&!photos.has(k)))];
  for(let i=0;i<keys.length;i+=20){
   try{
    const images=await api('photos',{keys:keys.slice(i,i+20)});
    for(const [k,v] of Object.entries(images))if(/^data:image\/(png|jpeg);base64,/.test(v))photos.set(k,v);
    for(const x of nodes)if(x.isConnected&&x.dataset.cover){if(photos.has(x.dataset.cover))x.innerHTML=picture(photos.get(x.dataset.cover),'Ảnh mẻ');else if(keys.slice(i,i+20).includes(x.dataset.cover))x.textContent='Chưa có ảnh'}
   }catch{for(const x of nodes)if(x.textContent==='…')x.textContent='Lỗi tải ảnh';break}
  }
 }
 const titles={skip:'Xóa mẻ',resize:'Đổi số lượng',cancel:'Hủy đơn',issue:'Xuất kho',qc:'Ghi QC',done:'Đã in xong',failed:'Báo hỏng',delay:'Chậm 20 phút'};
 const resolveLink=o=>binding({...floor,files:data.files,links:data.links},o);
 const canWrite=()=>freshFloor(floor)&&!floor.pending&&!waiting;
 const cmd=(op,id)=>`<button data-w="floor-confirm" data-op="${op}" data-id="${h(id)}" ${canWrite()?'':'disabled'}>${titles[op]}</button>`;
 function rowCard(r){
  let url='';
  if(r.variant&&floor.origin==='https://dieu-phoi-xuong-29-12.betweenus57btuxuong.chatgpt.site'){
   url=floor.origin+'/#'+new URLSearchParams({'plate-file':r.unit,machine:r.machine,variant:r.variant});
  }
  return `<article><div class="wd-title">${floorPic(r.photo,r.label)}<div><b>${h(r.machine)} · ${h(r.label)}</b><small>${h(r.material)} ${r.sets?`· ${r.sets} bộ`:''}</small></div></div>
  <p>${stamp(r.start)} → ${stamp(r.end)}</p><div class="wd-row">${url?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">Tải G-code ↗</a>`:''}${r.prepared?'<small>Đang chuẩn bị</small>':cmd('skip',r.unit)}</div></article>`;
 }
 function runCard(r){
  return `<article><b>${h(r.machine)} · ${r.percent!=null?h(r.percent)+'%':r.mismatch?'Cần đối chiếu':r.editable?'Đang in':'Chờ xác minh'}</b>
   <div class="wd-title">${floorPic(r.devicePhoto||(!r.mismatch&&r.photo),r.reported)}<div><small>${r.reported?'Máy báo':'Xưởng đã ghi'}</small>${h(r.reported||r.label)}</div></div>
   ${r.mismatch?`<div class="wd-title">${floorPic(r.photo,r.label)}<div><small>Xưởng đã ghi</small>${h(r.label)}</div></div>`:''}
   ${r.editable?`<div class="wd-row">${r.canDone?cmd('done',r.id):cmd('delay',r.id)}${cmd('failed',r.id)}</div>`:'<small>Kiểm tra máy tại Điều phối xưởng trước khi ghi tiến độ.</small>'}</article>`;
 }
 function orderCard4(o){
  const rem=o.done-o.good-o.bad,link=resolveLink(o),m=models.find(x=>x.id===link?.model),v=m?.variants?.find(x=>x.id===link?.variant);
  return `<article><div class="wd-title">${floorPic(o.plates[0]?.photo,o.name)}<div><b>${h(o.name)}</b><small>${o.external?'Plate Studio':'Tại xưởng'} · ${o.qty?o.qty+' bộ':'Đã hủy'}</small></div></div>
    <div class="f4-stats"><span>Đủ bộ <b>${o.done}</b></span><span>Đạt <b>${o.good}</b></span><span>Lỗi <b>${o.bad}</b></span><span>Tồn <b>${o.stock}</b></span></div>
    ${o.conflict?'<strong>Đã thay đổi sản lượng sau QC. Tạm khóa kho để đối chiếu.</strong>':''}
    ${o.busy?'<small>Máy phụ đang tính lại…</small>':o.error?`<small>${h(o.error)}</small>`:''}
    ${m?`<small>${h(m.name)} · ${h(v?.name||'Mẫu gốc')}</small>`:'<small>Chưa có liên kết duy nhất với model chuẩn. Chưa thể nhập kho.</small>'}
    <div class="wd-row">${area==='orders'&&!o.busy&&o.qty?cmd('resize',o.id)+cmd('cancel',o.id):''}${rem>0&&m&&(!link.variant||v)?cmd('qc',o.id):''}${o.stock?cmd('issue',o.id):''}</div>
    <details><summary>Chi tiết ${o.plates.length} plate · Đã xuất ${o.issued}</summary>${o.plates.map(p=>`<div class="wd-title">${floorPic(p.photo,o.name)}<div>Plate ${p.plate} · ${p.done} xong · ${p.active} đang xử lý<small>${p.planned} đã xếp · ${p.waiting} chờ · ${p.failed} lỗi · ${p.skipped} đã bỏ</small></div></div>`).join('')}</details>
    ${floor.rows.some(x=>x.order===o.id)?`<button data-w="floor-order" data-id="${h(o.id)}">Xem lịch đơn</button>`:''}</article>`;
 }
 function confirmation(){
  const {op,x}=form;
  const field=(id,title,max,value,min=0)=>`<label>${title}<input id="f4-${id}" type="number" min="${min}" max="${max}" value="${value}" required></label>`;
  const rem=x.done-x.good-x.bad;
  const link=op==='qc'&&resolveLink(x),m=link&&models.find(y=>y.id===link.model);
  return `<article><h3>${titles[op]}</h3><div class="wd-title">${floorPic(x.photo||x.devicePhoto||x.plates?.[0]?.photo,x.name||x.label)}<div><b>${h(x.name||x.label)}</b><small>${h(x.machine||'')}${x.start?' · '+stamp(x.start):''}</small></div></div>
   ${op==='resize'?field('quantity','Thành phẩm mới · hiện có '+x.qty,1000,x.qty,1):op==='qc'?`<p>${h(m?.name)} · ${h(m?.variants?.find(y=>y.id===link.variant)?.name||'Mẫu gốc')} · ${rem} bộ chờ QC</p>${field('good','Đạt và nhập kho',rem,0)}${field('bad','Lỗi, không nhập kho',rem,0)}<small>Chỉ ghi bộ đã kiểm, chưa nhập kho từ nguồn khác.</small>`:op==='issue'?field('issued','Xuất khỏi tồn xưởng · còn '+x.stock,x.stock,1,1):op==='cancel'?'<p>Hủy toàn bộ lượt chưa chạy. Giữ lịch sử và mẻ đang in.</p>':op==='skip'?'<p>Bỏ đúng một lượt. Đơn có thể thiếu chi tiết.</p>':'<p>Đã đối chiếu đúng mẻ tại máy?</p>'}
   <div class="wd-row"><button data-w="floor-back">Quay lại</button><button class="wd-go" data-w="floor-save">Xác nhận</button></div></article>`;
 }
 function floorHtml(){
  if(!floor)return '<small>Đang lấy lịch từ xưởng…</small>';
  if(form)return confirmation();
  const orders=Object.values(floor.orders).reverse();
  const tabs=[['rows','Lịch',floor.rows],['runs','Tại máy',floor.runs],['orders','Đơn',orders],['stock','QC & kho',orders.filter(o=>o.done||o.good||o.bad)]];
  const items=tabs.find(t=>t[0]===area)[2].filter(x=>(!focus||x.order===focus)&&fold([x.name,x.label,x.machine,x.reported,x.material,x.id].join(' ')).includes(fold(filter)));
  const status=!freshFloor(floor)?'Dữ liệu cũ · tạm khóa thao tác':floor.pending||waiting?'Đang chờ máy chính xác nhận…':'Cập nhật '+stamp(floor.seen);
  return `<div class="wd-row f4-tabs">${tabs.map(([key,title,list])=>`<button data-w="floor-tab" data-id="${key}" aria-pressed="${area===key}">${title} ${list.length}</button>`).join('')}</div>
   <small>${status}</small>${focus?'<button data-w="floor-tab" data-id="rows">Bỏ lọc theo đơn</button>':''}
   <input id="f4-find" type="search" value="${h(filter)}" placeholder="Tìm đơn, máy hoặc mẻ…" aria-label="Tìm trong xưởng">
   ${area==='stock'?`<details><summary>Sổ nhập xuất gần đây</summary>${(floor.events||[]).map(e=>`<p>${stamp(e.at)} · ${h(floor.orders[e.id]?.name||e.id)} · ${e.issued?'Xuất '+e.issued:`Đạt ${e.good} · Lỗi ${e.bad}`}</p>`).join('')}</details>`:''}
   ${items.slice(0,count).map(area==='rows'?rowCard:area==='runs'?runCard:orderCard4).join('')||'<small>Không có mục phù hợp.</small>'}
   ${items.length>count?'<button data-w="floor-more">Xem thêm</button>':''}`;
 }
 async function floorClick(op,b){
  const id=b.dataset.id;
  if(op==='floor-save'){
   const {op:action,x,nonce,tag}=form;
   const val=key=>{const el=$('#f4-'+key);if(!el?.reportValidity())throw Error('Kiểm tra lại số lượng.');return el.valueAsNumber};
   busy=true;b.disabled=true;
   try{
    const p={tag,nonce,confirmed:true,id:x.id};
    if(action==='qc'){
     const l=resolveLink(x);Object.assign(p,{model:l.model,variant:l.variant||'',good:val('good'),bad:val('bad')});
     if(p.good+p.bad<1||p.good+p.bad>x.done-x.good-x.bad)throw Error('Tổng đạt và lỗi vượt số chờ QC hoặc bằng 0.');
    }else if(action==='issue')p.issued=val('issued');
    else if(action==='resize'){p.quantity=val('quantity');if(p.quantity===x.qty)throw Error('Nhập số lượng mới.')}
    else if(action==='skip')Object.assign(p,{unit:x.unit,machine:x.machine,variantId:x.variant});
    else if(action!=='cancel')p.run=x.id;
    await api(action,p);waiting=nonce;message='Chờ xưởng xác nhận.';form=null;draw();await readFloor();
   }catch(e){note(e.message)}finally{b.disabled=false;busy=false}
   return;
  }
  if(op==='floor-confirm'){
   const a=b.dataset.op,x=a==='skip'?floor.rows.find(r=>r.unit===id):['done','failed','delay'].includes(a)?floor.runs.find(r=>r.id===id):floor.orders[id];
   if(!x||!canWrite())return note('Làm mới lịch để kiểm tra.');
   form={x,op:a,tag:floor.tag,nonce:crypto.randomUUID()};
  }else if(op==='floor-more')count+=16;
  else if(op==='floor-tab'||op==='floor-order'){focus=op==='floor-order'?id:'';area=focus?'rows':id;filter='';count=16}
  else{form=null;view='floor';draw();await readFloor();return}
  draw();if(op!=='floor-more')$('section').scrollTop=0;
 }

   function draw(){
     if(!data)return;
     for(const b of modal.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.w===view));
     $('#wd-health').textContent=(data.seen&&Date.now()-Date.parse(data.seen)<110000?data.workers+' máy phụ sẵn sàng':'Chờ máy chính kết nối')+' · '+data.files.length+' file chuẩn';
     const content=$('section'),scroll=content.scrollTop,expanded=[...content.querySelectorAll('details')].map(d=>d.open);
     $('[data-w=floor]').hidden=!data.owner;
     content.innerHTML=view==='floor'?floorHtml():view==='config'?config():recent();
     if(view==='floor')fillPhotos();
     content.querySelectorAll('details').forEach((d,i)=>d.open=!!expanded[i]);content.scrollTop=scroll;
   }
   async function act(op){
     if(busy||!valid())return;
     busy=true;let msg='';
     try{
       const m=current(),f=data&&ready();
       if(op==='link'||op==='unlink'){
         if(op==='unlink'&&!confirm('Gỡ liên kết cho biến thể này? File và yêu cầu cũ vẫn được giữ.'))return;
         if(op==='link'&&link()&&!confirm('Đổi file chuẩn cho yêu cầu mới?'))return;
         await rpc(op,{model,variant,filename:op==='link'?file:link().filename,version:f?.id});msg=op==='link'?'Đã lưu liên kết.':'Đã gỡ liên kết.';
       }
       if(op==='send'){
         if(origin&&data.owner){if(!await readFloor(false)||!freshFloor(floor))throw Error('Chờ cập nhật tồn xưởng.');}
         if(!f||link()?.filename!==file)throw Error('Liên kết đã thay đổi.');
         const n=Number(qty);
         if(!Number.isInteger(n)||n<1||n>1000||!selected.length)throw Error('Nhập từ 1 đến 1.000 thành phẩm và chọn dòng máy.');
         if(origin){
           const live=getProductionNeedRows().find(x=>x.id===origin);
           if(n>kits(live,m,m.variants?.find(x=>x.id===variant)))throw Error('Số bộ vượt nhu cầu hiện tại. Đóng và mở lại từ Cần in.');
         }
         const body={model,variant,version:f.id,qty:n,machines:selected,origin};
         if(last!==JSON.stringify(body)){last=JSON.stringify(body);nonce=crypto.randomUUID()}
         await rpc('send',{...body,id:nonce});last='';page=0;view='recent';msg='Đã nhận yêu cầu tính phương án.';
       }
       data=await rpc('list',{offset:12*page});
       if(data.owner&&origin&&op!=='poll'){
         await readFloor(false);row=getProductionNeedRows().find(x=>x.id===origin);
       }
       if(op!=='poll')file=link()?.filename||'';
       draw();note(msg);if(op==='send')$('section').scrollTop=0;if(op==='link')$('#wd-qty')?.scrollIntoView({block:'center'});
     }catch(e){note(msg+' '+e.message+' Có thể bấm Làm mới để kiểm tra.')}
     finally{busy=false}
   }
   $('header').insertAdjacentHTML('beforeend','<button data-w="refresh">Làm mới</button>');
   const resetPick=next=>{picker=next;limit=18;search='';draw();$('section').scrollTop=0};
   modal.addEventListener('click',e=>{
     e.stopPropagation();const btn=e.target.closest('[data-w]'),op=btn?.dataset.w;if(!op)return;
     if(op==='close')return modal.close();
     if(busy||!valid())return;
     if(op==='floor'&&view!=='floor'){area='rows';focus='';filter='';message=''}
     if(op==='floor'||op.startsWith('floor-')||view==='floor'&&op==='refresh')return floorClick(op,btn);
     if(op==='config'||op==='recent')form=null;
     const r=data?.requests.find(x=>x.id===btn.closest('article')?.dataset.id);
     if(op==='review'){review=r.id;reviewTag=r.live.tag;draw();$('section').scrollTop=0;return}
     if(op==='back-list'){review='';draw();return}
     if(op==='command')return submitCommand(r,btn);
     if(op==='pick')return resetPick(btn.dataset.kind);
     if(op==='back')return resetPick('');
     if(op==='more'){limit+=18;$('#wd-list').innerHTML=pickList();return}
     if(op==='choose'){
       const id=btn.dataset.ref;
       if(picker==='file'){file=id;return resetPick('')}
       if(picker==='model'){model=id;variant='';qty='';file=link()?.filename||'';return resetPick(current()?.variants?.length?'variant':'')}
       variant=id;file=link()?.filename||'';qty='';return resetPick('');
     }
     if(op==='recent'||op==='config'){review='';view=op;note('');if(!data)return act('refresh');draw();$('section').scrollTop=0;if(op==='recent')act('poll');return}
     if(op==='prev')page=Math.max(0,page-1);if(op==='next')page++;
     if(op==='refresh')review='';
     act(op);
   });
   modal.addEventListener('input',e=>{
     const t=e.target;
     if(t.id==='f4-find'){filter=t.value;count=16;const at=t.selectionStart;draw();const el=$('#f4-find');el.focus();el.setSelectionRange(at,at);return}
     if(t.id==='wd-qty')qty=t.value;
     if(t.id==='wd-find'){search=t.value;limit=18;$('#wd-list').innerHTML=pickList()}
   });
   modal.addEventListener('change',e=>{
     if(e.target.matches('fieldset input[type=checkbox]'))selected=[...modal.querySelectorAll('fieldset input:checked')].map(x=>x.value);
   });

   modal.addEventListener('close',()=>{clearInterval(timer);modal.remove();if(identity()===[ws,uid].join('/')&&stockCache){if(curPage==='models')patchModelSignals();if(curPage==='reminders'&&!document.activeElement?.matches('input,textarea'))renderProductionNeeds()}});
   timer=setInterval(()=>{if(!valid())modal.close();else if(view==='floor'&&!form&&!document.hidden&&!busy&&document.activeElement?.id!=='f4-find')readFloor();else if(view==='recent'&&!review&&!document.hidden&&!busy)act('poll')},9000);
   await act('refresh');
 };
})();
