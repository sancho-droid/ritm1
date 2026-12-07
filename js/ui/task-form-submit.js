function isRecurringTask(task){
  const type=task?.repeat?.type;
  return ['daily','weekly','monthly','yearly','interval'].includes(type);
}

/** Owns task-form submission and translates validated UI fields into a save request. */
export function createTaskFormSubmitController(deps){
  const {
    $,document,getDb,getEditing,getEditingOccurrenceDate,occurrenceKey,
    formatClockInput,formatDurationInput,readDuration,updateTaskTiming,
    taskSaveController,showTaskSaveConflict,alertUser,createId,
  }=deps;
  let allowOverlapOnce=false;
  let submitting=false;

  async function submit(event){
    event.preventDefault();
    if(submitting)return;
    submitting=true;
    try{
      await submitTask(event);
    }finally{
      submitting=false;
    }
  }

  async function submitTask(event){
    if(!formatClockInput($('#taskTime'))||!formatClockInput($('#taskEndTime'))||!formatDurationInput($('#taskDurationPicker'))){
      alertUser('Введи длительность как 35 минут, 4 часа или 03:00.');
      return;
    }
    if(readDuration()>0)updateTaskTiming('duration');
    const db=getDb(),editing=getEditing(),editingOccurrenceDate=getEditingOccurrenceDate();
    const old=db.tasks.find(item=>item.id===editing);
    const type=$('#taskRepeat').value,repeat={type};
    if(type==='weekly'){
      repeat.weekdays=[...document.querySelectorAll('#repeatWeekdays input:checked')].map(input=>+input.value);
      if(!repeat.weekdays.length){alertUser('Выбери хотя бы один день недели.');return;}
    }
    if(type==='interval')repeat.every=Math.max(2,+$('#repeatEvery').value||2);
    if(type!=='none'&&$('#repeatEnd').value)repeat.end=$('#repeatEnd').value;
    const task={
      id:editing||createId(),name:$('#taskName').value.trim(),time:$('#taskTime').value,
      duration:readDuration(),endTime:$('#taskEndTime').value,date:$('#taskDate').value,
      category:$('#taskCategory').value,scheduleMode:$('#taskScheduleMode').value||'fixed',
      icon:editing&&editingOccurrenceDate
        ?(db.occurrences[occurrenceKey(editing,editingOccurrenceDate)]?.icon??old?.icon??'')
        :(old?.icon||''),
      note:$('#taskNote').value.trim(),done:old?.done||false,
      doneAt:isRecurringTask(old)?undefined:old?.doneAt,
      actualTime:isRecurringTask(old)?undefined:old?.actualTime,
      completionKind:isRecurringTask(old)?undefined:old?.completionKind,
      shared:$('#taskShare').checked,plannedTime:old?.plannedTime,
      plannedEndTime:old?.plannedEndTime,plannedDuration:old?.plannedDuration,repeat
    };
    if(type==='none')delete task.repeat;
    const allowOverlap=allowOverlapOnce;
    allowOverlapOnce=false;
    const result=await taskSaveController.saveTask(task,{allowOverlap});
    if(result.status==='conflict'){showTaskSaveConflict(result.conflicts);return;}
    if(result.status==='missing-task'){alertUser('Эта задача больше не найдена. Закрой редактор и обнови расписание.');return;}
    if(result.status==='no-occurrences'){alertUser('В этой неделе нет текущих или будущих выполнений для изменения.');return;}
  }

  function bind(){ $('#taskForm').onsubmit=submit; }
  function allowOverlapOnceForNextSubmit(){allowOverlapOnce=true;}
  return {bind,submit,allowOverlapOnce:allowOverlapOnceForNextSubmit};
}
