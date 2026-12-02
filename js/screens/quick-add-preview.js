/** Quick-add preview renderer. Parsing and date state are injected by the application. */
export function createQuickAddPreviewRenderer(deps){
  const {
    $,document,parseQuickTask,getQuickAddDate,getSelected,getQuickAddGap,
    getQuickParseChoice,setQuickParseChoice,formatDuration,labelDate,dateObj,
  }=deps;
  return function renderQuickPreview(){
    const box=$('#quickAddPreview');
    if(!box)return;
    const quickParsed=parseQuickTask($('#quickAddText').value,getQuickAddDate()||getSelected());
    if(!quickParsed){
      box.classList.remove('has-choices');
      box.replaceChildren();
      const hint=document.createElement('span');
      hint.className='muted';
      const gap=getQuickAddGap();
      hint.textContent=gap?'В расписание: '+gap.start+' · '+formatDuration(gap.duration):'Напиши название задачи';
      box.append(hint);
      return;
    }
    box.classList.toggle('has-choices',!!quickParsed.ambiguity);
    const gap=getQuickAddGap();
    const gapDefault=gap&&!quickParsed.time?gap:null;
    const chips=[labelDate(dateObj(quickParsed.date)),quickParsed.time||(gapDefault?gapDefault.start:'Без времени')];
    const previewDuration=quickParsed.duration||(gapDefault?gapDefault.duration:0);
    if(previewDuration)chips.push('Длительность '+formatDuration(previewDuration));
    if(quickParsed.repeat)chips.push(quickParsed.repeat.type==='daily'?'Каждый день':quickParsed.repeat.weekdays?.length===5?'По будням':'Повтор по дням недели');
    box.replaceChildren();
    const title=document.createElement('strong');
    title.textContent=quickParsed.name;
    const meta=document.createElement('div');
    meta.className='quick-preview-meta';
    chips.forEach(value=>{
      const chip=document.createElement('span');
      chip.textContent=value;
      meta.append(chip);
    });
    box.append(title,meta);
    if(quickParsed.ambiguity){
      const choices=document.createElement('div');
      choices.className='quick-parse-choices';
      const timeChoice=document.createElement('button');
      timeChoice.type='button';
      timeChoice.className='quick-parse-choice'+(getQuickParseChoice()==='time'?' active':'');
      timeChoice.textContent=quickParsed.ambiguity.time+' · время';
      timeChoice.onclick=()=>{setQuickParseChoice('time');renderQuickPreview()};
      const dateChoice=document.createElement('button');
      dateChoice.type='button';
      dateChoice.className='quick-parse-choice'+(getQuickParseChoice()==='date'?' active':'');
      dateChoice.textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(dateObj(quickParsed.ambiguity.date))+' · дата';
      dateChoice.onclick=()=>{setQuickParseChoice('date');renderQuickPreview()};
      choices.append(timeChoice,dateChoice);
      box.append(choices);
    }
  };
}
