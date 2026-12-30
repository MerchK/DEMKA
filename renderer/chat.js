// Мессенджер: переписка с друзьями и передача видео напрямую (WebRTC).
let FR=[],FRAV={},CUR=null,MSGS=[],CLIPS=null;
const DL=new Map();      // id клипа -> состояние загрузки {pct, text, error}
const PEERS=new Map();   // rid -> соединение
const RTC={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}]};
const CHUNK=64*1024;
const frBadge=n=>{const b=$('#frbadge');b.hidden=!n;b.textContent=n||''};
const frAvatar=f=>FRAV[f.id]||svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#2a2325"/><text x="5" y="6.8" font-size="5" text-anchor="middle" fill="#6b6063" font-family="sans-serif">${ini(f.name)}</text></svg>`);
const mb=n=>Math.max(1,Math.round(n/1048576))+' МБ';
const chatErr=t=>{$('#frstate').textContent=t||''};

function frRender(){
 const q=$('#frsearch').value.toLowerCase();
 $('#frlist').innerHTML=FR.filter(f=>f.name.toLowerCase().includes(q)).map(f=>`<button class="fri ${CUR===f.id?'sel':''}" data-id="${f.id}"><img src="${frAvatar(f)}" alt=""><span>${esc(f.name)}</span>${f.unread?`<em>${f.unread}</em>`:''}<i class="dot ${f.online?'on':''}"></i></button>`).join('')||'<p class="hint">Друзей пока нет в списке.</p>';
}
async function frLoadFriends(){
 FR=await api.frList();frRender();chatHead();
 const need=FR.filter(f=>!FRAV[f.id]).slice(0,40).map(f=>f.id);
 if(need.length){try{const r=await api.avatars(need);Object.assign(FRAV,r.map);frRender()}catch{}}
}
function chatHead(){
 const f=FR.find(x=>x.id===CUR);
 $('#chhead').textContent=f?f.name+(f.online?' · в сети':' · не в сети'):'Выберите друга слева';
 $('#chbar').hidden=!CUR;
}
// ===== Очередь загрузок =====
const JOBS=new Map();   // друг:клип -> {friend, clip, tries, next, manual}
let RUN=null;
const autoOn=()=>$('#frauto').checked, quality=()=>$('#frq').value;
function addJob(friend,clip,manual){
 const k=friend+':'+clip.id;let j=JOBS.get(k);
 if(!j)JOBS.set(k,j={key:k,friend,clip,tries:0,next:0});
 if(manual){j.manual=true;j.tries=0;j.next=0}
 return j;
}
async function findPending(){
 if(!autoOn())return;
 const r=await api.frPending();(r.list||[]).forEach(x=>addJob(x.friend,x.clip));
}
function pump(){
 if(RUN)return;
 const j=[...JOBS.values()].filter(x=>(x.manual||autoOn())&&x.tries<12&&x.next<=Date.now()).sort((a,b)=>(b.manual?1:0)-(a.manual?1:0))[0];
 if(!j)return;
 RUN=j;fetchClip(j.friend,j.clip);
}
function jobFailed(id){
 const j=RUN;if(!j||j.clip.id!==id)return;
 RUN=null;j.tries++;j.manual=false;j.next=Date.now()+Math.min(j.tries,5)*60000; // друг не в сети: пробуем снова позже
}
function jobDone(){if(RUN)JOBS.delete(RUN.key);RUN=null;setTimeout(pump,200)}
function clipCard(m){
 const c=m.clip,d=DL.get(c.id);
 const title=`<b>${esc(c.map?c.map+' · ':'')}${esc(c.title)}</b><small>${mb(c.size)}</small>`;
 if(c.url)return `${title}<video controls preload="metadata" src="${esc(c.url)}"></video><button class="ghost sm" data-a="show" data-id="${esc(c.id)}" data-mine="${m.mine?1:0}">Показать в папке</button>`;
 if(m.mine)return `${title}<small>Файл удалён с компьютера.</small>`;
 const j=JOBS.get(CUR+':'+c.id);
 if(d&&!d.error)return `${title}<div class="bar"><i style="width:${d.pct||0}%"></i></div><small>${esc(d.text)}</small>`;
 const err=d&&d.error?`<small class="bad">${esc(d.error)}</small>`:'';
 if(j&&autoOn()&&j.tries<12)return `${title}${err}<small>${j.tries?'Попробую ещё раз автоматически.':'В очереди на загрузку…'}</small><button class="ghost sm" data-a="get" data-id="${esc(c.id)}">Загрузить сейчас</button>`;
 return `${title}${err}<button class="btn sm" data-a="get" data-id="${esc(c.id)}">${d?'Повторить':'Загрузить и смотреть'}</button>`;
}
function msgFoot(m){
 const time=new Date(m.time).toLocaleString(LOC(),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const like=m.clip?(m.mine?(m.like?'<span class="liked">♥ Понравилось</span>':''):`<button class="like ${m.like?'on':''}" data-a="like" data-id="${esc(m.clip.id)}" title="Нравится">${m.like?'♥':'♡'}</button>`):'';
 return `<div class="foot">${like}<time>${time}${m.mine&&m.status?` · <i class="st-${m.status==='Отправлено'?'sent':'ok'}">${m.status==='Отправлено'?'✓':'✓✓'} ${m.status}</i>`:''}</time></div>`;
}
// Сообщаем другу, что переписка прочитана, только когда она действительно на экране
function markSeen(){
 if(curStep===5&&CUR&&!document.hidden&&document.hasFocus()&&MSGS.some(m=>!m.mine))api.frSeen(CUR,Math.max(...MSGS.map(m=>m.time)));
}
addEventListener('focus',markSeen);
// Пузыри не пересоздаются без изменений, чтобы не сбрасывать проигрывающееся видео
function chRender(toEnd){
 const box=$('#chlog'),atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<60;
 const old=new Map([...box.children].map(e=>[e.dataset.k,e]));
 const nodes=MSGS.map(m=>{
  const k=m.time+':'+m.ord+':'+(m.mine?1:0),h=(m.clip?clipCard(m):`<span>${esc(m.text)}</span>`)+msgFoot(m);
  let e=old.get(k);
  if(!e){e=document.createElement('div');e.dataset.k=k;e.className='bubble '+(m.mine?'mine':'')}
  if(e._h!==h){e.innerHTML=h;e._h=h}
  return e});
 if(!nodes.length){box.innerHTML=CUR?'<p class="hint">Сообщений пока нет. Напишите или отправьте момент.</p>':'';return}
 [...box.children].forEach(e=>{if(!nodes.includes(e))e.remove()});
 nodes.forEach((n,i)=>{if(box.children[i]!==n)box.insertBefore(n,box.children[i]||null)});
 if(toEnd||atEnd)box.scrollTop=box.scrollHeight;
}
async function chLoad(toEnd){
 if(!CUR)return;const id=CUR;
 if(!MSGS.length){const c=await api.frCached(id);if(CUR!==id)return;if(c.length&&!MSGS.length){MSGS=c;chRender(true)}}
 const r=await api.frHistory(id);
 if(CUR!==id)return;
 if(r.error){
  chatErr(r.error);
  if(!MSGS.length)$('#chlog').innerHTML=`<p class="hint">${esc(r.error)}</p><button class="ghost sm" data-a="retry">Повторить</button>`;
  return;
 }
 chatErr('');MSGS=r.list;
 if(autoOn())findPending().then(()=>chRender());
 chRender(toEnd);
 markSeen();
 await api.frRead(id);const f=FR.find(x=>x.id===id);if(f)f.unread=0;frRender();
}
function chOpen(id){CUR=id;MSGS=[];$('#chlog').innerHTML='<p class="hint">Загружаю переписку…</p>';$('#chclips').hidden=true;frRender();chatHead();chLoad(true)}
async function chSendText(){
 const i=$('#chtext'),t=i.value.trim();if(!t||!CUR)return;i.value='';
 const r=await api.frText(CUR,t);if(r.error){chatErr(r.error);i.value=t;return}
 setTimeout(()=>chLoad(true),300);
}
async function chPick(){
 const p=$('#chclips');if(!p.hidden){p.hidden=true;return}
 CLIPS=await api.frClips();p.hidden=false;
 p.innerHTML=CLIPS.length?CLIPS.map((c,i)=>`<div class="clip"><div class="nm" title="${esc(c.name)}">${esc(c.map?c.map+' · ':'')}${esc(c.t)}<small>${mb(c.size)}</small></div><button class="ghost sm" data-a="file" data-i="${i}" title="Показать файл, чтобы отправить другим способом">Файл</button><button class="btn sm" data-i="${i}">Отправить</button></div>`).join(''):'<p class="hint">Пока нет записанных клипов.</p>';
}

// ===== Прямая передача =====
const iceDone=pc=>new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(res,4000);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}})});
function drop(rid){const p=PEERS.get(rid);if(!p)return;PEERS.delete(rid);clearTimeout(p.timer);try{p.pc.close()}catch{}}
function dlSet(id,v){DL.set(id,v);if(v.error)jobFailed(id);if(CUR)chRender()}
function dlFail(rid,why){const p=PEERS.get(rid);if(!p||!p.clip)return;drop(rid);api.p2pClose(rid,false);dlSet(p.clip.id,{error:why})}
const NAT_FAIL='Прямое соединение не установилось: роутер или провайдер одного из вас его не пропускает.';

// Получатель: создаёт соединение и просит файл
async function fetchClip(friend,clip){
 dlSet(clip.id,{text:'Связываюсь с программой друга… (она должна быть запущена)'});
 try{
  const want=quality();
  if(want!=='orig'){
   dlSet(clip.id,{text:'Друг сжимает клип под ваше качество…'});
   const pr=await api.p2pPrepare(friend,clip.id,want);
   if(pr.error)return dlSet(clip.id,{error:pr.error});
  }
  const pc=new RTCPeerConnection(RTC),ch=pc.createDataChannel('clip',{ordered:true});ch.binaryType='arraybuffer';
  await pc.setLocalDescription(await pc.createOffer());await iceDone(pc);
  const q=await api.p2pRequest(friend,clip.id,pc.localDescription.sdp,want);
  if(q.error){pc.close();return dlSet(clip.id,{error:q.error})}
  const rid=q.rid,p={pc,clip,friend,got:0,chain:Promise.resolve()};PEERS.set(rid,p);
  const arm=(ms,why)=>{clearTimeout(p.timer);p.timer=setTimeout(()=>dlFail(rid,why),ms)};
  arm(60000,'Друг не ответил. Его Demo Clipper должен быть открыт.');p.arm=arm;
  let shown=0;
  ch.onmessage=e=>{
   arm(30000,'Передача прервалась.');
   p.chain=p.chain.then(async()=>{
    if(!PEERS.has(rid))return;
    const r=await api.p2pWrite(rid,e.data);
    if(r.error)return dlFail(rid,r.error);
    p.got=r.got;
    if(Date.now()-shown>300){shown=Date.now();const pct=Math.floor(p.got/p.size*100);dlSet(clip.id,{pct,text:`Загружаю ${pct}%`})}
    if(p.got===p.size){
     const d=await api.p2pClose(rid,true);
     try{ch.send('ok')}catch{}
     clearTimeout(p.timer);PEERS.delete(rid);setTimeout(()=>pc.close(),1500);
     DL.delete(clip.id);const m=MSGS.find(x=>x.clip&&!x.mine&&x.clip.id===clip.id);if(m)m.clip.url=d.url;jobDone();chRender();
    }
   });
  };
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')dlFail(rid,NAT_FAIL)};
 }catch(e){dlSet(clip.id,{error:'Не удалось начать загрузку: '+e.message})}
}
// Отправитель: отвечает на запрос друга и отдаёт файл по кускам
async function serveClip({friend,rid,sdp,id}){
 try{
  const info=await api.p2pInfo(rid);if(!info)return;
  const pc=new RTCPeerConnection(RTC),p={pc};PEERS.set(rid,p);
  p.timer=setTimeout(()=>drop(rid),120000);
  pc.ondatachannel=e=>{
   const ch=e.channel;ch.binaryType='arraybuffer';ch.bufferedAmountLowThreshold=1<<20;
   ch.onmessage=m=>{if(m.data==='ok')drop(rid)};
   const pump=async()=>{
    for(let off=0;off<info.size;){
     if(!PEERS.has(rid)||ch.readyState!=='open')return;
     if(ch.bufferedAmount>4<<20)await new Promise(res=>{const t=setTimeout(res,1000);ch.onbufferedamountlow=()=>{clearTimeout(t);res()}});
     if(ch.bufferedAmount>4<<20)continue;
     const part=await api.p2pRead(rid,off,1<<20);
     if(!part||!part.byteLength)return;
     for(let i=0;i<part.byteLength;i+=CHUNK)ch.send(part.slice(i,i+CHUNK));
     off+=part.byteLength;
     clearTimeout(p.timer);p.timer=setTimeout(()=>drop(rid),120000);
    }
   };
   const go=()=>pump().catch(()=>drop(rid));
   if(ch.readyState==='open')go();else ch.onopen=go;
  };
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')drop(rid)};
  await pc.setRemoteDescription({type:'offer',sdp});
  await pc.setLocalDescription(await pc.createAnswer());await iceDone(pc);
  await api.p2pAnswer(friend,rid,pc.localDescription.sdp,id);
 }catch(e){console.error('serve',e);drop(rid)}
}

const FRSTATE={off:'Войдите в Steam, чтобы видеть друзей.',connecting:'Подключаюсь к Steam…',on:'',error:'Ошибка Steam: '};
function frSt(s){
 chatErr(s.state==='error'?FRSTATE.error+s.error:(s.state==='off'&&s.error)||FRSTATE[s.state]||'');
 $('#frconn').textContent=s.state==='on'?'● связь есть'+(s.way&&s.way!=='обычное'?' ('+s.way+')':''):'○ нет связи';
 if('unread' in s)frBadge(s.unread)
}
async function frOpen(){
 if(curStep===5){step(prevStep);return}
 prevStep=curStep;step(5);
 frSt(await api.frStart());await frLoadFriends();if(CUR)chLoad(true);
}
$('#frbtn').onclick=frOpen;
// Настройки приёма
try{const o=JSON.parse(localStorage.getItem('dc-receive'))||{};if(o.q)$('#frq').value=o.q;if(o.auto===false)$('#frauto').checked=false}catch{}
const saveRecv=()=>{try{localStorage.setItem('dc-receive',JSON.stringify({q:quality(),auto:autoOn()}))}catch{}};
$('#frq').onchange=saveRecv;
$('#frauto').onchange=()=>{saveRecv();findPending().then(()=>chRender())};
setInterval(pump,2000);setInterval(findPending,60000);
$('#frre').onclick=()=>{chatErr('Переподключаюсь другим способом…');api.frReconnect()};
$('#frlogbtn').onclick=()=>api.frLog();
api.appVersion().then(v=>{$('#brand').title='Версия '+v;$('#ver').textContent='v'+v.split(' ')[0]});
setInterval(()=>{if(curStep===5&&CUR&&!document.hidden)chLoad()},20000);$('#frback').onclick=()=>step(prevStep);
$('#frsearch').oninput=frRender;
$('#frlist').onclick=e=>{const b=e.target.closest('.fri');if(b)chOpen(b.dataset.id)};
$('#chsend').onclick=chSendText;
$('#chtext').onkeydown=e=>{if(e.key==='Enter')chSendText()};
$('#chattach').onclick=chPick;
$('#chclips').onclick=async e=>{
 const b=e.target.closest('button');if(!b||!CUR)return;const c=CLIPS[b.dataset.i];
 if(b.dataset.a==='file'){api.frShowClip(c.file);return}
 b.disabled=true;b.textContent='Отправляю…';
 const r=await api.frSendClip(CUR,c.file);
 if(r.error){chatErr(r.error);b.disabled=false;b.textContent='Отправить';return}
 $('#chclips').hidden=true;setTimeout(()=>chLoad(true),300);
};
$('#chlog').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.a==='like'){const m=MSGS.find(x=>x.clip&&!x.mine&&x.clip.id===b.dataset.id);if(m){m.like=!m.like;api.frLike(CUR,m.clip.id,m.like);chRender()}return}
 if(b.dataset.a==='retry'){chLoad(true);return}
 if(b.dataset.a==='show')api.frShow(CUR,b.dataset.id,b.dataset.mine==='1');
 if(b.dataset.a==='get'){const m=MSGS.find(x=>x.clip&&!x.mine&&x.clip.id===b.dataset.id);if(m){addJob(CUR,m.clip,true);DL.delete(m.clip.id);pump();chRender()}}
};
api.onFr((c,p)=>{
 if(c==='friends-state'&&p.state==='on')setTimeout(findPending,4000);
 if(c==='friends-state'){frSt(p);if(p.state==='on'&&curStep===5)frLoadFriends().then(()=>chLoad())}
 if(c==='friends-changed'&&curStep===5)frLoadFriends();
 if(c==='friends-unread')frBadge(p.unread);
 if(c==='friends-status'&&curStep===5&&CUR===p.friend){const id=CUR;api.frCached(id).then(l=>{if(CUR===id&&l.length){MSGS=l;chRender()}})}
 if(c==='friends-message'){
  findPending();
  if(curStep===5&&CUR===p.friend)chLoad();else{frBadge(p.unread);if(curStep===5)frLoadFriends()}
 }
 if(c==='p2p-serve')serveClip(p);
 if(c==='p2p-answer')onAnswer(p);
});
// «Просмотрено»: друг увидит, когда вы запустите его клип
$('#chlog').addEventListener('play',e=>{
 const el=e.target.closest('.bubble');if(!el||el.classList.contains('mine'))return;
 const b=el.querySelector('[data-a="show"]');if(b)api.frViewed(CUR,b.dataset.id);
},true);
async function onAnswer(p){
  const x=PEERS.get(p.rid);if(!x)return;
  if(!p.sdp)return dlFail(p.rid,p.why||'Друг отклонил запрос.');
  x.size=p.size;const open=await api.p2pOpen(p.rid,x.friend,x.clip.id,p.size);
  if(open.error)return dlFail(p.rid,open.error);
  x.arm(30000,NAT_FAIL);dlSet(x.clip.id,{text:'Устанавливаю прямое соединение…'});
  x.pc.setRemoteDescription({type:'answer',sdp:p.sdp}).catch(()=>dlFail(p.rid,NAT_FAIL));
}

// ===== Работа в трее: невидимое окно только передаёт клипы и закрывается =====
let BG=new URLSearchParams(location.search).has('bg');
if(BG){
 api.frStart().then(async s=>{frSt(s);api.bgReady();await findPending();chRender()});
 setInterval(()=>{if(BG)api.bgIdle(!RUN&&!PEERS.size&&![...JOBS.values()].some(j=>(j.manual||autoOn())&&j.tries<12&&j.next<=Date.now()+30000))},5000);
}
