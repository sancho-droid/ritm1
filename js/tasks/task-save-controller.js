function isRecurringTask(task){
  const type=task?.repeat?.type;
  return ['daily','weekly','monthly','yearly','interval'].includes(type);
}

function mergeTaskRecord(original,values,overrides={}){
  const submitted={...values},merged={...original,...submitted,...overrides};
  if(!Object.prototype.hasOwnProperty.call(submitted,'repeat'))delete merged.repeat;
  return merged;
}

/** Applies task editor changes to the existing state without owning form or DOM concerns. */
export function createTaskSaveController(deps){
  const {
    getDb,getEditing,getEditingOccurrenceDate,chooseRepeatScope,
    key,dateObj,addDays,weekBounds,occursOn,occurrenceKey,
    findTaskConflicts,applyOccurrenceEdit,preservePastOccurrences,
    getNow,createId,setSelected,closeModal,persist,
  }=deps;

  async function saveTask(task,{allowOverlap=false}={}){
    const db=getDb(),editing=getEditing(),editingOccurrenceDate=getEditingOccurrenceDate();
    const old=db.tasks.find(item=>item.id===editing);
    if(editing&&!old)return {status:'missing-task'};
    let scope='all';
    if(isRecurringTask(old)&&editingOccurrenceDate){
      scope=await chooseRepeatScope();
      if(!scope)return {status:'cancelled'};
    }

    const isSeriesEdit=!!(editing&&isRecurringTask(old)&&editingOccurrenceDate);
    const movedOneOffOccurrence=!!(
      editing&&old&&!isRecurringTask(old)&&editingOccurrenceDate&&
      Object.prototype.hasOwnProperty.call(db.occurrences,occurrenceKey(old.id,editingOccurrenceDate))
    );
    const selectedOccurrence=editingOccurrenceDate||old?.date||task.date;
    const movedOccurrence=isSeriesEdit&&!!(
      db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedTo||
      db.occurrences[occurrenceKey(old.id,selectedOccurrence)]?.movedFrom
    );
    const conflictDate=isSeriesEdit
      ?(scope==='1'&&movedOccurrence?task.date:selectedOccurrence)
      :task.date;
    const conflictTask=isSeriesEdit
      ?{...task,seriesId:old.id,occurrenceDate:selectedOccurrence}
      :task;

    if(!allowOverlap){
      const conflicts=findTaskConflicts(conflictTask,conflictDate,task.time);
      if(conflicts.length)return {status:'conflict',conflicts};
    }

    if(movedOneOffOccurrence){
      const id=occurrenceKey(old.id,editingOccurrenceDate);
      const existing=db.occurrences[id]||{};
      const targetDate=task.date||existing.movedTo;
      const updatedTask=mergeTaskRecord(old,task,{date:old.date});
      db.tasks=db.tasks.map(item=>item.id===editing?updatedTask:item);
      applyOccurrenceEdit(old,editingOccurrenceDate,task);
      const occurrence=db.occurrences[id];
      if(targetDate===old.date){
        delete occurrence.movedTo;
        delete occurrence.movedFrom;
      }else{
        occurrence.movedFrom=true;
        occurrence.movedTo=targetDate;
      }
    }else if(isSeriesEdit&&scope==='1'){
      applyOccurrenceEdit(old,selectedOccurrence,task);
      if(movedOccurrence){
        const occurrence=db.occurrences[occurrenceKey(old.id,selectedOccurrence)];
        if(task.date===selectedOccurrence){
          delete occurrence.movedFrom;
          delete occurrence.movedTo;
        }else{
          occurrence.movedFrom=true;
          occurrence.movedTo=task.date||occurrence.movedTo;
        }
      }
    }else if(isSeriesEdit&&scope==='2'){
      const bounds=weekBounds(selectedOccurrence),todayKey=key(getNow());
      const start=[bounds.start,todayKey,selectedOccurrence].sort().slice(-1)[0];
      let applied=0;
      for(let date=dateObj(start),dateString=key(date);dateString<=bounds.end;date=addDays(date,1),dateString=key(date)){
        if(dateString===selectedOccurrence||occursOn(old,dateString)){
          applyOccurrenceEdit(old,dateString,task);
          applied++;
        }
      }
      if(!applied)return {status:'no-occurrences'};
    }else if(isSeriesEdit&&scope==='3'){
      const todayKey=key(getNow()),yesterday=key(addDays(getNow(),-1));
      preservePastOccurrences(old,yesterday);
      if(old.date<=yesterday){
        old.repeat={...old.repeat,end:yesterday};
      }else{
        db.tasks=db.tasks.filter(item=>item.id!==old.id);
        Object.keys(db.occurrences).forEach(id=>{
          if(id.startsWith(old.id+'@'))delete db.occurrences[id];
        });
      }
      db.family=db.family.filter(item=>item?.sourceTaskId!==old.id);
      const newTask=mergeTaskRecord(old,task,{
        id:createId(),
        date:selectedOccurrence<todayKey?todayKey:selectedOccurrence,
        done:false,
      });
      Object.assign(task,newTask);
      db.tasks.push(task);
    }else if(editing){
      db.tasks=db.tasks.map(item=>item.id===editing?mergeTaskRecord(item,task):item);
    }else{
      db.tasks.push(task);
    }

    if(task.shared){
      const projection=db.family.find(item=>item?.sourceTaskId===task.id);
      if(!projection){
        db.family.push({
          id:createId(),sourceTaskId:task.id,name:task.name,date:task.date,
          time:task.time,endTime:task.endTime||'',author:'Я',
          note:'Опубликовано из личного плана',audience:'all',state:'active',personalDone:false,
        });
      }else{
        Object.assign(projection,{name:task.name,date:task.date,time:task.time,endTime:task.endTime||''});
      }
    }else if(!(isSeriesEdit&&(scope==='1'||scope==='2'))){
      db.family=db.family.filter(item=>item?.sourceTaskId!==task.id);
    }

    setSelected(dateObj(
      isSeriesEdit&&scope!=='3'
        ?(scope==='1'&&movedOccurrence?task.date:selectedOccurrence)
        :task.date
    ));
    closeModal('taskModal');
    persist();
    return {status:'saved'};
  }

  return {saveTask};
}
