/* Separate from model/production writes. Only a proposal can be requested here. */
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
 window.openWorkshopProposals=async function(modelId='',origin=''){
   if(!currentUser||!sb||!cloudWorkspaceId()||!canAccess('plates.plan'))return toast('Hãy đăng nhập workspace có quyền xếp plate.');
   if(document.querySelector('dialog.ps-dispatch'))return;
   const ws=cloudWorkspaceId(),uid=currentUser.id;
   const row=origin?getProductionNeedRows().find(x=>x.id===origin):null;
   if(origin&&!row?.model)return toast('Nhu cầu đã thay đổi. Hãy làm mới.');
   const modal=document.createElement('dialog');
   modal.className='ps-dispatch';modal.setAttribute('aria-label','Điều phối xưởng');
   modal.innerHTML=`<header><div><h2>Điều phối xưởng</h2><small id="wd-health">Đang lấy thư viện…</small></div><button class="btn-icon-only" data-w="close" aria-label="Đóng">${appIcon('close')}</button></header>
    <nav><button data-w="config">Tạo yêu cầu</button><button data-w="recent">Lịch & tiến độ</button></nav>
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

   function draw(){
     if(!data)return;
     for(const b of modal.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.w===view));
     $('#wd-health').textContent=(data.seen&&Date.now()-Date.parse(data.seen)<110000?data.workers+' máy phụ sẵn sàng':'Chờ máy chính kết nối')+' · '+data.files.length+' file chuẩn';
     const content=$('section'),scroll=content.scrollTop,expanded=[...content.querySelectorAll('details')].map(d=>d.open);
     content.innerHTML=view==='config'?config():recent();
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
     const t=e.target;if(t.id==='wd-qty')qty=t.value;
     if(t.id==='wd-find'){search=t.value;limit=18;$('#wd-list').innerHTML=pickList()}
   });
   modal.addEventListener('change',e=>{
     if(e.target.matches('fieldset input[type=checkbox]'))selected=[...modal.querySelectorAll('fieldset input:checked')].map(x=>x.value);
   });

   modal.addEventListener('close',()=>{clearInterval(timer);modal.remove()});
   timer=setInterval(()=>{if(!valid())modal.close();else if(view==='recent'&&!review&&!document.hidden&&!busy)act('poll')},9000);
   await act('refresh');
 };
})();
