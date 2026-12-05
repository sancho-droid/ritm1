// Calendar presentation and date/week navigation. State and domain operations are injected from the app shell.
export function createCalendarUI({$,getDb,getSelected,setSelected,getToday,key,dateObj,addDays,weekBounds,labelDate,tasksForDate,countForDate,hasImportantTaskOnDate,showModal,closeModal,render}){
  let datePickerMonth=new Date(getSelected().getFullYear(),getSelected().getMonth(),1),datePickerDetailDate=null;
  function renderDatePickerDayDetails(){
    const panel=$('#datePickerDayPanel'),root=$('#datePickerDayTasks');root.replaceChildren();
    if(!datePickerDetailDate){panel.classList.add('hidden');return}
    const date=dateObj(datePickerDetailDate),db=getDb(),family=db.family.filter(x=>x.state==='active'&&!x.hidden&&!x.sourceTaskId&&x.date===datePickerDetailDate).map(x=>({name:x.name,time:x.time||'',isFamily:true}));
    const tasks=[...tasksForDate(date),...family].sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
    const dayLabel=labelDate(date);$('#datePickerDayTitle').textContent='Задачи. '+dayLabel.charAt(0).toLocaleUpperCase('ru-RU')+dayLabel.slice(1);
    $('#datePickerDayCount').textContent=tasks.length+' '+(tasks.length===1?'задача':tasks.length>=2&&tasks.length<=4?'задачи':'задач');
    if(!tasks.length){const empty=document.createElement('div');empty.className='muted';empty.textContent='На этот день задач пока нет.';root.append(empty)}
    tasks.forEach(task=>{const row=document.createElement('div');row.className='date-picker-day-task';const name=document.createElement('span');name.textContent=task.name;const time=document.createElement('span');time.textContent=task.time||'Без времени';row.append(name,time);root.append(row)});
    panel.classList.remove('hidden');
  }
  function renderDatePicker(){
    const root=$('#datePickerGrid');root.replaceChildren();
    const first=new Date(datePickerMonth.getFullYear(),datePickerMonth.getMonth(),1),offset=(first.getDay()+6)%7,start=addDays(first,-offset);
    $('#dateMonthTitle').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(datePickerMonth);
    ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(x=>{const h=document.createElement('div');h.className='weekday';h.textContent=x;root.append(h)});
    for(let i=0;i<42;i++){
      const date=addDays(start,i),dateString=key(date),button=document.createElement('button');
      button.type='button';button.className='calday'+(date.getMonth()!==datePickerMonth.getMonth()?' outside':'')+(dateString===key(getSelected())?' selected':'')+(dateString===datePickerDetailDate?' detail-selected':'')+(dateString===key(getToday())?' today':'');
      const number=document.createElement('span');number.className='daynum';number.textContent=date.getDate();button.append(number);
      if(hasImportantTaskOnDate(date))button.classList.add('has-important-task');
      button.onclick=()=>{if(dateCalendarSwipeTriggered){dateCalendarSwipeTriggered=false;return}datePickerDetailDate=dateString;renderDatePicker();renderDatePickerDayDetails()};
      root.append(button);
    }
    renderDatePickerDayDetails();
  }
  function changeDatePickerMonth(delta){datePickerMonth=new Date(datePickerMonth.getFullYear(),datePickerMonth.getMonth()+delta,1);renderDatePicker()}
  function openDatePicker(){const selected=getSelected();datePickerMonth=new Date(selected.getFullYear(),selected.getMonth(),1);datePickerDetailDate=null;renderDatePicker();showModal('datePickerModal')}
  $('#datePrevMonth').onclick=()=>changeDatePickerMonth(-1);$('#dateNextMonth').onclick=()=>changeDatePickerMonth(1);
  $('#dateTodayBtn').onclick=()=>{const today=getToday();setSelected(new Date(today.getFullYear(),today.getMonth(),today.getDate()));closeModal('datePickerModal');render()};
  $('#datePickerDayClose').onclick=()=>{datePickerDetailDate=null;renderDatePickerDayDetails()};
  $('#datePickerDayGo').onclick=()=>{if(!datePickerDetailDate)return;setSelected(dateObj(datePickerDetailDate));closeModal('datePickerModal');render()};
  let dateCalendarSwipeY=null,dateCalendarSwipeTriggered=false,dateCalendarSwipeX=null;
  const dateCalendarEl=$('#datePickerGrid');
  dateCalendarEl.addEventListener('pointerdown',event=>{dateCalendarSwipeY=event.clientY;dateCalendarSwipeX=event.clientX;dateCalendarSwipeTriggered=false;dateCalendarEl.classList.add('swipe-preview')});
  dateCalendarEl.addEventListener('pointermove',event=>{if(dateCalendarSwipeY===null)return;const dx=event.clientX-dateCalendarSwipeX,dy=event.clientY-dateCalendarSwipeY;if(Math.abs(dy)>Math.abs(dx)*1.15)dateCalendarEl.style.transform='translateY('+dy+'px)'});
  dateCalendarEl.addEventListener('pointerup',event=>{if(dateCalendarSwipeY===null)return;const dy=event.clientY-dateCalendarSwipeY,dx=event.clientX-dateCalendarSwipeX;dateCalendarSwipeY=null;dateCalendarSwipeX=null;dateCalendarEl.classList.remove('swipe-preview');dateCalendarEl.style.transform='';if(Math.abs(dy)>65&&Math.abs(dy)>Math.abs(dx)*1.3){dateCalendarSwipeTriggered=true;changeDatePickerMonth(dy<0?1:-1)}});
  dateCalendarEl.addEventListener('pointercancel',()=>{dateCalendarSwipeY=null;dateCalendarSwipeX=null;dateCalendarSwipeTriggered=false;dateCalendarEl.classList.remove('swipe-preview');dateCalendarEl.style.transform=''});
  function renderWeekStrip(){
    const root=$('#weekStrip');root.replaceChildren();const names=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],selected=getSelected(),bounds=weekBounds(selected),start=dateObj(bounds.start);
    for(let i=0;i<7;i++){
      const date=addDays(start,i),dateString=key(date),button=document.createElement('button'),count=countForDate(date);
      button.type='button';button.className='week-day'+(dateString===key(getSelected())?' selected':'')+(dateString===key(getToday())?' today':'')+(count?' has-tasks':'')+(hasImportantTaskOnDate(date)?' has-important-task':'');
      button.setAttribute('aria-label',labelDate(date));const number=document.createElement('span');number.className='week-number';number.textContent=date.getDate();const name=document.createElement('span');name.className='week-name';name.textContent=names[i];const dot=document.createElement('i');dot.className='week-dot';button.append(number,name,dot);button.onclick=()=>{setSelected(date);render()};root.append(button);
    }
  }
  let weekPointer=null,weekSwipeTriggered=false;
  const weekStripEl=$('#weekStrip');
  weekStripEl.addEventListener('pointerdown',event=>{weekPointer={x:event.clientX,y:event.clientY,id:event.pointerId};weekSwipeTriggered=false;weekStripEl.classList.add('swipe-preview')});
  weekStripEl.addEventListener('pointermove',event=>{if(!weekPointer||weekPointer.id!==event.pointerId)return;const dx=event.clientX-weekPointer.x,dy=event.clientY-weekPointer.y;if(Math.abs(dx)>Math.abs(dy)*1.15)weekStripEl.style.transform='translateX('+dx+'px)'});
  weekStripEl.addEventListener('pointerup',event=>{if(!weekPointer||weekPointer.id!==event.pointerId)return;const dx=event.clientX-weekPointer.x,dy=event.clientY-weekPointer.y;weekPointer=null;weekStripEl.classList.remove('swipe-preview');weekStripEl.style.transform='';if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.3){weekSwipeTriggered=true;setSelected(addDays(getSelected(),dx<0?7:-7));render()}});
  weekStripEl.addEventListener('click',event=>{if(weekSwipeTriggered){event.preventDefault();event.stopPropagation();weekSwipeTriggered=false}},true);
  weekStripEl.addEventListener('pointercancel',()=>{weekPointer=null;weekStripEl.classList.remove('swipe-preview');weekStripEl.style.transform=''});
  return {openDatePicker,renderWeekStrip};
}
