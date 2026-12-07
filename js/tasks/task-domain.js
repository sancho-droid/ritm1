// Task occurrence projection over the existing persisted state shape.
function stringOccurrenceOverrides(occurrence){
  const fields={};
  for(const name of ['name','category','note','icon']){
    if(typeof occurrence?.[name]==='string')fields[name]=occurrence[name];
  }
  return fields;
}

export function createTaskDomain({getDb,key,dateObj}){
  function occurrenceKey(taskId,date){return taskId+'@'+date}
  function isValidDateKey(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const [year,month,day]=value.split('-').map(Number),parsed=new Date(year,month-1,day);
    return parsed.getFullYear()===year&&parsed.getMonth()===month-1&&parsed.getDate()===day;
  }
  function occursOn(task,date){
    const taskDate=task?.date;
    if(!isValidDateKey(taskDate)||!isValidDateKey(date)||date<taskDate)return false;
    const repeat=task.repeat;
    if(!repeat||repeat.type==='none')return date===taskDate;
    if(repeat.end!==undefined&&repeat.end!==null&&repeat.end!==''&&!isValidDateKey(repeat.end))return date===taskDate;
    if(isValidDateKey(repeat.end)&&date>repeat.end)return false;
    const start=dateObj(taskDate),current=dateObj(date),days=Math.round((current-start)/86400000);
    if(days<0)return false;
    if(repeat.type==='daily')return true;
    if(repeat.type==='weekly'){
      const weekdays=repeat.weekdays;
      if(!Array.isArray(weekdays))return date===taskDate;
      const validWeekdays=weekdays.filter(day=>Number.isInteger(day)&&day>=0&&day<=6);
      if(!validWeekdays.length)return date===taskDate;
      return validWeekdays.includes(current.getDay());
    }
    if(repeat.type==='monthly'){const last=new Date(current.getFullYear(),current.getMonth()+1,0).getDate();return current.getDate()===Math.min(start.getDate(),last)}
    if(repeat.type==='yearly'){const last=new Date(current.getFullYear(),start.getMonth()+1,0).getDate();return current.getMonth()===start.getMonth()&&current.getDate()===Math.min(start.getDate(),last)}
    if(repeat.type==='interval'){
      const configured=Number(repeat.every),interval=Number.isInteger(configured)&&configured>0?configured:2;
      return days%interval===0;
    }
    return date===taskDate;
  }
  function tasksForDate(date){
    const db=getDb(),dateString=key(date),out=[],taskById=new Map();
    db.tasks.forEach(task=>{if(!taskById.has(task.id))taskById.set(task.id,task)});
    db.tasks.forEach(task=>{
      const occurrence=db.occurrences[occurrenceKey(task.id,dateString)];
      if(occurrence?.skipped)return;
      if(occursOn(task,dateString)||occurrence?.movedFrom||occurrence?.preserved){
        if(occurrence?.movedTo&&occurrence.movedTo!==dateString)return;
        out.push({...task,...stringOccurrenceOverrides(occurrence),id:task.id+'@'+dateString,seriesId:task.id,occurrenceDate:dateString,displayDate:dateString,done:occurrence?.done??(!task.repeat||task.repeat.type==='none'?!!task.done:false),doneAt:occurrence?.doneAt??task.doneAt,actualTime:occurrence?.actualTime??task.actualTime,completionKind:occurrence?.completionKind??task.completionKind,freeOrder:occurrence?.freeOrder??task.freeOrder,plannedTime:occurrence?.plannedTime??task.plannedTime,plannedEndTime:occurrence?.plannedEndTime??task.plannedEndTime,plannedDuration:occurrence?.plannedDuration??task.plannedDuration,time:occurrence?.time??task.time,endTime:occurrence?.endTime??task.endTime,duration:occurrence?.duration??task.duration,scheduleMode:occurrence?.scheduleMode??task.scheduleMode??'fixed'});
      }
    });
    const projectedOccurrences=new Set(out.map(item=>item.seriesId+'@'+item.occurrenceDate));
    Object.entries(db.occurrences||{}).forEach(([id,occurrence])=>{
      if(occurrence.movedTo===dateString){
        const split=id.lastIndexOf('@'),taskId=id.slice(0,split),sourceDate=id.slice(split+1),task=taskById.get(taskId);
        const occurrenceId=taskId+'@'+sourceDate;
        if(task&&!projectedOccurrences.has(occurrenceId)){
          projectedOccurrences.add(occurrenceId);
          out.push({...task,id:taskId+'@'+sourceDate,seriesId:taskId,occurrenceDate:sourceDate,displayDate:dateString,done:!!occurrence.done,doneAt:occurrence.doneAt??task.doneAt,actualTime:occurrence.actualTime??task.actualTime,completionKind:occurrence.completionKind??task.completionKind,freeOrder:occurrence.freeOrder??task.freeOrder,plannedTime:occurrence.plannedTime??task.plannedTime,plannedEndTime:occurrence.plannedEndTime??task.plannedEndTime,plannedDuration:occurrence.plannedDuration??task.plannedDuration,time:occurrence.time??task.time,endTime:occurrence.endTime??task.endTime,duration:occurrence.duration??task.duration,...(occurrence.name?{name:occurrence.name}:{}),...(occurrence.category?{category:occurrence.category}:{}),...(occurrence.icon?{icon:occurrence.icon}:{}),...(occurrence.note?{note:occurrence.note}:{})});
        }
      }
    });
    return out;
  }
  return {occurrenceKey,occursOn,tasksForDate};
}


// Time-overlap detection for planned tasks. Calendar/state access is injected so the
// interval rules can be tested without loading the application UI.
export function createTaskConflictDomain({key,dateObj,addDays,tasksForMoveDate,conflictInterval}){
  function taskSegments(task){
    const interval=conflictInterval(task);
    if(!interval)return[];
    let cursor=interval.start,remaining=interval.end-interval.start,offset=0,segments=[];
    while(remaining>0&&offset<5){
      const dayEnd=(offset+1)*1440,length=Math.min(remaining,dayEnd-cursor),dayStart=offset*1440;
      segments.push({dayOffset:offset,start:cursor-dayStart,end:cursor-dayStart+length});
      remaining-=length;offset++;cursor=dayEnd;
    }
    return segments;
  }
  function sameTaskOccurrence(a,b){
    const aId=a.seriesId||a.id,bId=b.seriesId||b.id;
    if(!aId||aId!==bId)return false;
    const aDate=a.occurrenceDate||a.displayDate||a.date,bDate=b.occurrenceDate||b.displayDate||b.date;
    return !aDate||!bDate||aDate===bDate;
  }
  function findTaskConflicts(task,date,time){
    if(!time||task?.scheduleMode==='parallel')return[];
    const candidate={...task,date,time},candidateSegments=taskSegments(candidate);
    if(!candidateSegments.length)return[];
    const base=dateObj(date),maxOffset=Math.max(...candidateSegments.map(x=>x.dayOffset)),found=new Map();
    for(let sourceOffset=-1;sourceOffset<=maxOffset;sourceOffset++){
      const sourceDate=addDays(base,sourceOffset);
      for(const other of tasksForMoveDate(sourceDate)){
        if(other.done||sameTaskOccurrence(candidate,other)||other?.scheduleMode==='parallel')continue;
        for(const a of candidateSegments)for(const b of taskSegments(other)){
          if(a.dayOffset===sourceOffset+b.dayOffset&&a.start<b.end&&b.start<a.end){
            const conflictDate=key(addDays(base,a.dayOffset)),id=(other.seriesId||other.id)+'@'+(other.occurrenceDate||other.displayDate||other.date||conflictDate);
            found.set(id,{task:other,date:conflictDate});
          }
        }
      }
    }
    return [...found.values()];
  }
  function findTaskConflict(task,date,time){return findTaskConflicts(task,date,time)[0]||null}
  return {taskSegments,sameTaskOccurrence,findTaskConflicts,findTaskConflict};
}


/** Owns occurrence snapshots and edits while preserving unknown occurrence metadata. */
export function createTaskOccurrenceEditor({getDb,key,dateObj,addDays,occursOn,occurrenceKey}){
  function occurrenceFields(task){
    return {
      name:task.name,time:task.time||'',endTime:task.endTime||'',
      duration:Number(task.duration)||0,scheduleMode:task.scheduleMode||'fixed',
      category:task.category||'Личное',icon:task.icon||'',note:task.note||'',
    };
  }
  function preservePastOccurrences(task,until){
    if(!task?.repeat||task.repeat.type==='none')return;
    const db=getDb();
    for(let date=dateObj(task.date),dateString=key(date);dateString<=until;date=addDays(date,1),dateString=key(date)){
      if(!occursOn(task,dateString))continue;
      const id=occurrenceKey(task.id,dateString),existing=db.occurrences[id]||{};
      if(existing.skipped)continue;
      db.occurrences[id]={...occurrenceFields(task),...existing,preserved:true,done:existing.done??false};
    }
  }
  function applyOccurrenceEdit(task,date,values){
    const db=getDb(),id=occurrenceKey(task.id,date),existing=db.occurrences[id]||{};
    db.occurrences[id]={...existing,...occurrenceFields(values),preserved:!!existing.preserved};
  }
  return {occurrenceFields,preservePastOccurrences,applyOccurrenceEdit};
}
