// Calendar UI used by task transfer and planning. All app state and task access are injected.
export function createMoveCalendarUI({
  $,getMoveSelectedDate,setMoveSelectedDate,getMoveMonthDate,setMoveMonthDate,
  getPlanningCalendarMode,getMovingTask,getToday,key,dateObj,addDays,labelDate,
  tasksForMoveDate,sameMovingOccurrence,hasImportantTaskOnDate,
  taskDurationMinutes,formatDuration,openTaskActionMenu
}){
  function renderMoveDay(){
    const date=dateObj(getMoveSelectedDate());
    const tasks=tasksForMoveDate(date)
      .filter(task=>getPlanningCalendarMode()||!sameMovingOccurrence(task,getMovingTask()))
      .sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
    $('#moveDayTitle').textContent='Задачи · '+labelDate(date);
    $('#moveDayCount').textContent=tasks.length+' шт.';
    const root=$('#moveDayTasks');root.replaceChildren();
    if(!tasks.length){
      const empty=document.createElement('div');empty.className='muted';empty.textContent='На этот день задач пока нет.';root.append(empty);
    }else tasks.forEach(task=>{
      const row=document.createElement('div');row.className='move-day-task';
      const name=document.createElement('span');name.className='move-day-task-name';name.textContent=task.name;
      const actions=document.createElement('span');actions.className='move-day-task-actions';
      const meta=document.createElement('span');meta.className='move-day-task-meta';
      meta.textContent=task.time?(task.time+' · '+formatDuration(taskDurationMinutes(task))):'Без времени';
      actions.append(meta);
      if(!task.isFamily){
        const edit=document.createElement('button');edit.type='button';edit.className='move-day-task-edit';
        edit.title='Действия';edit.setAttribute('aria-label','Действия с задачей '+task.name);edit.textContent='✎';
        edit.onclick=()=>openTaskActionMenu(task,actions);actions.append(edit);
      }
      row.append(name,actions);root.append(row);
    });
    renderMoveCalendar();
  }
  function renderMoveCalendar(){
    const root=$('#moveCalendar');root.replaceChildren();
    const month=getMoveMonthDate();
    const first=new Date(month.getFullYear(),month.getMonth(),1),offset=(first.getDay()+6)%7,start=addDays(first,-offset);
    $('#moveMonthTitle').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(month);
    ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(label=>{const cell=document.createElement('div');cell.className='weekday';cell.textContent=label;root.append(cell)});
    for(let i=0;i<42;i++){
      const date=addDays(start,i),dateString=key(date);
      const count=tasksForMoveDate(date).filter(task=>!sameMovingOccurrence(task,getMovingTask())).length;
      const button=document.createElement('button');button.type='button';
      button.className='calday'+(date.getMonth()!==month.getMonth()?' outside':'')+(dateString===getMoveSelectedDate()?' selected':'')+(dateString===key(getToday())?' today':'');
      const number=document.createElement('span');number.className='daynum';number.textContent=date.getDate();
      if(hasImportantTaskOnDate(date))button.classList.add('has-important-task');
      const dots=document.createElement('span');dots.className='daydots';dots.textContent=count?count+' задач':'';
      button.append(number,dots);
      button.onclick=()=>{setMoveSelectedDate(dateString);setMoveMonthDate(new Date(date.getFullYear(),date.getMonth(),1));renderMoveDay()};
      root.append(button);
    }
  }
  return {renderMoveDay,renderMoveCalendar};
}
