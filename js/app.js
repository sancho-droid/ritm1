import * as TimeEngine from './time-engine.js?v=20261128-3';
import { parseQuickTask as parseQuickTaskText } from './quick-add-parser.js?v=20261128-3';
import { createSerializedStateWriter } from './state-write-queue.js?v=20261128-3';
const $=s=>document.querySelector(s), pad=n=>String(n).padStart(2,'0'), key=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
let today=new Date();let selected=new Date(today.getFullYear(),today.getMonth(),today.getDate());let editing=null;let movingTask=null;let deletingTask=null;let tab='day';let theme='light';try{theme=localStorage.getItem('ritm_theme')||'light'}catch(error){console.warn('Не удалось прочитать настройку темы:',error)}
const seed={tasks:[],family:[],lists:[]};
let db={tasks:[],family:[],lists:[],shelf:[],categories:['Личное','Работа','Здоровье','Развитие','Дом','Семья','Отдых','Другое'],occurrences:{},diary:[],habits:[],childTasks:[],childMoney:[],childGoal:null};let editingOccurrenceDate=null;
const DB_NAME='ritm-local',DB_VERSION=1,STORE='app';
function openLocalDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onblocked=()=>reject(new Error('Открытие базы заблокировано другой вкладкой. Закройте другие вкладки Ритма и повторите попытку.'));req.onerror=()=>reject(req.error||new Error('Неизвестная ошибка IndexedDB при открытии базы.'));req.onsuccess=()=>{const idb=req.result;if(!idb.objectStoreNames.contains(STORE)){idb.close();reject(new Error('В локальной базе отсутствует хранилище app. Данные не удалены.'));return}idb.onversionchange=()=>idb.close();resolve(idb)}})}
async function readLocalState(){const idb=await openLocalDB();return new Promise((resolve,reject)=>{let settled=false;const finish=(fn,value)=>{if(settled)return;settled=true;idb.close();fn(value)};let tx;try{tx=idb.transaction(STORE,'readonly');const req=tx.objectStore(STORE).get('state');req.onsuccess=()=>finish(resolve,req.result||null);req.onerror=()=>finish(reject,req.error||tx.error||new Error('Ошибка чтения локальной базы.'));tx.onabort=()=>finish(reject,tx.error||new Error('Транзакция чтения локальной базы прервана.'));tx.onerror=()=>finish(reject,tx.error||new Error('Ошибка транзакции чтения локальной базы.'))}catch(error){finish(reject,error)}})}
async function writeLocalState(value){const idb=await openLocalDB();return new Promise((resolve,reject)=>{let settled=false;const finish=(fn,result)=>{if(settled)return;settled=true;idb.close();fn(result)};try{const tx=idb.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,'state');tx.oncomplete=()=>finish(resolve);tx.onerror=()=>finish(reject,tx.error||new Error('Ошибка записи локальной базы.'));tx.onabort=()=>finish(reject,tx.error||new Error('Запись локальной базы прервана.'))}catch(error){finish(reject,error)}})}
const writeStateSnapshot=createSerializedStateWriter(writeLocalState);
function validState(v){return !!v&&Array.isArray(v.tasks)&&Array.isArray(v.family)&&Array.isArray(v.lists)}
function normalizeState(v){const tasks=v.tasks||[];TimeEngine.assignDayBoundaryRoles(tasks);tasks.forEach(t=>{if(!t.scheduleMode)t.scheduleMode='fixed'});const categories=Array.isArray(v.categories)?[...v.categories]:['Личное','Работа','Здоровье','Развитие','Дом','Семья','Отдых','Другое'];(v.tasks||[]).forEach(t=>{if(t.category&&!categories.includes(t.category))categories.push(t.category)});const palette=['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'];const categoryColors={...(v.categoryColors||{})};categories.forEach((name,i)=>{if(!categoryColors[name])categoryColors[name]=palette[i%palette.length]});return {...v,dayBoundaryMigrationVersion:1,categories,categoryColors,occurrences:v.occurrences||{},shelf:Array.isArray(v.shelf)?v.shelf:[],diary:Array.isArray(v.diary)?v.diary:[],habits:Array.isArray(v.habits)?v.habits:[],childTasks:Array.isArray(v.childTasks)?v.childTasks:[],childMoney:Array.isArray(v.childMoney)?v.childMoney:[],childGoal:v.childGoal||null}}
async function bootStorage(){let stored;try{stored=await readLocalState()}catch(error){console.error('Не удалось прочитать локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});alert('Не удалось прочитать локальную базу. Данные не удалены. Не очищайте данные сайта. Закройте другие вкладки Ритма и повторите попытку.');render();return}try{if(validState(stored)){db=normalizeState(stored);/* Нормализация выполняется в памяти. Не переписываем пользовательскую базу при каждом запуске. */}else{if(stored!==null&&stored!==undefined)throw new Error('В IndexedDB найдена сохранённая запись, но её структура не прошла проверку. Запись оставлена без изменений для защиты данных.');let legacy=null;try{legacy=JSON.parse(localStorage.getItem('ritm_v2_demo')||'null')}catch{};if(validState(legacy)){db=normalizeState(legacy)}else{let oldTasks=[];try{oldTasks=JSON.parse(localStorage.getItem('ritm_tasks_v1')||'[]')}catch{};db=normalizeState({...seed,tasks:Array.isArray(oldTasks)?oldTasks.map(t=>({...t,shared:false})):[],occurrences:{}})}await writeLocalState(db)}render()}catch(error){const detail=[error?.name,error?.message,error?.code!==undefined?'code='+error.code:null].filter(Boolean).join(' | ');console.error('Не удалось подготовить локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});alert('Не удалось подготовить локальную базу. Существующие данные не изменены. Причина: '+(detail||'неизвестная ошибка')+'. Не очищайте данные сайта.');render()}}
function persist(){TimeEngine.assignDayBoundaryRoles(db.tasks||[]);render();if($('#moveModal')?.classList.contains('show')&&moveSelectedDate)renderMoveDay();writeStateSnapshot(db).catch(error=>{console.error('Не удалось сохранить снимок состояния Ритма:',error);alert('Не удалось сохранить изменения в локальную базу. Проверьте свободное место и обновите страницу.')})}
function setTheme(t){theme=t;document.documentElement.dataset.theme=t;try{localStorage.setItem('ritm_theme',t)}catch(error){console.warn('Не удалось сохранить настройку темы:',error)}$('#themeBtn').textContent=t==='dark'?'☀':'☾';document.querySelector('meta[name="theme-color"]').content=t==='dark'?'#151823':'#f4f5f9'}
function labelDate(d){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function setTab(t){tab=t;const views=['day','family','lists','diary','habits','child'];views.forEach(v=>{const el=$('#'+v+'View');if(el)el.classList.toggle('hidden',v!==t)});document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));document.querySelectorAll('#mobileDock button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));$('#addBtn').classList.add('hidden');$('#quickFab').style.display='grid';render()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
function occurrenceKey(taskId,date){return taskId+'@'+date}
function dateObj(s){if(s instanceof Date&&Number.isFinite(s.getTime()))return new Date(s.getFullYear(),s.getMonth(),s.getDate());if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)){console.warn('Ритм: некорректная дата, безопасно использована текущая дата',s);return new Date(today.getFullYear(),today.getMonth(),today.getDate())}const [y,m,d]=s.split('-').map(Number);const parsed=new Date(y,m-1,d);if(parsed.getFullYear()!==y||parsed.getMonth()!==m-1||parsed.getDate()!==d){console.warn('Ритм: некорректное значение даты, безопасно использована текущая дата',s);return new Date(today.getFullYear(),today.getMonth(),today.getDate())}return parsed}
function addDays(d,n){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x}
function occursOn(t,date){if(date<t.date)return false;const r=t.repeat;if(!r||r.type==='none')return date===t.date;if(r.end&&date>r.end)return false;const start=dateObj(t.date),cur=dateObj(date),days=Math.round((cur-start)/86400000);if(days<0)return false;const dow=cur.getDay();if(r.type==='daily')return true;if(r.type==='weekly')return (r.weekdays||[]).includes(dow);if(r.type==='monthly'){const last=new Date(cur.getFullYear(),cur.getMonth()+1,0).getDate();return cur.getDate()===Math.min(start.getDate(),last)}if(r.type==='yearly'){const last=new Date(cur.getFullYear(),start.getMonth()+1,0).getDate();return cur.getMonth()===start.getMonth()&&cur.getDate()===Math.min(start.getDate(),last)}if(r.type==='interval')return days%(r.every||2)===0;return date===t.date}
function tasksForDate(date){const k=key(date),out=[];db.tasks.forEach(t=>{const r=db.occurrences[occurrenceKey(t.id,k)];if(r?.skipped)return;if(occursOn(t,k)||r?.movedFrom||r?.preserved){if(r?.movedTo&&r.movedTo!==k)return;out.push({...t,...(r?.name?{name:r.name}:{}),...(r?.category?{category:r.category}:{}),...(r?.note?{note:r.note}:{}),...(r?.icon?{icon:r.icon}:{}),id:t.id+'@'+k,seriesId:t.id,occurrenceDate:k,displayDate:k,done:r?.done??(!t.repeat||t.repeat.type==='none'?!!t.done:false),doneAt:r?.doneAt??t.doneAt,actualTime:r?.actualTime??t.actualTime,completionKind:r?.completionKind??t.completionKind,freeOrder:r?.freeOrder??t.freeOrder,plannedTime:r?.plannedTime??t.plannedTime,plannedEndTime:r?.plannedEndTime??t.plannedEndTime,plannedDuration:r?.plannedDuration??t.plannedDuration,time:r?.time??t.time,endTime:r?.endTime??t.endTime,duration:r?.duration??t.duration,scheduleMode:r?.scheduleMode??t.scheduleMode??'fixed'})}});Object.entries(db.occurrences||{}).forEach(([id,r])=>{if(r.movedTo===k){const split=id.lastIndexOf('@'),tid=id.slice(0,split),sourceDate=id.slice(split+1),t=db.tasks.find(x=>x.id===tid);if(t&&!out.some(x=>x.seriesId===tid&&x.occurrenceDate===sourceDate)){out.push({...t,id:tid+'@'+sourceDate,seriesId:tid,occurrenceDate:sourceDate,displayDate:k,done:!!r.done,doneAt:r.doneAt??t.doneAt,actualTime:r.actualTime??t.actualTime,completionKind:r.completionKind??t.completionKind,freeOrder:r.freeOrder??t.freeOrder,plannedTime:r.plannedTime??t.plannedTime,plannedEndTime:r.plannedEndTime??t.plannedEndTime,plannedDuration:r.plannedDuration??t.plannedDuration,time:r.time??t.time,endTime:r.endTime??t.endTime,duration:r.duration??t.duration,...(r.name?{name:r.name}:{}),...(r.category?{category:r.category}:{}),...(r.icon?{icon:r.icon}:{}),...(r.note?{note:r.note}:{})})}}});return out}
function formatDuration(total){const n=Math.max(0,Number(total)||0);return pad(Math.floor(n/60))+':'+pad(n%60)}
function renderTaskIcon(el,value){const paths={'🏋️':'<path d="M6 9v6M3.5 10v4M9 7v10M15 7v10M18 9v6M20.5 10v4M9 12h6"/>','💼':'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>','📚':'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5zM4 5.5v12M8 7h8M8 11h8"/>','🏠':'<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/>','👨‍👧':'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M14 17a5 5 0 0 1 7 4"/>','🚗':'<path d="m5 11 1.5-5h11L19 11l2 2v5h-2v2h-2v-2H7v2H5v-2H3v-5zM5 11h14M7 15h.01M17 15h.01"/>','🩺':'<path d="M7 3v5a5 5 0 0 0 10 0V3M5 3h4M15 3h4M12 13v3a4 4 0 0 0 8 0v-1"/><circle cx="20" cy="13" r="1"/>','🛒':'<path d="M3 4h2l2.2 11.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 1.9-1.4L22 8H6M10 21h.01M18 21h.01"/>','🎯':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'};if(!value){el.replaceChildren();return}const path=paths[value]||'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12h8"/>';el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'}
function categoryColor(name){const palette=['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'];db.categoryColors=db.categoryColors||{};if(!db.categoryColors[name])db.categoryColors[name]=palette[Math.max(0,db.categories.indexOf(name))%palette.length];return db.categoryColors[name]}
function openTaskActionMenu(t,container){container.querySelector('.task-action-menu')?.remove();const menu=document.createElement('div');menu.className='task-action-menu';[['Редактировать',()=>openTask(t.seriesId||t.id,t.occurrenceDate||null)],['Перенести',()=>openMove(t)],['Удалить',()=>askDelete(t)]].forEach(([label,fn])=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>{menu.remove();fn()};menu.append(button)});container.append(menu);const close=e=>{if(!menu.contains(e.target)&&!container.contains(e.target)){menu.remove();document.removeEventListener('pointerdown',close)}};setTimeout(()=>document.addEventListener('pointerdown',close),0)}
function applyTaskCompletion(target,done){
  if(!target||!!target.done===done)return;
  const now=new Date();
  target.done=done;
  target.doneAt=done?now.toISOString():null;
  if(done){
    const scheduled=TimeEngine.parseClock(target.time);
    const taskDate=target.occurrenceDate||target.displayDate||target.date;
    const scheduledDate=taskDate?dateObj(taskDate):null;
    const scheduledAt=scheduled!==null&&scheduledDate?new Date(scheduledDate.getFullYear(),scheduledDate.getMonth(),scheduledDate.getDate(),Math.floor(scheduled/60),scheduled%60).getTime():NaN;
    const completedEarly=Number.isFinite(scheduledAt)&&now.getTime()<scheduledAt;
    target.actualTime=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    target.completionKind=completedEarly?'early':'on-time-or-late';
  }else{
    target.doneAt=null;
    delete target.actualTime;
    delete target.completionKind;
    if(target.plannedTime!==undefined){
      target.time=target.plannedTime;
      target.endTime=target.plannedEndTime||'';
      target.duration=Number(target.plannedDuration)||0;
      delete target.plannedTime;
      delete target.plannedEndTime;
      delete target.plannedDuration;
    }
  }
}
function taskCard(t){let d=document.createElement('div');d.className='task'+(!t.time?' unscheduled':'');d.draggable=false;d.dataset.taskId=t.seriesId||t.id;d.dataset.occurrenceDate=t.occurrenceDate||'';d._task=t;d.innerHTML=`<div class="taskbody"><div class="taskhead"><button class="check" type="button" aria-label="Выполнено"></button><span class="task-icon"></span><span class="tasktitle"></span><span class="tag"><i class="category-dot"></i><span class="category-name"></span></span></div><div class="taskmeta"></div></div><div class="tasktools"><button class="edit-action" type="button" title="Действия" aria-label="Действия">✎</button></div>`;if(t.time){const rail=document.createElement('span');rail.className='task-time-rail';rail.textContent=TimeEngine.timelineTimeForTask(t,new Date())||t.time;d.insertBefore(rail,d.firstChild)}renderTaskIcon(d.querySelector('.task-icon'),t.icon||'');d.querySelector('.task-icon').classList.toggle('hidden',!t.icon);d.querySelector('.tasktitle').textContent=t.name;if(isImportantTask(t)){const star=document.createElement('span');star.className='important-task-star';star.textContent='★';star.setAttribute('aria-label','Важная задача');d.querySelector('.taskhead').insertBefore(star,d.querySelector('.tag'))}const tag=d.querySelector('.tag');tag.style.setProperty('--category-color',categoryColor(t.category||'Личное'));d.querySelector('.category-name').textContent=t.category||'Личное';if(t.time){const range=document.createElement('span');range.className='task-time-range';const duration=Number(t.duration)||0;const end=t.endTime||(duration>0?minutesToClock(taskStartMinutes(t)+duration):'');range.textContent=end&&end!==t.time?t.time+' – '+end:t.time;d.querySelector('.taskmeta').append(range)}if(t.note){const note=document.createElement('span');note.textContent=t.note;d.querySelector('.taskmeta').append(note)}d.querySelector('.taskbody').classList.toggle('done',!!t.done);d.querySelector('.check').classList.toggle('checked',!!t.done);d.querySelector('.check').textContent=t.done?'✓':'';d.querySelector('.check').onclick=()=>{
  if(t.isFamily){
    const original=db.family.find(x=>x.id===t.sourceId);
    if(original)original.personalDone=!original.personalDone;
  }else if(t.seriesId){
    const task=db.tasks.find(x=>x.id===t.seriesId)||db.tasks.find(x=>x.id===t.id);
    if(!task)return;
    const k=occurrenceKey(task.id,t.occurrenceDate||t.displayDate||t.date||key(selected));
    const storedOccurrence=db.occurrences[k];
    const recurring=!!task.repeat&&task.repeat.type!=='none';
    if(recurring||storedOccurrence){
      const occurrence=storedOccurrence||(db.occurrences[k]={});
      const hasOccurrenceDone=Object.prototype.hasOwnProperty.call(occurrence,'done');
      const currentDone=hasOccurrenceDone?!!occurrence.done:(recurring?false:!!task.done);
      const occurrenceState={...task,...occurrence,occurrenceDate:t.occurrenceDate||t.displayDate||t.date||key(selected),done:currentDone};
      applyTaskCompletion(occurrenceState,!currentDone);
      ['done','doneAt','actualTime','completionKind','time','endTime','duration','plannedTime','plannedEndTime','plannedDuration'].forEach(field=>{
        if(occurrenceState[field]===undefined)delete occurrence[field];
        else occurrence[field]=occurrenceState[field];
      });
    }else applyTaskCompletion(task,!task.done);
  }else applyTaskCompletion(t,!t.done);
  persist();
};if(t.isFamily)d.querySelector('.tasktools').replaceChildren();else d.querySelector('.edit-action').onclick=()=>openTaskActionMenu(t,d.querySelector('.tasktools'));const dragSurface=d.querySelector('.taskbody');if(!t.isFamily&&!(t.time&&t.done))dragSurface.addEventListener('pointerdown',e=>{if(e.target.closest('button,input,select,textarea,a,[data-no-drag]'))return;if(!e.isPrimary||(e.button!==undefined&&e.button!==0))return;e.preventDefault();if(touchDragState){clearTimeout(touchDragState.timer);touchDragState.ghost?.remove();touchDragState.marker?.remove();touchDragState.source?.classList.remove('dragging','drag-source')}const card=dragSurface,rect=card.getBoundingClientRect();const state={task:t,source:d,card,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,ghostLeft:rect.left,ghostWidth:rect.width,ghostHeight:rect.height,grabOffsetY:e.clientY-rect.top,startTopY:rect.top,startScrollY:window.scrollY,started:false,scrolling:false,moved:false,reorder:!t.time&&!!d.closest('.unscheduled-list'),timer:null,ghost:null,marker:null,previewTime:null};touchDragState=state;if(e.pointerType==='mouse')startTaskDrag(state);else state.timer=setTimeout(()=>startTaskDrag(state),300)});return d}
let touchDragState=null;
let dragScrollFrame=0,pendingDragScroll=0;
function queueDragScroll(delta){pendingDragScroll+=delta;if(dragScrollFrame)return;dragScrollFrame=requestAnimationFrame(()=>{window.scrollBy(0,pendingDragScroll);pendingDragScroll=0;dragScrollFrame=0})}
function dragItemRect(item){
  const rect=item.getBoundingClientRect(),list=item.closest('.timed-schedule-list');
  let translateY=0,node=item;
  while(node&&node!==list){
    const transform=getComputedStyle(node).transform;
    if(transform&&transform!=='none'){
      const is3d=transform.startsWith('matrix3d('),values=transform.slice(is3d?9:7,-1).split(',');
      translateY+=Number(values[is3d?13:5])||0;
    }
    node=node.parentElement;
  }
  return{top:rect.top-translateY,bottom:rect.bottom-translateY,left:rect.left,right:rect.right,height:rect.height};
}
function clearDragDisplacement(){
  const list=$('#scheduledTasks .timed-schedule-list');if(!list)return;
  for(const item of list.children){item.classList.remove('drag-displaced');item.style.removeProperty('transform')}
}
function updateDragDisplacement(state,e){
  const list=$('#scheduledTasks .timed-schedule-list');if(!list)return;
  const all=[...list.children],sourceContainer=state.source.parentElement===list?state.source:(state.source.closest('.overlap-task-group')||state.source),items=all.filter(item=>item!==sourceContainer);
  const centerY=e.clientY-state.grabOffsetY+state.ghostHeight/2;
  const insertionIndex=items.findIndex(item=>centerY<(dragItemRect(item).top+dragItemRect(item).bottom)/2);
  const targetIndex=insertionIndex<0?items.length:insertionIndex;
  const sourceInList=sourceContainer.parentElement===list,sourceIndex=sourceInList?all.indexOf(sourceContainer):-1;
  const targetOriginalIndex=sourceInList&&targetIndex>=sourceIndex?targetIndex+1:targetIndex;
  const shiftSize=Math.max(state.ghostHeight,sourceContainer.offsetHeight)+7;
  items.forEach((item,index)=>{
    const originalIndex=all.indexOf(item);let shift=0;
    if(sourceInList){
      if(targetOriginalIndex>sourceIndex&&originalIndex>sourceIndex&&originalIndex<targetOriginalIndex)shift=-shiftSize;
      else if(targetOriginalIndex<sourceIndex&&originalIndex>=targetOriginalIndex&&originalIndex<sourceIndex)shift=shiftSize;
    }else if(index>=targetIndex)shift=shiftSize;
    if(shift){item.classList.add('drag-displaced');item.style.transform='translateY('+shift+'px)'}
    else{item.classList.remove('drag-displaced');item.style.removeProperty('transform')}
  });
}
function dragTimeScaleAnchors(state,list){
  if(!list||!Number.isFinite(state.dragScaleTop)||!Number.isFinite(state.dragScaleBottom)||state.dragScaleBottom<=state.dragScaleTop)return[];
  // A fixed 24-hour ruler: geometry is captured once at drag start and never
  // depends on card heights, free gaps, or temporary visual displacement.
  return [{minute:0,y:state.dragScaleTop},{minute:1439,y:state.dragScaleBottom}];
}
function startTaskDrag(state){
  if(touchDragState!==state||state.started)return;
  state.started=true;state.scrolling=false;clearTimeout(state.timer);
  {
    const start=$('#scheduledTasks .schedule-day-boundary-start'),end=$('#dayContent .schedule-day-boundary-end'),list=$('#scheduledTasks .timed-schedule-list');
    const startRect=start?.getBoundingClientRect(),endRect=end?.getBoundingClientRect(),listRect=list?.getBoundingClientRect();
    state.dragScaleTop=(startRect?.top??listRect?.top??NaN)+window.scrollY;
    state.dragScaleBottom=(endRect?.top??listRect?.bottom??NaN)+window.scrollY;
  }
  if(state.source.closest('.unscheduled-list')){
    const reference=$('#scheduledTasks .timed-schedule-list .taskbody');
    if(reference){const referenceRect=reference.getBoundingClientRect();state.ghostLeft=referenceRect.left;state.ghostWidth=referenceRect.width;}
  }
  state.source.classList.add('dragging','drag-source');
  // When the free list is empty, expose a temporary drop target during a timed-task drag.
  const unscheduledRoot=$('#unscheduled'),unscheduledDivider=$('#dayContent .unscheduled-divider');
  if(!state.source.closest('.unscheduled-list')&&state.task.time&&unscheduledRoot&&!unscheduledRoot.querySelector('.unscheduled-list')){
    state.unscheduledRoot=unscheduledRoot;state.unscheduledDivider=unscheduledDivider;
    state.unscheduledWasHidden=unscheduledRoot.classList.contains('hidden');
    state.unscheduledDividerWasHidden=!!unscheduledDivider?.classList.contains('hidden');
    unscheduledRoot.classList.remove('hidden');unscheduledDivider?.classList.remove('hidden');
    const zone=document.createElement('div');zone.className='unscheduled-list unscheduled-drop-zone';
    zone.textContent='Перетащи сюда, чтобы убрать время';
    Object.assign(zone.style,{minHeight:'58px',display:'flex',alignItems:'center',justifyContent:'center',border:'1px dashed var(--line)',borderRadius:'14px',color:'var(--muted)',fontSize:'12px',padding:'12px'});
    unscheduledRoot.append(zone);state.dropZone=zone;
  }
  const ghost=state.card.cloneNode(true);
  ghost.classList.add('drag-ghost');ghost.style.width=state.ghostWidth+'px';ghost.style.height=state.ghostHeight+'px';
  ghost.style.minHeight=state.ghostHeight+'px';ghost.style.maxHeight=state.ghostHeight+'px';
  ghost.style.left=state.ghostLeft+'px';ghost.style.top=(state.lastY-state.grabOffsetY)+'px';
  ghost.style.boxSizing='border-box';ghost.style.overflow='hidden';document.body.append(ghost);state.ghost=ghost;
  {
    const root=$('#scheduledTasks'),list=root?.querySelector('.timed-schedule-list'),bead=root?.querySelector('.current-time-bead'),rail=list?.querySelector('.task-time-rail');
    if(root&&list){
      const marker=document.createElement('div');marker.className='current-time-bead drag-time-bead';marker.setAttribute('aria-hidden','true');marker.textContent=state.task.time||'00:00';
      const width=window.matchMedia('(max-width: 600px)').matches?41:48;
      // The drag marker is absolutely positioned against this root on every date.
      // The live bead may be hidden outside today, so never reuse its stale/unset left.
      root.style.position='relative';
      marker.style.width=width+'px';marker.style.transition='none';
      root.append(marker);
      const railNode=rail?.firstChild;
      if(railNode&&railNode.nodeType===Node.TEXT_NODE&&railNode.textContent.length>=3){
        const railRange=document.createRange();railRange.setStart(railNode,2);railRange.setEnd(railNode,3);
        const railColon=railRange.getBoundingClientRect();
        const markerNode=marker.firstChild;
        if(markerNode&&markerNode.nodeType===Node.TEXT_NODE&&markerNode.textContent.length>=3){
          const markerRange=document.createRange();markerRange.setStart(markerNode,2);markerRange.setEnd(markerNode,3);
          const markerColon=markerRange.getBoundingClientRect(),markerRect=marker.getBoundingClientRect();
          const markerColonOffset=(markerColon.left+markerColon.right)/2-(markerRect.left+markerRect.right)/2;
          const targetColon=(railColon.left+railColon.right)/2;
          const rootRect=root.getBoundingClientRect();
          marker.style.left=(targetColon-markerColonOffset-rootRect.left)+'px';
        }else marker.style.left='0px';
      }else marker.style.left='0px';
      state.marker=marker;
    }
  }
}
function updateTimedDragPreview(state,e){
  const root=$('#scheduledTasks'),list=root?.querySelector('.timed-schedule-list'),marker=state.marker;
  if(!root||!list||!marker){state.previewTime=null;return}
  const anchors=dragTimeScaleAnchors(state,list);
  if(anchors.length<2){state.previewTime=null;marker.style.display='none';return}
  const topY=e.clientY-state.grabOffsetY,centerY=topY+state.ghostHeight/2,centerDocumentY=centerY+window.scrollY,rootRect=root.getBoundingClientRect();
  const minY=anchors[0].y,maxY=anchors[1].y;
  const inside=centerDocumentY>=minY&&centerDocumentY<=maxY&&e.clientX>=rootRect.left&&e.clientX<=rootRect.right;
  if(!inside){state.previewTime=null;marker.style.display='none';return}
  const minute=TimeEngine.timeScaleMinuteAtPosition(anchors,centerDocumentY);
  if(minute===null){state.previewTime=null;marker.style.display='none';return}
  const snapped=Math.max(0,Math.min(1435,Math.round(minute/5)*5));
  const markerY=centerY;
  state.previewTime=TimeEngine.formatClock(snapped);
  marker.textContent=state.previewTime;marker.style.top=(markerY-rootRect.top)+'px';marker.style.display='flex';
}
document.addEventListener('pointermove',e=>{
  const state=touchDragState;if(!state||e.pointerId!==state.pointerId)return;
  const deltaY=state.lastY-e.clientY;state.lastX=e.clientX;state.lastY=e.clientY;
  if(!state.started){
    if(Math.hypot(e.clientX-state.startX,e.clientY-state.startY)>16){clearTimeout(state.timer);state.scrolling=true}
    if(state.scrolling){e.preventDefault();queueDragScroll(deltaY)}
    return;
  }
  e.preventDefault();if(Math.hypot(e.clientX-state.startX,e.clientY-state.startY)>3)state.moved=true;
  if(e.clientY<64)queueDragScroll(-14);else if(e.clientY>window.innerHeight-64)queueDragScroll(14);
  if(state.ghost){state.ghost.style.left=state.ghostLeft+'px';state.ghost.style.top=(e.clientY-state.grabOffsetY)+'px'}
  const unscheduledList=state.source.closest('.unscheduled-list');
  state.dropToUnscheduled=false;
  if(unscheduledList){
    const rect=unscheduledList.getBoundingClientRect();
    state.reorder=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
    if(state.reorder){
      clearDragDisplacement();
      const siblings=[...unscheduledList.querySelectorAll('.unscheduled-task')].filter(el=>el!==state.source);
      const target=siblings.find(el=>e.clientY<el.getBoundingClientRect().top+el.getBoundingClientRect().height/2);
      if(target)unscheduledList.insertBefore(state.source,target);else unscheduledList.append(state.source);
      state.previewTime=null;if(state.marker)state.marker.style.display='none';
      return;
    }
  }
  const unscheduledRoot=$('#unscheduled'),unscheduledRect=unscheduledRoot?.getBoundingClientRect();
  if(!unscheduledList&&state.task.time&&unscheduledRect&&e.clientX>=unscheduledRect.left&&e.clientX<=unscheduledRect.right&&e.clientY>=unscheduledRect.top&&e.clientY<=unscheduledRect.bottom){
    state.dropToUnscheduled=true;state.reorder=false;clearDragDisplacement();
    state.previewTime=null;if(state.marker)state.marker.style.display='none';
    return;
  }
  state.reorder=false;updateDragDisplacement(state,e);updateTimedDragPreview(state,e);
});
function clearTaskDrag(state){
  clearTimeout(state.timer);clearDragDisplacement();state.ghost?.remove();state.marker?.remove();
  if(state.dropZone){
    state.dropZone.remove();
    if(state.unscheduledWasHidden)state.unscheduledRoot?.classList.add('hidden');
    if(state.unscheduledDividerWasHidden)state.unscheduledDivider?.classList.add('hidden');
  }
  state.source?.classList.remove('dragging','drag-source');
}
document.addEventListener('pointerup',e=>{
  const state=touchDragState;if(!state||e.pointerId!==state.pointerId)return;
  if(state.started&&!state.reorder&&state.moved)updateTimedDragPreview(state,e);
  touchDragState=null;clearTaskDrag(state);
  if(!state.started||!state.moved)return;
  const list=state.source.closest('.unscheduled-list');
  if(state.dropToUnscheduled){moveDraggedTaskToUnscheduled(state.task);}
  else if(state.previewTime){moveDraggedTaskToTime(state.task,state.previewTime);}
  else if(state.reorder&&list){
    const rows=[...list.querySelectorAll('.unscheduled-task')];
    rows.forEach((row,index)=>{
      const task=row._task;
      if(task.seriesId){
        const original=db.tasks.find(x=>x.id===task.seriesId);
        if(original?.repeat&&original.repeat.type!=='none'){
          const k=occurrenceKey(task.seriesId,task.occurrenceDate);db.occurrences[k]={...(db.occurrences[k]||{}),freeOrder:index};
        }else if(original)original.freeOrder=index;
      }else{
        const original=db.tasks.find(x=>x.id===task.id);if(original)original.freeOrder=index;
      }
    });
    persist();
  }else if(list)render();
});
document.addEventListener('pointercancel',e=>{
  const state=touchDragState;if(!state||e.pointerId!==state.pointerId)return;
  const list=state.source.closest('.unscheduled-list');touchDragState=null;clearTaskDrag(state);if(list)render();
});
let pendingDragMove=null;
function showDragConflict(task,date,time,conflicts){pendingDragMove={task,date,time};const list=$('#dragConflictList');list.replaceChildren();conflicts.forEach(({task:other,date:conflictDate})=>{const row=document.createElement('div');row.className='drag-conflict-item';const name=document.createElement('strong');name.textContent=other.name||'Без названия';const meta=document.createElement('span');meta.textContent=(other.time||'Без времени')+(other.endTime&&other.endTime!==other.time?' – '+other.endTime:'')+' · '+labelDate(dateObj(conflictDate));row.append(name,meta);list.append(row)});$('#dragConflictTitle').textContent='Пересечение по времени';$('#dragConflictIntro').textContent='«'+task.name+'» пересекается с '+conflicts.length+' '+(conflicts.length===1?'задачей':'задачами')+'. Выбери, как поступить.';showModal('dragConflictModal')}
function commitDraggedTaskTime(task,date,time){const duration=taskDurationMinutes(task),start=TimeEngine.parseClock(time);if(start===null)return false;const hasDuration=Number(task.duration)>0||!!task.endTime,newEnd=hasDuration?minutesToClock((start+duration)%1440):'';if(task.seriesId){const original=db.tasks.find(x=>x.id===task.seriesId);if(original?.repeat&&original.repeat.type!=='none'){const k=occurrenceKey(task.seriesId,task.occurrenceDate);db.occurrences[k]={...(db.occurrences[k]||{}),time,endTime:newEnd}}else if(original){original.time=time;original.endTime=newEnd}}else{const original=db.tasks.find(x=>x.id===task.id);if(original){original.time=time;original.endTime=newEnd}}pendingDragMove=null;closeModal('dragConflictModal');closeModal('dragTimeModal');persist();return true}
function commitDraggedTaskWithoutTime(task){
  if(!task?.time)return false;
  if(task.seriesId){
    const original=db.tasks.find(x=>x.id===task.seriesId);
    if(original?.repeat&&original.repeat.type!=='none'){
      const occurrenceDate=task.occurrenceDate||task.displayDate||task.date||key(selected),k=occurrenceKey(task.seriesId,occurrenceDate);
      db.occurrences[k]={...(db.occurrences[k]||{}),time:'',endTime:''};
    }else if(original){original.time='';original.endTime='';}
    else return false;
  }else{
    const original=db.tasks.find(x=>x.id===task.id);if(!original)return false;
    original.time='';original.endTime='';
  }
  pendingDragMove=null;persist();return true;
}
function moveDraggedTaskToUnscheduled(task){return commitDraggedTaskWithoutTime(task)}
function moveDraggedTaskToTime(task,time,{allowOverlap=false}={}){if(!task||!time)return false;if(time===task.time)return true;const date=task.displayDate||task.occurrenceDate||task.date||key(selected),conflicts=findTaskConflicts(task,date,time);if(conflicts.length&&!allowOverlap){showDragConflict(task,date,time,conflicts);return false}return commitDraggedTaskTime(task,date,time)}
function openDragTimeEditor(){if(!pendingDragMove)return;closeModal('dragConflictModal');const task=pendingDragMove.task,duration=Number(task.duration)>0||!!task.endTime?formatDuration(taskDurationMinutes(task)):'Без длительности';$('#dragTimeTaskName').textContent=task.name;$('#dragTimeDuration').textContent='Длительность: '+duration;$('#dragTimeValue').value=pendingDragMove.time;showModal('dragTimeModal')}
$('#dragConflictCombine').onclick=()=>{if(pendingDragMove)moveDraggedTaskToTime(pendingDragMove.task,pendingDragMove.time,{allowOverlap:true})};
$('#dragConflictChange').onclick=openDragTimeEditor;
$('#dragConflictCancel').onclick=()=>{pendingDragMove=null;closeModal('dragConflictModal');closeModal('dragTimeModal')};
$('#dragTimeForm').onsubmit=e=>{e.preventDefault();if(!pendingDragMove)return;const time=$('#dragTimeValue').value;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Выбери корректное время.');return}const {task,date}=pendingDragMove,conflicts=findTaskConflicts(task,date,time);if(conflicts.length){pendingDragMove.time=time;showDragConflict(task,date,time,conflicts);closeModal('dragTimeModal');return}commitDraggedTaskTime(task,date,time)};
$('#dragTimeCancel').onclick=()=>{closeModal('dragTimeModal');if(pendingDragMove)showModal('dragConflictModal')};
function isImportantTask(t){return String(t?.category||'').trim().toLocaleLowerCase('ru-RU')==='важное'}function hasImportantTaskOnDate(d){return tasksForDate(d).some(isImportantTask)}function countForDate(d){return tasksForDate(d).length+db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===key(d)).length}
function renderCalendar(){$('#dayContent').classList.remove('hidden');}

let datePickerMonth=new Date(selected.getFullYear(),selected.getMonth(),1),datePickerDetailDate=null;
function renderDatePickerDayDetails(){
 const panel=$('#datePickerDayPanel'),root=$('#datePickerDayTasks');root.replaceChildren();
 if(!datePickerDetailDate){panel.classList.add('hidden');return}
 const date=dateObj(datePickerDetailDate),family=db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===datePickerDetailDate).map(x=>({name:x.name,time:x.time||'',isFamily:true}));
 const tasks=[...tasksForDate(date),...family].sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
 const dayLabel=labelDate(date);$('#datePickerDayTitle').textContent='Задачи. '+dayLabel.charAt(0).toLocaleUpperCase('ru-RU')+dayLabel.slice(1);
 $('#datePickerDayCount').textContent=tasks.length+' '+(tasks.length===1?'задача':tasks.length>=2&&tasks.length<=4?'задачи':'задач');
 if(!tasks.length){const empty=document.createElement('div');empty.className='muted';empty.textContent='На этот день задач пока нет.';root.append(empty)}
 tasks.forEach(task=>{const row=document.createElement('div');row.className='date-picker-day-task';const name=document.createElement('span');name.textContent=task.name;const time=document.createElement('span');time.textContent=task.time||'Без времени';row.append(name,time);root.append(row)});
 panel.classList.remove('hidden');
}
function renderDatePicker(){
 const root=$('#datePickerGrid');root.replaceChildren();
 const first=new Date(datePickerMonth.getFullYear(),datePickerMonth.getMonth(),1),offset=(first.getDay()+6)%7,start=addDays(first,-offset);
 $('#dateMonthTitle').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(datePickerMonth);
 ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(x=>{const h=document.createElement('div');h.className='weekday';h.textContent=x;root.append(h)});
 for(let i=0;i<42;i++){const d=addDays(start,i),k=key(d),b=document.createElement('button');b.type='button';b.className='calday'+(d.getMonth()!==datePickerMonth.getMonth()?' outside':'')+(k===key(selected)?' selected':'')+(k===datePickerDetailDate?' detail-selected':'')+(k===key(today)?' today':'');const n=document.createElement('span');n.className='daynum';n.textContent=d.getDate();b.append(n);if(hasImportantTaskOnDate(d))b.classList.add('has-important-task');b.onclick=()=>{if(dateCalendarSwipeTriggered){dateCalendarSwipeTriggered=false;return}datePickerDetailDate=k;renderDatePicker();renderDatePickerDayDetails()};root.append(b)}
 renderDatePickerDayDetails();
}
function changeDatePickerMonth(delta){datePickerMonth=new Date(datePickerMonth.getFullYear(),datePickerMonth.getMonth()+delta,1);renderDatePicker()}
function openDatePicker(){datePickerMonth=new Date(selected.getFullYear(),selected.getMonth(),1);datePickerDetailDate=null;renderDatePicker();showModal('datePickerModal')}
$('#datePrevMonth').onclick=()=>changeDatePickerMonth(-1);$('#dateNextMonth').onclick=()=>changeDatePickerMonth(1);
$('#dateTodayBtn').onclick=()=>{selected=new Date(today.getFullYear(),today.getMonth(),today.getDate());closeModal('datePickerModal');render()};
$('#datePickerDayClose').onclick=()=>{datePickerDetailDate=null;renderDatePickerDayDetails()};
$('#datePickerDayGo').onclick=()=>{if(!datePickerDetailDate)return;selected=dateObj(datePickerDetailDate);closeModal('datePickerModal');render()};
let dateCalendarSwipeY=null,dateCalendarSwipeTriggered=false,dateCalendarSwipeX=null;const dateCalendarEl=$('#datePickerGrid');
dateCalendarEl.addEventListener('pointerdown',e=>{dateCalendarSwipeY=e.clientY;dateCalendarSwipeX=e.clientX;dateCalendarSwipeTriggered=false;dateCalendarEl.classList.add('swipe-preview')});
dateCalendarEl.addEventListener('pointermove',e=>{if(dateCalendarSwipeY===null)return;const dx=e.clientX-dateCalendarSwipeX,dy=e.clientY-dateCalendarSwipeY;if(Math.abs(dy)>Math.abs(dx)*1.15)dateCalendarEl.style.transform='translateY('+dy+'px)'});
dateCalendarEl.addEventListener('pointerup',e=>{if(dateCalendarSwipeY===null)return;const dy=e.clientY-dateCalendarSwipeY,dx=e.clientX-dateCalendarSwipeX;dateCalendarSwipeY=null;dateCalendarSwipeX=null;dateCalendarEl.classList.remove('swipe-preview');dateCalendarEl.style.transform='';if(Math.abs(dy)>65&&Math.abs(dy)>Math.abs(dx)*1.3){dateCalendarSwipeTriggered=true;changeDatePickerMonth(dy<0?1:-1)}});
dateCalendarEl.addEventListener('pointercancel',()=>{dateCalendarSwipeY=null;dateCalendarSwipeX=null;dateCalendarSwipeTriggered=false;dateCalendarEl.classList.remove('swipe-preview');dateCalendarEl.style.transform=''});
function renderWeekStrip(){
 const root=$('#weekStrip');root.replaceChildren();const names=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],bounds=weekBounds(selected),start=dateObj(bounds.start);
 for(let i=0;i<7;i++){const d=addDays(start,i),k=key(d),b=document.createElement('button'),count=countForDate(d);b.type='button';b.className='week-day'+(k===key(selected)?' selected':'')+(count?' has-tasks':'')+(hasImportantTaskOnDate(d)?' has-important-task':'');b.setAttribute('aria-label',labelDate(d));const num=document.createElement('span');num.className='week-number';num.textContent=d.getDate();const n=document.createElement('span');n.className='week-name';n.textContent=names[i];const dot=document.createElement('i');dot.className='week-dot';b.append(num,n,dot);b.onclick=()=>{selected=d;render()};root.append(b)}
}
let weekPointer=null,weekSwipeTriggered=false;
const weekStripEl=$('#weekStrip');
weekStripEl.addEventListener('pointerdown',e=>{weekPointer={x:e.clientX,y:e.clientY,id:e.pointerId};weekSwipeTriggered=false;weekStripEl.classList.add('swipe-preview')});
weekStripEl.addEventListener('pointermove',e=>{if(!weekPointer||weekPointer.id!==e.pointerId)return;const dx=e.clientX-weekPointer.x,dy=e.clientY-weekPointer.y;if(Math.abs(dx)>Math.abs(dy)*1.15)weekStripEl.style.transform='translateX('+dx+'px)'});
weekStripEl.addEventListener('pointerup',e=>{if(!weekPointer||weekPointer.id!==e.pointerId)return;const dx=e.clientX-weekPointer.x,dy=e.clientY-weekPointer.y;weekPointer=null;weekStripEl.classList.remove('swipe-preview');weekStripEl.style.transform='';if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.3){weekSwipeTriggered=true;selected=addDays(selected,dx<0?7:-7);render()}});
weekStripEl.addEventListener('click',e=>{if(weekSwipeTriggered){e.preventDefault();e.stopPropagation();weekSwipeTriggered=false}},true);
weekStripEl.addEventListener('pointercancel',()=>{weekPointer=null;weekStripEl.classList.remove('swipe-preview');weekStripEl.style.transform=''});
function formatFreeDuration(minutes){if(minutes<60)return minutes+' '+(minutes%10===1&&minutes%100!==11?'минута':minutes%10>=2&&minutes%10<=4&&!(minutes%100>=12&&minutes%100<=14)?'минуты':'минут');const hours=Math.floor(minutes/60),mins=minutes%60;const hWord=hours%10===1&&hours%100!==11?'час':hours%10>=2&&hours%10<=4&&!(hours%100>=12&&hours%100<=14)?'часа':'часов';return hours+' '+hWord+(mins?' '+mins+' мин':'')}
function freeGapsForTasks(tasks,dateKey,allDayTasks=tasks){
  const now=new Date(),todayKey=key(now);if(dateKey<todayKey)return[];
  const prevDate=dateObj(dateKey);prevDate.setDate(prevDate.getDate()-1);
  const previousDayTasks=tasksForDate(prevDate);
  return TimeEngine.freeGapsForDay(tasks,dateKey,{todayKey,nowMinutes:now.getHours()*60+now.getMinutes(),previousDayTasks,dayStartMinutes:6*60,dayEndMinutes:23*60});
}
function openFreeGapAction(action,gap){if(action==='add'){openQuickAdd('day','',dateObj(gap.date),{gap});return}if(action==='self'){openQuickAdd('day','Время для себя',dateObj(gap.date),{gap});return}if(action==='planning'){openPlanningCalendar();return}if(action==='shelf'){openShelfPicker(gap)}}
function renderFreeGap(gap,expanded){const startMinute=gap.start==='24:00'?1440:TimeEngine.parseClock(gap.start),endMinute=gap.end==='24:00'?1440:TimeEngine.parseClock(gap.end);if(!expanded){const compact=document.createElement('button');compact.type='button';compact.dataset.startMinute=String(startMinute);compact.dataset.endMinute=String(endMinute);compact.className='free-time-compact';compact.textContent=formatFreeDuration(gap.duration)+' свободно';compact.setAttribute('aria-label',formatFreeDuration(gap.duration)+' свободно. Показать действия');compact.onclick=()=>{expandedFreeGapKey=gap.id;renderDay()};return compact}const root=document.createElement('div');root.dataset.startMinute=String(startMinute);root.dataset.endMinute=String(endMinute);root.className='free-time-gap';const title=document.createElement('button');title.type='button';title.className='free-time-gap-title';title.textContent=formatFreeDuration(gap.duration)+' свободно';title.setAttribute('aria-label','Свернуть меню свободного времени');title.onclick=()=>{expandedFreeGapKey=null;renderDay()};const actions=document.createElement('div');actions.className='free-time-actions';const icons={add:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',self:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/></svg>',planning:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/></svg>',shelf:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v14L12 16l-7.5 4V6A1.5 1.5 0 0 1 6 4.5Z"/></svg>'};const buttons=[['Добавить','add'],['Для себя','self'],['Планы','planning'],['С полки','shelf']];buttons.forEach(([label,action])=>{const b=document.createElement('button');b.type='button';b.className='free-time-action free-time-action-'+action;b.setAttribute('aria-label',label);const icon=document.createElement('span');icon.className='free-time-icon';icon.innerHTML=icons[action];const caption=document.createElement('span');caption.className='free-time-caption';caption.textContent=label;b.append(icon,caption);b.onclick=()=>openFreeGapAction(action,gap);actions.append(b)});root.append(title,actions);return root}
function openShelfPicker(gap){const root=$('#shelfPickerItems');root.replaceChildren();const items=db.shelf||[];if(!items.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Полка пока пуста. Добавь сюда несрочные дела через быстрое добавление.';root.append(empty)}else items.forEach(item=>{const button=document.createElement('button');button.type='button';button.className='shelf-pick';const name=document.createElement('span');name.textContent=item.name;const hint=document.createElement('small');hint.textContent='Добавить в расписание';button.append(name,hint);button.onclick=()=>{closeModal('shelfPickerModal');openQuickAdd('day',item.name,dateObj(gap.date),{gap,shelfItemId:item.id})};root.append(button)});showModal('shelfPickerModal')}
let expandedFreeGapKey=null,expandedFreeGapDate=null;
function orderTimedTasksForDisplay(tasks,date,now=new Date()){return TimeEngine.orderTimedTasksForDisplay(tasks,date,now)}
let currentTimeResizeObserver=null;
function updateCurrentTimeBead(){
  const root=$('#scheduledTasks'),bead=root?.querySelector('.current-time-bead'),list=root?.querySelector('.timed-schedule-list');
  if(!bead||!list)return;
  if(!list.querySelector('.task')){bead.style.display='none';return}
  const now=new Date(),minute=now.getHours()*60+now.getMinutes()+now.getSeconds()/60;
  if(key(selected)!==key(now)){bead.style.display='none';return}
  const rootRect=root.getBoundingClientRect(),anchors=[];
  // Align the colon glyph itself with the colon in the task time rail.
  const firstRail=list.querySelector('.task-time-rail');
  if(firstRail){
    const railNode=firstRail.firstChild;
    if(railNode&&railNode.nodeType===Node.TEXT_NODE&&railNode.textContent.length>=3){
      const railRange=document.createRange();railRange.setStart(railNode,2);railRange.setEnd(railNode,3);
      const railColon=railRange.getBoundingClientRect();
      const beadNode=bead.firstChild;
      if(beadNode&&beadNode.nodeType===Node.TEXT_NODE&&beadNode.textContent.length>=3){
        const beadRange=document.createRange();beadRange.setStart(beadNode,2);beadRange.setEnd(beadNode,3);
        const beadColon=beadRange.getBoundingClientRect(),beadRect=bead.getBoundingClientRect();
        const beadColonOffset=(beadColon.left+beadColon.right)/2-(beadRect.left+beadRect.right)/2;
        const targetColon=(railColon.left+railColon.right)/2;
        bead.style.left=(targetColon-beadColonOffset-rootRect.left)+'px';
      }
    }
  }
  const addAnchor=(time,y)=>{if(Number.isFinite(time)&&Number.isFinite(y))anchors.push({minute:time,y:y-rootRect.top})};
  let previousPointTask=false;
  for(const item of list.children){
    const rect=item.getBoundingClientRect();
    if(item.classList.contains('overlap-task-group')){
      const start=Number(item.dataset.startMinute),end=Number(item.dataset.endMinute);
      if(rect.height>0){addAnchor(start,rect.top);addAnchor(end,rect.bottom)}
      previousPointTask=false;
    }else if(item.classList.contains('task')&&item._task){
      const task=item._task,planned=TimeEngine.parseClock(task.time);
      const display=TimeEngine.parseClock(TimeEngine.timelineTimeForTask(task,now)??task.time);
      if(display===null||rect.height<=0){previousPointTask=false;continue}
      let duration=0;
      if(!task.done&&task.scheduleMode!=='parallel'){
        const raw=Number(task.duration);
        if(Number.isFinite(raw)&&raw>0)duration=Math.round(raw);
        else if(task.endTime){
          const end=TimeEngine.parseClock(task.endTime);
          if(end!==null&&planned!==null){duration=end-planned;if(duration<0)duration+=TimeEngine.DAY_MINUTES}
        }
      }
      const card=item.querySelector('.taskbody')||item;
      const cardRect=card.getBoundingClientRect();
      if(cardRect.height<=0){previousPointTask=false;continue}
      const taskAnchors=TimeEngine.timeScaleTaskAnchors(display,duration,cardRect.top-rootRect.top,cardRect.bottom-rootRect.top);
      taskAnchors.forEach(point=>anchors.push(point));
      previousPointTask=duration===0;
    }else if(item.classList.contains('free-time-compact')||item.classList.contains('free-time-gap')){
      let start=Number(item.dataset.startMinute),end=Number(item.dataset.endMinute);
      if(previousPointTask&&Number.isFinite(start))start+=1;
      if(rect.height>0){addAnchor(start,rect.top);addAnchor(end,rect.bottom)}
      previousPointTask=false;
    }
  }
  const position=TimeEngine.timeScalePosition(anchors,minute);
  if(position===null){bead.style.display='none';return}
  bead.textContent=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  bead.setAttribute('aria-label','Текущее время '+bead.textContent);
  // Re-measure after text changes so the colon remains on the exact same axis.
  const initialPosition=bead.dataset.positioned!=='true';if(initialPosition)bead.style.transition='none';bead.style.top=position+'px';bead.style.display='flex';if(initialPosition){bead.getBoundingClientRect();bead.style.removeProperty('transition');bead.dataset.positioned='true'}
}
function mountCurrentTimeBead(list,divider){
  const root=$('#scheduledTasks');root.style.position='relative';
  const bead=document.createElement('div');bead.className='current-time-bead';bead.setAttribute('aria-hidden','false');root.append(bead);
  currentTimeResizeObserver?.disconnect();
  if(typeof ResizeObserver!=='undefined'){currentTimeResizeObserver=new ResizeObserver(updateCurrentTimeBead);currentTimeResizeObserver.observe(list);currentTimeResizeObserver.observe(divider)}
  requestAnimationFrame(updateCurrentTimeBead);
}
function renderDay(){renderCalendar();renderWeekStrip();const now=new Date(),k=key(selected),personal=tasksForDate(selected),family=db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===k).map(x=>({id:'family-'+x.id,sourceId:x.id,isFamily:true,name:x.name,date:x.date,time:x.time,endTime:x.endTime||'',duration:0,scheduleMode:'fixed',category:'Семья',done:!!x.personalDone,note:'Семейное событие'})),day=[...personal,...family],timed=orderTimedTasksForDisplay(day.filter(t=>t.time),selected),activeTimed=timed.filter(t=>!t.done),free=day.filter(t=>!t.time).sort((a,b)=>{if(!!a.done!==!!b.done)return a.done?-1:1;const at=a.doneAt||'',bt=b.doneAt||'';if(a.done&&b.done&&at!==bt)return at.localeCompare(bt);return (Number(a.freeOrder)||0)-(Number(b.freeOrder)||0)}),done=day.filter(t=>t.done).length,pct=day.length?Math.round(done/day.length*100):0;$('#dateTitle').textContent=labelDate(selected);$('#jumpDate').value=k;$('#progressBar').style.width=pct+'%';$('#progressPct').textContent=pct+'%';$('#focusPct').textContent=pct+'%';$('#taskCount').textContent=day.length+' задач';const scheduleRoot=$('#scheduledTasks');scheduleRoot.replaceChildren();const list=document.createElement('div');list.className='schedule-list timed-schedule-list';const dayStartBoundary=document.createElement('span');dayStartBoundary.className='schedule-day-boundary schedule-day-boundary-start';const timeScale=TimeEngine.timeScaleBounds(timed,now);dayStartBoundary.dataset.minute=timeScale?String(timeScale.start):'';dayStartBoundary.setAttribute('aria-hidden','true');const dayEndBoundary=document.createElement('span');dayEndBoundary.className='schedule-day-boundary schedule-day-boundary-end';dayEndBoundary.dataset.minute=timeScale?String(timeScale.end):'';dayEndBoundary.setAttribute('aria-hidden','true');list.dataset.timeStart=timeScale?String(timeScale.start):'';list.dataset.timeEnd=timeScale?String(timeScale.end):'';list.append(dayStartBoundary);const freeGaps=freeGapsForTasks(timed,k,day);if(expandedFreeGapDate!==k){expandedFreeGapDate=k;expandedFreeGapKey=null}else if(expandedFreeGapKey&&!freeGaps.some(g=>g.id===expandedFreeGapKey)){expandedFreeGapKey=null}const firstGap=freeGaps.find(g=>g.afterIndex===-1);if(firstGap)list.append(renderFreeGap(firstGap,expandedFreeGapKey===firstGap.id));const overlapGroups=TimeEngine.timeScaleOverlapGroups(timed,now),groupByIndex=new Map();overlapGroups.forEach(group=>group.indices.forEach(index=>groupByIndex.set(index,group)));const renderedGroups=new Set();const appendOverlapGroup=group=>{
  const groupEl=document.createElement('div');groupEl.className='overlap-task-group';groupEl.dataset.startMinute=String(group.start);groupEl.dataset.endMinute=String(group.end);groupEl.style.setProperty('--overlap-count',String(group.indices.length));
  const rail=document.createElement('span');rail.className='task-time-rail';rail.textContent=TimeEngine.formatClock(group.start);groupEl.append(rail);
  group.indices.forEach(taskIndex=>{
    const task=timed[taskIndex],card=taskCard(task);card.classList.add('schedule-task','overlap-task-card');if(task.done)card.classList.add('completed-schedule-task');
    card.style.removeProperty('height');card.style.removeProperty('min-height');card.style.removeProperty('margin-top');card.style.removeProperty('grid-column');card.style.removeProperty('grid-row');
    const body=card.querySelector('.taskbody');body.style.removeProperty('height');body.style.removeProperty('min-height');groupEl.append(card);
  });
  list.append(groupEl)
};timed.forEach((t,index)=>{const group=groupByIndex.get(index);if(group&&group.indices.length>1){if(!renderedGroups.has(group)){appendOverlapGroup(group);renderedGroups.add(group)}if(index===Math.max(...group.indices)){const gap=freeGaps.find(item=>group.indices.includes(item.afterIndex));if(gap)list.append(renderFreeGap(gap,expandedFreeGapKey===gap.id))}return}const card=taskCard(t);card.classList.add('schedule-task');if(t.done)card.classList.add('completed-schedule-task');list.append(card);const gap=freeGaps.find(item=>item.afterIndex===index);if(gap)list.append(renderFreeGap(gap,expandedFreeGapKey===gap.id))});scheduleRoot.append(list);const unscheduled=$('#unscheduled');unscheduled.replaceChildren();const divider=$('#dayContent .unscheduled-divider');divider.append(dayEndBoundary);if(free.length){const freeList=document.createElement('div');freeList.className='schedule-list unscheduled-list';free.forEach(t=>{const card=taskCard(t);card.classList.add('schedule-task','unscheduled-task');card.style.removeProperty('top');card.style.removeProperty('height');freeList.append(card)});unscheduled.append(freeList);unscheduled.classList.remove('hidden');divider.classList.remove('hidden')}else{unscheduled.classList.add('hidden');divider.classList.add('hidden')}mountCurrentTimeBead(list,divider)}function renderFamily(){let root=$('#familyItems');root.replaceChildren();let items=[...db.family].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));$('#familyCount').textContent=items.length?' · '+items.length:'';if(!items.length){root.innerHTML='<div class="empty">Пока нет семейных событий. Добавьте первое.</div>';return}items.forEach(x=>{let el=document.createElement('article');el.className='familyitem';let active=x.state==='active';el.innerHTML=`<div class="familytop"><div><div class="familytitle"></div><div class="familymeta"></div><div class="familymeta"></div></div><span class="state"></span></div><div class="familyactions"><button class="toggle"></button><button class="smallbtn">Скрыть у меня</button></div>`;el.querySelector('.familytitle').textContent=x.name;el.querySelectorAll('.familymeta')[0].textContent=labelDate(new Date(x.date+'T12:00:00'))+(x.time?' · '+x.time+(x.endTime&&x.endTime!==x.time?' – '+x.endTime:''):'');el.querySelectorAll('.familymeta')[1].textContent='Добавил(а): '+x.author+(x.note?' · '+x.note:'');let badge=el.querySelector('.state');badge.className='state '+(active?'active':'background');badge.textContent=active?'В моём плане':'Фоном';let btn=el.querySelector('.toggle');btn.className=active?'smallbtn':'primary';btn.textContent=active?'Убрать из моего плана':'＋ Взять на себя';btn.onclick=()=>{x.state=active?'background':'active';persist()};let hideBtn=el.querySelector('.familyactions button:last-child');hideBtn.textContent=x.hidden?'Вернуть в календарь':'Скрыть у меня';hideBtn.onclick=()=>{x.hidden=!x.hidden;persist()};if(x.hidden){el.style.opacity='.45';btn.disabled=true;let s=document.createElement('div');s.className='muted';s.textContent='Скрыто в твоём семейном календаре';el.append(s)}root.append(el)})}
function renderShelf(){const root=$('#shelfItems');root.replaceChildren();const card=document.createElement('article');card.className='listcard shelf-listcard';const head=document.createElement('div');head.className='familytop';const title=document.createElement('div');const name=document.createElement('h3');name.textContent='Полка';const subtitle=document.createElement('div');subtitle.className='muted';subtitle.textContent='Несрочные дела без даты и времени';title.append(name,subtitle);head.append(title);card.append(head);const items=db.shelf||[];items.forEach(item=>{const row=document.createElement('div');row.className='listitem';const label=document.createElement('span');label.className='shelf-item-name';label.textContent=item.name;const remove=document.createElement('button');remove.type='button';remove.className='smallbtn';remove.textContent='Убрать';remove.setAttribute('aria-label','Убрать '+item.name+' с Полки');remove.onclick=()=>{db.shelf=db.shelf.filter(x=>x.id!==item.id);persist()};row.append(label,remove);card.append(row)});const foot=document.createElement('form');foot.className='listfoot';const input=document.createElement('input');input.placeholder='Добавить пункт';input.maxLength=100;input.required=true;const add=document.createElement('button');add.type='submit';add.className='smallbtn';add.textContent='Добавить';foot.append(input,add);foot.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(!value)return;db.shelf=db.shelf||[];db.shelf.push({id:crypto.randomUUID(),name:value,category:'Личное',createdAt:new Date().toISOString()});persist()};card.append(foot);root.append(card)}
function renderLists(){renderShelf();let root=$('#lists');root.replaceChildren();if(!db.lists.length){root.innerHTML='<div class="empty">Обычных списков пока нет</div>';return}db.lists.forEach(l=>{let el=document.createElement('article');el.className='listcard';let h=document.createElement('div');h.className='familytop';let title=document.createElement('div');let name=document.createElement('h3');name.textContent=l.name;let sub=document.createElement('div');sub.className='muted';sub.textContent=l.type;title.append(name,sub);let del=document.createElement('button');del.className='smallbtn';del.textContent='Удалить';del.onclick=()=>{if(confirm('Удалить список?')){db.lists=db.lists.filter(x=>x.id!==l.id);persist()}};h.append(title,del);el.append(h);l.items.forEach(it=>{let row=document.createElement('div');row.className='listitem'+(it.done?' done':'');let cb=document.createElement('input');cb.type='checkbox';cb.checked=it.done;cb.onchange=()=>{it.done=cb.checked;persist()};let span=document.createElement('span');span.textContent=it.name;let remove=document.createElement('button');remove.type='button';remove.className='smallbtn';remove.textContent='Убрать';remove.setAttribute('aria-label','Убрать пункт '+it.name);remove.onclick=()=>{l.items=l.items.filter(x=>x.id!==it.id);persist()};row.append(cb,span,remove);el.append(row)});let foot=document.createElement('form');foot.className='listfoot';let input=document.createElement('input');input.placeholder='Добавить пункт';input.maxLength=100;input.required=true;let add=document.createElement('button');add.className='smallbtn';add.textContent='Добавить';foot.append(input,add);foot.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(!value)return;l.items.push({id:crypto.randomUUID(),name:value,done:false});persist()};el.append(foot);root.append(el)})}
function moneyTotal(){return (db.childMoney||[]).reduce((s,x)=>s+(x.kind==='in'?(+x.amount||0):-(+x.amount||0)),0)}
function renderDiary(){const root=$('#diaryEntries');if(!root)return;root.replaceChildren();const entries=[...(db.diary||[])].sort((a,b)=>b.date.localeCompare(a.date));if(!entries.length){root.innerHTML='<div class="empty">Дневник пока пуст. Первая запись может быть совсем короткой.</div>';return}entries.forEach(x=>{const card=document.createElement('article');card.className='diary-entry';const head=document.createElement('div');head.className='familytop';const title=document.createElement('strong');title.textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(dateObj(x.date));const del=document.createElement('button');del.className='smallbtn';del.textContent='Удалить';del.onclick=()=>{if(confirm('Удалить запись из дневника?')){db.diary=db.diary.filter(y=>y.id!==x.id);persist()}};head.append(title,del);card.append(head);if(x.text){const p=document.createElement('p');p.className='diary-text';p.textContent=x.text;card.append(p)}if(x.photos?.length){const gallery=document.createElement('div');gallery.className='diary-gallery';x.photos.forEach(src=>{const img=document.createElement('img');img.src=src;img.alt='Фото из дневника';gallery.append(img)});card.append(gallery)}if(x.audio){const audio=document.createElement('audio');audio.controls=true;audio.src=x.audio;card.append(audio)}root.append(card)})}
function renderHabits(){const root=$('#habitItems');if(!root)return;root.replaceChildren();if(!db.habits.length){root.innerHTML='<div class="empty">Добавь привычку, которую хочешь поддерживать регулярно.</div>';return}const todayKey=key(new Date());db.habits.forEach(h=>{const row=document.createElement('article');row.className='habit-row';const check=document.createElement('input');check.type='checkbox';check.checked=(h.doneDates||[]).includes(todayKey);check.onchange=()=>{h.doneDates=h.doneDates||[];h.doneDates=check.checked?[...new Set([...h.doneDates,todayKey])]:h.doneDates.filter(d=>d!==todayKey);persist()};const title=document.createElement('strong');title.textContent=h.name;const count=document.createElement('span');count.className='muted';count.textContent=(h.doneDates||[]).length+' выполнений';const del=document.createElement('button');del.className='smallbtn';del.textContent='×';del.setAttribute('aria-label','Удалить привычку');del.onclick=()=>{db.habits=db.habits.filter(x=>x.id!==h.id);persist()};row.append(check,title,count,del);root.append(row)})}
function renderChild(){const tasks=$('#childTasks');if(!tasks)return;const bal=moneyTotal();$('#childBalance').textContent=bal.toLocaleString('ru-RU')+' ₽';const goal=db.childGoal;$('#childGoalTitle').textContent=goal?.name||'Пока не задана';const target=Number(goal?.amount)||0;$('#childGoalProgress').textContent=bal.toLocaleString('ru-RU')+' ₽ из '+target.toLocaleString('ru-RU')+' ₽';$('#childGoalBar').style.width=(target?Math.min(100,Math.max(0,bal/target*100)):0)+'%';tasks.replaceChildren();const items=[...(db.childTasks||[])].sort((a,b)=>a.date.localeCompare(b.date));$('#childTaskCount').textContent=items.filter(x=>!x.done).length+' осталось';if(!items.length)tasks.innerHTML='<div class="empty">Пока нет дел. Здесь появятся задачи ребёнка и поручения родителей.</div>';items.forEach(x=>{const row=document.createElement('label');row.className='child-task'+(x.done?' done':'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!x.done;cb.onchange=()=>{x.done=cb.checked;persist()};const content=document.createElement('span');content.textContent=x.name+' · '+new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(dateObj(x.date))+' · '+x.by;const del=document.createElement('button');del.type='button';del.className='smallbtn';del.textContent='×';del.onclick=()=>{db.childTasks=db.childTasks.filter(y=>y.id!==x.id);persist()};row.append(cb,content,del);tasks.append(row)});const log=$('#childMoneyLog');log.replaceChildren();if(!db.childMoney.length)log.innerHTML='<div class="muted">Операций пока нет</div>';[...db.childMoney].reverse().forEach(x=>{const row=document.createElement('div');row.className='money-row';const left=document.createElement('span');left.textContent=x.note+' · '+new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(x.at));const amount=document.createElement('strong');amount.textContent=(x.kind==='in'?'+':'−')+Number(x.amount).toLocaleString('ru-RU')+' ₽';row.append(left,amount);log.append(row)})}
function readFileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
$('#addDiaryBtn').onclick=()=>{$('#diaryDate').value=key(selected);showModal('diaryModal')};
$('#diaryForm').onsubmit=async e=>{e.preventDefault();try{const photos=[...$('#diaryPhotos').files];if(photos.length>8)throw Error('Можно добавить не более 8 фотографий за одну запись.');const audioFile=$('#diaryAudio').files[0];db.diary.push({id:crypto.randomUUID(),date:$('#diaryDate').value,text:$('#diaryText').value.trim(),photos:await Promise.all(photos.map(readFileData)),audio:audioFile?await readFileData(audioFile):null});closeModal('diaryModal');e.target.reset();persist()}catch(err){alert(err.message||'Не удалось добавить вложение.')}};
$('#addHabitBtn').onclick=()=>{const name=prompt('Название привычки');if(name?.trim()){db.habits.push({id:crypto.randomUUID(),name:name.trim(),doneDates:[]});persist()}};
$('#addChildTaskBtn').onclick=()=>{$('#childTaskDate').value=key(selected);showModal('childTaskModal')};
$('#childTaskForm').onsubmit=e=>{e.preventDefault();db.childTasks.push({id:crypto.randomUUID(),name:$('#childTaskName').value.trim(),date:$('#childTaskDate').value,by:$('#childTaskBy').value,done:false});closeModal('childTaskModal');e.target.reset();persist()};
function addChildMoney(kind){const amount=Number(prompt(kind==='in'?'Сколько добавить в копилку?':'Сколько потратить?'));if(!Number.isFinite(amount)||amount<=0)return;if(kind==='out'&&amount>moneyTotal()){alert('В копилке пока недостаточно денег.');return}const note=prompt(kind==='in'?'За что пополнение?':'На что потратили?')|| (kind==='in'?'Пополнение':'Покупка');db.childMoney.push({id:crypto.randomUUID(),kind,amount,note,at:new Date().toISOString()});persist()}
$('#childAddMoney').onclick=()=>addChildMoney('in');$('#childSpendMoney').onclick=()=>addChildMoney('out');
$('#childSetGoal').onclick=()=>{const name=prompt('На что копим?');if(!name?.trim())return;const amount=Number(prompt('Сколько нужно накопить?'));if(!Number.isFinite(amount)||amount<=0)return;db.childGoal={name:name.trim(),amount};persist()};

let daySwipeStart=null;const daySwipeEl=$('#dayContent');
daySwipeEl.addEventListener('pointerdown',e=>{if(e.target.closest('button,input,textarea,select,.tasktools,.free-time-action,.task-action-menu'))return;daySwipeStart={x:e.clientX,y:e.clientY,id:e.pointerId};daySwipeEl.classList.add('swipe-preview')});
daySwipeEl.addEventListener('pointermove',e=>{if(!daySwipeStart||daySwipeStart.id!==e.pointerId)return;const dx=e.clientX-daySwipeStart.x,dy=e.clientY-daySwipeStart.y;if(Math.abs(dx)>Math.abs(dy)*1.15)daySwipeEl.style.transform='translateX('+dx+'px)'});
daySwipeEl.addEventListener('pointerup',e=>{if(!daySwipeStart||daySwipeStart.id!==e.pointerId)return;const dx=e.clientX-daySwipeStart.x,dy=e.clientY-daySwipeStart.y;daySwipeStart=null;daySwipeEl.classList.remove('swipe-preview');daySwipeEl.style.transform='';if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35){selected=addDays(selected,dx<0?1:-1);render()}});
daySwipeEl.addEventListener('pointercancel',()=>{daySwipeStart=null;daySwipeEl.classList.remove('swipe-preview');daySwipeEl.style.transform=''});
function render(){try{localStorage.setItem('ritm_calendar_view','day');localStorage.setItem('ritm_calendar_date',key(selected))}catch(error){console.warn('Не удалось сохранить настройки календаря:',error)}renderDay();renderFamily();renderLists();renderDiary();renderHabits();renderChild()}
function showModal(id){$('#'+id).classList.add('show')}function closeModal(id){$('#'+id).classList.remove('show')}function chooseRepeatScope(){return new Promise(resolve=>{const modal=$('#repeatScopeModal');const finish=value=>{closeModal('repeatScopeModal');modal.querySelectorAll('[data-repeat-scope]').forEach(b=>b.onclick=null);$('#repeatScopeCancel').onclick=null;modal.onclick=null;resolve(value)};modal.querySelectorAll('[data-repeat-scope]').forEach(b=>b.onclick=()=>finish(b.dataset.repeatScope));$('#repeatScopeCancel').onclick=()=>finish(null);modal.onclick=e=>{if(e.target===modal)finish(null)};showModal('repeatScopeModal')})}
function chooseDeleteScope(){return new Promise(resolve=>{const modal=$('#repeatDeleteScopeModal');const finish=value=>{closeModal('repeatDeleteScopeModal');modal.querySelectorAll('[data-delete-scope]').forEach(b=>b.onclick=null);$('#deleteScopeCancel').onclick=null;modal.onclick=null;resolve(value)};modal.querySelectorAll('[data-delete-scope]').forEach(b=>b.onclick=()=>finish(b.dataset.deleteScope));$('#deleteScopeCancel').onclick=()=>finish(null);modal.onclick=e=>{if(e.target===modal)finish(null)};showModal('repeatDeleteScopeModal')})}
function weekBounds(date){const d=dateObj(date),monday=addDays(d,-((d.getDay()+6)%7));return {start:key(monday),end:key(addDays(monday,6))}}
function occurrenceFields(task){return {name:task.name,time:task.time||'',endTime:task.endTime||'',duration:Number(task.duration)||0,scheduleMode:task.scheduleMode||'fixed',category:task.category||'Личное',icon:task.icon||'',note:task.note||''}}
function preservePastOccurrences(task,until){if(!task?.repeat||task.repeat.type==='none')return;for(let d=dateObj(task.date),k=key(d);k<=until;d=addDays(d,1),k=key(d)){if(!occursOn(task,k))continue;const id=occurrenceKey(task.id,k),existing=db.occurrences[id]||{};if(existing.skipped)continue;db.occurrences[id]={...occurrenceFields(task),...existing,preserved:true,done:existing.done??false}}}
function applyOccurrenceEdit(task,date,values){const id=occurrenceKey(task.id,date),existing=db.occurrences[id]||{};db.occurrences[id]={...existing,...occurrenceFields(values),preserved:!!existing.preserved}}
function syncSleepWakePair(sleepDate,forceSeries=false){
  const wakeDate=key(addDays(dateObj(sleepDate),1));
  const sleep=tasksForDate(dateObj(sleepDate)).find(x=>x.dayBoundary==='end'||TimeEngine.inferDayBoundary(x.name)==='end');
  const wake=tasksForDate(dateObj(wakeDate)).find(x=>x.dayBoundary==='start'||TimeEngine.inferDayBoundary(x.name)==='start');
  if(!sleep||!wake)return false;
  const updated={...sleep};TimeEngine.syncSleepToWake(updated,wake);
  if(updated.endTime===sleep.endTime&&updated.duration===sleep.duration)return false;
  const base=db.tasks.find(x=>x.id===(sleep.seriesId||sleep.id));if(!base)return false;
  if(forceSeries||!base.repeat||base.repeat.type==='none')Object.assign(base,{endTime:updated.endTime,duration:updated.duration});
  else{const id=occurrenceKey(base.id,sleep.occurrenceDate||sleepDate);db.occurrences[id]={...(db.occurrences[id]||{}),endTime:updated.endTime,duration:updated.duration};}
  return true;
}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeModal(b.dataset.close));document.querySelectorAll('.modalback').forEach(m=>m.onclick=e=>{if(e.target===m)closeModal(m.id)});
function minutesToClock(total){total=((total%1440)+1440)%1440;return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0')}
function parseClockInput(value,allowLong=false){const v=String(value||'').trim();if(!v)return null;const m=v.match(/^(\d{1,2}):(\d{2})$/);if(!m)return NaN;const h=Number(m[1]),min=Number(m[2]);if(min>59||h>(allowLong?99:23))return NaN;return h*60+min}function formatClockInput(field,allowLong=false){let value=field.value.trim();if(!value)return true;if(/^\d{3,4}$/.test(value)){value=value.length===3?value[0]+':'+value.slice(1):value.slice(0,2)+':'+value.slice(2);field.value=value}const total=parseClockInput(value,allowLong);if(!Number.isFinite(total))return false;const h=Math.floor(total/60),min=total%60;field.value=String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');return true}function maskClockDigits(field){const digits=field.value.replace(/\D/g,'').slice(0,4);if(digits.length<=2){field.value=digits;return}field.value=digits.length===3?digits[0]+':'+digits.slice(1):digits.slice(0,2)+':'+digits.slice(2)}function readDuration(){const total=TimeEngine.parseDurationInput($('#taskDurationPicker').value);return Number.isFinite(total)?total:0}
function formatDurationInput(field){const value=field.value.trim();if(!value)return true;const total=TimeEngine.parseDurationInput(value);if(!Number.isFinite(total))return false;field.value=String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');return true}
function updateTaskTiming(source){const start=$('#taskTime').value,end=$('#taskEndTime').value,duration=readDuration();if(source==='end'&&start&&end){const a=parseClockInput(start),b=parseClockInput(end);let diff=b-a;if(diff<0)diff+=1440;$('#taskDurationPicker').value=minutesToClock(diff)}else if(source==='start'&&start){if(duration>0){$('#taskEndTime').value=minutesToClock(parseClockInput(start)+duration)}else if(end){const a=parseClockInput(start),b=parseClockInput(end);let diff=b-a;if(diff<0)diff+=1440;$('#taskDurationPicker').value=diff>0?minutesToClock(diff):''}}else if(source==='duration'){if(start&&duration>0)$('#taskEndTime').value=minutesToClock(parseClockInput(start)+duration);else if(!duration)$('#taskEndTime').value=''};syncDurationPreset()}
let durationCustomOpen=false;function syncDurationPreset(){const value=readDuration(),isPreset=[15,30,45,60,120].includes(value),hasCustom=value>0&&!isPreset;if(hasCustom)durationCustomOpen=true;document.querySelectorAll("#durationField [data-duration-min]").forEach(b=>b.classList.toggle("active",Number(b.dataset.durationMin)===value));$("#durationCustomWrap").classList.toggle("hidden",!durationCustomOpen);$("#durationCustomBtn").classList.toggle("active",durationCustomOpen)}
document.querySelectorAll("#durationField [data-duration-min]").forEach(button=>button.addEventListener("click",()=>{durationCustomOpen=false;$("#taskDurationPicker").value=minutesToClock(Number(button.dataset.durationMin));updateTaskTiming("duration");syncDurationPreset()}));$("#durationField .duration-presets").addEventListener("click",event=>{const custom=event.target.closest("#durationCustomBtn");if(!custom)return;event.preventDefault();event.stopPropagation();durationCustomOpen=true;syncDurationPreset();$("#taskDurationPicker").focus()});
function openTask(id=null,occurrenceDate=null,displayDate=null){editing=id;editingOccurrenceDate=occurrenceDate;let t=db.tasks.find(x=>x.id===id);if(t&&occurrenceDate)t={...t,...(db.occurrences[occurrenceKey(id,occurrenceDate)]||{})};$('#taskModalTitle').textContent=t?'Изменить задачу':'Новая задача';$('#taskName').value=t?.name||'';$('#taskTime').value=t?.time||'';$('#taskEndTime').value=t?.endTime||(t?.time&&Number(t?.duration)>0?minutesToClock(taskStartMinutes(t)+Number(t.duration)):'');$('#taskDurationPicker').value=t?.duration!=null&&Number(t.duration)>0?minutesToClock(t.duration):'';durationCustomOpen=Number(t?.duration)>0&&![15,30,45,60,120].includes(Number(t.duration));syncDurationPreset();$('#taskDate').value=displayDate||t?.movedTo||occurrenceDate||t?.date||key(selected);$('#taskScheduleMode').value=t?.scheduleMode||'fixed';syncTaskModeButtons();renderCategoryOptions(t?.category||'Личное');$('#taskNote').value=t?.note||'';$('#taskShare').checked=!!t?.shared;$('#taskRepeat').value=t?.repeat?.type||'none';$('#repeatEvery').value=t?.repeat?.every||2;$('#repeatEnd').value=t?.repeat?.end||'';document.querySelectorAll('#repeatWeekdays input').forEach(c=>c.checked=(t?.repeat?.weekdays||[]).includes(+c.value));updateRepeatFields();$('#taskDelete').style.display=t?'block':'none';showModal('taskModal')}
function renderCategoryOptions(selectedValue){const select=$('#taskCategory');if(!select)return;const categories=Array.isArray(db.categories)?db.categories:['Личное'];select.replaceChildren();categories.forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;select.append(option)});if(selectedValue&&categories.includes(selectedValue))select.value=selectedValue;else if(categories.length)select.value=categories[0]}
$('#addCategoryBtn').onclick=()=>{const name=prompt('Название новой категории');if(!name||!name.trim())return;const clean=name.trim().slice(0,30);if(db.categories.some(x=>x.toLocaleLowerCase('ru-RU')===clean.toLocaleLowerCase('ru-RU'))){alert('Такая категория уже существует.');return}db.categories.push(clean);db.categoryColors=db.categoryColors||{};db.categoryColors[clean]=['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'][db.categories.length%8];renderCategoryOptions(clean);persist()};
$('#removeCategoryBtn').onclick=()=>{const name=$('#taskCategory').value;if(!name)return;if(name==='Личное'){alert('Категорию «Личное» нельзя удалить.');return}if(!confirm('Удалить категорию «'+name+'»? Задачи с ней будут перенесены в «Личное».'))return;db.categories=db.categories.filter(x=>x!==name);db.tasks.forEach(t=>{if(t.category===name)t.category='Личное'});Object.values(db.occurrences||{}).forEach(o=>{if(o.category===name)o.category='Личное'});renderCategoryOptions('Личное');persist()};
function updateRepeatFields(){const v=$('#taskRepeat').value;$('#repeatWeekdays').classList.toggle('hidden',v!=='weekly');$('#repeatInterval').classList.toggle('hidden',v!=='interval');$('#repeatEndWrap').classList.toggle('hidden',v==='none')}
$('#taskRepeat').onchange=updateRepeatFields;function syncTaskModeButtons(){const value=$('#taskScheduleMode').value||'fixed';document.querySelectorAll('[data-task-mode]').forEach(button=>{const active=button.dataset.taskMode===value;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))})}document.querySelectorAll('[data-task-mode]').forEach(button=>button.addEventListener('click',()=>{$('#taskScheduleMode').value=button.dataset.taskMode;syncTaskModeButtons()}));['taskTime','taskEndTime','taskDurationPicker'].forEach(id=>$('#'+id).addEventListener('input',()=>{const field=$('#'+id);if(id==='taskDurationPicker'){if(Number.isFinite(TimeEngine.parseDurationInput(field.value)))updateTaskTiming('duration');else syncDurationPreset()}else{maskClockDigits(field);if(Number.isFinite(parseClockInput(field.value)))updateTaskTiming(id==='taskTime'?'start':'end')}}));$('#taskTime').onchange=()=>{if(!formatClockInput($('#taskTime')))return;updateTaskTiming('start')};$('#taskEndTime').onchange=()=>{if(!formatClockInput($('#taskEndTime')))return;updateTaskTiming('end')};$('#taskDurationPicker').onchange=()=>{if(!formatDurationInput($('#taskDurationPicker')))return;updateTaskTiming('duration');syncDurationPreset()};document.querySelectorAll('[data-clear-time]').forEach(button=>button.onclick=()=>{const field=$('#'+button.dataset.clearTime);field.value='';if(field.id==='taskDurationPicker')durationCustomOpen=false;field.dispatchEvent(new Event('input',{bubbles:true}));});

let quickAddDate=null,quickParsed=null,quickAddGap=null,quickAddShelfItemId=null;
let quickParseChoice='time';
function parseQuickTask(input,baseDate){return parseQuickTaskText(input,baseDate,{categories:db.categories,choice:quickParseChoice});}
function renderQuickPreview(){
  const box=$('#quickAddPreview');if(!box)return;
  quickParsed=parseQuickTask($('#quickAddText').value,quickAddDate||selected);
  if(!quickParsed){box.classList.remove('has-choices');box.replaceChildren();const hint=document.createElement('span');hint.className='muted';hint.textContent=quickAddGap?'В расписание: '+quickAddGap.start+' · '+formatDuration(quickAddGap.duration):'Напиши название задачи';box.append(hint);return}
  box.classList.toggle('has-choices',!!quickParsed.ambiguity);
  const gapDefault=quickAddGap&&!quickParsed.time?quickAddGap:null;
  const chips=[labelDate(dateObj(quickParsed.date)),quickParsed.time||(gapDefault?gapDefault.start:'Без времени')];
  const previewDuration=quickParsed.duration||(gapDefault?gapDefault.duration:0);
  if(previewDuration)chips.push('Длительность '+formatDuration(previewDuration));
  if(quickParsed.repeat)chips.push(quickParsed.repeat.type==='daily'?'Каждый день':quickParsed.repeat.weekdays?.length===5?'По будням':'Повтор по дням недели');
  box.replaceChildren();const title=document.createElement('strong');title.textContent=quickParsed.name;const meta=document.createElement('div');meta.className='quick-preview-meta';chips.forEach(x=>{const chip=document.createElement('span');chip.textContent=x;meta.append(chip)});box.append(title,meta);
  if(quickParsed.ambiguity){
    const choices=document.createElement('div');choices.className='quick-parse-choices';
    const timeChoice=document.createElement('button');timeChoice.type='button';timeChoice.className='quick-parse-choice'+(quickParseChoice==='time'?' active':'');timeChoice.textContent=quickParsed.ambiguity.time+' · время';timeChoice.onclick=()=>{quickParseChoice='time';renderQuickPreview()};
    const dateChoice=document.createElement('button');dateChoice.type='button';dateChoice.className='quick-parse-choice'+(quickParseChoice==='date'?' active':'');dateChoice.textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(dateObj(quickParsed.ambiguity.date))+' · дата';dateChoice.onclick=()=>{quickParseChoice='date';renderQuickPreview()};
    choices.append(timeChoice,dateChoice);box.append(choices);
  }
}
function openQuickAdd(source='day',value='',baseDate=null,options={}){
  quickAddDate=baseDate?new Date(baseDate.getFullYear(),baseDate.getMonth(),baseDate.getDate()):(source==='day'?new Date(selected.getFullYear(),selected.getMonth(),selected.getDate()):new Date(today.getFullYear(),today.getMonth(),today.getDate()));
  quickAddGap=options.gap||null;quickAddShelfItemId=options.shelfItemId||null;quickParseChoice='time';
  $('#quickAddText').value=value;renderQuickPreview();showModal('quickAddModal');setTimeout(()=>$('#quickAddText').focus(),80);
}
$('#quickFab').onclick=()=>openQuickAdd(tab==='day'?'day':'other');
$('#quickAddExpand').onclick=()=>{
  const raw=$('#quickAddText').value.trim();
  const parsed=raw?parseQuickTask(raw,quickAddDate||selected):null;
  document.activeElement?.blur?.();
  closeModal('quickAddModal');
  openTask();
  if(!parsed?.name){
    $('#taskDate').value=key(quickAddDate||selected);
    setTimeout(()=>$('#taskName').focus(),80);
    return;
  }
  $('#taskName').value=parsed.name;
  $('#taskDate').value=parsed.date||key(quickAddDate||selected);
  $('#taskTime').value=parsed.time||'';
  $('#taskEndTime').value=parsed.endTime||'';
  $('#taskDurationPicker').value=parsed.duration?minutesToClock(parsed.duration):'';
  renderCategoryOptions(parsed.category||'Личное');
  $('#taskRepeat').value=parsed.repeat?.type||'none';
  if(parsed.repeat?.weekdays)document.querySelectorAll('#repeatWeekdays input').forEach(c=>c.checked=parsed.repeat.weekdays.includes(+c.value));
  updateRepeatFields();
};
$('#quickAddText').addEventListener('input',()=>{quickParseChoice='time';renderQuickPreview()});

$('#quickAddForm').onsubmit=e=>{
  e.preventDefault();const parsed=parseQuickTask($('#quickAddText').value,quickAddDate||selected);if(!parsed?.name){alert('Напиши название задачи.');return}
  const defaultGap=quickAddGap&&!parsed.time?quickAddGap:null,time=parsed.time||(defaultGap?defaultGap.start:''),duration=parsed.duration||(defaultGap?defaultGap.duration:0),endTime=time&&duration?minutesToClock((taskStartMinutes({time})+duration)%1440):(time?parsed.endTime:'');
  const task={id:crypto.randomUUID(),name:parsed.name,time,duration:duration||0,endTime,date:parsed.date,category:parsed.category,icon:'',note:'',done:false,shared:false};warnTaskConflict(task,task.date,task.time);
  if(parsed.repeat)task.repeat=parsed.repeat;
  db.tasks.push(task);if(quickAddShelfItemId)db.shelf=(db.shelf||[]).filter(x=>x.id!==quickAddShelfItemId);selected=dateObj(parsed.date);quickAddGap=null;quickAddShelfItemId=null;closeModal('quickAddModal');$('#quickAddText').value='';persist();
};

$('#addBtn').onclick=()=>openTask();let allowTaskOverlapSaveOnce=false;
$('#taskForm').onsubmit=async e=>{e.preventDefault();if(!formatClockInput($('#taskTime'))||!formatClockInput($('#taskEndTime'))||!formatDurationInput($('#taskDurationPicker'))){alert('Введи длительность как 35 минут, 4 часа или 03:00.');return}
if(readDuration()>0)updateTaskTiming('duration');
let old=db.tasks.find(x=>x.id===editing),scope='all';if(old?.repeat&&editingOccurrenceDate){scope=await chooseRepeatScope();if(!scope)return}
let type=$('#taskRepeat').value,repeat={type};if(type==='weekly'){repeat.weekdays=[...document.querySelectorAll('#repeatWeekdays input:checked')].map(c=>+c.value);if(!repeat.weekdays.length){alert('Выбери хотя бы один день недели.');return}}if(type==='interval')repeat.every=Math.max(2,+$('#repeatEvery').value||2);if(type!=='none'&&$('#repeatEnd').value)repeat.end=$('#repeatEnd').value;
let t={id:editing||crypto.randomUUID(),name:$('#taskName').value.trim(),time:$('#taskTime').value,duration:readDuration(),endTime:$('#taskEndTime').value,date:$('#taskDate').value,category:$('#taskCategory').value,scheduleMode:$('#taskScheduleMode').value||'fixed',icon:editing&&editingOccurrenceDate?(db.occurrences[occurrenceKey(editing,editingOccurrenceDate)]?.icon??old?.icon??''):(old?.icon||''),note:$('#taskNote').value.trim(),done:old?.done||false,doneAt:old?.repeat&&old.repeat.type!=='none'?undefined:old?.doneAt,actualTime:old?.repeat&&old.repeat.type!=='none'?undefined:old?.actualTime,completionKind:old?.repeat&&old.repeat.type!=='none'?undefined:old?.completionKind,shared:$('#taskShare').checked,dayBoundary:old?.dayBoundary,plannedTime:old?.plannedTime,plannedEndTime:old?.plannedEndTime,plannedDuration:old?.plannedDuration,repeat};if(type==='none')delete t.repeat;

const isSeriesEdit=!!(editing&&old?.repeat&&editingOccurrenceDate),selectedOccurrence=editingOccurrenceDate||old?.date||t.date;
const movedOccurrence=isSeriesEdit&&!!(db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedTo||db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedFrom),conflictDate=isSeriesEdit?(scope==='1'&&movedOccurrence?t.date:selectedOccurrence):t.date,warnTask=isSeriesEdit?{...t,seriesId:old.id,occurrenceDate:selectedOccurrence}:t;
if(!allowTaskOverlapSaveOnce){const conflicts=findTaskConflicts(warnTask,conflictDate,t.time);if(conflicts.length){showTaskSaveConflict(conflicts);return}}else allowTaskOverlapSaveOnce=false;
if(isSeriesEdit&&scope==='1'){applyOccurrenceEdit(old,selectedOccurrence,t);if(movedOccurrence){const occurrence=db.occurrences[occurrenceKey(old.id,selectedOccurrence)];occurrence.movedFrom=true;occurrence.movedTo=t.date||occurrence.movedTo;}}
else if(isSeriesEdit&&scope==='2'){const bounds=weekBounds(selectedOccurrence),todayKey=key(new Date()),start=[bounds.start,todayKey,selectedOccurrence].sort().slice(-1)[0];let applied=0;for(let d=dateObj(start),k=key(d);k<=bounds.end;d=addDays(d,1),k=key(d)){if(k===selectedOccurrence||occursOn(old,k)){applyOccurrenceEdit(old,k,t);applied++}}if(!applied){alert('В этой неделе нет текущих или будущих выполнений для изменения.');return}}
else if(isSeriesEdit&&scope==='3'){const todayKey=key(new Date()),yesterday=key(addDays(new Date(),-1));preservePastOccurrences(old,yesterday);if(old.date<=yesterday){old.repeat={...old.repeat,end:yesterday};}else{db.tasks=db.tasks.filter(x=>x.id!==old.id);Object.keys(db.occurrences).forEach(id=>{if(id.startsWith(old.id+'@'))delete db.occurrences[id]})}db.family=db.family.filter(x=>x.sourceTaskId!==old.id);t.id=crypto.randomUUID();t.date=selectedOccurrence<todayKey?todayKey:selectedOccurrence;t.done=false;db.tasks.push(t);}
else if(editing)db.tasks=db.tasks.map(x=>x.id===editing?t:x);else db.tasks.push(t);
const changedBoundary=t.dayBoundary||TimeEngine.inferDayBoundary(t.name),changedDate=isSeriesEdit?selectedOccurrence:t.date;
if(changedBoundary==='end')syncSleepWakePair(changedDate,!!(isSeriesEdit&&scope==='3'));
else if(changedBoundary==='start')syncSleepWakePair(key(addDays(dateObj(changedDate),-1)),!!(isSeriesEdit&&scope==='3'));
if(isSeriesEdit&&scope==='2'){const bounds=weekBounds(selectedOccurrence);for(let d=dateObj(bounds.start),k=key(d);k<=bounds.end;d=addDays(d,1),k=key(d)){syncSleepWakePair(k,false)}}
if(t.shared){let projection=db.family.find(x=>x.sourceTaskId===t.id);if(!projection)db.family.push({id:crypto.randomUUID(),sourceTaskId:t.id,name:t.name,date:t.date,time:t.time,endTime:t.endTime||'',author:'Я',note:'Опубликовано из личного плана',audience:'all',state:'active',personalDone:false});else Object.assign(projection,{name:t.name,date:t.date,time:t.time,endTime:t.endTime||''});}else if(!(isSeriesEdit&&(scope==='1'||scope==='2')))db.family=db.family.filter(x=>x.sourceTaskId!==t.id);
selected=dateObj(isSeriesEdit&&scope!=='3'?(scope==='1'&&movedOccurrence?t.date:selectedOccurrence):t.date);closeModal('taskModal');persist()};
$('#taskDelete').onclick=()=>{if(!editing)return;const old=db.tasks.find(x=>x.id===editing);if(old?.repeat){askDelete({id:old.id+'@'+(editingOccurrenceDate||old.date),seriesId:old.id,occurrenceDate:editingOccurrenceDate||old.date,name:old.name,fromEditor:true})}else askDelete({id:old.id,fromEditor:true})};
let moveSelectedDate=null,moveMonthDate=null,planningCalendarMode=false;
function taskStartMinutes(t){return TimeEngine.parseClock(t?.time)}function taskDurationMinutes(t){return TimeEngine.durationOf(t)}
function sameMovingOccurrence(a,b){if(movingTask?.seriesId)return a.seriesId===movingTask.seriesId&&a.occurrenceDate===movingTask.occurrenceDate;return !a.seriesId&&a.id===movingTask?.id}
function tasksForMoveDate(date){const k=key(date),personal=tasksForDate(date),family=db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===k).map(x=>({id:'family-'+x.id,sourceId:x.id,isFamily:true,name:x.name,date:x.date,time:x.time,endTime:x.endTime||'',duration:0,scheduleMode:'fixed',category:'Семья',done:!!x.personalDone,note:'Семейное событие'}));return [...personal,...family]}
function taskSegments(task){const interval=TimeEngine.conflictInterval(task);if(!interval)return[];let cursor=interval.start,remaining=interval.end-interval.start,offset=0,segments=[];while(remaining>0&&offset<5){const dayEnd=(offset+1)*1440,length=Math.min(remaining,dayEnd-cursor),dayStart=offset*1440;segments.push({dayOffset:offset,start:cursor-dayStart,end:cursor-dayStart+length});remaining-=length;offset++;cursor=dayEnd}return segments}
function sameTaskOccurrence(a,b){const aId=a.seriesId||a.id,bId=b.seriesId||b.id;if(!aId||aId!==bId)return false;const aDate=a.occurrenceDate||a.displayDate||a.date,bDate=b.occurrenceDate||b.displayDate||b.date;return !aDate||!bDate||aDate===bDate}
function findTaskConflicts(task,date,time){if(!time||task?.scheduleMode==='parallel')return[];const candidate={...task,date,time},candidateSegments=taskSegments(candidate);if(!candidateSegments.length)return[];const base=dateObj(date),maxOffset=Math.max(...candidateSegments.map(x=>x.dayOffset)),found=new Map();for(let sourceOffset=-1;sourceOffset<=maxOffset;sourceOffset++){const sourceDate=addDays(base,sourceOffset);for(const other of tasksForMoveDate(sourceDate)){if(other.done||sameTaskOccurrence(candidate,other)||other?.scheduleMode==='parallel')continue;for(const a of candidateSegments)for(const b of taskSegments(other)){if(a.dayOffset===sourceOffset+b.dayOffset&&a.start<b.end&&b.start<a.end){const conflictDate=key(addDays(base,a.dayOffset)),id=(other.seriesId||other.id)+'@'+(other.occurrenceDate||other.displayDate||other.date||conflictDate);found.set(id,{task:other,date:conflictDate})}}}}return [...found.values()]}
function findTaskConflict(task,date,time){return findTaskConflicts(task,date,time)[0]||null}
function warnTaskConflict(task,date,time){const conflict=findTaskConflict(task,date,time);if(conflict)alert('Внимание: «'+task.name+'» пересекается по времени с задачей «'+conflict.task.name+'» ('+(conflict.task.time||'без времени')+'). Сохранение продолжится, но расписание будет пересекаться.')}



function showTaskSaveConflict(conflicts){const root=$('#taskSaveConflictList');root.replaceChildren();conflicts.forEach(({task,date})=>{const row=document.createElement('div');row.className='drag-conflict-item';const name=document.createElement('strong');name.textContent=task.name;const info=document.createElement('span');info.textContent=(task.time||'Без времени')+(date?' · '+labelDate(dateObj(date)):'');row.append(name,info);root.append(row)});showModal('taskSaveConflictModal')}
$('#taskSaveConflictChange').onclick=()=>closeModal('taskSaveConflictModal');
$('#taskSaveConflictKeep').onclick=()=>{closeModal('taskSaveConflictModal');allowTaskOverlapSaveOnce=true;$('#taskForm').requestSubmit()};
function renderMoveDay(){const date=dateObj(moveSelectedDate),tasks=tasksForMoveDate(date).filter(x=>planningCalendarMode||!sameMovingOccurrence(x,movingTask)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));$('#moveDayTitle').textContent='Задачи · '+labelDate(date);$('#moveDayCount').textContent=tasks.length+' шт.';const root=$('#moveDayTasks');root.replaceChildren();if(!tasks.length){const empty=document.createElement('div');empty.className='muted';empty.textContent='На этот день задач пока нет.';root.append(empty)}else tasks.forEach(t=>{const row=document.createElement('div');row.className='move-day-task';const name=document.createElement('span');name.className='move-day-task-name';name.textContent=t.name;const actions=document.createElement('span');actions.className='move-day-task-actions';const meta=document.createElement('span');meta.className='move-day-task-meta';meta.textContent=t.time?(t.time+' · '+formatDuration(taskDurationMinutes(t))):'Без времени';actions.append(meta);if(!t.isFamily){const edit=document.createElement('button');edit.type='button';edit.className='move-day-task-edit';edit.title='Действия';edit.setAttribute('aria-label','Действия с задачей '+t.name);edit.textContent='✎';edit.onclick=()=>openTaskActionMenu(t,actions);actions.append(edit)}row.append(name,actions);root.append(row)});renderMoveCalendar()}
function renderMoveCalendar(){const root=$('#moveCalendar');root.replaceChildren();const first=new Date(moveMonthDate.getFullYear(),moveMonthDate.getMonth(),1),offset=(first.getDay()+6)%7,start=addDays(first,-offset);$('#moveMonthTitle').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(moveMonthDate);['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(x=>{const e=document.createElement('div');e.className='weekday';e.textContent=x;root.append(e)});for(let i=0;i<42;i++){const d=addDays(start,i),k=key(d),count=tasksForMoveDate(d).filter(x=>!sameMovingOccurrence(x,movingTask)).length,b=document.createElement('button');b.type='button';b.className='calday'+(d.getMonth()!==moveMonthDate.getMonth()?' outside':'')+(k===moveSelectedDate?' selected':'')+(k===key(today)?' today':'');const num=document.createElement('span');num.className='daynum';num.textContent=d.getDate();if(hasImportantTaskOnDate(d))b.classList.add('has-important-task');const dots=document.createElement('span');dots.className='daydots';dots.textContent=count?count+' задач':'';b.append(num,dots);b.onclick=()=>{moveSelectedDate=k;moveMonthDate=new Date(d.getFullYear(),d.getMonth(),1);renderMoveDay();};root.append(b)}}
function openMove(t){planningCalendarMode=false;movingTask=t;moveSelectedDate=t.displayDate||t.occurrenceDate||t.date||key(selected);moveMonthDate=new Date(dateObj(moveSelectedDate).getFullYear(),dateObj(moveSelectedDate).getMonth(),1);$('#moveModalTitle').textContent='Перенести задачу';$('#moveTimeField').classList.remove('hidden');$('#moveScopeHint').classList.remove('hidden');$('#moveTime').value=t.time||'';$('#moveScopeHint').textContent=t.seriesId&&db.tasks.find(x=>x.id===t.seriesId)?.repeat?'Переносится только выбранное выполнение. Остальные даты серии не изменятся.':'Выбранная задача будет перенесена на новую дату.';$('#moveSubmit').textContent='Перенести';renderMoveDay();showModal('moveModal')}
function openPlanningCalendar(){planningCalendarMode=true;movingTask=null;moveSelectedDate=key(selected);moveMonthDate=new Date(selected.getFullYear(),selected.getMonth(),1);$('#moveModalTitle').textContent='Планирование';$('#moveTimeField').classList.add('hidden');$('#moveScopeHint').classList.add('hidden');$('#moveSubmit').textContent='Добавить';renderMoveDay();showModal('moveModal')}
$('#movePrevMonth').onclick=()=>{moveMonthDate=new Date(moveMonthDate.getFullYear(),moveMonthDate.getMonth()-1,1);renderMoveCalendar()};$('#moveNextMonth').onclick=()=>{moveMonthDate=new Date(moveMonthDate.getFullYear(),moveMonthDate.getMonth()+1,1);renderMoveCalendar()};
$('#moveForm').onsubmit=e=>{e.preventDefault();if(!moveSelectedDate)return;if(planningCalendarMode){const target=dateObj(moveSelectedDate);closeModal('moveModal');openQuickAdd('day','',target);return}if(!movingTask)return;const target=moveSelectedDate,newTime=$('#moveTime').value,t=movingTask,duration=taskDurationMinutes(t),start=taskStartMinutes({time:newTime})??0,newEnd=newTime&&(Number(t.duration)>0||t.endTime)?minutesToClock((start+duration)%1440):'';warnTaskConflict(t,target,newTime);if(t.seriesId){const k=occurrenceKey(t.seriesId,t.occurrenceDate);db.occurrences[k]={...(db.occurrences[k]||{}),movedTo:target,movedFrom:true,time:newTime,endTime:newEnd};}else{const original=db.tasks.find(x=>x.id===t.id);if(original){original.date=target;original.time=newTime;original.endTime=newEnd;}}selected=dateObj(target);movingTask=null;planningCalendarMode=false;closeModal('moveModal');persist()};
function deleteSingleTask(item){const id=item.seriesId||item.id;db.tasks=db.tasks.filter(x=>x.id!==id);Object.keys(db.occurrences||{}).forEach(key=>{if(key.startsWith(id+'@'))delete db.occurrences[key]});db.family=db.family.filter(x=>x.sourceTaskId!==id);deletingTask=null;if(item.fromEditor)closeModal('taskModal');persist()}
function askDelete(t){deletingTask=t;const series=t.seriesId?db.tasks.find(x=>x.id===t.seriesId):null;if(series?.repeat&&series.repeat.type!=='none'){chooseDeleteScope().then(scope=>{if(scope)deleteRepeatScope(t,scope)})}else deleteSingleTask(t)}
function deleteRepeatScope(item,scope){const task=db.tasks.find(x=>x.id===(item.seriesId||item.id));if(!task)return;const selectedDate=item.occurrenceDate||item.displayDate||task.date,todayKey=key(new Date());if(scope==='1'){const id=occurrenceKey(task.id,selectedDate);db.occurrences[id]={...(db.occurrences[id]||{}),skipped:true,movedTo:null};}
else if(scope==='2'){const bounds=weekBounds(selectedDate),start=bounds.start>todayKey?bounds.start:todayKey;for(let d=dateObj(start),k=key(d);k<=bounds.end;d=addDays(d,1),k=key(d)){if(k===selectedDate||occursOn(task,k)){const id=occurrenceKey(task.id,k);db.occurrences[id]={...(db.occurrences[id]||{}),skipped:true,movedTo:null}}}Object.entries(db.occurrences).forEach(([id,value])=>{if(!id.startsWith(task.id+'@')||!value.movedTo)return;const source=id.slice(task.id.length+1);if(value.movedTo>=start&&value.movedTo<=bounds.end)db.occurrences[id]={...value,skipped:true,movedTo:null}});}
else if(scope==='3'){const yesterday=key(addDays(new Date(),-1));if(task.date<=yesterday){preservePastOccurrences(task,yesterday);task.repeat={...task.repeat,end:yesterday};}else{db.tasks=db.tasks.filter(x=>x.id!==task.id);Object.keys(db.occurrences).forEach(id=>{if(id.startsWith(task.id+'@'))delete db.occurrences[id]});}Object.entries(db.occurrences).forEach(([id,value])=>{if(id.startsWith(task.id+'@')){const source=id.slice(task.id.length+1);if(source>yesterday||value.movedTo>yesterday)db.occurrences[id]={...value,skipped:true,movedTo:null}}});db.family=db.family.filter(x=>x.sourceTaskId!==task.id);}
deletingTask=null;if(item.fromEditor)closeModal('taskModal');persist()}
$('#addFamilyBtn').onclick=()=>{ $('#familyDate').value=key(selected);showModal('familyModal')};$('#familyForm').onsubmit=e=>{e.preventDefault();const start=$('#familyTime').value,end=$('#familyEndTime').value;if(end&&!start){alert('Укажи время начала, если задано время окончания.');return}if(start&&end&&start===end){alert('Время окончания должно отличаться от времени начала.');return}db.family.push({id:crypto.randomUUID(),name:$('#familyName').value.trim(),date:$('#familyDate').value,time:start,endTime:end,author:$('#familyAuthor').value,note:$('#familyNote').value.trim(),audience:$('#familyAudience').value,state:'background'});closeModal('familyModal');e.target.reset();persist()};
$('#addListBtn').onclick=()=>showModal('listModal');$('#listForm').onsubmit=e=>{e.preventDefault();db.lists.push({id:crypto.randomUUID(),name:$('#listName').value.trim(),type:$('#listType').value,items:[]});closeModal('listModal');e.target.reset();persist()};
$('#todayBtn').onclick=()=>{selected=new Date(today.getFullYear(),today.getMonth(),today.getDate());setTab('day')};$('#jumpDate').onchange=()=>{if($('#jumpDate').value){selected=dateObj($('#jumpDate').value);render()}};$('#dateTitle').onclick=openDatePicker;$('#themeBtn').onclick=()=>setTheme(theme==='light'?'dark':'light');
$('#appMenuBtn').onclick=()=>showModal('appMenuModal');$('#openSettingsBtn').onclick=()=>{closeModal('appMenuModal');showModal('settingsModal')};$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({version:4,exportedAt:new Date().toISOString(),...db},null,2)],{type:'application/json'}),a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='ritm-backup-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('#importBtn').onclick=()=>$('#fileInput').click();$('#fileInput').onchange=async e=>{try{let v=JSON.parse(await e.target.files[0].text());if(!Array.isArray(v.tasks)||!Array.isArray(v.family)||!Array.isArray(v.lists))throw Error();if(confirm('Заменить текущие данные резервной копией?')){db=normalizeState(v);persist()}}catch{alert('Файл не похож на резервную копию Ритма v2.')}e.target.value=''};
function syncMobileKeyboardUi(){
  const mobile=window.matchMedia('(max-width: 600px)').matches,active=document.activeElement;
  const editable=!!active&&(active.matches('input,textarea,select')||active.isContentEditable)&&!active.disabled&&!active.readOnly;
  const root=document.documentElement,vv=window.visualViewport,viewportHeight=vv?vv.height:window.innerHeight,viewportTop=vv?vv.offsetTop:0;
  // A focused field alone does not mean the iOS keyboard is open. Only activate
  // keyboard layout when the visual viewport has actually contracted.
  const keyboardVisible=mobile&&editable&&!!vv&&(window.innerHeight-vv.height>120);
  document.body.classList.toggle('keyboard-open',keyboardVisible);
  const top=document.querySelector('.top'),tabs=document.querySelector('#mainTabs'),dock=document.querySelector('#mobileDock'),panel=document.querySelector('main.panel');
  if(mobile&&top&&tabs&&panel){const panelTop=Math.ceil(panel.getBoundingClientRect().top),dockHeight=dock&&getComputedStyle(dock).display!=='none'?Math.ceil(dock.getBoundingClientRect().height):0;root.style.setProperty('--ritm-day-panel-height',Math.max(180,Math.floor(viewportHeight-panelTop-dockHeight-8))+'px')}else root.style.removeProperty('--ritm-day-panel-height');
  if(keyboardVisible){
    const modal=active.closest('.modalback.show'),modalHeight=Math.max(160,Math.floor(viewportHeight-16));
    root.style.setProperty('--ritm-visual-viewport-height',Math.floor(viewportHeight)+'px');root.style.setProperty('--ritm-visual-viewport-top',Math.floor(viewportTop)+'px');root.style.setProperty('--ritm-modal-max-height',modalHeight+'px');root.style.setProperty('--ritm-task-modal-max-height',modalHeight+'px');
    const ensureVisible=()=>{
      if(!document.body.classList.contains('keyboard-open')||(modal&&!modal.classList.contains('show'))||!editable)return;
      const field=document.activeElement,container=field.closest('.modalback.show')?.querySelector(':scope > .modal');
      if(!field||!container)return;
      const fieldRect=field.getBoundingClientRect(),containerRect=container.getBoundingClientRect(),pad=18;
      let delta=0;
      if(fieldRect.bottom>containerRect.bottom-pad)delta=fieldRect.bottom-(containerRect.bottom-pad);
      else if(fieldRect.top<containerRect.top+pad)delta=fieldRect.top-(containerRect.top+pad);
      if(delta)container.scrollTo({top:Math.max(0,container.scrollTop+delta),behavior:'smooth'});
    };
    requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ensureVisible)));
  }else{root.style.removeProperty('--ritm-visual-viewport-height');root.style.removeProperty('--ritm-visual-viewport-top');root.style.removeProperty('--ritm-modal-max-height');root.style.removeProperty('--ritm-task-modal-max-height')}
}
document.addEventListener('focusin',syncMobileKeyboardUi);document.addEventListener('focusout',()=>setTimeout(syncMobileKeyboardUi,100));window.addEventListener('resize',syncMobileKeyboardUi);if(window.visualViewport){window.visualViewport.addEventListener('resize',syncMobileKeyboardUi);window.visualViewport.addEventListener('scroll',syncMobileKeyboardUi)}window.addEventListener('orientationchange',syncMobileKeyboardUi);syncMobileKeyboardUi();
setTheme(theme);bootStorage();setInterval(()=>{updateCurrentTimeBead();const now=new Date(),nowKey=key(now),previousKey=key(today);if(nowKey!==previousKey){if(key(selected)===previousKey)selected=new Date(now.getFullYear(),now.getMonth(),now.getDate());today=new Date(now.getFullYear(),now.getMonth(),now.getDate());render()}},1000);
function openToday(){const now=new Date();today=new Date(now.getFullYear(),now.getMonth(),now.getDate());selected=new Date(today);render()}
addEventListener('pageshow',openToday);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(error=>console.warn('Не удалось обновить офлайн-режим:',error)));
