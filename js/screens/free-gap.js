/** Free-time gap controls. Actions and render callbacks are injected by the day screen. */
export function createFreeGapRenderer(deps){
  const {document,TimeEngine,formatFreeDuration,setExpandedFreeGapKey,renderDay,openFreeGapAction}=deps;
  return function renderFreeGap(gap,expanded){
    const startMinute=gap.start==='24:00'?1440:TimeEngine.parseClock(gap.start);
    const endMinute=gap.end==='24:00'?1440:TimeEngine.parseClock(gap.end);
    if(!expanded){
      const compact=document.createElement('button');
      compact.type='button';
      compact.dataset.startMinute=String(startMinute);
      compact.dataset.endMinute=String(endMinute);
      compact.className='free-time-compact';
      compact.textContent=formatFreeDuration(gap.duration)+' свободно';
      compact.setAttribute('aria-label',formatFreeDuration(gap.duration)+' свободно. Показать действия');
      compact.onclick=()=>{setExpandedFreeGapKey(gap.id);renderDay()};
      return compact;
    }
    const root=document.createElement('div');
    root.dataset.startMinute=String(startMinute);
    root.dataset.endMinute=String(endMinute);
    root.className='free-time-gap';
    const title=document.createElement('button');
    title.type='button';
    title.className='free-time-gap-title';
    title.textContent=formatFreeDuration(gap.duration)+' свободно';
    title.setAttribute('aria-label','Свернуть меню свободного времени');
    title.onclick=()=>{setExpandedFreeGapKey(null);renderDay()};
    const actions=document.createElement('div');
    actions.className='free-time-actions';
    const icons={
      add:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
      self:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/></svg>',
      planning:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/></svg>',
      shelf:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v14L12 16l-7.5 4V6A1.5 1.5 0 0 1 6 4.5Z"/></svg>',
    };
    const buttons=[['Добавить','add'],['Для себя','self'],['Планы','planning'],['С полки','shelf']];
    buttons.forEach(([label,action])=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='free-time-action free-time-action-'+action;
      button.setAttribute('aria-label',label);
      const icon=document.createElement('span');
      icon.className='free-time-icon';
      icon.innerHTML=icons[action];
      const caption=document.createElement('span');
      caption.className='free-time-caption';
      caption.textContent=label;
      button.append(icon,caption);
      button.onclick=()=>openFreeGapAction(action,gap);
      actions.append(button);
    });
    root.append(title,actions);
    return root;
  };
}
