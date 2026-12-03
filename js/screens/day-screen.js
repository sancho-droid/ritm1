/** Day schedule composition. State, renderers and DOM access are supplied by app.js. */
export function createDayScreenRenderer(deps){
  const {
    $,document,TimeEngine,key,tasksForDate,getDb,getSelected,buildTimelineModel,
    labelDate,createTimelineRenderIndex,renderCalendar,renderWeekStrip,
    getExpandedFreeGapDate,setExpandedFreeGapDate,getExpandedFreeGapKey,setExpandedFreeGapKey,
    renderFreeGap,taskCard,currentTimeBead,
  }=deps;

  function renderDay(){
    renderCalendar();
    renderWeekStrip();
    const db=getDb(),selected=getSelected();
    const now=new Date(),dateKey=key(selected),personal=tasksForDate(selected);
    const family=db.family.filter(task=>task.state==='active'&&!task.hidden&&!task.sourceTaskId&&task.date===dateKey).map(task=>({
      id:'family-'+task.id,sourceId:task.id,isFamily:true,name:task.name,date:task.date,
      time:task.time,endTime:task.endTime||'',duration:0,scheduleMode:'fixed',
      category:'Семья',done:!!task.personalDone,note:'Семейное событие',
    }));
    const day=[...personal,...family];
    const {timed,free,pct,timeScale,freeGaps,overlapGroups,groupByIndex}=buildTimelineModel({tasks:day,dateKey,selectedDate:selected,now});
    $('#dateTitle').textContent=labelDate(selected);
    $('#jumpDate').value=dateKey;
    $('#progressBar').style.width=pct+'%';
    $('#progressPct').textContent=pct+'%';
    $('#focusPct').textContent=pct+'%';
    $('#taskCount').textContent=day.length+' задач';

    const renderIndex=createTimelineRenderIndex({freeGaps,overlapGroups,groupByIndex});
    const scheduleRoot=$('#scheduledTasks');
    scheduleRoot.replaceChildren();
    const list=document.createElement('div');
    list.className='schedule-list timed-schedule-list';
    const dayStartBoundary=document.createElement('span');
    dayStartBoundary.className='schedule-day-boundary schedule-day-boundary-start';
    dayStartBoundary.textContent='00:00';
    dayStartBoundary.dataset.minute=timeScale?String(timeScale.start):'';
    dayStartBoundary.setAttribute('aria-hidden','true');
    const dayEndBoundary=document.createElement('span');
    dayEndBoundary.className='schedule-day-boundary schedule-day-boundary-end';
    dayEndBoundary.textContent='23:59';
    dayEndBoundary.dataset.minute=timeScale?String(timeScale.end):'';
    dayEndBoundary.setAttribute('aria-hidden','true');
    list.dataset.timeStart=timeScale?String(timeScale.start):'';
    list.dataset.timeEnd=timeScale?String(timeScale.end):'';
    if(!timeScale){dayStartBoundary.classList.add('hidden');dayEndBoundary.classList.add('hidden');}
    list.append(dayStartBoundary);

    let expandedFreeGapKey=getExpandedFreeGapKey();
    if(getExpandedFreeGapDate()!==dateKey){
      setExpandedFreeGapDate(dateKey);
      expandedFreeGapKey=null;
      setExpandedFreeGapKey(null);
    }else if(expandedFreeGapKey&&!freeGaps.some(gap=>gap.id===expandedFreeGapKey)){
      expandedFreeGapKey=null;
      setExpandedFreeGapKey(null);
    }
    const firstGap=renderIndex.freeGapByAfterIndex.get(-1);
    if(firstGap)list.append(renderFreeGap(firstGap,expandedFreeGapKey===firstGap.id));

    const renderedGroups=new Set();
    const appendOverlapGroup=group=>{
      const groupEl=document.createElement('div');
      groupEl.className='overlap-task-group';
      groupEl.dataset.startMinute=String(group.start);
      groupEl.dataset.endMinute=String(group.end);
      groupEl.style.setProperty('--overlap-count',String(group.indices.length));
      const rail=document.createElement('span');
      rail.className='task-time-rail';
      rail.textContent=TimeEngine.formatClock(group.start);
      groupEl.append(rail);
      group.indices.forEach(taskIndex=>{
        const task=timed[taskIndex],card=taskCard(task);
        card.classList.add('schedule-task','overlap-task-card');
        if(task.done)card.classList.add('completed-schedule-task');
        card.style.removeProperty('height');
        card.style.removeProperty('min-height');
        card.style.removeProperty('margin-top');
        card.style.removeProperty('grid-column');
        card.style.removeProperty('grid-row');
        const body=card.querySelector('.taskbody');
        body.style.removeProperty('height');
        body.style.removeProperty('min-height');
        groupEl.append(card);
      });
      list.append(groupEl);
    };

    timed.forEach((task,index)=>{
      const group=groupByIndex.get(index);
      if(group&&group.indices.length>1){
        if(!renderedGroups.has(group)){
          appendOverlapGroup(group);
          renderedGroups.add(group);
        }
        if(index===renderIndex.lastIndexByGroup.get(group)){
          const gap=renderIndex.gapByGroup.get(group);
          if(gap)list.append(renderFreeGap(gap,expandedFreeGapKey===gap.id));
        }
        return;
      }
      const card=taskCard(task);
      card.classList.add('schedule-task');
      if(task.done)card.classList.add('completed-schedule-task');
      list.append(card);
      const gap=renderIndex.freeGapByAfterIndex.get(index);
      if(gap)list.append(renderFreeGap(gap,expandedFreeGapKey===gap.id));
    });

    list.append(dayEndBoundary);
    scheduleRoot.append(list);
    const unscheduled=$('#unscheduled');
    unscheduled.replaceChildren();
    const divider=$('#dayContent .unscheduled-divider');
    if(free.length){
      const freeList=document.createElement('div');
      freeList.className='schedule-list unscheduled-list';
      free.forEach(task=>{
        const card=taskCard(task);
        card.classList.add('schedule-task','unscheduled-task');
        card.style.removeProperty('top');
        card.style.removeProperty('height');
        freeList.append(card);
      });
      unscheduled.append(freeList);
      unscheduled.classList.remove('hidden');
      divider.classList.remove('hidden');
    }else{
      unscheduled.classList.add('hidden');
      divider.classList.add('hidden');
    }
    currentTimeBead.mount(list,divider);
  }
  return renderDay;
}
