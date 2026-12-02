// iOS/mobile keyboard viewport management. Kept independent from planner state.
export function createFrameCoalescer(raf, callback){
  let frameId=null;
  return (...args)=>{
    if(frameId!==null)return;
    frameId=raf(()=>{frameId=null;callback(...args)});
  };
}
export function syncMobileKeyboardUi(){
  const mobile=window.matchMedia('(max-width: 600px)').matches,active=document.activeElement;
  const editable=!!active&&(active.matches('input,textarea,select')||active.isContentEditable)&&!active.disabled&&!active.readOnly;
  const root=document.documentElement,vv=window.visualViewport,viewportHeight=vv?vv.height:window.innerHeight,viewportTop=vv?vv.offsetTop:0;
  const keyboardVisible=mobile&&editable&&!!vv&&(window.innerHeight-vv.height>120);
  document.body.classList.toggle('keyboard-open',keyboardVisible);
  const top=document.querySelector('.top'),tabs=document.querySelector('#mainTabs'),dock=document.querySelector('#mobileDock'),panel=document.querySelector('main.panel');
  if(mobile&&top&&tabs&&panel){const panelTop=Math.ceil(panel.getBoundingClientRect().top),dockHeight=dock&&getComputedStyle(dock).display!=='none'?Math.ceil(dock.getBoundingClientRect().height):0;root.style.setProperty('--ritm-day-panel-height',Math.max(180,Math.floor(viewportHeight-panelTop-dockHeight-8))+'px')}else root.style.removeProperty('--ritm-day-panel-height');
  if(keyboardVisible){
    const modal=active.closest('.modalback.show'),modalHeight=Math.max(160,Math.floor(viewportHeight-16));
    root.style.setProperty('--ritm-visual-viewport-height',Math.floor(viewportHeight)+'px');root.style.setProperty('--ritm-visual-viewport-top',Math.floor(viewportTop)+'px');root.style.setProperty('--ritm-modal-max-height',modalHeight+'px');root.style.setProperty('--ritm-task-modal-max-height',modalHeight+'px');
    const ensureVisible=()=>{
      if(!document.body.classList.contains('keyboard-open')||(modal&&!modal.classList.contains('show'))||!editable)return;
      const field=document.activeElement,container=field.closest('.modalback.show')?.querySelector(':scope > .modal');
      if(!field||!container)return;
      const fieldRect=field.getBoundingClientRect(),containerRect=container.getBoundingClientRect(),pad=18;
      let delta=0;
      if(fieldRect.bottom>containerRect.bottom-pad)delta=fieldRect.bottom-(containerRect.bottom-pad);
      else if(fieldRect.top<containerRect.top+pad)delta=fieldRect.top-(containerRect.top+pad);
      if(delta)container.scrollTo({top:Math.max(0,container.scrollTop+delta),behavior:'smooth'});
    };
    requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ensureVisible)));
  }else{root.style.removeProperty('--ritm-visual-viewport-height');root.style.removeProperty('--ritm-visual-viewport-top');root.style.removeProperty('--ritm-modal-max-height');root.style.removeProperty('--ritm-task-modal-max-height')}
}
export function installMobileKeyboardUi(){
  const scheduleSync=createFrameCoalescer(requestAnimationFrame,syncMobileKeyboardUi);
  document.addEventListener('focusin',syncMobileKeyboardUi);
  document.addEventListener('focusout',()=>setTimeout(scheduleSync,100));
  window.addEventListener('resize',scheduleSync);
  if(window.visualViewport){window.visualViewport.addEventListener('resize',scheduleSync);window.visualViewport.addEventListener('scroll',scheduleSync)}
  window.addEventListener('orientationchange',scheduleSync);
  syncMobileKeyboardUi();
}
