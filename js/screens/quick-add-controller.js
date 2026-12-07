/** Quick-add dialog lifecycle. Task parsing and persistence are injected from the app. */
export function createQuickAddController(deps){
  const {
    $,document,setTimeout,getSelected,getToday,setQuickAddDate,getQuickAddDate,
    setQuickAddGap,getQuickAddGap,setQuickAddShelfItemId,getQuickAddShelfItemId,
    setQuickParseChoice,parseQuickTask,renderQuickPreview,showModal,closeModal,
    openTask,key,minutesToClock,renderCategoryOptions,updateRepeatFields,
    warnTaskConflict,getDb,setSelected,dateObj,taskStartMinutes,persist,createId,alertUser,
  }=deps;

  function openQuickAdd(source='day',value='',baseDate=null,options={}){
    const selected=getSelected(),today=getToday();
    setQuickAddDate(baseDate?new Date(baseDate.getFullYear(),baseDate.getMonth(),baseDate.getDate()):(
      source==='day'?new Date(selected.getFullYear(),selected.getMonth(),selected.getDate()):new Date(today.getFullYear(),today.getMonth(),today.getDate())
    ));
    setQuickAddGap(options.gap||null);
    setQuickAddShelfItemId(options.shelfItemId||null);
    setQuickParseChoice('time');
    $('#quickAddText').value=value;
    renderQuickPreview();
    showModal('quickAddModal');
    setTimeout(()=>$('#quickAddText').focus(),80);
  }

  function expandQuickAdd(){
    const raw=$('#quickAddText').value.trim();
    const parsed=raw?parseQuickTask(raw,getQuickAddDate()||getSelected()):null;
    document.activeElement?.blur?.();
    closeModal('quickAddModal');
    openTask();
    if(!parsed?.name){
      $('#taskDate').value=key(getQuickAddDate()||getSelected());
      setTimeout(()=>$('#taskName').focus(),80);
      return;
    }
    $('#taskName').value=parsed.name;
    $('#taskDate').value=parsed.date||key(getQuickAddDate()||getSelected());
    $('#taskTime').value=parsed.time||'';
    $('#taskEndTime').value=parsed.endTime||'';
    $('#taskDurationPicker').value=parsed.duration?minutesToClock(parsed.duration):'';
    renderCategoryOptions(parsed.category||'Личное');
    $('#taskRepeat').value=parsed.repeat?.type||'none';
    if(parsed.repeat?.weekdays)document.querySelectorAll('#repeatWeekdays input').forEach(input=>input.checked=parsed.repeat.weekdays.includes(+input.value));
    updateRepeatFields();
  }

  function onInput(){setQuickParseChoice('time');renderQuickPreview()}

  function submitQuickAdd(event){
    event.preventDefault();
    const parsed=parseQuickTask($('#quickAddText').value,getQuickAddDate()||getSelected());
    if(!parsed?.name){alertUser('Напиши название задачи.');return}
    const gap=getQuickAddGap(),defaultGap=gap&&!parsed.time?gap:null;
    const time=parsed.time||(defaultGap?defaultGap.start:'');
    const duration=parsed.duration||(defaultGap?defaultGap.duration:0);
    const endTime=time&&duration?minutesToClock((taskStartMinutes({time})+duration)%1440):(time?parsed.endTime:'');
    const task={id:createId(),name:parsed.name,time,duration:duration||0,endTime,date:parsed.date,category:parsed.category,icon:'',note:'',done:false,shared:false};
    warnTaskConflict(task,task.date,task.time);
    if(parsed.repeat)task.repeat=parsed.repeat;
    const db=getDb();
    db.tasks.push(task);
    const shelfItemId=getQuickAddShelfItemId();
    if(shelfItemId)db.shelf=(db.shelf||[]).filter(item=>item?.id!==shelfItemId);
    setSelected(dateObj(parsed.date));
    setQuickAddGap(null);
    setQuickAddShelfItemId(null);
    closeModal('quickAddModal');
    $('#quickAddText').value='';
    persist();
  }

  return {openQuickAdd,expandQuickAdd,onInput,submitQuickAdd};
}
