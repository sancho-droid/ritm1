/** Ритм: pure time calculations, independent from DOM/CSS. */
export const DAY_MINUTES=1440, DAY_START_MINUTES=0, DAY_END_MINUTES=23*60+59;
export function parseDurationInput(value){
  const text=String(value??'').trim().toLocaleLowerCase('ru-RU').replace(/\s+/g,' ');
  if(!text)return null;
  let match=text.match(/^(\d{1,2}):([0-5]\d)$/);
  if(match){const total=Number(match[1])*60+Number(match[2]);return total>0&&total<=5999?total:NaN;}
  match=text.match(/^(\d+)\s*ч(?:ас(?:а|ов)?)?(?:\s*(\d+)\s*мин(?:ут(?:а|ы|у)?)?)?$/);
  if(match){const total=Number(match[1])*60+Number(match[2]||0);return total>0&&total<=5999?total:NaN;}
  match=text.match(/^(\d+)\s*мин(?:ут(?:а|ы|у)?)?$/);
  if(match){const total=Number(match[1]);return total>0&&total<=5999?total:NaN;}
  return NaN;
}
export function parseClock(value){if(typeof value!=='string'||!/^([01]\d|2[0-3]):([0-5]\d)$/.test(value))return null;const [,h,m]=value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);return Number(h)*60+Number(m)}
export function formatClock(minutes){const n=Math.max(0,Math.min(DAY_MINUTES-1,Math.round(minutes)));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
export function durationOf(task){const d=Number(task?.duration);if(Number.isFinite(d)&&d>0)return Math.round(d);const s=parseClock(task?.time),e=parseClock(task?.endTime);if(s!==null&&e!==null){let diff=e-s;if(diff<0)diff+=DAY_MINUTES;if(diff>0)return diff}return 1}

/** Hidden calculation interval: starts one second after the displayed minute, while the original end stays unchanged. */
export function conflictInterval(task){const start=parseClock(task?.time);if(start===null)return null;return {start:start+1/60,end:start+durationOf(task)}}
export function orderTimedTasksForDisplay(tasks,date,now=new Date()){
  const dateKey=typeof date==='string'?date:localDateKey(date);
  const todayKey=localDateKey(now);
  const cutoff=dateKey<todayKey?DAY_MINUTES:dateKey>todayKey?-1:now.getHours()*60+now.getMinutes();
  const ordered=sortChronologically(tasks||[]);
  const early=[],fixed=[];
  for(const task of ordered){
    const planned=parseClock(task?.time);
    const taskDate=task?.occurrenceDate||task?.displayDate||task?.date||dateKey;
    const scheduledAt=planned===null?NaN:localDateTime(taskDate,planned);
    const completedAt=Date.parse(task?.doneAt||'');
    const legacyActual=parseClock(task?.actualTime);
    const completedBeforeSchedule=Number.isFinite(completedAt)
      ? completedAt<scheduledAt
      : legacyActual!==null&&planned!==null&&legacyActual<planned;
    const stillBeforeSchedule=planned!==null&&planned>cutoff;
    if(task?.done&&planned!==null&&completedBeforeSchedule&&stillBeforeSchedule)early.push(task);
    else fixed.push(task);
  }
  let anchor=-1;
  for(let i=0;i<fixed.length;i++){
    const planned=parseClock(fixed[i]?.time);
    if(planned!==null&&planned<=cutoff)anchor=i;
  }
  fixed.splice(anchor+1,0,...early);
  return fixed;
}
function localDateKey(date){
  return String(date.getFullYear()).padStart(4,'0')+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
}
function localDateTime(dateKey,minutes){
  if(!dateKey)return NaN;
  const [year,month,day]=dateKey.split('-').map(Number);
  if(!year||!month||!day)return NaN;
  return new Date(year,month-1,day,Math.floor(minutes/60),minutes%60).getTime();
}

/** Time shown in the left rail: actual completion clock when a task ends before its planned end. */
export function timelineTimeForTask(task,now=new Date()){
  const planned=parseClock(task?.time);
  if(planned===null)return null;
  if(!task?.done)return task.time;
  const actual=parseClock(task?.actualTime);
  if(actual===null)return task.time;
  const taskDate=task?.displayDate||task?.occurrenceDate||task?.date;
  const scheduledAt=taskDate?localDateTime(taskDate,planned):NaN;
  const scheduledEndAt=Number.isFinite(scheduledAt)?scheduledAt+durationOf(task)*60000:NaN;
  const completedAt=Date.parse(task?.doneAt||'');
  let completedBeforePlannedEnd=false;
  if(Number.isFinite(completedAt)&&Number.isFinite(scheduledEndAt)){
    completedBeforePlannedEnd=completedAt<scheduledEndAt;
  }else{
    const elapsed=(actual-planned+DAY_MINUTES)%DAY_MINUTES;
    completedBeforePlannedEnd=task?.completionKind==='early'||(!task?.completionKind&&actual<planned)
      ||(elapsed>=0&&elapsed<durationOf(task));
  }
  const completionIsPast=!Number.isFinite(completedAt)||completedAt<=now.getTime();
  return completedBeforePlannedEnd&&completionIsPast?task.actualTime:task.time;
}

/** Fixed full-day bounds for the visible timed-task area: 00:00 through 23:59. */
export function timeScaleBounds(tasks){
  return (tasks||[]).some(task=>parseClock(task?.time)!==null)
    ?{start:DAY_START_MINUTES,end:DAY_END_MINUTES}
    :null;
}
/** Map the current clock minute onto the fixed full-day time range. */
export function timeScaleRatio(start,end,minute){if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(minute)||end<=start||minute<start||minute>end)return null;return (minute-start)/(end-start)}

/** Build visual anchors for a task's actual timeline geometry. */
export function timeScaleTaskAnchors(startMinute,duration,top,bottom){
  if(!Number.isFinite(startMinute)||!Number.isFinite(top)||!Number.isFinite(bottom))return [];
  const span=Number.isFinite(duration)&&duration>0?duration:0;
  if(span>0)return [{minute:startMinute,y:top},{minute:startMinute+span,y:bottom}];
  return [{minute:startMinute,y:(top+bottom)/2},{minute:startMinute+1,y:bottom}];
}

/** Group visually overlapping timed tasks into one continuous time interval.
 * The indices refer to the original input order so the UI can map each group
 * back to its rendered cards. Completed tasks are point events at their
 * effective display time; parallel tasks remain visible and join visual groups.
 */
function heapPush(heap,value,compare){
  let index=heap.length;heap.push(value);
  while(index>0){const parent=(index-1)>>1;if(compare(heap[parent],value)<=0)break;heap[index]=heap[parent];index=parent;}
  heap[index]=value;
}
function heapPop(heap,compare){
  if(!heap.length)return undefined;
  const first=heap[0],last=heap.pop();
  if(heap.length){let index=0;while(true){const left=index*2+1,right=left+1;if(left>=heap.length)break;let child=left;if(right<heap.length&&compare(heap[right],heap[left])<0)child=right;if(compare(last,heap[child])<=0)break;heap[index]=heap[child];index=child;}heap[index]=last;}
  return first;
}

export function timeScaleOverlapGroups(tasks,now=new Date()){
  const entries=[];
  (tasks||[]).forEach((task,index)=>{
    const start=parseClock(timelineTimeForTask(task,now)??task?.time);
    if(start===null)return;
    const duration=task?.done||task?.scheduleMode==='parallel'?0:durationOf(task);
    entries.push({index,start,end:start+Math.max(1,duration)});
  });
  // A task completed early can be moved in the display list. Grouping must
  // follow effective clock time, not the order in which cards were rendered.
  entries.sort((a,b)=>a.start-b.start||a.index-b.index);
  const groups=[],activeLaneHeap=[],availableLaneHeap=[];
  const compareActive=(a,b)=>a.end-b.end||a.lane-b.lane,compareLane=(a,b)=>a-b;
  for(const entry of entries){
    const {index,start,end}=entry;
    const last=groups[groups.length-1];
    if(last&&start<last.end){
      while(activeLaneHeap.length&&activeLaneHeap[0].end<=start){
        const released=heapPop(activeLaneHeap,compareActive);
        heapPush(availableLaneHeap,released.lane,compareLane);
      }
      const lane=availableLaneHeap.length?heapPop(availableLaneHeap,compareLane):last.laneEnds.length;
      if(lane===last.laneEnds.length)last.laneEnds.push(end);
      else last.laneEnds[lane]=end;
      heapPush(activeLaneHeap,{end,lane},compareActive);
      last.start=Math.min(last.start,start);
      last.end=Math.max(last.end,end);
      last.indices.push(index);
      last.lanes.push(lane);
      last.laneCount=last.laneEnds.length;
    }else{
      activeLaneHeap.length=0;availableLaneHeap.length=0;
      groups.push({start,end,indices:[index],lanes:[0],laneCount:1,laneEnds:[end]});
      heapPush(activeLaneHeap,{end,lane:0},compareActive);
    }
  }
  // Inside an overlap group, completed tasks rise above tasks that are still active.
  // Keep each lane paired with its task so geometry and time labels stay consistent.
  for(const group of groups){
    const ordered=group.indices.map((index,position)=>({index,lane:group.lanes[position],position,task:tasks[index]}));
    ordered.sort((a,b)=>{
      const doneOrder=Number(!!b.task?.done)-Number(!!a.task?.done);
      if(doneOrder)return doneOrder;
      if(a.task?.done&&b.task?.done){
        const completedOrder=String(b.task?.doneAt||'').localeCompare(String(a.task?.doneAt||''));
        if(completedOrder)return completedOrder;
      }
      return a.position-b.position;
    });
    group.indices=ordered.map(item=>item.index);
    group.lanes=ordered.map(item=>item.lane);
  }
  return groups.map(({laneEnds,...group})=>group);
}

/** Interpolate a vertical position from real schedule anchors.
 * Equal-time anchors can represent two different card edges: the previous
 * card's bottom and the next card's top. Keep both instead of flattening the
 * visual gap. At the exact shared minute, use the first edge (previous bottom);
 * immediately after it, continue from the last edge (next top).
 */
export function prepareTimeScalePosition(anchors){
  if(!Array.isArray(anchors))return ()=>null;
  const sorted=anchors.filter(point=>Number.isFinite(point?.minute)&&Number.isFinite(point?.y))
    .sort((a,b)=>a.minute-b.minute||a.y-b.y);
  if(sorted.length<2)return ()=>null;
  const groups=[];
  for(const point of sorted){
    const last=groups[groups.length-1];
    if(last&&point.minute===last.minute){last.lastY=point.y;continue;}
    groups.push({minute:point.minute,firstY:point.y,lastY:point.y});
  }
  if(groups.length<2)return ()=>null;
  // Preserve forward-only geometry for overlapping/out-of-order visual anchors,
  // while retaining the distinct top/bottom edges inside an equal-time group.
  for(let i=1;i<groups.length;i++){
    const previous=groups[i-1],current=groups[i];
    current.firstY=Math.max(previous.lastY,current.firstY);
    current.lastY=Math.max(current.firstY,current.lastY);
  }
  return minute=>{
    if(!Number.isFinite(minute)||minute<groups[0].minute||minute>groups[groups.length-1].minute)return null;
    let low=0,high=groups.length-1;
    while(low<=high){
      const middle=(low+high)>>1,current=groups[middle];
      if(minute===current.minute)return current.firstY;
      if(minute<current.minute)high=middle-1;else low=middle+1;
    }
    const current=groups[high],next=groups[low];
    if(!current||!next)return null;
    const ratio=(minute-current.minute)/(next.minute-current.minute);
    return current.lastY+ratio*(next.firstY-current.lastY);
  };
}
export function timeScalePosition(anchors,minute){
  return prepareTimeScalePosition(anchors)(minute);
}
/** Invert the rendered timeline geometry. Vertical space between two edges
 * that share a minute belongs to that same minute; gaps between distinct
 * minute anchors are interpolated linearly. Values outside the measured scale
 * are rejected rather than extrapolated.
 */
export function timeScaleMinuteAtPosition(anchors,y){
  if(!Array.isArray(anchors)||!Number.isFinite(y))return null;
  const sorted=anchors.filter(point=>Number.isFinite(point?.minute)&&Number.isFinite(point?.y))
    .sort((a,b)=>a.minute-b.minute||a.y-b.y);
  if(sorted.length<2)return null;
  const groups=[];
  for(const point of sorted){
    const last=groups[groups.length-1];
    if(last&&point.minute===last.minute){last.lastY=point.y;continue;}
    groups.push({minute:point.minute,firstY:point.y,lastY:point.y});
  }
  if(groups.length<2)return null;
  for(let i=1;i<groups.length;i++){
    const previous=groups[i-1],current=groups[i];
    current.firstY=Math.max(previous.lastY,current.firstY);
    current.lastY=Math.max(current.firstY,current.lastY);
  }
  if(y<groups[0].firstY||y>groups[groups.length-1].lastY)return null;
  for(let i=0;i<groups.length;i++){
    const current=groups[i],next=groups[i+1];
    if(y>=current.firstY&&y<=current.lastY)return current.minute;
    if(next&&y>current.lastY&&y<next.firstY){
      const span=next.firstY-current.lastY;
      return span>0?current.minute+(y-current.lastY)*(next.minute-current.minute)/span:current.minute;
    }
  }
  return y===groups[groups.length-1].lastY?groups[groups.length-1].minute:null;
}
export function sortChronologically(tasks){return [...tasks].sort((a,b)=>{const am=parseClock(a?.time),bm=parseClock(b?.time);if(am===null&&bm===null)return 0;if(am===null)return 1;if(bm===null)return-1;return am-bm})}
export function intervalsFor(tasks,{includeCompleted=false,dayEnd=DAY_END_MINUTES}={}){const list=[];for(const task of tasks||[]){const start=parseClock(task?.time);if(start===null||task?.scheduleMode==='parallel'||(!includeCompleted&&task?.done))continue;const end=Math.min(dayEnd,start+durationOf(task));if(end>start)list.push({start,end,task})}list.sort((a,b)=>a.start-b.start||a.end-b.end);const merged=[];for(const item of list){const last=merged.at(-1);if(last&&item.start<last.end){last.end=Math.max(last.end,item.end);last.tasks.push(item.task)}else merged.push({start:item.start,end:item.end,tasks:[item.task]})}return merged}
export function freeIntervals(tasks,{nowMinutes=null,dayEnd=DAY_END_MINUTES,minGap=15}={}){const occupied=intervalsFor(tasks,{dayEnd});const gaps=[];let cursor=Math.max(0,nowMinutes??0);for(const block of occupied){if(block.end<=cursor)continue;if(block.start-cursor>=minGap)gaps.push({start:cursor,end:block.start,duration:block.start-cursor});cursor=Math.max(cursor,block.end)}if(dayEnd-cursor>=minGap)gaps.push({start:cursor,end:dayEnd,duration:dayEnd-cursor});return gaps}

/** Find the first useful free interval at/after now, skipping gaps shorter than minGap. */

/** Latest task that has started or was already completed today. */
export function freeTimeAnchorIndex(tasks,dateKey,nowMinutes){
  let anchor=-1;
  (tasks||[]).forEach((task,index)=>{
    const start=parseClock(task?.time);
    let completedMinute=null;
    const completedAt=Date.parse(task?.doneAt||'');
    if(Number.isFinite(completedAt)){
      const completedDate=new Date(completedAt);
      if(localDateKey(completedDate)===dateKey)completedMinute=completedDate.getHours()*60+completedDate.getMinutes();
    }else completedMinute=parseClock(task?.actualTime);
    if((start!==null&&start<=nowMinutes)||(task?.done&&completedMinute!==null&&completedMinute<=nowMinutes))anchor=index;
  });
  return anchor;
}

export function findNextFreeGap(occupied,nowMinutes,afterIndex=-1,{dayEnd=DAY_END_MINUTES,minGap=15}={}){
  let cursor=Math.max(DAY_START_MINUTES,Math.min(dayEnd,nowMinutes));
  let anchor=afterIndex;
  for(const block of occupied||[]){
    if(block.end<=cursor){
      for(const task of block.tasks||[])if(Number.isInteger(task?._freeTimeIndex))anchor=Math.max(anchor,task._freeTimeIndex);
      continue;
    }
    if(block.start>cursor){
      const duration=block.start-cursor;
      if(duration>=minGap)return {start:cursor,end:block.start,duration,afterIndex:anchor};
    }
    cursor=Math.max(cursor,block.end);
    for(const task of block.tasks||[])if(Number.isInteger(task?._freeTimeIndex))anchor=Math.max(anchor,task._freeTimeIndex);
  }
  const duration=dayEnd-cursor;
  return duration>=minGap?{start:cursor,end:dayEnd,duration,afterIndex:anchor}:null;
}

export function conflicts(candidate,tasks){const start=parseClock(candidate?.time);if(start===null||candidate?.scheduleMode==='parallel')return[];const end=start+durationOf(candidate);return(tasks||[]).filter(t=>{if(t===candidate||t?.id===candidate?.id||t?.done||t?.scheduleMode==='parallel')return false;const otherStart=parseClock(t?.time);if(otherStart===null)return false;const otherEnd=otherStart+durationOf(t);return start<otherEnd&&otherStart<end})}

/** Build the next-day visual/occupancy segment for a task crossing midnight. */
export function overnightContinuation(task,dateKey){const start=parseClock(task?.time),duration=durationOf(task);if(start===null||duration<=0||start+duration<=DAY_MINUTES)return null;const remaining=start+duration-DAY_MINUTES;return {...task,id:String(task.id||'')+'@continuation-'+dateKey,name:String(task.name||'')+' (продолжение)',time:'00:00',endTime:formatClock(remaining),duration:remaining,overnightContinuation:true,date:dateKey,displayDate:dateKey};}

/** Calculate date-specific free gaps, including spillover from the previous day.
 * now is injectable for deterministic tests; previousDayTasks must be occurrences for that date.
 */
export function freeGapsForDay(tasks,dateKey,{todayKey,nowMinutes=0,previousDayTasks=[],minGap=15,dayStartMinutes=0,dayEndMinutes=DAY_MINUTES}={}){
  if(!dateKey||!todayKey||dateKey<todayKey)return[];
  const boundedStart=Math.max(0,Math.min(DAY_MINUTES,Math.floor(dayStartMinutes)));
  const boundedEnd=Math.max(boundedStart,Math.min(DAY_MINUTES,Math.floor(dayEndMinutes)));
  const dayStart=dateKey===todayKey?Math.max(boundedStart,Math.max(0,Math.min(1439,Math.floor(nowMinutes)))):boundedStart;
  const current=Array.isArray(tasks)?tasks:[],prior=Array.isArray(previousDayTasks)?previousDayTasks:[];
  const occupied=[];
  const localKey=d=>String(d.getFullYear()).padStart(4,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const crosses=(t)=>{const start=parseClock(t?.time);return start!==null&&start+durationOf(t)>DAY_MINUTES;};
  const firstIndexByTask=new Map();
  current.forEach((task,index)=>{if(!firstIndexByTask.has(task))firstIndexByTask.set(task,index)});
  const entries=current.map(task=>({task,index:firstIndexByTask.get(task)}));
  for(const task of prior){if(crosses(task))entries.push({task:{...task,_priorDate:true},index:-1});}
  for(const {task,index} of entries){
    if(!task?.time||task.scheduleMode==='parallel')continue;
    const s=parseClock(task.time);if(s===null)continue;
    let start=s,duration=durationOf(task);
    if(task._priorDate){const spill=Math.max(0,s+duration-DAY_MINUTES);if(!spill)continue;start=0;duration=spill;
      if(task.done){const stamp=Date.parse(task.doneAt||'');if(Number.isFinite(stamp)){const completed=localKey(new Date(stamp)),minute=new Date(stamp).getHours()*60+new Date(stamp).getMinutes();if(completed<dateKey)duration=0;else if(completed===dateKey)duration=Math.min(duration,minute);}
        else {const actual=parseClock(task.actualTime);if(actual!==null){if(actual>=s)duration=0;else duration=Math.min(duration,Math.max(0,actual));}}}
    }else{
      const crossesMidnight=s+duration>DAY_MINUTES;
      if(crossesMidnight)duration=DAY_MINUTES-s;
      if(task.done){const stamp=Date.parse(task.doneAt||'');if(Number.isFinite(stamp)){const completed=new Date(stamp),completedKey=localKey(completed),minute=completed.getHours()*60+completed.getMinutes();if(completedKey<dateKey)duration=0;else if(completedKey===dateKey)duration=Math.max(0,Math.min(duration,minute-s));}
        else {const actual=parseClock(task.actualTime);if(actual!==null){const elapsed=crossesMidnight&&actual<12*60?actual+DAY_MINUTES-s:actual-s;duration=Math.max(0,Math.min(crossesMidnight?DAY_MINUTES-s:duration,elapsed));}}}
    }
    if(duration>0)occupied.push({start,end:Math.min(DAY_MINUTES,start+duration),index});
  }
  occupied.sort((a,b)=>a.start-b.start||a.end-b.end);
  const merged=[];for(const x of occupied){const last=merged.at(-1);if(last&&x.start<=last.end){last.end=Math.max(last.end,x.end);last.indices.push(x.index);}else merged.push({...x,indices:[x.index]});}
  let cursor=dayStart,afterIndex=dateKey===todayKey?freeTimeAnchorIndex(current,dateKey,dayStart):-1;const gaps=[];
  const add=(s,e)=>{if(e-s>=minGap)gaps.push({start:s===1440?'24:00':formatClock(s),end:e===1440?'24:00':formatClock(e),duration:e-s,date:dateKey,afterIndex,id:dateKey+'-gap-'+gaps.length});};
  for(const block of merged){if(block.end<=cursor){for(const index of block.indices)afterIndex=Math.max(afterIndex,index);continue;}if(block.start>=boundedEnd)break;if(block.start>cursor)add(cursor,Math.min(block.start,boundedEnd));cursor=Math.max(cursor,block.end);for(const index of block.indices)afterIndex=Math.max(afterIndex,index);if(cursor>=boundedEnd)break;}
  if(cursor<boundedEnd)add(cursor,boundedEnd);return gaps;
}
