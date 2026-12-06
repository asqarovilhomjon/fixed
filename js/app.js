(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s), app=$('#app'), C=window.CONFIG||{}, SX=window.ZiyoStore;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const store=(st,k,v)=>{try{if(v===undefined){const x=st.getItem(k);return x?JSON.parse(x):null}if(v===null)st.removeItem(k);else st.setItem(k,JSON.stringify(v));return true}catch(e){return null}};
const LS=(k,v)=>store(localStorage,k,v), SS=(k,v)=>store(sessionStorage,k,v);
const paras=a=>String(a.text||'').split(/\r?\n+/).filter(s=>s.trim());
const words=a=>String(a.text||'').split(/\s+/).filter(Boolean).length;
const qre=q=>reEsc(q.trim()).replace(/['’‘ʻʼ`´]/g,"['’‘ʻʼ`´]");
const hl=(t,q)=>{t=String(t);let o='',l=0;t.replace(new RegExp(qre(q),'gi'),(m,i)=>{o+=esc(t.slice(l,i))+'<mark>'+esc(m)+'</mark>';l=i+m.length;return m});return o+esc(t.slice(l))};
const {LOGIN_RE,LOGIN_MSG,PASS_MSG,nz}=SX||{};

/* ---------- holat ---------- */
let ARTS=[],FILES=[],REV=0,READY=false,ERR=false,RT=0,tick=0,PM='',note='',SESS=SS('ziyo_sess');
let ST=null,CFGERR='';
try{ST=SX.create({pid:C.PANTRY_ID,basket:C.BASKET||'ziyo_v3',legacy:C.LEGACY_BASKET||'ziyo_v2'})}catch(e){CFGERR=e.message}

const setData=d=>{ARTS=d.articles||[];FILES=d.files||[];REV=d.rev|0;LS('ziyo_cache_v3',{articles:ARTS,files:FILES,rev:REV})};
const CA=LS('ziyo_cache_v3');
if(CA&&Array.isArray(CA.articles)){ARTS=CA.articles;FILES=CA.files||[];REV=CA.rev|0;READY=true}
LS('ziyo_db_v2',null);LS('cache',null);   // eski versiyaning mahalliy qoldiqlari (ichida parol bor edi)

async function refresh(force){
  if(!ST)return false;
  tick++;
  try{
    let need=force||tick%10===0;
    if(!need)need=(await ST.peekRev())!==REV;
    if(!need){ERR=false;return false}
    const d=await ST.loadArts(),ch=d.rev!==REV||d.articles.length!==ARTS.length;
    setData(d);ERR=false;return ch;
  }catch(e){ERR=true;return false}
}
const adminRoute=()=>/^#\/(admin|superadmin)/.test(location.hash);
async function sync(){
  if(document.hidden)return;
  const ch=await refresh(false);READY=true;
  if(!ch||adminRoute())return;
  const ae=document.activeElement;
  if(location.hash.startsWith('#/search')&&ae&&ae.id==='si')return;
  route(true,true);
}

/* ---------- Excel / CSV ---------- */
let xp;const loadX=()=>window.XLSX?Promise.resolve():xp||(xp=new Promise((res,rej)=>{
  const u=['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'];let i=0;
  const t=()=>{if(i>=u.length){xp=null;return rej(Object.assign(new Error('lib'),{code:'lib'}))}const s=document.createElement('script');s.src=u[i++];s.onload=()=>res();s.onerror=()=>{s.remove();t()};document.head.appendChild(s)};t()}));
function parseRows(rows){
  rows=rows.map(r=>r.map(c=>String(c==null?'':c).trim()));
  let ti=-1,xi=-1,st=0;
  for(let i=0;i<Math.min(rows.length,15);i++){
    const l=rows[i].map(nz);
    const a=l.findIndex(c=>/^(maqola nomi|maqola|maqola sarlavhasi|nomi|sarlavha|mavzu|title)$/.test(c));
    const b=l.findIndex(c=>/^(matn|matni|maqola matni|text|content)$/.test(c));
    if(a>-1&&b>-1&&a!==b){ti=a;xi=b;st=i+1;break}
  }
  const out=[];
  rows.slice(st).forEach(r=>{
    let t,x;
    if(ti>-1){t=r[ti];x=r[xi]}else{const f=r.filter(Boolean);t=f[0];x=f.slice(1).join('\n')}
    if(t&&x)out.push({title:t,text:x});
  });
  return out;
}
async function readFile(f){
  const buf=await f.arrayBuffer(),u8=new Uint8Array(buf);let sheets;
  if(/\.(csv|tsv|txt)$/i.test(f.name))sheets=ZiyoXL.readCsv(new TextDecoder('utf-8').decode(u8));
  else if(u8[0]===0x50&&u8[1]===0x4b)sheets=await ZiyoXL.readXlsx(buf);
  else{await loadX();const wb=XLSX.read(buf,{type:'array'});sheets=wb.SheetNames.map(n=>({rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:''})}))}
  return sheets.flatMap(s=>parseRows(s.rows));
}

/* ---------- qidiruv ---------- */
function badSpell(q){return q.toLowerCase().split(/\s+/).filter(Boolean).some(w=>{const x=w.replace(/ch/g,'');
  return /[cw]/.test(x)||/(.)\1\1/.test(w)||/[0-9_@#$%^&*+=<>{}\[\]\\|~]/.test(w)||(w.length>3&&!/[aeiouаеиоуёюя]/.test(w))})}
function search(q){q=q.trim();const out=[];if(q.length<2)return out;const r=new RegExp(qre(q),'gi');
  ARTS.forEach(a=>paras(a).forEach((p,pi)=>{const ms=[...p.matchAll(r)];if(!ms.length)return;const m=ms[0];
  const wi=p.slice(0,m.index).split(/\s+/).filter(Boolean).length+1,s=Math.max(0,m.index-50),e=Math.min(p.length,m.index+q.length+70);
  out.push({a,pi,wi,n:ms.length,snip:(s?'…':'')+p.slice(s,e)+(e<p.length?'…':'')})}));return out}

/* ---------- ommaviy sahifalar ---------- */
const ok=t=>`<p class="ok" role="status">${t}</p>`,er=t=>`<div class="err" role="alert">${t}</div>`,inf=t=>`<p class="info">${t}</p>`;
const title=t=>{document.title=t?`${t} — Ziyo`:'Ziyo — 8-sinf bilim maskani'};
const notFound=()=>`<div class="nf"><h1>Sahifa topilmadi</h1><div class="hero-btns"><a class="btn" href="#/">Bosh sahifa</a></div></div>`;
const spellBox=(q,isBad)=>`<div class="spell"><b>Tekshiring</b><p>${isBad?`«${esc(q)}» imloga mos kelmasligi mumkin.`:`«${esc(q)}» topilmadi.`}</p></div>`;
const empty=()=>{
  if(CFGERR)return `<div class="empty"><h2>Sozlama xatosi</h2><p>${esc(CFGERR)}</p></div>`;
  if(!READY)return `<div class="empty"><h2>Yuklanmoqda…</h2><p>Kuting…</p></div>`;
  if(ERR)return `<div class="empty"><h2>Ma'lumotni yuklab bo'lmadi</h2><p>Internetni tekshiring — sahifa o'zi qayta urinadi.</p></div>`;
  return `<div class="empty"><h2>Maqolalar yo'q</h2><p>Hozircha maqola qo'shilmagan.</p></div>`};
const card=a=>{const p=paras(a)[0]||'';return `<a class="card" href="#/article/${a.id}"><h3>${esc(a.title)}</h3><p>${esc(p.slice(0,120))}${p.length>120?'…':''}</p><span class="go">O'qish →</span></a>`};

function vHome(){title('');
  app.innerHTML=`<div class="wrap"><section class="hero"><div><h1>Har bir so'z ortida <span>katta olam</span> bor</h1>
  <p>Ziyo — 8-sinf o'quvchilari uchun maqolalar.</p>
  <div class="hero-btns"><a class="btn" href="#/search">Qidirish</a><a class="btn alt" href="#/articles">Maqolalar</a></div></div>
  <figure class="pic"><img src="assets/hero.svg" alt=""></figure></section>
  <h2 class="sec">So'nggi maqolalar</h2>${ARTS.length?`<div class="grid">${ARTS.slice(-6).reverse().map(card).join('')}</div>
  <div class="more"><a class="btn" href="#/articles">Barcha (${ARTS.length})</a></div>`:empty()}</div>`}
const vList=()=>{title('Maqolalar');app.innerHTML=`<div class="wrap page"><h1>Barcha maqolalar</h1>${ARTS.length?`<div class="grid">${ARTS.map(card).join('')}</div>`:empty()}</div>`};
function vArt(id,q,keep){const i=ARTS.findIndex(x=>String(x.id)===String(id));
  if(i<0){if(READY&&ARTS.length&&!ERR)return vNF();title('');return app.innerHTML=`<div class="wrap page">${empty()}</div>`}
  const a=ARTS[i],pv=ARTS[i-1],nx=ARTS[i+1];title(a.title);
  app.innerHTML=`<div class="wrap page"><a class="back" href="#/articles">← Orqaga</a><h1 style="margin-top:12px">${esc(a.title)}</h1>
  <article class="doc">${paras(a).map((p,k)=>`<p id="p${k+1}">${q?hl(p,q):esc(p)}</p>`).join('')}</article>
  <nav class="pn">${pv?`<a href="#/article/${pv.id}"><small>← Oldingi</small>${esc(pv.title)}</a>`:'<span></span>'}${nx?`<a href="#/article/${nx.id}" style="text-align:right"><small>Keyingi →</small>${esc(nx.title)}</a>`:''}</nav></div>`;
  const m=$('mark');if(m&&!keep)setTimeout(()=>m.scrollIntoView({block:'center',behavior:'smooth'}),100)}
const vNF=()=>{title('Topilmadi');app.innerHTML=`<div class="wrap page">${notFound()}</div>`};
const vAbout=()=>{title('Biz haqimizda');app.innerHTML=`<div class="wrap page"><h1>Biz haqimizda</h1><p class="lead">Ziyo — 8-sinf o'quv maskani.</p>
<div class="hero-btns"><a class="btn" href="#/articles">Maqolalar</a><a class="btn alt" href="#/search">Qidirish</a></div></div>`};
function vSearch(q){title('Qidiruv');
  app.innerHTML=`<div class="wrap page"><h1>Qidiruv</h1><form id="sf" class="sbox" role="search"><input id="si" type="search" autocomplete="off" aria-label="Qidiruv so'zi" placeholder="So'z…" value="${esc(q)}"><button class="btn">Qidirish</button></form><div id="res" aria-live="polite"></div></div>`;
  const i=$('#si');i.focus();let t;
  const run=v=>{const res=$('#res'),s=v.trim();history.replaceState(null,'','#/search'+(s?'?q='+encodeURIComponent(s):''));
    if(!s){res.innerHTML='<p class="info">So\'z yozing.</p>';return}
    if(s.length<2){res.innerHTML='<p class="info">Kamida 2 belgi.</p>';return}
    if(!ARTS.length){res.innerHTML=empty();return}
    const r=search(s);if(!r.length){res.innerHTML=spellBox(s,badSpell(s));return}
    const tot=r.reduce((x,y)=>x+y.n,0),shown=r.slice(0,200);
    res.innerHTML=`<p class="info"><b>${r.length}</b> xatboshi, <b>${tot}</b> marta${r.length>shown.length?` (dastlabki ${shown.length} tasi ko'rsatildi)`:''}</p>`+shown.map(x=>`<a class="res" href="#/article/${x.a.id}?q=${encodeURIComponent(s)}"><h3>${esc(x.a.title)}</h3><span class="loc">${x.pi+1}-xatboshi</span><p>${hl(x.snip,s)}</p></a>`).join('')};
  i.oninput=()=>{clearTimeout(t);t=setTimeout(()=>run(i.value),150)};
  $('#sf').onsubmit=e=>{e.preventDefault();run(i.value)};run(q)}

/* ---------- kirish ---------- */
const randPass=()=>{const a=new Uint32Array(10),cs='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';crypto.getRandomValues(a);return Array.from(a,n=>cs[n%cs.length]).join('')};
const setSess=s=>{SESS=s;SS('ziyo_sess',s)};
const logout=()=>setSess(null);
const expired=m=>{logout();note=m?er(esc(m)):'';route(true)};
const FAIL='ziyo_fail';
const lockLeft=()=>{const f=LS(FAIL);return f&&f.until>Date.now()?Math.ceil((f.until-Date.now())/1000):0};
const failAdd=()=>{const f=LS(FAIL)||{n:0};f.n=(f.n||0)+1;if(f.n>=5){f.until=Date.now()+60000;f.n=0}LS(FAIL,f)};
function netFail(e,retry){title('Xatolik');app.innerHTML=`<div class="wrap page">${er(esc(e.message||'Xatolik'))}<div class="row"><button class="btn" id="rt">Qayta urinish</button></div></div>`;$('#rt').onclick=retry}
const handleErr=(e,retry)=>e.code==='auth'?expired(e.message):netFail(e,retry);

function loginForm(ttl,fn){
  title(ttl);const msg=note;note='';
  app.innerHTML=`<div class="wrap page"><form id="lf" class="box login" autocomplete="off">
    <h1>${ttl}</h1>${msg}
    <label for="u">Login</label>
    <input id="u" name="ziyo_user_${Date.now()}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" required>
    <label for="p">Parol</label>
    <input id="p" name="ziyo_pass_${Date.now()}" type="password" autocomplete="new-password" required>
    <button class="btn" style="margin-top:16px">Kirish</button>
    <div id="le" role="alert"></div>
  </form></div>`;
  const u=$('#u');u.value='';u.focus();
  $('#lf').onsubmit=e=>{e.preventDefault();fn(u.value.trim(),$('#p').value,$('#le'))};
}
async function doLogin(panelName,L,u,p,after){
  const lk=lockLeft();if(lk)return L.innerHTML=er(`Juda ko'p urinish. ${lk} soniyadan keyin qayta urinib ko'ring.`);
  L.innerHTML=inf('Tekshirilmoqda…');
  try{const s=await ST.login(panelName,u,p);LS(FAIL,null);setSess(s);after()}
  catch(e){if(e.code==='auth')failAdd();
    L.innerHTML=er(e.code==='setup'?`Superadmin hali yaratilmagan. Avval <a href="#/superadmin">#/superadmin</a> sahifasida o'zingizning login va parolingizni yarating, so'ng admin tayinlang.`:esc(e.message))}
}

/* ---------- umumiy panel (admin va superadmin) ---------- */
function panelHTML(){
  const msg=PM;PM='';
  const last=FILES[FILES.length-1];
  const src=last?`Oxirgi fayl: <b>${esc(last.name)}</b> (${esc(last.at)}). Jami yuklashlar: ${FILES.length}`:"Hali fayl yuklanmagan";
  return `<div class="stats"><div>Maqolalar: ${ARTS.length}</div><div>So'zlar: ${ARTS.reduce((n,a)=>n+words(a),0)}</div></div>${inf(src)}
  <div class="box tw"><table><tr><th>#</th><th>Maqola</th><th>So'z</th><th></th></tr>${ARTS.map(a=>`<tr><td>${a.id}</td><td>${esc(a.title)}</td><td>${words(a)}</td><td><div class="acts"><a class="btn sm alt" href="#/article/${a.id}">Ko'rish</a><button class="btn sm danger" data-a="rmone" data-id="${a.id}">O'chirish</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="hint">Excel yuklang.</td></tr>'}</table></div>
  <div class="box" style="margin-top:20px"><h2>Excel yuklash</h2>
  <p class="info">Ustunlar: <b>maqola nomi</b>, <b>matn</b>. Yangi fayldagi maqolalar eskilarining <b>davomiga qo'shiladi</b>, eskilari o'chmaydi. Aynan bir xil maqola ikkinchi marta qo'shilmaydi.</p>${msg}<div id="xs" aria-live="polite"></div>
  <div class="row"><label class="btn" style="margin:0">Excel yuklash<input id="xf" type="file" accept=".xlsx,.xls,.csv" multiple hidden></label>${ARTS.length?'<button class="btn alt" data-a="rm">Hammasini o\'chirish</button>':''}</div>
  ${FILES.length?`<details class="hist"><summary>Yuklashlar tarixi (${FILES.length})</summary><ul>${FILES.slice().reverse().map(f=>`<li><b>${esc(f.name)}</b> — ${esc(f.at)}: +${f.added} yangi${f.skipped?`, ${f.skipped} takror`:''}</li>`).join('')}</ul></details>`:''}</div>`}
const reP=()=>SESS&&SESS.role==='super'?vSuper():vAdmin();
function bindPanel(){
  const xf=$('#xf');if(!xf)return;
  xf.onchange=async e=>{
    const files=[...e.target.files];e.target.value='';if(!files.length)return;
    const box=$('#xs'),lines=[];
    for(const f of files){
      try{
        box.innerHTML=inf(`«${esc(f.name)}» o'qilmoqda…`);
        const list=await readFile(f);
        if(!list.length){lines.push(er(`«${esc(f.name)}»: maqola topilmadi. 1-qator: <b>maqola nomi</b> va <b>matn</b> ustunlari bo'lishi kerak.`));continue}
        box.innerHTML=inf(`«${esc(f.name)}» saqlanmoqda…`);
        const r=await ST.addFromFile(SESS,f.name,list);
        setData(r.state);READY=true;ERR=false;
        lines.push(r.added?ok(`«${esc(f.name)}»: ${r.added} ta yangi maqola qo'shildi${r.skipped?`, ${r.skipped} tasi oldin mavjud (o'tkazib yuborildi)`:''}. Jami: ${r.total}.`)
          :inf(`«${esc(f.name)}»: yangi maqola yo'q — hammasi oldin qo'shilgan (${r.skipped} ta).`));
      }catch(x){
        if(x.code==='auth')return expired(x.message);
        lines.push(er(`«${esc(f.name)}»: `+esc(x.code==='lib'?"Eski .xls o'qish kutubxonasi yuklanmadi. Faylni .xlsx qilib saqlab qayta yuklang.":x.code?x.message:"Fayl o'qilmadi. .xlsx, .xls yoki .csv ekanini tekshiring.")));
      }
    }
    PM=lines.join('');reP();
  };
}
async function panelAction(a,b){
  try{
    if(a==='rm'){if(!confirm("Barcha maqolalar o'chirilsinmi? Bu amalni qaytarib bo'lmaydi."))return;
      const r=await ST.clearAll(SESS);setData(r.state);PM=inf("Barcha maqolalar o'chirildi.")}
    else if(a==='rmone'){if(!confirm("Bu maqola o'chirilsinmi?"))return;
      const r=await ST.removeArticle(SESS,b.dataset.id);setData(r.state);PM=inf("Maqola o'chirildi.")}
    else return false;
  }catch(x){if(x.code==='auth')return expired(x.message);PM=er(esc(x.message))}
  reP();return true;
}

async function vAdmin(){
  const tk=RT;
  if(!SESS||SESS.role!=='admin'){title('Admin kirish');
    if(CFGERR)return app.innerHTML=`<div class="wrap page">${er(esc(CFGERR))}</div>`;
    return loginForm('Admin kirish',(u,p,L)=>doLogin('admin',L,u,p,()=>vAdmin()))}
  title('Admin panel');app.innerHTML=`<div class="wrap page">${inf('Yuklanmoqda…')}</div>`;
  try{await ST.verify(SESS);await refresh(true);READY=true}catch(e){if(tk!==RT)return;return handleErr(e,vAdmin)}
  if(tk!==RT)return;
  app.innerHTML=`<div class="wrap page"><div class="row" style="justify-content:space-between"><h1 style="margin:0">Admin panel</h1><button class="btn sm danger" data-a="out">Chiqish</button></div>${panelHTML()}</div>`;
  bindPanel();
  app.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;if(b.dataset.a==='out'){logout();vAdmin()}else panelAction(b.dataset.a,b)};
}

function setupForm(){
  title('Birinchi sozlash');
  app.innerHTML=`<div class="wrap page"><form id="sf2" class="box login" autocomplete="off"><h1>Superadminni yaratish</h1>
  ${inf("Bu birinchi ishga tushirish: bazada superadmin topilmadi. Hozir o'zingiz yangi login va parol o'ylab toping — keyingi safar shu bilan kirasiz.")}
  <label for="sl">Login</label><input id="sl" autocomplete="off" required>
  <label for="s1">Parol</label><input id="s1" type="password" autocomplete="new-password" required>
  <label for="s2">Parolni takrorlang</label><input id="s2" type="password" autocomplete="new-password" required>
  <button class="btn" style="margin-top:16px">Yaratish</button><div id="le" role="alert"></div></form></div>`;
  $('#sf2').onsubmit=async e=>{e.preventDefault();const L=$('#le'),l=$('#sl').value.trim(),p=$('#s1').value;
    if(!LOGIN_RE.test(l))return L.innerHTML=er(LOGIN_MSG);
    if(p.length<6)return L.innerHTML=er(PASS_MSG);
    if(p!==$('#s2').value)return L.innerHTML=er('Parollar mos emas.');
    L.innerHTML=inf('Yaratilmoqda…');
    try{setSess(await ST.setupSuper(l,p));vSuper()}catch(x){L.innerHTML=er(esc(x.message))}};
}

async function vSuper(o={}){
  const tk=RT;
  if(!SESS||SESS.role!=='super'){
    if(CFGERR)return app.innerHTML=`<div class="wrap page">${er(esc(CFGERR))}</div>`;
    app.innerHTML=`<div class="wrap page">${inf('Yuklanmoqda…')}</div>`;
    let has;try{has=await ST.hasSetup()}catch(e){if(tk!==RT)return;return netFail(e,()=>vSuper(o))}
    if(tk!==RT)return;
    if(!has)return setupForm();
    if(o.login)note=o.login;
    return loginForm('Superadmin kirish',(u,p,L)=>doLogin('super',L,u,p,()=>vSuper()));
  }
  title('Superadmin panel');
  let r;try{r=await ST.getAdmins(SESS);await refresh(true);READY=true}catch(e){if(tk!==RT)return;return handleErr(e,()=>vSuper(o))}
  if(tk!==RT)return;
  const L=r.admins,on=L.filter(a=>a.active).length,E=o.ed?L.find(a=>a.login===o.ed):null;
  const act=async(fn,msg,keep)=>{try{await fn();vSuper({am:ok(msg)})}catch(x){if(x.code==='auth')return expired(x.message);vSuper({am:er(esc(x.message)),ed:keep})}};
  const form=E?`<form id="ef" class="box" autocomplete="off"><h2>Adminni tahrirlash</h2>
    <label>Login</label><input id="el" value="${esc(E.login)}" autocomplete="off" required>
    <label>Yangi parol</label><input id="ep" type="password" autocomplete="new-password" placeholder="Bo'sh = o'zgarmaydi">
    <div class="row"><button class="btn">Saqlash</button><button type="button" class="btn alt sm" data-a="gen2">Parol</button><button type="button" class="btn alt sm" data-a="cancel">Bekor</button></div></form>`
  :`<form id="af" class="box" autocomplete="off"><h2>Yangi admin</h2>
    <label>Login</label><input id="nl" autocomplete="off" required>
    <label>Parol</label><input id="np" type="password" autocomplete="new-password" required>
    <div class="row"><button class="btn">Qo'shish</button><button type="button" class="btn alt sm" data-a="gen">Parol</button></div></form>`;
  app.innerHTML=`<div class="wrap page"><div class="sa-top"><h1 style="margin:0">Superadmin panel<span class="role">SUPERADMIN</span></h1><button class="btn sm danger" data-a="out">Chiqish</button></div>
  ${r.weak?er("Superadmin hali standart parolda. Pastdagi bo'limdan o'zgartiring."):''}${panelHTML()}
  <h2 class="sec" style="margin-top:44px">Adminlar</h2>
  <div class="tiles"><div class="tile"><b>${L.length}</b><span>Jami</span></div><div class="tile"><b>${on}</b><span>Faol</span></div><div class="tile"><b>${L.length-on}</b><span>Blok</span></div></div>${o.am||''}
  <div class="sa-grid">${form}
  <div class="box tw"><h2>Ro'yxat</h2><table><tr><th>Admin</th><th>Holat</th><th>Sana</th><th>Amallar</th></tr>
  ${L.map(a=>`<tr><td><span class="av">${esc((a.login[0]||'?').toUpperCase())}</span>${esc(a.login)}</td><td><span class="badge ${a.active?'on':'off'}">${a.active?'Faol':'Blok'}</span></td><td>${esc(a.at||'—')}</td><td><div class="acts"><button class="btn sm alt" data-a="edit" data-l="${esc(a.login)}">Tahrir</button><button class="btn sm alt" data-a="tg" data-l="${esc(a.login)}">${a.active?'Blok':'Yoqish'}</button><button class="btn sm danger" data-a="del" data-l="${esc(a.login)}">O'chirish</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="hint">Admin yo\'q.</td></tr>'}</table></div></div>
  <h2 class="sec" style="margin-top:44px">Superadmin login / parol</h2>
  <form id="cf" class="box" style="max-width:420px" autocomplete="off">${o.cm||''}
    <label>Joriy parol</label><input id="cp" type="password" autocomplete="new-password" required>
    <label>Yangi login</label><input id="cl" autocomplete="off" placeholder="Bo'sh = o'zgarmaydi">
    <label>Yangi parol</label><input id="c1" type="password" autocomplete="new-password">
    <label>Takror</label><input id="c2" type="password" autocomplete="new-password">
    <div class="row"><button class="btn">Saqlash</button></div></form></div>`;
  bindPanel();
  const af=$('#af'),ef=$('#ef');
  if(af)af.onsubmit=e=>{e.preventDefault();const l=$('#nl').value.trim(),p=$('#np').value;
    if(!LOGIN_RE.test(l))return vSuper({am:er(LOGIN_MSG)});
    if(p.length<6)return vSuper({am:er(PASS_MSG)});
    act(()=>ST.adminAdd(SESS,l,p),`«${esc(l)}» qo'shildi`)};
  if(ef)ef.onsubmit=e=>{e.preventDefault();const l=$('#el').value.trim(),p=$('#ep').value;
    if(!LOGIN_RE.test(l))return vSuper({ed:o.ed,am:er(LOGIN_MSG)});
    if(p&&p.length<6)return vSuper({ed:o.ed,am:er(PASS_MSG)});
    act(()=>ST.adminEdit(SESS,o.ed,l,p),'Yangilandi',o.ed)};
  $('#cf').onsubmit=async e=>{e.preventDefault();
    const cp=$('#cp').value,l=$('#cl').value.trim(),n1=$('#c1').value,n2=$('#c2').value,cm=t=>vSuper({cm:er(t)});
    if(l&&!LOGIN_RE.test(l))return cm(LOGIN_MSG);
    if(n1||n2){if(n1.length<6)return cm(PASS_MSG);if(n1!==n2)return cm('Parollar mos emas.')}
    if(!l&&!n1)return cm("Hech narsa o'zgarmadi.");
    try{await ST.superChange(SESS,cp,l,n1)}catch(x){if(x.code==='auth')return expired(x.message);return cm(esc(x.message))}
    logout();vSuper({login:ok("Saqlandi. Yangi login/parol bilan kiring.")})};
  app.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,l=b.dataset.l;
    if(a==='out'){logout();vSuper()}
    else if(a==='gen')$('#np').value=randPass();
    else if(a==='gen2')$('#ep').value=randPass();
    else if(a==='edit')vSuper({ed:l});
    else if(a==='cancel')vSuper();
    else if(a==='tg')act(()=>ST.adminToggle(SESS,l),"Holat o'zgardi");
    else if(a==='del'){if(confirm(`«${l}» o'chirilsinmi?`))act(()=>ST.adminDel(SESS,l),"O'chirildi")}
    else panelAction(a,b)};
}

/* ---------- marshrut ---------- */
function route(keep,quiet){
  RT++;app.onclick=null;
  const h=location.hash.slice(1)||'/',[path,qs]=h.split('?'),p=new URLSearchParams(qs||''),m=path.match(/^\/article\/(\d+)$/);
  if(path==='/')vHome();else if(path==='/articles')vList();else if(path==='/about')vAbout();else if(path==='/search')vSearch(p.get('q')||'');
  else if(m)vArt(m[1],p.get('q')||'',quiet);else if(path==='/admin')vAdmin();else if(path==='/superadmin')vSuper();else vNF();
  const key=m?'/articles':path;document.querySelectorAll('.nav a').forEach(a=>{const on=a.getAttribute('href')==='#'+key;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  if(!keep&&!(m&&p.get('q'))&&path!=='/search'){window.scrollTo(0,0);app.focus({preventScroll:true})}}
addEventListener('hashchange',()=>route());

const root=document.documentElement,th=$('#theme'),setT=t=>{root.dataset.theme=t;th.setAttribute('aria-checked',t==='dark');LS('theme',t)};
setT(LS('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));th.onclick=()=>setT(root.dataset.theme==='dark'?'light':'dark');
$('#yr').textContent=new Date().getFullYear();
addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();location.hash='#/search'}});
const upb=$('#up');addEventListener('scroll',()=>{const h=scrollY<400;if(upb.hidden!==h)upb.hidden=h},{passive:true});upb.onclick=()=>scrollTo({top:0});

route();
(async()=>{await refresh(true);READY=true;if(!adminRoute()||!SESS)route(true,true)})();
setInterval(sync,(C.REFRESH_SEC||30)*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
addEventListener('online',()=>sync());
})();
