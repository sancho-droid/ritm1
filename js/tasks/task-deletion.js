function isRecurringTask(task){
  const type=task?.repeat?.type;
  return ['daily','weekly','monthly','yearly','interval'].includes(type);
}

/** Single-task and recurring-task deletion policies over the existing state shape. */
export function createTaskDeletionController(deps){
  const {
    getDb,key,dateObj,addDays,weekBounds,occursOn,occurrenceKey,getNow,
    chooseDeleteScope,preservePastOccurrences,setDeletingTask,closeModal,persist,
  }=deps;

  function deleteSingleTask(item){
    const db=getDb(),id=item.seriesId||item.id;
    db.tasks=db.tasks.filter(task=>task.id!==id);
    Object.keys(db.occurrences||{}).forEach(occurrence=>{if(occurrence.startsWith(id+'@'))delete db.occurrences[occurrence]});
    db.family=db.family.filter(event=>event?.sourceTaskId!==id);
    setDeletingTask(null);
    if(item.fromEditor)closeModal('taskModal');
    persist();
  }

  function askDelete(item){
    setDeletingTask(item);
    const db=getDb(),series=item.seriesId?db.tasks.find(task=>task.id===item.seriesId):null;
    if(isRecurringTask(series)){
      chooseDeleteScope().then(scope=>{if(scope)deleteRepeatScope(item,scope)});
    }else deleteSingleTask(item);
  }

  function deleteRepeatScope(item,scope){
    const db=getDb(),task=db.tasks.find(value=>value.id===(item.seriesId||item.id));
    if(!task)return;
    const selectedDate=item.occurrenceDate||item.displayDate||task.date,todayKey=key(getNow());
    if(scope==='1'){
      const id=occurrenceKey(task.id,selectedDate);
      db.occurrences[id]={...(db.occurrences[id]||{}),skipped:true,movedTo:null};
    }else if(scope==='2'){
      const bounds=weekBounds(selectedDate),start=bounds.start>todayKey?bounds.start:todayKey;
      for(let date=dateObj(start),dateString=key(date);dateString<=bounds.end;date=addDays(date,1),dateString=key(date)){
        if(dateString===selectedDate||occursOn(task,dateString)){
          const id=occurrenceKey(task.id,dateString);
          db.occurrences[id]={...(db.occurrences[id]||{}),skipped:true,movedTo:null};
        }
      }
      Object.entries(db.occurrences).forEach(([id,value])=>{
        if(!id.startsWith(task.id+'@')||!value.movedTo)return;
        if(value.movedTo>=start&&value.movedTo<=bounds.end)db.occurrences[id]={...value,skipped:true,movedTo:null};
      });
    }else if(scope==='3'){
      const yesterday=key(addDays(getNow(),-1));
      if(task.date<=yesterday){
        preservePastOccurrences(task,yesterday);
        task.repeat={...task.repeat,end:yesterday};
      }else{
        db.tasks=db.tasks.filter(value=>value.id!==task.id);
        Object.keys(db.occurrences).forEach(id=>{if(id.startsWith(task.id+'@'))delete db.occurrences[id]});
      }
      Object.entries(db.occurrences).forEach(([id,value])=>{
        if(id.startsWith(task.id+'@')){
          const source=id.slice(task.id.length+1);
          if(source>yesterday||value.movedTo>yesterday)db.occurrences[id]={...value,skipped:true,movedTo:null};
        }
      });
      db.family=db.family.filter(event=>event?.sourceTaskId!==task.id);
    }
    setDeletingTask(null);
    if(item.fromEditor)closeModal('taskModal');
    persist();
  }

  return {deleteSingleTask,askDelete,deleteRepeatScope};
}
