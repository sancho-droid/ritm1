/** Hydrates the task editor from the current task/occurrence without owning task persistence. */
export function createTaskFormController(deps){
  const {
    $,document,getDb,setEditing,setEditingOccurrenceDate,occurrenceKey,
    minutesToClock,taskStartMinutes,taskFormTime,syncDurationPreset,key,getSelected,
    syncTaskModeButtons,renderCategoryOptions,updateRepeatFields,showModal,
  }=deps;

  function openTask(id=null,occurrenceDate=null,displayDate=null){
    setEditing(id);
    setEditingOccurrenceDate(occurrenceDate);
    const db=getDb();
    let task=db.tasks.find(item=>item.id===id);
    if(task&&occurrenceDate)task={...task,...(db.occurrences[occurrenceKey(id,occurrenceDate)]||{})};
    $('#taskModalTitle').textContent=task?'Изменить задачу':'Новая задача';
    $('#taskName').value=task?.name||'';
    $('#taskTime').value=task?.time||'';
    $('#taskEndTime').value=task?.endTime||(task?.time&&Number(task?.duration)>0?minutesToClock(taskStartMinutes(task)+Number(task.duration)):'');
    $('#taskDurationPicker').value=task?.duration!=null&&Number(task.duration)>0?minutesToClock(task.duration):'';
    taskFormTime.setDurationCustomOpen(Number(task?.duration)>0&&![15,30,45,60,120].includes(Number(task?.duration)));
    syncDurationPreset();
    $('#taskDate').value=displayDate||task?.movedTo||occurrenceDate||task?.date||key(getSelected());
    $('#taskScheduleMode').value=task?.scheduleMode||'fixed';
    syncTaskModeButtons();
    renderCategoryOptions(task?.category||'Личное');
    $('#taskNote').value=task?.note||'';
    $('#taskShare').checked=!!task?.shared;
    $('#taskRepeat').value=task?.repeat?.type||'none';
    $('#repeatEvery').value=task?.repeat?.every||2;
    $('#repeatEnd').value=task?.repeat?.end||'';
    document.querySelectorAll('#repeatWeekdays input').forEach(input=>input.checked=(task?.repeat?.weekdays||[]).includes(+input.value));
    updateRepeatFields();
    $('#taskDelete').style.display=task?'block':'none';
    showModal('taskModal');
  }
  return {openTask};
}
