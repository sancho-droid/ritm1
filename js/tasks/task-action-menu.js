/** Task action menu. Task operations are injected so the menu owns only its DOM lifecycle. */
export function createTaskActionMenu({document,setTimeout,openTask,openMove,askDelete}){
  return function openTaskActionMenu(task,container){
    container.querySelector('.task-action-menu')?.remove();
    const menu=document.createElement('div');
    menu.className='task-action-menu';
    const close=()=>{
      menu.remove();
      document.removeEventListener('pointerdown',onOutsidePointerDown);
    };
    const actions=[
      ['Редактировать',()=>openTask(task.seriesId||task.id,task.occurrenceDate||null)],
      ['Перенести',()=>openMove(task)],
      ['Удалить',()=>askDelete(task)],
    ];
    actions.forEach(([label,action])=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.onclick=()=>{close();action()};
      menu.append(button);
    });
    container.append(menu);
    function onOutsidePointerDown(event){
      if(!menu.contains(event.target)&&!container.contains(event.target))close();
    }
    setTimeout(()=>document.addEventListener('pointerdown',onOutsidePointerDown),0);
    return menu;
  };
}
