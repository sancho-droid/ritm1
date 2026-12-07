function isRecurringTask(task){
  const type=task?.repeat?.type;
  return ['daily','weekly','monthly','yearly','interval'].includes(type);
}

/** Persists the visible order of unscheduled task cards. */
export function createTaskOrderController({getDb,occurrenceKey,persist}){
  return function persistUnscheduledOrder(list){
    const db=getDb();
    const rows=[...list.querySelectorAll('.unscheduled-task')];
    rows.forEach((row,index)=>{
      const task=row._task;
      if(task.seriesId){
        const original=db.tasks.find(item=>item.id===task.seriesId);
        const date=task.occurrenceDate||task.displayDate||task.date;
        const occurrence=occurrenceKey(task.seriesId,date);
        const storedOccurrence=db.occurrences[occurrence];
        if(isRecurringTask(original)||storedOccurrence){
          db.occurrences[occurrence]={...(storedOccurrence||{}),freeOrder:index};
        }else if(original)original.freeOrder=index;
      }else{
        const original=db.tasks.find(item=>item.id===task.id);
        if(original)original.freeOrder=index;
      }
    });
    persist();
  };
}
