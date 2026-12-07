function isRecurringTask(task){
  const type=task?.repeat?.type;
  return ['daily','weekly','monthly','yearly','interval'].includes(type);
}

/** Task card DOM renderer. Business state and interaction policies are injected by app.js. */
export function createTaskCardRenderer(deps){
  const {document,TimeEngine,renderTaskIcon,isImportantTask,categoryColor,minutesToClock,taskStartMinutes,occurrenceKey,key,getSelected,getDb,applyTaskCompletion,persist,openTaskActionMenu,startTaskDrag,getTouchDragState,setTouchDragState,gestureArbiter,window,clearTimeout}=deps;
function taskCard(t){
  const db=getDb();let d=document.createElement('div');d.className='task'+(!t.time?' unscheduled':'');d.draggable=false;d.dataset.taskId=t.seriesId||t.id;d.dataset.occurrenceDate=t.occurrenceDate||'';d._task=t;d.innerHTML=`<div class="taskbody"><div class="taskhead"><button class="check" type="button" aria-label="Выполнено"></button><span class="task-icon"></span><span class="tasktitle"></span><span class="tag"><i class="category-dot"></i><span class="category-name"></span></span></div><div class="taskmeta"></div></div><div class="tasktools"><button class="edit-action" type="button" title="Действия" aria-label="Действия">✎</button></div>`;if(t.time){const rail=document.createElement('span');rail.className='task-time-rail';rail.textContent=TimeEngine.timelineTimeForTask(t,new Date())||t.time;d.insertBefore(rail,d.firstChild)}renderTaskIcon(d.querySelector('.task-icon'),t.icon||'');d.querySelector('.task-icon').classList.toggle('hidden',!t.icon);d.querySelector('.tasktitle').textContent=t.name;if(isImportantTask(t)){const star=document.createElement('span');star.className='important-task-star';star.textContent='★';star.setAttribute('aria-label','Важная задача');d.querySelector('.taskhead').insertBefore(star,d.querySelector('.tag'))}const tag=d.querySelector('.tag');tag.style.setProperty('--category-color',categoryColor(t.category||'Личное'));d.querySelector('.category-name').textContent=t.category||'Личное';if(t.time){const range=document.createElement('span');range.className='task-time-range';const duration=Number(t.duration)||0;const end=t.endTime||(duration>0?minutesToClock(taskStartMinutes(t)+duration):'');range.textContent=end&&end!==t.time?t.time+' – '+end:t.time;d.querySelector('.taskmeta').append(range)}if(t.note){const note=document.createElement('span');note.textContent=t.note;d.querySelector('.taskmeta').append(note)}d.querySelector('.taskbody').classList.toggle('done',!!t.done);d.querySelector('.check').classList.toggle('checked',!!t.done);d.querySelector('.check').textContent=t.done?'✓':'';d.querySelector('.check').onclick=()=>{
  const db=getDb();
  if(t.isFamily){
    const original=db.family.find(x=>x?.id===t.sourceId);
    if(original)original.personalDone=!original.personalDone;
  }else if(t.seriesId){
    const task=db.tasks.find(x=>x.id===t.seriesId)||db.tasks.find(x=>x.id===t.id);
    if(!task)return;
    const k=occurrenceKey(task.id,t.occurrenceDate||t.displayDate||t.date||key(getSelected()));
    const storedOccurrence=db.occurrences[k];
    const recurring=isRecurringTask(task);
    if(recurring||storedOccurrence){
      const occurrence=storedOccurrence||(db.occurrences[k]={});
      const hasOccurrenceDone=Object.prototype.hasOwnProperty.call(occurrence,'done');
      const currentDone=hasOccurrenceDone?!!occurrence.done:(recurring?false:!!task.done);
      const occurrenceState={...task,...occurrence,occurrenceDate:t.occurrenceDate||t.displayDate||t.date||key(getSelected()),done:currentDone};
      applyTaskCompletion(occurrenceState,!currentDone);
      ['done','doneAt','actualTime','completionKind','time','endTime','duration','plannedTime','plannedEndTime','plannedDuration'].forEach(field=>{
        if(occurrenceState[field]===undefined)delete occurrence[field];
        else occurrence[field]=occurrenceState[field];
      });
    }else applyTaskCompletion(task,!task.done);
  }else applyTaskCompletion(t,!t.done);
  persist();
};if(t.isFamily)d.querySelector('.tasktools').replaceChildren();else d.querySelector('.edit-action').onclick=()=>openTaskActionMenu(t,d.querySelector('.tasktools'));const dragSurface=d.querySelector('.taskbody');bindTaskDragSurface(t,d,dragSurface);return d}
  function bindTaskDragSurface(t,d,dragSurface){
    if(t.isFamily|| (t.time&&t.done))return;
    dragSurface.addEventListener('pointerdown',e=>{
      if(e.target.closest('button,input,select,textarea,a,[data-no-drag]'))return;
      if(!e.isPrimary||(e.button!==undefined&&e.button!==0))return;
      e.preventDefault();
      const activeDrag=getTouchDragState();
      if(activeDrag){
        clearTimeout(activeDrag.timer);
        activeDrag.ghost?.remove();
        activeDrag.marker?.remove();
        activeDrag.source?.classList.remove('dragging','drag-source');
        gestureArbiter?.release(activeDrag.gestureId);
      }
      const gestureId='pointer:'+e.pointerId;
      if(gestureArbiter&&!gestureArbiter.begin(gestureId))return;
      const card=dragSurface,rect=card.getBoundingClientRect();
      const state={task:t,source:d,card,pointerId:e.pointerId,gestureId,startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,ghostLeft:rect.left,ghostWidth:rect.width,ghostHeight:rect.height,grabOffsetY:e.clientY-rect.top,startTopY:rect.top,startScrollY:window.scrollY,started:false,scrolling:false,moved:false,reorder:!t.time&&!!d.closest('.unscheduled-list'),timer:null,ghost:null,marker:null,previewTime:null};
      setTouchDragState(state);
      if(e.pointerType==='mouse')startTaskDrag(state);
      else state.timer=setTimeout(()=>startTaskDrag(state),300);
    });
  }
  return taskCard;
}
