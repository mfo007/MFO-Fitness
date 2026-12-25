(async()=>{
const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fields=['Weight (kg)','Waist (cm)','Chest (cm)','Arms (cm)','Thigh (cm)','Shoulders (cm)'];
const date=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const dict=v=>v&&typeof v==='object'&&!Array.isArray(v);
const number=v=>v==null||v===''||(['number','string'].includes(typeof v)&&Number.isFinite(+v)&&+v>=0);
function valid(v){
 if(!dict(v)||!dict(v.sets)||!dict(v.notes))return false;
 for(let [key,x] of Object.entries(v.sets)){
 let [a,b,i,j]=key.split('-').map(Number);
 if(!/^([1-9]|1[012])-[0-3]-\d+-\d+$/.test(key)||!(j<routine[b][2][i]?.[1])||!dict(x)||![x.kg,x.reps,x.rir].every(number)||typeof x.done!=='boolean')return false
 }
 return Object.values(v.notes).every(x=>typeof x==='string')&&(!v.swaps||dict(v.swaps)&&Object.values(v.swaps).every(x=>typeof x==='string'))&&(!v.body||Array.isArray(v.body)&&v.body.every(x=>dict(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&fields.every(k=>number(x[k]))))&&(!v.sessions||dict(v.sessions)&&Object.values(v.sessions).every(x=>dict(x)&&number(x.start)&&number(x.end)))
}
function normalize(v){
 if(!valid(v))throw Error('Invalid log');
 return {sets:v.sets,notes:v.notes,swaps:v.swaps||{},body:v.body||[],sessions:v.sessions||{},w:Number.isInteger(v.w)&&v.w>=1&&v.w<=12?v.w:1,d:Number.isInteger(v.d)&&routine[v.d]?v.d:0,rest:[0,30,60,90,120,180].includes(v.rest)?v.rest:90,until: +v.until||0,light:!!v.light}
}
let data=normalize(await start('aesthetic12-v1')||{sets:{},notes:{}});
const save=()=>saveLocal(data), sid=()=>data.w+'-'+data.d, ex=(w,d,i)=>data.swaps[[w,d,i].join('-')]||routine[d][2][i][0];
const list=(w,d,i)=>Array.from({length:routine[d][2][i][1]},(_,j)=>data.sets[[w,d,i,j].join('-')]||{});
const total=d=>routine[d][2].reduce((n,e)=>n+e[1],0),count=(w,d)=>routine[d][2].reduce((n,e,i)=>n+list(w,d,i).filter(x=>x.done).length,0);
const num=n=>n.toLocaleString('en-MY',{maximumFractionDigits:2});
const opts=(values,fn)=>values.map(n=>'<option value="'+n+'">'+fn(n)+'</option>').join('');
$('week').innerHTML=opts(Array.from({length:12},(_,i)=>i+1),n=>'Week '+n);
$('rest').innerHTML=opts([0,30,60,90,120,180],n=>n?'Rest '+n+'s':'Rest off');
$('rest').onchange=()=>{data.rest=+$('rest').value;data.until=0;save();tick()};
$('week').onchange=()=>go(+$('week').value,data.d);
$('theme').onclick=()=>{data.light=!data.light;document.body.classList.toggle('light',data.light);save()};
function go(w,d){data.w=w;data.d=d;save();render();scrollTo(0,0)}
function next(){
 for(let n=1;n<=48;n++){let p=((data.w-1)*4+data.d+n)%48,w=Math.floor(p/4)+1,d=p%4;if(count(w,d)<total(d))return go(w,d)}
 alert('All 48 sessions complete. Export a backup to keep your results.')
}
$('next').onclick=next;
function clock(seconds){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
function tick(){
 const s=data.sessions[sid()],left=Math.ceil((data.until-Date.now())/1000);
 $('session').textContent=s?.start&&!s.end?'Finish · '+clock(Math.max(0,Math.floor((Date.now()-s.start)/1000))):s?.end?'Resume · '+clock(Math.floor((s.end-s.start)/1000)):'Start workout';
 $('skip').hidden=left<=0;if(left>0)$('skip').textContent=clock(left)+' ×'
}
$('skip').onclick=()=>{data.until=0;save();tick()};
$('session').onclick=()=>{
 const s=data.sessions[sid()]??={};
 if(s.start&&!s.end){s.end=Date.now();data.until=0}
 else{s.start=Date.now()-(s.end?s.end-s.start:0);delete s.end}
 save();tick()
};
function header(){
 let done=count(data.w,data.d),n=total(data.d);
 $('counter').textContent=done+' / '+n+' sets';
 $('bar').value=done/n;
 $('days').innerHTML=routine.map((r,d)=>'<button data-day="'+d+'" class="'+(data.d===d?'active':'')+'">'+r[0].slice(0,3)+(count(data.w,d)===total(d)?' ✓':'')+'</button>').join('')
}
$('days').onclick=e=>{if(e.target.dataset.day!=null)go(data.w,+e.target.dataset.day)};
function render(){
 document.body.classList.toggle('light',data.light);$('week').value=data.w;$('rest').value=data.rest;
 let [day,title,items]=routine[data.d];$('title').textContent=title;$('subtitle').textContent=day+' · '+items.length+' exercises · 60 min target';
 $('notes').value=data.notes[sid()]||'';header();tick();$('cards').replaceChildren();
 items.forEach(([original,n,range],i)=>{
 const key=sid()+'-'+i,name=ex(data.w,data.d,i),card=document.createElement('article');
 let prev=data.w-1;
 while(prev>0&&(ex(prev,data.d,i)!==name||!list(prev,data.d,i).some(x=>x.done)))prev--;
 let last=prev?list(prev,data.d,i):[],[lo,hi]=range.split('–').map(x=>parseInt(x));
 let suggestion=last.every(x=>x.done&&+x.reps>=hi&&x.rir!==''&&+x.rir>=1)?'Consider the smallest weight increase if form was good.':last.some(x=>x.done&&+x.reps<lo)?'Review load and technique before adding weight.':'Keep the load and aim for the top of the rep range.';
 card.innerHTML='<div class="line"><h2>'+esc(name)+'</h2><button class="link">Swap</button></div><small>'+n+' sets × '+range+' reps</small>'+(prev?'<div class="tip">W'+prev+' · '+last.filter(x=>x.done).map(x=>esc(x.kg||0)+' × '+esc(x.reps)).join(' / ')+'<br>'+suggestion+'</div><button class="link copy">Copy previous weights</button>':'')+'<div class="set muted"><span>#</span><span>kg</span><span>Reps</span><span>RIR</span><span>Done</span></div>';
 card.querySelector('button').onclick=()=>{
 if(list(data.w,data.d,i).some(x=>x.done||x.kg||x.reps||x.rir))return alert('Clear the logged sets before changing this exercise.');
 let v=prompt('Exercise for this session. Leave blank to reset to '+original,name);
 if(v===null)return;
 if(v.trim())data.swaps[key]=v.trim().slice(0,80);else delete data.swaps[key];save();render()
 };
 if(prev)card.querySelector('.copy').onclick=()=>{last.forEach((x,j)=>{let k=key+'-'+j;if(x.done&&!data.sets[k]?.kg)data.sets[k]={done:false,...data.sets[k],kg:x.kg||'0'}});save();render()};
 list(data.w,data.d,i).forEach((v,j)=>{
 const row=document.createElement('div');row.className='set'+(v.done?' done':'');
 row.innerHTML='<span>'+(j+1)+'</span>'+['kg','reps','rir','done'].map(k=>'<input aria-label="'+esc(name)+' set '+(j+1)+' '+k+'" '+(k==='done'?'type="checkbox"':'type="number" min="0" step="'+(k==='kg'?'any':'1')+'" inputmode="'+(k==='kg'?'decimal':'numeric')+'" placeholder="'+esc(last[j]?.[k]??'–')+'"')+'>').join('');
 const [kg,reps,rir,done]=row.querySelectorAll('input');kg.value=v.kg??'';reps.value=v.reps??'';rir.value=v.rir??'';done.checked=!!v.done;
 row.oninput=e=>{
 if(![kg,reps,rir].every(el=>el.validity.valid)){e.target.reportValidity();done.checked=false;return}
 if(done.checked&&!(+reps.value>0)){done.checked=false;if(e.target===done){reps.focus();reps.placeholder='Reps!'}}
 data.sets[key+'-'+j]={kg:kg.value,reps:reps.value,rir:rir.value,done:done.checked};
 if(e.target===done){data.until=done.checked?Date.now()+data.rest*1000:0;tick()}
 row.classList.toggle('done',done.checked);save();header()
 };
 card.append(row)
 });$('cards').append(card)
 })
}
$('notes').oninput=()=>{data.notes[sid()]=$('notes').value;save()};
function records(){
 return Object.entries(data.sets).map(([k,x])=>{let [w,d,i,j]=k.split('-').map(Number);return {w,d,i,j,name:ex(w,d,i),...x}}).sort((a,b)=>a.w-b.w||a.d-b.d||a.i-b.i||a.j-b.j)
}
function stats(){
 let sets=records().filter(x=>x.done),best=new Map(),vol=Array(12).fill(0);
 sets.forEach(x=>{let y=best.get(x.name);if(!y||+x.kg>+y.kg||+x.kg===+y.kg&&+x.reps>+y.reps)best.set(x.name,x);vol[x.w-1]+=(+x.kg||0)*(+x.reps||0)});
 let n=routine.reduce((s,r,i)=>s+total(i),0)*12;
 $('stats').innerHTML='<article><h2>'+sets.length+' / '+n+' sets</h2><progress max="'+n+'" value="'+sets.length+'"></progress><p>Weekly volume · logged kg × reps</p><div class="weeks">'+vol.map((v,i)=>'<div><i style="height:'+Math.max(2,75*v/Math.max(...vol,1))+'px"></i>'+(i+1)+'</div>').join('')+'</div><p>Week '+data.w+' · '+num(vol[data.w-1])+' kg · per hand for dumbbells</p></article><article><h2>Personal records</h2><small>Highest logged load, then most reps</small>'+([...best.values()].map(x=>'<div class="pr">'+esc(x.name)+'<div class="tip">'+esc(x.kg||0)+' kg × '+esc(x.reps)+' · Week '+x.w+'</div></div>').join('')||'<p>Complete your first set to see your records.</p>')+'</article>'
}
$('measure').innerHTML='<label>Date<input name="date" type="date" value="'+date()+'" required></label>'+fields.map(x=>'<label>'+x+'<input type="number" min="0.1" step="0.1" inputmode="decimal" name="'+x+'"></label>').join('')+'<button class="primary">Save measurements</button>';
function historyList(){
 $('history').innerHTML=data.body.map((x,i)=>'<article><div class="line"><b>'+esc(x.date)+'</b><button class="link" data-delete="'+i+'">Delete</button></div>'+fields.filter(k=>x[k]).map(k=>'<p>'+k+' · '+esc(x[k])+'</p>').join('')+'</article>').join('')
}
$('measure').onsubmit=e=>{e.preventDefault();let m=Object.fromEntries(new FormData(e.target));if(!fields.some(k=>m[k]))return alert('Enter a measurement.');data.body.unshift(m);data.body.sort((a,b)=>b.date.localeCompare(a.date));save();historyList();e.target.reset()};
$('history').onclick=e=>{if(e.target.dataset.delete!=null&&confirm('Delete measurement?')){data.body.splice(+e.target.dataset.delete,1);save();historyList()}};
function download(name,content,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download='MFO-'+date()+name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('backup').onclick=()=>download('.json',JSON.stringify(data),'application/json');
$('csv').onclick=()=>download('.csv','Week,Day,Exercise,Set,Weight kg,Reps,RIR,Completed\n'+records().map(x=>[x.w,routine[x.d][0],'"'+x.name.replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"',x.j+1,x.kg,x.reps,x.rir,x.done].join(',')).join('\n'),'text/csv');
async function restore(v){
 let result=normalize(v);
 if(!v.w){for(let x=1;x<=48;x++){let w=Math.ceil(x/4),d=(x-1)%4;if(Object.keys(v.sets).some(k=>k.startsWith(w+'-'+d+'-'))){result.w=w;result.d=d}}}
 if(confirm('Replace this log with '+Object.values(v.sets).filter(x=>x.done).length+' completed sets, '+Object.keys(v.notes).length+' notes and '+result.body.length+' measurements?')&&await saveLocal(result,true)){data=result;render();page('train')}
}
$('restore').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{await restore(JSON.parse(await e.target.files[0].text()))}catch{alert('Invalid MFO backup. Check the JSON file.')}finally{e.target.value=''}};
$('undo').onclick=async()=>{let old=await read('previous');if(old)await restore(old.data);else alert('No previous import.')};
function page(p){
 document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==p);
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));if(p==='progress')stats();if(p==='body')historyList();scrollTo(0,0)
}
document.querySelector('nav').onclick=e=>{if(e.target.dataset.page)page(e.target.dataset.page)};
render();page('train');save();setInterval(tick,500)
})().catch(e=>{console.error(e);bootFail()})
