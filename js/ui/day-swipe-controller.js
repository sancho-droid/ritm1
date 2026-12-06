/** Coordinates horizontal day paging while sharing gesture ownership with task drag. */
export function createDaySwipeController({
  daySwipeHost,daySwipeEl,gestureArbiter,addDays,getSelected,setSelected,render
}){
  let daySwipeStart=null;

  function clearDaySwipePreview(){
    daySwipeEl.style.transition='none';
    daySwipeEl.style.transform='';
    void daySwipeEl.offsetWidth;
    daySwipeEl.style.removeProperty('transition');
    daySwipeEl.classList.remove('swipe-preview');
  }
  function reset(){
    const active=daySwipeStart;
    daySwipeStart=null;
    clearDaySwipePreview();
    if(active)gestureArbiter.release(active.gestureId);
  }
  function start(x,y,eventId,target){
    if(target?.closest?.('.planner-date-sticky,button,input,textarea,select,.drag-ghost,.tasktools,.free-time-action,.task-action-menu'))return;
    const active=gestureArbiter.get();
    const gesture=active||gestureArbiter.begin(eventId);
    if(!gesture)return;
    daySwipeStart={x,y,eventId,gestureId:gesture.id};
    daySwipeEl.classList.add('swipe-preview');
  }
  function move(x,y,eventId){
    if(!daySwipeStart||daySwipeStart.eventId!==eventId)return;
    const dx=x-daySwipeStart.x,dy=y-daySwipeStart.y;
    const mode=gestureArbiter.resolve(daySwipeStart.gestureId,dx,dy);
    if(mode==='horizontal')daySwipeEl.style.transform='translateX('+dx+'px)';
    else clearDaySwipePreview();
  }
  function finish(x,y,eventId){
    if(!daySwipeStart||daySwipeStart.eventId!==eventId)return;
    const active=daySwipeStart,dx=x-active.x,dy=y-active.y;
    const mode=gestureArbiter.get(active.gestureId)?.mode;
    reset();
    if(mode==='horizontal'&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.35){
      setSelected(addDays(getSelected(),dx<0?1:-1));
      render();
    }
  }
  function cancel(eventId){
    if(daySwipeStart&&(eventId===undefined||daySwipeStart.eventId===eventId))reset();
  }

  daySwipeHost.addEventListener('pointerdown',event=>{
    if(!event.isPrimary)return;
    start(event.clientX,event.clientY,'pointer:'+event.pointerId,event.target);
  });
  daySwipeHost.addEventListener('pointermove',event=>{
    const eventId='pointer:'+event.pointerId;
    move(event.clientX,event.clientY,eventId);
    if(daySwipeStart?.eventId===eventId&&gestureArbiter.get(daySwipeStart.gestureId)?.mode==='horizontal')event.preventDefault();
  });
  daySwipeHost.addEventListener('pointerup',event=>finish(event.clientX,event.clientY,'pointer:'+event.pointerId));
  daySwipeHost.addEventListener('pointercancel',event=>cancel('pointer:'+event.pointerId));

  return {cancel};
}
