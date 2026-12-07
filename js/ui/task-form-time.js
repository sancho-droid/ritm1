/** Task form time/duration synchronization and duration preset controls. */
export function createTaskFormTimeController({$,document,TimeEngine,parseClockInput,minutesToClock}){
  let durationCustomOpen=false;

  function readDuration(){
    const total=TimeEngine.parseDurationInput($('#taskDurationPicker').value);
    return Number.isFinite(total)?total:0;
  }

  function formatDurationInput(field){
    const value=field.value.trim();
    if(!value)return true;
    const total=TimeEngine.parseDurationInput(value);
    if(!Number.isFinite(total))return false;
    field.value=String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
    return true;
  }

  function syncDurationPreset(){
    const value=readDuration(),isPreset=[15,30,45,60,120].includes(value),hasCustom=value>0&&!isPreset;
    if(hasCustom)durationCustomOpen=true;
    document.querySelectorAll('#durationField [data-duration-min]').forEach(button=>button.classList.toggle('active',Number(button.dataset.durationMin)===value));
    $('#durationCustomWrap').classList.toggle('hidden',!durationCustomOpen);
    $('#durationCustomBtn').classList.toggle('active',durationCustomOpen);
  }

  function updateTaskTiming(source){
    const start=$('#taskTime').value,end=$('#taskEndTime').value,duration=readDuration();
    if(source==='end'&&start&&end){
      const a=parseClockInput(start),b=parseClockInput(end);
      let diff=b-a;
      if(diff<0)diff+=1440;
      $('#taskDurationPicker').value=minutesToClock(diff);
    }else if(source==='start'&&start){
      if(duration>0){
        $('#taskEndTime').value=minutesToClock(parseClockInput(start)+duration);
      }else if(end){
        const a=parseClockInput(start),b=parseClockInput(end);
        let diff=b-a;
        if(diff<0)diff+=1440;
        $('#taskDurationPicker').value=diff>0?minutesToClock(diff):'';
      }
    }else if(source==='duration'){
      if(start&&duration>0)$('#taskEndTime').value=minutesToClock(parseClockInput(start)+duration);
      else if(!duration)$('#taskEndTime').value='';
    }
    syncDurationPreset();
  }

  function bindDurationPresetControls(){
    document.querySelectorAll('#durationField [data-duration-min]').forEach(button=>button.addEventListener('click',()=>{
      durationCustomOpen=false;
      $('#taskDurationPicker').value=minutesToClock(Number(button.dataset.durationMin));
      updateTaskTiming('duration');
      syncDurationPreset();
    }));
    $('#durationField .duration-presets').addEventListener('click',event=>{
      const custom=event.target.closest('#durationCustomBtn');
      if(!custom)return;
      event.preventDefault();
      event.stopPropagation();
      durationCustomOpen=true;
      syncDurationPreset();
      $('#taskDurationPicker').focus();
    });
  }

  function bindTimingFields({maskClockDigits,formatClockInput,EventCtor=Event}){
    ['taskTime','taskEndTime','taskDurationPicker'].forEach(id=>$('#'+id).addEventListener('input',()=>{
      const field=$('#'+id);
      if(id==='taskDurationPicker'){
        if(Number.isFinite(TimeEngine.parseDurationInput(field.value)))updateTaskTiming('duration');
        else syncDurationPreset();
      }else{
        maskClockDigits(field);
        if(Number.isFinite(parseClockInput(field.value)))updateTaskTiming(id==='taskTime'?'start':'end');
      }
    }));
    $('#taskTime').onchange=()=>{if(!formatClockInput($('#taskTime')))return;updateTaskTiming('start')};
    $('#taskEndTime').onchange=()=>{if(!formatClockInput($('#taskEndTime')))return;updateTaskTiming('end')};
    $('#taskDurationPicker').onchange=()=>{if(!formatDurationInput($('#taskDurationPicker')))return;updateTaskTiming('duration');syncDurationPreset()};
    document.querySelectorAll('[data-clear-time]').forEach(button=>button.onclick=()=>{
      const field=$('#'+button.dataset.clearTime);
      field.value='';
      if(field.id==='taskDurationPicker')setDurationCustomOpen(false);
      field.dispatchEvent(new EventCtor('input',{bubbles:true}));
    });
  }

  function setDurationCustomOpen(value){durationCustomOpen=!!value}
  function getDurationCustomOpen(){return durationCustomOpen}
  return {readDuration,formatDurationInput,updateTaskTiming,syncDurationPreset,bindDurationPresetControls,bindTimingFields,setDurationCustomOpen,getDurationCustomOpen};
}
