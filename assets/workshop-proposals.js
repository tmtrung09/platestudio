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
    <nav><button data-w="config">Cấu hình sản xuất</button><button data-w="recent">Phương án</button></nav>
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
   function options(){
     return models.filter(m=>m.id===model||fold(m.name).includes(fold(search))).map(m=>`<option value="${h(m.id)}" ${model===m.id?'selected':''}>${h(m.name)} · ${h(m.id.slice(-5))}</option>`).join('');
   }
   function config(){
     const m=current(),v=m?.variants?.find(x=>x.id===variant),bound=link(),f=ready();
     const need=kits(row,m,v),canSend=f&&bound?.filename===file&&(!origin||need>0);
     if(!qty)qty=String(need||1);
     return `<label ${origin?'hidden':''}>Tìm model<input type="search" id="wd-find" placeholder="Nhập tên model…" value="${h(search)}" ${origin?'disabled':''}></label>
     <label>Model<select id="wd-model" ${origin?'disabled':''}><option value="">Chọn model</option>${options()}</select></label>
     ${m?`<label>Biến thể<select id="wd-variant" ${origin?'disabled':''}><option value="">Mẫu gốc</option>${(m.variants||[]).map(x=>`<option value="${h(x.id)}" ${x.id===variant?'selected':''}>${h(x.name)}</option>`).join('')}</select></label>
     <label>File 3MF chuẩn<select id="wd-file" ${data.owner?'':'disabled'}><option value="">Chưa liên kết</option>${data.files.map(x=>`<option value="${h(x.name)}" ${x.name===file?'selected':''} ${x.state==='ready'?'':'disabled'}>${h(x.name)} · ${x.state==='ready'?x.plates+' plate':'Chưa sẵn sàng'}</option>`).join('')}</select></label>
     <small>${bound?'Đã liên kết với '+h(bound.filename)+'.3mf':'Chỉ chủ xưởng được lưu liên kết.'} ${file&&!f?'Không thấy bản sẵn sàng. Kiểm tra thư mục model chuẩn.':''}</small>
     ${data.owner?`<div class="wd-row"><button data-w="link" ${f&&bound?.filename!==file?'':'disabled'}>Lưu liên kết</button>${bound?'<button data-w="unlink">Gỡ liên kết</button>':''}</div>`:''}
     ${canSend?`<fieldset><legend>Tính phương án · ${h(f.id.slice(0,8))}</legend>
       <small>Một file là một thành phẩm. ${origin?'Còn tối đa '+need+' bộ đủ chi tiết chưa xếp.':'Chọn số bộ cần tính.'}</small>
       <label>Thành phẩm<input type="number" id="wd-qty" min="1" max="${Math.min(1000,need||1000)}" value="${h(qty)}"></label>
       <div class="wd-row">${machines.map(x=>`<label><input type="checkbox" value="${x}" ${selected.includes(x)?'checked':''}> ${x}</label>`).join('')}</div>
       <small>Giữ nhựa file gốc hoặc dùng preset tương thích của xưởng. Chưa duyệt lịch, chưa gửi lệnh in.</small>
       <button class="wd-go" data-w="send">Gửi tính slice và lịch</button></fieldset>`:origin&&!need?'<small>Chỉ thiếu một số part. Dùng Sắp vào máy để tránh in dư cả bộ.</small>':''}`:''}`;
   }
   function recent(){
     const status={queued:'Đang chờ',working:'Đang xử lý',finished:'Đã có phương án',partial:'Cần kiểm tra',failed:'Có lỗi'};
     return data.requests.map(r=>{
       const a=r.result||{},v=models.find(m=>m.id===r.model)?.variants?.find(x=>x.id===r.variant);
       return `<article><b>${h(r.title)} ${h(v?.name)} × ${r.qty}</b><strong>${status[r.status]}</strong>
       <small>${stamp(r.created)} · ${h(r.filename)} · ${h(r.version.slice(0,8))} · ${h(r.machines.join(', '))}</small>
       ${h(a.message)}${a.rows?.length?`<h4>Lịch dự kiến · ${a.rows.length} dòng</h4>${a.rows.map(t=>`<div class="wd-slot"><b>${h(t.machine)} · ${h(t.model)} · P${t.plate}</b> · ${t.sets} bộ × ${t.repeat} lượt<small>${stamp(t.start)} → ${stamp(t.finish)}</small></div>`).join('')}`:''}
       ${a.variants?.length?`<details><summary>${a.variants.length} bản slice đã kiểm tra</summary>${a.variants.map(t=>`<div>P${t.plate} · ${h(t.model)} · ${t.sets} bộ · ${Math.ceil(t.seconds/60)} phút · ${Number(t.grams).toFixed(1)} g</div>`).join('')}</details>`:''}
       ${a.missing?.length?'<small>Thiếu plate '+h(a.missing.join(', '))+'</small>':''}
       ${a.localId?'<small>Điều phối xưởng → Slice 3MF → File & kết quả · Tìm '+h(a.localId)+'</small>':''}</article>`;
     }).join('')+(!data.requests.length?'<small>Chưa có phương án trên trang này.</small>':'')+`<div class="wd-row"><button data-w="prev" ${page?'':'disabled'}>Trước</button>Trang ${page+1}<button data-w="next" ${data.requests.length===12?'':'disabled'}>Sau</button></div>`;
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
       draw();note(msg);if(op==='link')$('#wd-qty')?.scrollIntoView({block:'center'});
     }catch(e){note(msg+' '+e.message+' Có thể bấm Làm mới để kiểm tra.')}
     finally{busy=false}
   }
   $('header').insertAdjacentHTML('beforeend','<button data-w="refresh">Làm mới</button>');
   modal.addEventListener('click',e=>{
     e.stopPropagation();const op=e.target.closest('[data-w]')?.dataset.w;if(!op)return;
     if(op==='close')return modal.close();
     if(busy)return;
     if(op==='recent'||op==='config'){view=op;note('');if(!data)return act('refresh');draw();return}
     if(op==='prev')page=Math.max(0,page-1);if(op==='next')page++;
     act(op);
   });
   modal.addEventListener('input',e=>{
     const t=e.target;if(t.id==='wd-qty')qty=t.value;
     if(t.id==='wd-find'){search=t.value;$('#wd-model').innerHTML='<option value="">Chọn model</option>'+options()}
   });
   modal.addEventListener('change',e=>{
     const t=e.target;
     if(t.type==='checkbox'){selected=[...modal.querySelectorAll('input:checked')].map(x=>x.value);return}
     if(t.id==='wd-model'){model=t.value;variant='';qty=''}
     else if(t.id==='wd-variant'){variant=t.value;qty=''}
     else if(t.id==='wd-file'){file=t.value;draw();return}
     else return;
     file=link()?.filename||'';draw();
   });
   modal.addEventListener('close',()=>{clearInterval(timer);modal.remove()});
   timer=setInterval(()=>{if(!valid())modal.close();else if(view==='recent'&&!document.hidden&&!busy)act('poll')},12000);
   await act('refresh');
 };
})();
