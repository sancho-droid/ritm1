/** Applies drag and calendar move state transitions without owning modal or form rendering. */
export function createTaskMoveController(deps){
  const {
    getDb,key,dateObj,occurrenceKey,getSelected,
    taskDurationMinutes,taskStartMinutes,parseClock,minutesToClock,
    findTaskConflicts,warnTaskConflict,
    setPendingDragMove,setSelected,setMovingTask,setPlanningCalendarMode,
    closeModal,persist,
  }=deps;

  function isRecurringTask(task){return ['daily','weekly','monthly','yearly','interval'].includes(task?.repeat?.type)}
  function recurrenceStateMatches(projected,original){return isRecurringTask(projected)===isRecurringTask(original)}

  function commitDraggedTaskTime(task,date,time){
    const duration=taskDurationMinutes(task),start=parseClock(time);
    if(start===null)return false;
    const hasDuration=Number(task.duration)>0||!!task.endTime;
    const newEnd=hasDuration?minutesToClock((start+duration)%1440):'';
    const db=getDb();
    if(task.seriesId){
      const original=db.tasks.find(item=>item.id===task.seriesId);
      if(!original||!recurrenceStateMatches(task,original))return false;
      const occurrenceDate=task.occurrenceDate||date||task.displayDate||task.date||key(getSelected());
      const id=occurrenceKey(task.seriesId,occurrenceDate);
      const storedOccurrence=db.occurrences[id];
      if(isRecurringTask(original)||storedOccurrence){
        db.occurrences[id]={...(storedOccurrence||{}),time,endTime:newEnd};
      }else{
        original.time=time;
        original.endTime=newEnd;
      }
    }else{
      const original=db.tasks.find(item=>item.id===task.id);
      if(!original)return false;
      original.time=time;
      original.endTime=newEnd;
    }
    setPendingDragMove(null);
    closeModal('dragConflictModal');
    closeModal('dragTimeModal');
    persist();
    return true;
  }

  function commitDraggedTaskWithoutTime(task){
    if(!task?.time)return false;
    const db=getDb();
    if(task.seriesId){
      const original=db.tasks.find(item=>item.id===task.seriesId);
      if(!original||!recurrenceStateMatches(task,original))return false;
      const date=task.occurrenceDate||task.displayDate||task.date||key(getSelected());
      const id=occurrenceKey(task.seriesId,date);
      const storedOccurrence=db.occurrences[id];
      if(isRecurringTask(original)||storedOccurrence){
        db.occurrences[id]={...(storedOccurrence||{}),time:'',endTime:''};
      }else{
        original.time='';
        original.endTime='';
      }
    }else{
      const original=db.tasks.find(item=>item.id===task.id);
      if(!original)return false;
      original.time='';
      original.endTime='';
    }
    setPendingDragMove(null);
    persist();
    return true;
  }

  function moveDraggedTaskToTime(task,time,{allowOverlap=false}={}){
    if(!task||!time)return {status:'invalid'};
    if(time===task.time)return {status:'unchanged'};
    const date=task.displayDate||task.occurrenceDate||task.date||key(getSelected());
    const conflicts=findTaskConflicts(task,date,time);
    if(conflicts.length&&!allowOverlap)return {status:'conflict',conflicts,date};
    return {status:commitDraggedTaskTime(task,date,time)?'saved':'invalid',date};
  }

  function moveTaskToDate(task,target,newTime){
    const db=getDb();
    const original=db.tasks.find(item=>item.id===(task?.seriesId||task?.id));
    if(!original)return false;
    if(task.seriesId&&(!task.occurrenceDate||!recurrenceStateMatches(task,original)))return false;
    const duration=taskDurationMinutes(task),start=taskStartMinutes({time:newTime})??0;
    const newEnd=newTime&&(Number(task.duration)>0||task.endTime)
      ?minutesToClock((start+duration)%1440)
      :'';
    warnTaskConflict(task,target,newTime);
    if(task.seriesId){
      const id=occurrenceKey(task.seriesId,task.occurrenceDate);
      db.occurrences[id]={...(db.occurrences[id]||{}),movedTo:target,movedFrom:true,time:newTime,endTime:newEnd};
    }else{
      original.date=target;
      original.time=newTime;
      original.endTime=newEnd;
    }
    setSelected(dateObj(target));
    setMovingTask(null);
    setPlanningCalendarMode(false);
    closeModal('moveModal');
    persist();
    return true;
  }

  return {commitDraggedTaskTime,commitDraggedTaskWithoutTime,moveDraggedTaskToTime,moveTaskToDate};
}
