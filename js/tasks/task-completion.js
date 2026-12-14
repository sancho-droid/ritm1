// Completion state transitions are isolated from rendering and persistence.
export function createTaskCompletionDomain({parseClock,dateObj,durationOf}){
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
      const plannedDuration=typeof durationOf==='function'?Math.max(1,Number(durationOf(target))||1):Math.max(1,Number(target.duration)||1);
      const scheduledEndAt=Number.isFinite(scheduledAt)?scheduledAt+plannedDuration*60000:NaN;
      const completedBeforePlannedEnd=Number.isFinite(scheduledEndAt)&&now.getTime()<scheduledEndAt;
      target.actualTime=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
      target.completionKind=completedBeforePlannedEnd?'early':'on-time-or-late';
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
