import * as TimeEngine from '../time-engine.js?v=20261202-3';
import { parseQuickTask as parseQuickTaskText } from '../quick-add-parser.js?v=20261128-3';
import { createSerializedStateWriter } from '../state-write-queue.js?v=20261128-3';
import { readLocalState, writeLocalState } from './storage.js?v=20261202-2';
import { validState, normalizeState } from './storage/state-normalizer.js?v=20261202-4';
import { dateKey as key, createDateUtils } from './calendar/date-utils.js?v=20261202-2';
import { createTaskDomain, createTaskConflictDomain } from './tasks/task-domain.js?v=20261202-3';
import { createTaskCompletionDomain } from './tasks/task-completion.js?v=20261202-1';
import { createTaskCardRenderer } from './tasks/task-card.js?v=20261203-1';
import { createTaskDragController } from './tasks/task-drag.js?v=20261204-5';
import { createGestureArbiter } from './ui/gesture-arbiter.js?v=20261203-1';
import { createCalendarUI } from './calendar/calendar-ui.js?v=20261205-1';
import { createMoveCalendarUI } from './calendar/move-calendar-ui.js?v=20261202-1';
import { installMobileKeyboardUi } from './ui/mobile-keyboard.js?v=20261202-3';
import { createTimelineModel } from './timeline/timeline-model.js?v=20261202-2';
import { collectTimelineAnchors } from './timeline/timeline-geometry.js?v=20261204-1';
import { createCurrentTimeBeadController } from './timeline/current-time-bead.js?v=20261204-5';
import { createTimelineRenderIndex } from './timeline/timeline-render-index.js?v=20261202-1';
import { createSecondaryScreenRenderers } from './screens/secondary-screens.js?v=20261202-1';
import { createFamilyScreenRenderer } from './screens/family-screen.js?v=20261202-1';
import { createModalController } from './ui/modal-controller.js?v=20261202-1';
import { createTaskFormUi } from './ui/task-form-ui.js?v=20261202-1';
import { createTaskVisuals } from './ui/task-visuals.js?v=20261202-1';
import { createTaskActionMenu } from './tasks/task-action-menu.js?v=20261202-1';
import { parseClockInput, formatClockInput, maskClockDigits } from './ui/time-input.js?v=20261202-1';
import { createTaskOrderController } from './tasks/task-order.js?v=20261202-1';
import { createTaskTimeHelpers } from './tasks/task-time.js?v=20261202-1';
import { createDayScreenRenderer } from './screens/day-screen.js?v=20261203-2';
import { createFreeGapRenderer } from './screens/free-gap.js?v=20261202-1';
import { createQuickAddPreviewRenderer } from './screens/quick-add-preview.js?v=20261202-1';
import { createQuickAddController } from './screens/quick-add-controller.js?v=20261202-1';
import { createScreenRouter } from './screens/screen-router.js?v=20261202-1';
import { createTaskFormTimeController } from './ui/task-form-time.js?v=20261202-1';
import { createTaskFormController } from './ui/task-form-controller.js?v=20261202-1';
import { createTaskDeletionController } from './tasks/task-deletion.js?v=20261202-1';
import { createStorageReadinessGate } from './storage/readiness-gate.js?v=20261206-1';
const $=s=>document.querySelector(s), pad=n=>String(n).padStart(2,'0');
const storageReadiness=createStorageReadinessGate(document.querySelectorAll('.app, #quickFab, #mobileDock'));
const {minutesToClock,formatDuration,taskStartMinutes,taskDurationMinutes}=createTaskTimeHelpers(TimeEngine);
let today=new Date();let selected=new Date(today.getFullYear(),today.getMonth(),today.getDate());let editing=null;let movingTask=null;let deletingTask=null;let tab='day';let theme='light';try{theme=localStorage.getItem('ritm_theme')||'light'}catch(error){console.warn('Не удалось прочитать настройку темы:',error)}
const seed={tasks:[],family:[],lists:[]};
let db={tasks:[],family:[],lists:[],shelf:[],categories:['Личное','Работа','Здоровье','Развитие','Дом','Семья','Отдых','Другое'],occurrences:{},diary:[],habits:[],childTasks:[],childMoney:[],childGoal:null};let editingOccurrenceDate=null;
const {dateObj,addDays,weekBounds}=createDateUtils(()=>today);
const {occurrenceKey,occursOn,tasksForDate}=createTaskDomain({getDb:()=>db,key,dateObj});
const writeStateSnapshot=createSerializedStateWriter(writeLocalState);
async function bootStorage(){let stored;try{stored=await readLocalState()}catch(error){console.error('Не удалось прочитать локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});alert('Не удалось прочитать локальную базу. Данные не удалены. Не очищайте данные сайта. Закройте другие вкладки Ритма и повторите попытку.');render();return}try{if(validState(stored)){db=normalizeState(stored);/* Нормализация выполняется в памяти. Не переписываем пользовательскую базу при каждом запуске. */render();storageReadiness.release();return}else{if(stored!==null&&stored!==undefined)throw new Error('В IndexedDB найдена сохранённая запись, но её структура не прошла проверку. Запись оставлена без изменений для защиты данных.');let legacy=null;try{legacy=JSON.parse(localStorage.getItem('ritm_v2_demo')||'null')}catch{};if(validState(legacy)){db=normalizeState(legacy)}else{let oldTasks=[];try{oldTasks=JSON.parse(localStorage.getItem('ritm_tasks_v1')||'[]')}catch{};db=normalizeState({...seed,tasks:Array.isArray(oldTasks)?oldTasks.map(t=>({...t,shared:false})):[],occurrences:{}})}await writeLocalState(db);render();storageReadiness.release()}}catch(error){const detail=[error?.name,error?.message,error?.code!==undefined?'code='+error.code:null].filter(Boolean).join(' | ');console.error('Не удалось подготовить локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});alert('Не удалось подготовить локальную базу. Существующие данные не изменены. Причина: '+(detail||'неизвестная ошибка')+'. Не очищайте данные сайта.');render()}}
function persist(){if(!storageReadiness.isReady()){console.error('Изменения заблокированы: локальное хранилище ещё не готово.');return}render();if($('#moveModal')?.classList.contains('show')&&moveSelectedDate)renderMoveDay();writeStateSnapshot(db).catch(error=>{console.error('Не удалось сохранить снимок состояния Ритма:',error);alert('Не удалось сохранить изменения в локальную базу. Проверьте свободное место и обновите страницу.')})}

const secondaryScreens=createSecondaryScreenRenderers({getDb:()=>db,persist,key,dateObj});
const {renderShelf,renderLists,moneyTotal,renderDiary,renderHabits,renderChild}=secondaryScreens;
const familyScreen=createFamilyScreenRenderer({getDb:()=>db,persist,labelDate});

function setTheme(t){theme=t;document.documentElement.dataset.theme=t;try{localStorage.setItem('ritm_theme',t)}catch(error){console.warn('Не удалось сохранить настройку темы:',error)}$('#themeBtn').textContent=t==='dark'?'☀':'☾';document.querySelector('meta[name="theme-color"]').content=t==='dark'?'#151823':'#f4f5f9'}
function labelDate(d){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function setTab(t){screenRouter.setTab(t)}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));

const taskVisuals=createTaskVisuals({getDb:()=>db});
const {renderTaskIcon,categoryColor}=taskVisuals;
const persistUnscheduledOrder=createTaskOrderController({getDb:()=>db,occurrenceKey,persist});
const openTaskActionMenu=createTaskActionMenu({document,setTimeout,openTask,openMove,askDelete});
const {applyTaskCompletion}=createTaskCompletionDomain({parseClock:TimeEngine.parseClock,dateObj});
const gestureArbiter=createGestureArbiter();
const taskDrag=createTaskDragController({
  document,window,TimeEngine,gestureArbiter,collectTimelineAnchors,
  onDropToUnscheduled:moveDraggedTaskToUnscheduled,
  onDropToTime:moveDraggedTaskToTime,
  onReorder:persistUnscheduledOrder,
  onCancel:()=>render(),
});
const taskCard=createTaskCardRenderer({
  document,TimeEngine,renderTaskIcon,isImportantTask,categoryColor,minutesToClock,taskStartMinutes,occurrenceKey,key,
  getSelected:()=>selected,getDb:()=>db,applyTaskCompletion,persist,openTaskActionMenu,startTaskDrag:taskDrag.startTaskDrag,
  getTouchDragState:taskDrag.getTouchDragState,setTouchDragState:taskDrag.setTouchDragState,gestureArbiter,window,clearTimeout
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

const {showModal,closeModal,chooseRepeatScope,chooseDeleteScope}=createModalController({getElement:id=>$('#'+id)});

const {openDatePicker,renderWeekStrip}=createCalendarUI({
  $,
  getDb:()=>db,
  getSelected:()=>selected,
  setSelected:value=>{selected=value},
  getToday:()=>today,
  key,dateObj,addDays,weekBounds,labelDate,tasksForDate,countForDate,hasImportantTaskOnDate,
  showModal,closeModal,render
});
function formatFreeDuration(minutes){if(minutes<60)return minutes+' '+(minutes%10===1&&minutes%100!==11?'минута':minutes%10>=2&&minutes%10<=4&&!(minutes%100>=12&&minutes%100<=14)?'минуты':'минут');const hours=Math.floor(minutes/60),mins=minutes%60;const hWord=hours%10===1&&hours%100!==11?'час':hours%10>=2&&hours%10<=4&&!(hours%100>=12&&hours%100<=14)?'часа':'часов';return hours+' '+hWord+(mins?' '+mins+' мин':'')}
function openFreeGapAction(action,gap){if(action==='add'){openQuickAdd('day','',dateObj(gap.date),{gap});return}if(action==='self'){openQuickAdd('day','Время для себя',dateObj(gap.date),{gap});return}if(action==='planning'){openPlanningCalendar();return}if(action==='shelf'){openShelfPicker(gap)}}
function openShelfPicker(gap){const root=$('#shelfPickerItems');root.replaceChildren();const items=db.shelf||[];if(!items.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Полка пока пуста. Добавь сюда несрочные дела через быстрое добавление.';root.append(empty)}else items.forEach(item=>{const button=document.createElement('button');button.type='button';button.className='shelf-pick';const name=document.createElement('span');name.textContent=item.name;const hint=document.createElement('small');hint.textContent='Добавить в расписание';button.append(name,hint);button.onclick=()=>{closeModal('shelfPickerModal');openQuickAdd('day',item.name,dateObj(gap.date),{gap,shelfItemId:item.id})};root.append(button)});showModal('shelfPickerModal')}
let expandedFreeGapKey=null,expandedFreeGapDate=null;
const renderFreeGap=createFreeGapRenderer({document,TimeEngine,formatFreeDuration,setExpandedFreeGapKey:value=>{expandedFreeGapKey=value},renderDay:()=>renderDay(),openFreeGapAction});
const buildTimelineModel=createTimelineModel({TimeEngine,key,dateObj,tasksForDate});
const currentTimeBead=createCurrentTimeBeadController({$,document,TimeEngine,key,getSelected:()=>selected,collectTimelineAnchors,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame});
const renderDay=createDayScreenRenderer({
  $,document,TimeEngine,key,tasksForDate,getDb:()=>db,getSelected:()=>selected,buildTimelineModel,labelDate,
  createTimelineRenderIndex,renderCalendar,renderWeekStrip,
  getExpandedFreeGapDate:()=>expandedFreeGapDate,setExpandedFreeGapDate:value=>{expandedFreeGapDate=value},
  getExpandedFreeGapKey:()=>expandedFreeGapKey,setExpandedFreeGapKey:value=>{expandedFreeGapKey=value},
  renderFreeGap,taskCard,currentTimeBead,
});
function renderFamily(){familyScreen.render()}
const screenRouter=createScreenRouter({
  $,document,getDb:()=>db,getTab:()=>tab,setTabState:value=>{tab=value},getSelected:()=>selected,key,tasksForDate,
  saveCalendarView:dateKey=>{try{localStorage.setItem('ritm_calendar_view','day');localStorage.setItem('ritm_calendar_date',dateKey)}catch(error){console.warn('Не удалось сохранить настройки календаря:',error)}},
  renderers:{day:renderDay,family:renderFamily,lists:renderLists,diary:renderDiary,habits:renderHabits,child:renderChild},
});






function readFileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
$('#addDiaryBtn').onclick=()=>{$('#diaryDate').value=key(selected);showModal('diaryModal')};
$('#diaryForm').onsubmit=async e=>{e.preventDefault();try{const photos=[...$('#diaryPhotos').files];if(photos.length>8)throw Error('Можно добавить не более 8 фотографий за одну запись.');const audioFile=$('#diaryAudio').files[0];db.diary.push({id:crypto.randomUUID(),date:$('#diaryDate').value,text:$('#diaryText').value.trim(),photos:await Promise.all(photos.map(readFileData)),audio:audioFile?await readFileData(audioFile):null});closeModal('diaryModal');e.target.reset();persist()}catch(err){alert(err.message||'Не удалось добавить вложение.')}};
$('#addHabitBtn').onclick=()=>{const name=prompt('Название привычки');if(name?.trim()){db.habits.push({id:crypto.randomUUID(),name:name.trim(),doneDates:[]});persist()}};
$('#addChildTaskBtn').onclick=()=>{$('#childTaskDate').value=key(selected);showModal('childTaskModal')};
$('#childTaskForm').onsubmit=e=>{e.preventDefault();db.childTasks.push({id:crypto.randomUUID(),name:$('#childTaskName').value.trim(),date:$('#childTaskDate').value,by:$('#childTaskBy').value,done:false});closeModal('childTaskModal');e.target.reset();persist()};
function addChildMoney(kind){const amount=Number(prompt(kind==='in'?'Сколько добавить в копилку?':'Сколько потратить?'));if(!Number.isFinite(amount)||amount<=0)return;if(kind==='out'&&amount>moneyTotal()){alert('В копилке пока недостаточно денег.');return}const note=prompt(kind==='in'?'За что пополнение?':'На что потратили?')|| (kind==='in'?'Пополнение':'Покупка');db.childMoney.push({id:crypto.randomUUID(),kind,amount,note,at:new Date().toISOString()});persist()}
$('#childAddMoney').onclick=()=>addChildMoney('in');$('#childSpendMoney').onclick=()=>addChildMoney('out');
$('#childSetGoal').onclick=()=>{const name=prompt('На что копим?');if(!name?.trim())return;const amount=Number(prompt('Сколько нужно накопить?'));if(!Number.isFinite(amount)||amount<=0)return;db.childGoal={name:name.trim(),amount};persist()};

const plannerHeader=$('.planner-date-sticky'),plannerDayView=$('#dayView');
const syncPlannerHeaderHeight=()=>{if(!plannerHeader||!plannerDayView)return;plannerDayView.style.setProperty('--ritm-planner-header-height',Math.ceil(plannerHeader.getBoundingClientRect().height)+'px')};
if(typeof ResizeObserver!=='undefined'&&plannerHeader){const plannerHeaderObserver=new ResizeObserver(syncPlannerHeaderHeight);plannerHeaderObserver.observe(plannerHeader)}
window.addEventListener('resize',syncPlannerHeaderHeight,{passive:true});
syncPlannerHeaderHeight();
let daySwipeStart=null;const daySwipeHost=$('#dayView'),daySwipeEl=$('#dayContent');
const daySwipeExcluded='.planner-date-sticky,button,input,textarea,select,.drag-ghost,.tasktools,.free-time-action,.task-action-menu';
function clearDaySwipePreview(){daySwipeEl.style.transition='none';daySwipeEl.style.transform='';void daySwipeEl.offsetWidth;daySwipeEl.style.removeProperty('transition');daySwipeEl.classList.remove('swipe-preview')}
function resetDaySwipe(){const active=daySwipeStart;daySwipeStart=null;clearDaySwipePreview();if(active)gestureArbiter.release(active.gestureId)}
function startDaySwipe(x,y,eventId,target){
  if(target?.closest?.(daySwipeExcluded))return;
  const active=gestureArbiter.get();
  const gesture=active||gestureArbiter.begin(eventId);
  if(!gesture)return;
  daySwipeStart={x,y,eventId,gestureId:gesture.id};
  daySwipeEl.classList.add('swipe-preview');
}
function moveDaySwipe(x,y,eventId){
  if(!daySwipeStart||daySwipeStart.eventId!==eventId)return;
  const dx=x-daySwipeStart.x,dy=y-daySwipeStart.y;
  const mode=gestureArbiter.resolve(daySwipeStart.gestureId,dx,dy);
  if(mode==='horizontal')daySwipeEl.style.transform='translateX('+dx+'px)';
  else clearDaySwipePreview();
}
function finishDaySwipe(x,y,eventId){
  if(!daySwipeStart||daySwipeStart.eventId!==eventId)return;
  const active=daySwipeStart,dx=x-active.x,dy=y-active.y;
  const mode=gestureArbiter.get(active.gestureId)?.mode;
  resetDaySwipe();
  if(mode==='horizontal'&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35){selected=addDays(selected,dx<0?1:-1);render()}
}
function cancelDaySwipe(eventId){
  if(daySwipeStart&&(eventId===undefined||daySwipeStart.eventId===eventId))resetDaySwipe();
}
// Pointer events cover mouse/stylus; native touch events retain the iOS Safari path.
// One Pointer Events path keeps day paging and task dragging on the same gesture ID.
daySwipeHost.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;startDaySwipe(e.clientX,e.clientY,'pointer:'+e.pointerId,e.target)});
daySwipeHost.addEventListener('pointermove',e=>{const eventId='pointer:'+e.pointerId;moveDaySwipe(e.clientX,e.clientY,eventId);if(daySwipeStart?.eventId===eventId&&gestureArbiter.get(daySwipeStart.gestureId)?.mode==='horizontal')e.preventDefault()});
daySwipeHost.addEventListener('pointerup',e=>finishDaySwipe(e.clientX,e.clientY,'pointer:'+e.pointerId));
daySwipeHost.addEventListener('pointercancel',e=>cancelDaySwipe('pointer:'+e.pointerId));
function render(){screenRouter.render()}
function occurrenceFields(task){return {name:task.name,time:task.time||'',endTime:task.endTime||'',duration:Number(task.duration)||0,scheduleMode:task.scheduleMode||'fixed',category:task.category||'Личное',icon:task.icon||'',note:task.note||''}}
function preservePastOccurrences(task,until){if(!task?.repeat||task.repeat.type==='none')return;for(let d=dateObj(task.date),k=key(d);k<=until;d=addDays(d,1),k=key(d)){if(!occursOn(task,k))continue;const id=occurrenceKey(task.id,k),existing=db.occurrences[id]||{};if(existing.skipped)continue;db.occurrences[id]={...occurrenceFields(task),...existing,preserved:true,done:existing.done??false}}}
const taskDeletion=createTaskDeletionController({getDb:()=>db,key,dateObj,addDays,weekBounds,occursOn,occurrenceKey,getNow:()=>new Date(),chooseDeleteScope,preservePastOccurrences,setDeletingTask:value=>{deletingTask=value},closeModal,persist});
function applyOccurrenceEdit(task,date,values){const id=occurrenceKey(task.id,date),existing=db.occurrences[id]||{};db.occurrences[id]={...existing,...occurrenceFields(values),preserved:!!existing.preserved}}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeModal(b.dataset.close));document.querySelectorAll('.modalback').forEach(m=>m.onclick=e=>{if(e.target===m)closeModal(m.id)});

const taskFormTime=createTaskFormTimeController({$,document,TimeEngine,parseClockInput,minutesToClock});
const {readDuration,formatDurationInput,updateTaskTiming,syncDurationPreset}=taskFormTime;
taskFormTime.bindDurationPresetControls();
function openTask(...args){taskFormController.openTask(...args)}
const taskFormUi=createTaskFormUi({$,document,getCategories:()=>db.categories});
const {renderCategoryOptions,updateRepeatFields,syncTaskModeButtons}=taskFormUi;
const taskFormController=createTaskFormController({
  $,document,getDb:()=>db,setEditing:value=>{editing=value},setEditingOccurrenceDate:value=>{editingOccurrenceDate=value},occurrenceKey,
  minutesToClock,taskStartMinutes,taskFormTime,syncDurationPreset,key,getSelected:()=>selected,
  syncTaskModeButtons,renderCategoryOptions,updateRepeatFields,showModal,
});
$('#addCategoryBtn').onclick=()=>{const name=prompt('Название новой категории');if(!name||!name.trim())return;const clean=name.trim().slice(0,30);if(db.categories.some(x=>x.toLocaleLowerCase('ru-RU')===clean.toLocaleLowerCase('ru-RU'))){alert('Такая категория уже существует.');return}db.categories.push(clean);db.categoryColors=db.categoryColors||{};db.categoryColors[clean]=['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'][db.categories.length%8];renderCategoryOptions(clean);persist()};
$('#removeCategoryBtn').onclick=()=>{const name=$('#taskCategory').value;if(!name)return;if(name==='Личное'){alert('Категорию «Личное» нельзя удалить.');return}if(!confirm('Удалить категорию «'+name+'»? Задачи с ней будут перенесены в «Личное».'))return;db.categories=db.categories.filter(x=>x!==name);db.tasks.forEach(t=>{if(t.category===name)t.category='Личное'});Object.values(db.occurrences||{}).forEach(o=>{if(o.category===name)o.category='Личное'});renderCategoryOptions('Личное');persist()};
$('#taskRepeat').onchange=updateRepeatFields;document.querySelectorAll('[data-task-mode]').forEach(button=>button.addEventListener('click',()=>{$('#taskScheduleMode').value=button.dataset.taskMode;syncTaskModeButtons()}));['taskTime','taskEndTime','taskDurationPicker'].forEach(id=>$('#'+id).addEventListener('input',()=>{const field=$('#'+id);if(id==='taskDurationPicker'){if(Number.isFinite(TimeEngine.parseDurationInput(field.value)))updateTaskTiming('duration');else syncDurationPreset()}else{maskClockDigits(field);if(Number.isFinite(parseClockInput(field.value)))updateTaskTiming(id==='taskTime'?'start':'end')}}));$('#taskTime').onchange=()=>{if(!formatClockInput($('#taskTime')))return;updateTaskTiming('start')};$('#taskEndTime').onchange=()=>{if(!formatClockInput($('#taskEndTime')))return;updateTaskTiming('end')};$('#taskDurationPicker').onchange=()=>{if(!formatDurationInput($('#taskDurationPicker')))return;updateTaskTiming('duration');syncDurationPreset()};document.querySelectorAll('[data-clear-time]').forEach(button=>button.onclick=()=>{const field=$('#'+button.dataset.clearTime);field.value='';if(field.id==='taskDurationPicker')taskFormTime.setDurationCustomOpen(false);field.dispatchEvent(new Event('input',{bubbles:true}));});

let quickAddDate=null,quickAddGap=null,quickAddShelfItemId=null;
let quickParseChoice='time';
function parseQuickTask(input,baseDate){return parseQuickTaskText(input,baseDate,{categories:db.categories,choice:quickParseChoice});}
const renderQuickPreview=createQuickAddPreviewRenderer({
  $,document,parseQuickTask,getQuickAddDate:()=>quickAddDate,getSelected:()=>selected,getQuickAddGap:()=>quickAddGap,
  getQuickParseChoice:()=>quickParseChoice,setQuickParseChoice:value=>{quickParseChoice=value},
  formatDuration,labelDate,dateObj,
});
const quickAddController=createQuickAddController({
  $,document,setTimeout,getSelected:()=>selected,getToday:()=>today,
  setQuickAddDate:value=>{quickAddDate=value},getQuickAddDate:()=>quickAddDate,
  setQuickAddGap:value=>{quickAddGap=value},getQuickAddGap:()=>quickAddGap,
  setQuickAddShelfItemId:value=>{quickAddShelfItemId=value},getQuickAddShelfItemId:()=>quickAddShelfItemId,
  setQuickParseChoice:value=>{quickParseChoice=value},parseQuickTask,renderQuickPreview,showModal,closeModal,openTask,key,
  minutesToClock,renderCategoryOptions,updateRepeatFields,warnTaskConflict,getDb:()=>db,
  setSelected:value=>{selected=value},dateObj,taskStartMinutes,persist,createId:()=>crypto.randomUUID(),alertUser:message=>alert(message),
});
const {openQuickAdd}=quickAddController;
$('#quickFab').onclick=()=>openQuickAdd(tab==='day'?'day':'other');
$('#quickAddExpand').onclick=quickAddController.expandQuickAdd;
$('#quickAddText').addEventListener('input',quickAddController.onInput);
$('#quickAddForm').onsubmit=quickAddController.submitQuickAdd;

$('#addBtn').onclick=()=>openTask();let allowTaskOverlapSaveOnce=false;
$('#taskForm').onsubmit=async e=>{e.preventDefault();if(!formatClockInput($('#taskTime'))||!formatClockInput($('#taskEndTime'))||!formatDurationInput($('#taskDurationPicker'))){alert('Введи длительность как 35 минут, 4 часа или 03:00.');return}
if(readDuration()>0)updateTaskTiming('duration');
let old=db.tasks.find(x=>x.id===editing),scope='all';if(old?.repeat&&editingOccurrenceDate){scope=await chooseRepeatScope();if(!scope)return}
let type=$('#taskRepeat').value,repeat={type};if(type==='weekly'){repeat.weekdays=[...document.querySelectorAll('#repeatWeekdays input:checked')].map(c=>+c.value);if(!repeat.weekdays.length){alert('Выбери хотя бы один день недели.');return}}if(type==='interval')repeat.every=Math.max(2,+$('#repeatEvery').value||2);if(type!=='none'&&$('#repeatEnd').value)repeat.end=$('#repeatEnd').value;
let t={id:editing||crypto.randomUUID(),name:$('#taskName').value.trim(),time:$('#taskTime').value,duration:readDuration(),endTime:$('#taskEndTime').value,date:$('#taskDate').value,category:$('#taskCategory').value,scheduleMode:$('#taskScheduleMode').value||'fixed',icon:editing&&editingOccurrenceDate?(db.occurrences[occurrenceKey(editing,editingOccurrenceDate)]?.icon??old?.icon??''):(old?.icon||''),note:$('#taskNote').value.trim(),done:old?.done||false,doneAt:old?.repeat&&old.repeat.type!=='none'?undefined:old?.doneAt,actualTime:old?.repeat&&old.repeat.type!=='none'?undefined:old?.actualTime,completionKind:old?.repeat&&old.repeat.type!=='none'?undefined:old?.completionKind,shared:$('#taskShare').checked,plannedTime:old?.plannedTime,plannedEndTime:old?.plannedEndTime,plannedDuration:old?.plannedDuration,repeat};if(type==='none')delete t.repeat;

const isSeriesEdit=!!(editing&&old?.repeat&&editingOccurrenceDate),selectedOccurrence=editingOccurrenceDate||old?.date||t.date;
const movedOccurrence=isSeriesEdit&&!!(db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedTo||db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedFrom),conflictDate=isSeriesEdit?(scope==='1'&&movedOccurrence?t.date:selectedOccurrence):t.date,warnTask=isSeriesEdit?{...t,seriesId:old.id,occurrenceDate:selectedOccurrence}:t;
if(!allowTaskOverlapSaveOnce){const conflicts=findTaskConflicts(warnTask,conflictDate,t.time);if(conflicts.length){showTaskSaveConflict(conflicts);return}}else allowTaskOverlapSaveOnce=false;
if(isSeriesEdit&&scope==='1'){applyOccurrenceEdit(old,selectedOccurrence,t);if(movedOccurrence){const occurrence=db.occurrences[occurrenceKey(old.id,selectedOccurrence)];occurrence.movedFrom=true;occurrence.movedTo=t.date||occurrence.movedTo;}}
else if(isSeriesEdit&&scope==='2'){const bounds=weekBounds(selectedOccurrence),todayKey=key(new Date()),start=[bounds.start,todayKey,selectedOccurrence].sort().slice(-1)[0];let applied=0;for(let d=dateObj(start),k=key(d);k<=bounds.end;d=addDays(d,1),k=key(d)){if(k===selectedOccurrence||occursOn(old,k)){applyOccurrenceEdit(old,k,t);applied++}}if(!applied){alert('В этой неделе нет текущих или будущих выполнений для изменения.');return}}
else if(isSeriesEdit&&scope==='3'){const todayKey=key(new Date()),yesterday=key(addDays(new Date(),-1));preservePastOccurrences(old,yesterday);if(old.date<=yesterday){old.repeat={...old.repeat,end:yesterday};}else{db.tasks=db.tasks.filter(x=>x.id!==old.id);Object.keys(db.occurrences).forEach(id=>{if(id.startsWith(old.id+'@'))delete db.occurrences[id]})}db.family=db.family.filter(x=>x.sourceTaskId!==old.id);t.id=crypto.randomUUID();t.date=selectedOccurrence<todayKey?todayKey:selectedOccurrence;t.done=false;db.tasks.push(t);}
else if(editing)db.tasks=db.tasks.map(x=>x.id===editing?t:x);else db.tasks.push(t);
if(t.shared){let projection=db.family.find(x=>x.sourceTaskId===t.id);if(!projection)db.family.push({id:crypto.randomUUID(),sourceTaskId:t.id,name:t.name,date:t.date,time:t.time,endTime:t.endTime||'',author:'Я',note:'Опубликовано из личного плана',audience:'all',state:'active',personalDone:false});else Object.assign(projection,{name:t.name,date:t.date,time:t.time,endTime:t.endTime||''});}else if(!(isSeriesEdit&&(scope==='1'||scope==='2')))db.family=db.family.filter(x=>x.sourceTaskId!==t.id);
selected=dateObj(isSeriesEdit&&scope!=='3'?(scope==='1'&&movedOccurrence?t.date:selectedOccurrence):t.date);closeModal('taskModal');persist()};
$('#taskDelete').onclick=()=>{if(!editing)return;const old=db.tasks.find(x=>x.id===editing);if(old?.repeat){askDelete({id:old.id+'@'+(editingOccurrenceDate||old.date),seriesId:old.id,occurrenceDate:editingOccurrenceDate||old.date,name:old.name,fromEditor:true})}else askDelete({id:old.id,fromEditor:true})};
let moveSelectedDate=null,moveMonthDate=null,planningCalendarMode=false;

function sameMovingOccurrence(a,b){if(movingTask?.seriesId)return a.seriesId===movingTask.seriesId&&a.occurrenceDate===movingTask.occurrenceDate;return !a.seriesId&&a.id===movingTask?.id}
function tasksForMoveDate(date){const k=key(date),personal=tasksForDate(date),family=db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===k).map(x=>({id:'family-'+x.id,sourceId:x.id,isFamily:true,name:x.name,date:x.date,time:x.time,endTime:x.endTime||'',duration:0,scheduleMode:'fixed',category:'Семья',done:!!x.personalDone,note:'Семейное событие'}));return [...personal,...family]}
const {findTaskConflicts,findTaskConflict}=createTaskConflictDomain({key,dateObj,addDays,tasksForMoveDate,conflictInterval:TimeEngine.conflictInterval});
function warnTaskConflict(task,date,time){const conflict=findTaskConflict(task,date,time);if(conflict)alert('Внимание: «'+task.name+'» пересекается по времени с задачей «'+conflict.task.name+'» ('+(conflict.task.time||'без времени')+'). Сохранение продолжится, но расписание будет пересекаться.')}



function showTaskSaveConflict(conflicts){const root=$('#taskSaveConflictList');root.replaceChildren();conflicts.forEach(({task,date})=>{const row=document.createElement('div');row.className='drag-conflict-item';const name=document.createElement('strong');name.textContent=task.name;const info=document.createElement('span');info.textContent=(task.time||'Без времени')+(date?' · '+labelDate(dateObj(date)):'');row.append(name,info);root.append(row)});showModal('taskSaveConflictModal')}
$('#taskSaveConflictChange').onclick=()=>closeModal('taskSaveConflictModal');
$('#taskSaveConflictKeep').onclick=()=>{closeModal('taskSaveConflictModal');allowTaskOverlapSaveOnce=true;$('#taskForm').requestSubmit()};
const {renderMoveDay,renderMoveCalendar}=createMoveCalendarUI({
  $ ,getMoveSelectedDate:()=>moveSelectedDate,setMoveSelectedDate:value=>{moveSelectedDate=value},
  getMoveMonthDate:()=>moveMonthDate,setMoveMonthDate:value=>{moveMonthDate=value},
  getPlanningCalendarMode:()=>planningCalendarMode,getMovingTask:()=>movingTask,getToday:()=>today,
  key,dateObj,addDays,labelDate,tasksForMoveDate,sameMovingOccurrence,hasImportantTaskOnDate,
  taskDurationMinutes,formatDuration,openTaskActionMenu
});
function openMove(t){planningCalendarMode=false;movingTask=t;moveSelectedDate=t.displayDate||t.occurrenceDate||t.date||key(selected);moveMonthDate=new Date(dateObj(moveSelectedDate).getFullYear(),dateObj(moveSelectedDate).getMonth(),1);$('#moveModalTitle').textContent='Перенести задачу';$('#moveTimeField').classList.remove('hidden');$('#moveScopeHint').classList.remove('hidden');$('#moveTime').value=t.time||'';$('#moveScopeHint').textContent=t.seriesId&&db.tasks.find(x=>x.id===t.seriesId)?.repeat?'Переносится только выбранное выполнение. Остальные даты серии не изменятся.':'Выбранная задача будет перенесена на новую дату.';$('#moveSubmit').textContent='Перенести';renderMoveDay();showModal('moveModal')}
function openPlanningCalendar(){planningCalendarMode=true;movingTask=null;moveSelectedDate=key(selected);moveMonthDate=new Date(selected.getFullYear(),selected.getMonth(),1);$('#moveModalTitle').textContent='Планирование';$('#moveTimeField').classList.add('hidden');$('#moveScopeHint').classList.add('hidden');$('#moveSubmit').textContent='Добавить';renderMoveDay();showModal('moveModal')}
$('#movePrevMonth').onclick=()=>{moveMonthDate=new Date(moveMonthDate.getFullYear(),moveMonthDate.getMonth()-1,1);renderMoveCalendar()};$('#moveNextMonth').onclick=()=>{moveMonthDate=new Date(moveMonthDate.getFullYear(),moveMonthDate.getMonth()+1,1);renderMoveCalendar()};
$('#moveForm').onsubmit=e=>{e.preventDefault();if(!moveSelectedDate)return;if(planningCalendarMode){const target=dateObj(moveSelectedDate);closeModal('moveModal');openQuickAdd('day','',target);return}if(!movingTask)return;const target=moveSelectedDate,newTime=$('#moveTime').value,t=movingTask,duration=taskDurationMinutes(t),start=taskStartMinutes({time:newTime})??0,newEnd=newTime&&(Number(t.duration)>0||t.endTime)?minutesToClock((start+duration)%1440):'';warnTaskConflict(t,target,newTime);if(t.seriesId){const k=occurrenceKey(t.seriesId,t.occurrenceDate);db.occurrences[k]={...(db.occurrences[k]||{}),movedTo:target,movedFrom:true,time:newTime,endTime:newEnd};}else{const original=db.tasks.find(x=>x.id===t.id);if(original){original.date=target;original.time=newTime;original.endTime=newEnd;}}selected=dateObj(target);movingTask=null;planningCalendarMode=false;closeModal('moveModal');persist()};
function deleteSingleTask(item){taskDeletion.deleteSingleTask(item)}
function askDelete(t){taskDeletion.askDelete(t)}
function deleteRepeatScope(item,scope){taskDeletion.deleteRepeatScope(item,scope)}
$('#addFamilyBtn').onclick=()=>{ $('#familyDate').value=key(selected);showModal('familyModal')};$('#familyForm').onsubmit=e=>{e.preventDefault();const start=$('#familyTime').value,end=$('#familyEndTime').value;if(end&&!start){alert('Укажи время начала, если задано время окончания.');return}if(start&&end&&start===end){alert('Время окончания должно отличаться от времени начала.');return}db.family.push({id:crypto.randomUUID(),name:$('#familyName').value.trim(),date:$('#familyDate').value,time:start,endTime:end,author:$('#familyAuthor').value,note:$('#familyNote').value.trim(),audience:$('#familyAudience').value,state:'background'});closeModal('familyModal');e.target.reset();persist()};
$('#addListBtn').onclick=()=>showModal('listModal');$('#listForm').onsubmit=e=>{e.preventDefault();db.lists.push({id:crypto.randomUUID(),name:$('#listName').value.trim(),type:$('#listType').value,items:[]});closeModal('listModal');e.target.reset();persist()};
$('#todayBtn').onclick=()=>{selected=new Date(today.getFullYear(),today.getMonth(),today.getDate());setTab('day')};$('#jumpDate').onchange=()=>{if($('#jumpDate').value){selected=dateObj($('#jumpDate').value);render()}};$('#dateTitle').onclick=openDatePicker;$('#themeBtn').onclick=()=>setTheme(theme==='light'?'dark':'light');
$('#appMenuBtn').onclick=()=>showModal('appMenuModal');$('#openSettingsBtn').onclick=()=>{closeModal('appMenuModal');showModal('settingsModal')};$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({version:4,exportedAt:new Date().toISOString(),...db},null,2)],{type:'application/json'}),a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='ritm-backup-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('#importBtn').onclick=()=>$('#fileInput').click();$('#fileInput').onchange=async e=>{try{let v=JSON.parse(await e.target.files[0].text());if(!Array.isArray(v.tasks)||!Array.isArray(v.family)||!Array.isArray(v.lists))throw Error();if(confirm('Заменить текущие данные резервной копией?')){db=normalizeState(v);persist()}}catch{alert('Файл не похож на резервную копию Ритма v2.')}e.target.value=''};
installMobileKeyboardUi();
setTheme(theme);bootStorage();setInterval(()=>{if(tab==='day'&&document.visibilityState!=='hidden')currentTimeBead.update();const now=new Date(),nowKey=key(now),previousKey=key(today);if(nowKey!==previousKey){if(key(selected)===previousKey)selected=new Date(now.getFullYear(),now.getMonth(),now.getDate());today=new Date(now.getFullYear(),now.getMonth(),now.getDate());render()}},1000);
function openToday(){const now=new Date();today=new Date(now.getFullYear(),now.getMonth(),now.getDate());selected=new Date(today);render()}
addEventListener('pageshow',openToday);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(error=>console.warn('Не удалось обновить офлайн-режим:',error)));
