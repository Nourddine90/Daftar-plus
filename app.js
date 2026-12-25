const WA="212711366556", TRIAL_DAYS=30;
const KEY='daftarplus_v1', $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>'&#'+m.charCodeAt(0)+';');
const money=c=>(c/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' د';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let data={customers:[]}, tab='c', target=null, broken=false;
const open=new Set();

/* التخزين: نسختان، localStorage و IndexedDB */
function idb(mode,val){return new Promise(res=>{try{
 const r=indexedDB.open('daftarplus',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('s');
 r.onerror=()=>res(null);
 r.onsuccess=()=>{const t=r.result.transaction('s',mode),s=t.objectStore('s');
  const q=mode==='readonly'?s.get('data'):s.put(val,'data');
  t.oncomplete=()=>res(q.result);t.onerror=()=>res(null);};
}catch(e){res(null)}})}
const valid=d=>d&&Array.isArray(d.customers)&&d.customers.every(c=>c&&typeof c.name==='string'&&Array.isArray(c.ops)&&c.ops.every(o=>Number.isInteger(o.amt)&&o.amt>0&&(o.type==='debt'||o.type==='pay')));
async function load(){
 const raw=localStorage.getItem(KEY);
 try{const d=JSON.parse(raw);if(valid(d))return data=d;}catch(e){}
 const b=await idb('readonly');
 if(valid(b))data=b;
 else if(raw){broken=true;localStorage.setItem(KEY+'_damaged',raw);alert('تعذر قراءة البيانات. احتُفظ بنسخة منها، استرجع نسختك الاحتياطية.');}
}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(data));}catch(e){alert('تعذر الحفظ: ذاكرة المتصفح ممتلئة. احفظ نسخة احتياطية.');}
 idb('readwrite',data);render();
}
const bal=c=>c.ops.reduce((s,o)=>o.void?s:s+(o.type==='debt'?o.amt:-o.amt),0);

/* العمليات */
function show(id){$(id).style.display='flex'}
function hide(id){$(id).style.display='none'}
function form(title,cust){$('fTitle').textContent=title;$('fCust').style.display=cust?'block':'none';
 ['fName','fPhone','fAmt','fNote'].forEach(i=>$(i).value='');show('form');}
function newCust(){target=null;form('زبون جديد',true)}
function newOp(id,type){target={id,type};form(type==='debt'?'➕ دين جديد':'💰 دفعة',false)}
function parseAmt(v){v=v.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٫]/g,'.').trim();
 return /^\d+(\.\d{1,2})?$/.test(v)?Math.round(v*100):NaN;}
function submitForm(){
 const amt=parseAmt($('fAmt').value);
 if(!(amt>0))return alert('اكتب مبلغاً صحيحاً');
 let c, type='debt';
 if(target){c=data.customers.find(x=>x.id===target.id);type=target.type;
  if(type==='pay'&&amt>bal(c))return alert('الدفعة أكبر من الدين الباقي: '+money(bal(c)));
 }else{
  const name=$('fName').value.trim();if(!name)return alert('اكتب اسم الزبون');
  c=data.customers.find(x=>x.name===name);
  if(c&&!confirm('هذا الاسم موجود. إضافة الدين إلى نفس الزبون؟'))return alert('اكتب اسماً مختلفاً للتمييز');
  if(!c){c={id:uid(),name,phone:$('fPhone').value.trim(),ops:[]};data.customers.push(c);}
 }
 c.ops.push({id:uid(),type,amt,note:$('fNote').value.trim(),t:Date.now()});
 open.add(c.id);hide('form');save();
}
function voidOp(cid,oid){
 const c=data.customers.find(x=>x.id===cid),o=c.ops.find(x=>x.id===oid);
 if(o.type==='debt'&&bal(c)<o.amt)return alert('ألغِ الدفعة المرتبطة أولاً');
 if(confirm('إلغاء هذه العملية؟ ستبقى ظاهرة في السجل.')){o.void=Date.now();save();}
}
function delCust(id){const c=data.customers.find(x=>x.id===id);
 if(confirm('حذف '+c.name+' وكل سجله نهائياً؟ الباقي: '+money(bal(c)))){data.customers=data.customers.filter(x=>x!==c);save();}}
function remind(id){const c=data.customers.find(x=>x.id===id);let p=c.phone.replace(/\D/g,'').replace(/^00/,'').replace(/^0/,'212');
 window.open('https://wa.me/'+p+'?text='+encodeURIComponent('السلام عليكم '+c.name+'، للتذكير: الباقي في الدفتر '+money(bal(c))+'. شكراً'));}

/* العرض */
const fmt=(t,o)=>new Date(t).toLocaleDateString('ar-MA',o);
function opRow(c,o,after,withName){
 const d=o.type==='debt';
 return `<div class="op ${o.void?'void':''}"><div>${withName?'<b>'+esc(c.name)+'</b> · ':''}${d?'🔴 دين جديد':'🟢 دفعة'}
 <small>${o.t?new Date(o.t).toLocaleTimeString('ar-MA',{hour:'2-digit',minute:'2-digit'}):esc(o.ds)} ${esc(o.note)}</small></div>
 <div style="text-align:left"><b class="${d?'r':'g'}">${d?'+':'−'}${money(o.amt)}</b><small>الباقي ${money(after)}</small>
 ${o.void?'':`<button class="x" onclick="voidOp('${c.id}','${o.id}')">إلغاء</button>`}</div></div>`;
}
function rows(list){let s=0;return list.ops.map(o=>{if(!o.void)s+=o.type==='debt'?o.amt:-o.amt;return{c:list,o,after:s}});}
function grouped(items,withName,prefix){
 const months=new Map();
 items.sort((a,b)=>(b.o.t||0)-(a.o.t||0)).forEach(x=>{const m=x.o.t?fmt(x.o.t,{month:'long',year:'numeric'}):'عمليات منقولة';
  if(!months.has(m))months.set(m,[]);months.get(m).push(x);});
 return [...months].map(([m,xs],i)=>{let day='';const k=prefix+m;
  return `<details class="month" data-k="${esc(k)}" ${open.has(k)||(!i&&!open.has('-'+k))?'open':''}><summary><span>${m}</span><span>${xs.length} عملية</span></summary>`+
  xs.map(x=>{const d=x.o.t?fmt(x.o.t,{weekday:'long',day:'numeric',month:'long'}):'';const h=d!==day?`<div class="day">${day=d}</div>`:'';return h+opRow(x.c,x.o,x.after,withName)}).join('')+'</details>';}).join('');
}
function setTab(t){tab=t;render()}
function render(){
 const cs=data.customers, live=cs.flatMap(c=>c.ops).filter(o=>!o.void);
 $('tDebt').textContent=money(cs.reduce((s,c)=>s+bal(c),0));
 $('tCust').textContent=cs.length;
 $('tPaid').textContent=money(live.reduce((s,o)=>o.type==='pay'?s+o.amt:s,0));
 $('tabC').className=tab==='c'?'pri':'';$('tabL').className=tab==='l'?'pri':'';
 $('tools').style.display=tab==='c'?'block':'none';
 $('oldBtn').hidden=!(cs.length===0&&localStorage.getItem('daftar_v1'));
 let html;
 if(tab==='l')html=`<div class="box">${grouped(cs.flatMap(rows),true,'all')||'لا توجد عمليات بعد'}</div>`;
 else{
  const q=$('q').value.trim().toLowerCase(),f=$('filter').value, last=c=>Math.max(0,...c.ops.map(o=>o.t||0));
  html=cs.filter(c=>(c.name+' '+c.phone).toLowerCase().includes(q)&&(f==='all'||(f==='owe')===(bal(c)>0)))
  .sort((a,b)=>last(b)-last(a)).map(c=>{const b=bal(c);
   return `<details class="c" data-k="${c.id}" ${open.has(c.id)?'open':''}><summary><b>${esc(c.name)}</b><b class="${b?'r':'g'}">${b?money(b):'خالص ✅'} ▾</b></summary>
   <div class="row"><button class="warn" onclick="newOp('${c.id}','debt')">➕ دين</button><button class="pri" onclick="newOp('${c.id}','pay')" ${b?'':'disabled'}>💰 دفعة</button></div>
   <div class="row">${c.phone?`<a href="tel:${esc(c.phone.replace(/[^\d+]/g,''))}"><button style="width:100%">📞 اتصل</button></a>${b?`<button onclick="remind('${c.id}')">💬 تذكير</button>`:''}`:''}<button class="r" onclick="delCust('${c.id}')">🗑️ حذف</button></div>
   ${grouped(rows(c),false,c.id)}</details>`}).join('')||'<p class="box">لا يوجد زبائن. أضف أول زبون.</p>';
 }
 $('list').innerHTML=html;
}
document.addEventListener('toggle',e=>{const k=e.target.dataset?.k;if(!k)return;
 if(e.target.open){open.add(k);open.delete('-'+k)}else{open.delete(k);open.add('-'+k)}},true);

/* النسخ والنقل */
function exportData(){const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download='daftar-'+new Date().toISOString().slice(0,10)+'.json';a.click();
 localStorage.setItem('daftarplus_backup',Date.now());}
function convert(old){return{customers:old.map(c=>{
 let s=0;const ops=[];
 const add=(type,amt,note,ds)=>{if(type==='pay')amt=Math.min(amt,s);if(amt>0){s+=type==='debt'?amt:-amt;ops.push({id:uid(),type,amt,note:note||'',ds:ds||'',t:0});}};
 (c.history||[]).forEach(h=>add(h.type==='pay'?'pay':'debt',Math.round(h.amount*100),h.note,h.date));
 const diff=Math.round(c.debt*100)-s;if(diff)add(diff>0?'debt':'pay',Math.abs(diff),'تسوية عند النقل');
 return{id:uid(),name:String(c.name),phone:String(c.phone||''),ops};})}}
function accept(d){if(Array.isArray(d))d=convert(d);if(!valid(d))throw 1;
 d.customers.forEach(c=>{c.id=uid();c.phone=String(c.phone||'');c.ops.forEach(o=>o.id=uid())});return d;}
function importData(input){const f=input.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{try{const d=accept(JSON.parse(r.result));
  if(!data.customers.length||confirm('سيتم استبدال البيانات الحالية. متابعة؟')){data=d;save();alert('تم الاسترجاع');}
 }catch(e){alert('الملف غير صحيح')}input.value='';};r.readAsText(f);}
function importOld(){try{data=accept(JSON.parse(localStorage.getItem('daftar_v1')));save();}catch(e){alert('تعذر النقل')}}

/* الاشتراك: توقيع رقمي، التطبيق يحمل المفتاح العام فقط */
function deviceId(){let id=localStorage.getItem('daftar_device');
 if(!id){id='DAF-'+[...crypto.getRandomValues(new Uint8Array(4))].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();localStorage.setItem('daftar_device',id);}return id;}
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function verify(pub,dev,code){try{
 const [exp,sig,extra]=code.split('.');if(extra||!sig||!/^\d{8}$/.test(exp))return 0;
 const key=await crypto.subtle.importKey('raw',unb64(pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,unb64(sig),new TextEncoder().encode(dev+'|'+exp)))return 0;
 return new Date(+exp.slice(0,4),exp.slice(4,6)-1,+exp.slice(6),23,59,59).getTime();
}catch(e){return 0}}
function access(){const now=Date.now(),sub=+localStorage.getItem('daftar_sub_expiry')||0;
 if(now<sub)return{ok:true,text:'⭐ اشتراكك فعال حتى '+fmt(sub)};
 let start=+localStorage.getItem('daftar_trial_start');
 if(!start){start=now;localStorage.setItem('daftar_trial_start',start);}
 const days=Math.ceil((start+TRIAL_DAYS*864e5-now)/864e5);
 return days>0?{ok:true,text:'🎁 الفترة المجانية: بقي '+days+' يوماً'}:{ok:false,text:'انتهت الفترة المجانية'};}
function showLock(){$('devId').textContent=deviceId();show('lock')}
function closeLock(){access().ok?hide('lock'):alert('انتهت الفترة المجانية. فعّل رمزاً للمتابعة')}
async function activate(){
 if(typeof PUBLIC_KEY==='undefined')return alert('التفعيل غير جاهز بعد. تواصل مع الدعم');
 const end=await verify(PUBLIC_KEY,deviceId(),$('code').value.replace(/\s/g,''));
 if(!(end>Date.now()))return alert('الرمز غير صحيح أو منتهي');
 localStorage.setItem('daftar_sub_expiry',end);alert('✅ تم التفعيل');hide('lock');showStatus();}
function askSub(p){window.open('https://wa.me/'+WA+'?text='+encodeURIComponent('أريد الاشتراك '+p+'. رقمي الخاص: '+deviceId()));}
function showStatus(){const a=access(),b=+localStorage.getItem('daftarplus_backup')||0;
 $('status').textContent=a.text+(data.customers.length&&Date.now()-b>7*864e5?' · ⚠️ احفظ نسخة احتياطية':'');
 if(!a.ok)showLock();}

/* التثبيت والعمل دون إنترنت */
let prompt_;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;$('installBtn').hidden=false});
function install(){prompt_.prompt();$('installBtn').hidden=true}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
load().then(()=>{render();showStatus()});
