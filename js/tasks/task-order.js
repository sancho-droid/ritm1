/** Persists the visible order of unscheduled task cards. */
export function createTaskOrderController({getDb,occurrenceKey,persist}){
  return function persistUnscheduledOrder(list){
    const db=getDb();
    const rows=[...list.querySelectorAll('.unscheduled-task')];
    rows.forEach((row,index)=>{
      const task=row._task;
      if(task.seriesId){
        const original=db.tasks.find(item=>item.id===task.seriesId);
        if(original?.repeat&&original.repeat.type!=='none'){
          const occurrence=occurrenceKey(task.seriesId,task.occurrenceDate);
          db.occurrences[occurrence]={...(db.occurrences[occurrence]||{}),freeOrder:index};
        }else if(original)original.freeOrder=index;
      }else{
        const original=db.tasks.find(item=>item.id===task.id);
        if(original)original.freeOrder=index;
      }
    });
    persist();
  };
}
