// Completion state transitions are isolated from rendering and persistence.
export function createTaskCompletionDomain({parseClock,dateObj}){
  function applyTaskCompletion(target,done,now=new Date()){
    if(!target||!!target.done===done)return;
    target.done=done;
    target.doneAt=done?now.toISOString():null;
    if(done){
      const scheduled=parseClock(target.time);
      const taskDate=target.occurrenceDate||target.displayDate||target.date;
      const scheduledDate=taskDate?dateObj(taskDate):null;
      const scheduledAt=scheduled!==null&&scheduledDate
        ?new Date(scheduledDate.getFullYear(),scheduledDate.getMonth(),scheduledDate.getDate(),Math.floor(scheduled/60),scheduled%60).getTime()
        :NaN;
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
  return {applyTaskCompletion};
}
