/** Top-level screen selection and rendering. Application state and screen renderers are injected. */
export function createScreenRouter(deps){
  const {
    $,document,getDb,getTab,setTabState,getSelected,key,tasksForDate,
    saveCalendarView,renderers,
  }=deps;

  function render(){
    const selected=getSelected(),tab=getTab(),db=getDb();
    saveCalendarView(key(selected));
    const familyCount=$('#familyCount');
    if(familyCount)familyCount.textContent=db.family.length?' · '+db.family.length:'';
    if(tab!=='day'){
      const personal=tasksForDate(selected);
      const family=db.family.filter(task=>task.state==='active'&&!task.hidden&&!task.sourceTaskId&&task.date===key(selected));
      const total=personal.length+family.length;
      const done=personal.filter(task=>task.done).length+family.filter(task=>task.personalDone).length;
      $('#focusPct').textContent=(total?Math.round(done/total*100):0)+'%';
    }
    switch(tab){
      case 'family':renderers.family();break;
      case 'lists':renderers.lists();break;
      case 'diary':renderers.diary();break;
      case 'habits':renderers.habits();break;
      case 'child':renderers.child();break;
      case 'day':
      default:renderers.day();break;
    }
  }

  function setTab(nextTab){
    setTabState(nextTab);
    const views=['day','family','lists','diary','habits','child'];
    views.forEach(view=>{
      const element=$('#'+view+'View');
      if(element)element.classList.toggle('hidden',view!==nextTab);
    });
    document.querySelectorAll('.tab').forEach(button=>button.classList.toggle('active',button.dataset.tab===nextTab));
    document.querySelectorAll('#mobileDock button').forEach(button=>button.classList.toggle('active',button.dataset.tab===nextTab));
    $('#addBtn').classList.add('hidden');
    $('#quickFab').style.display='grid';
    render();
  }

  return {render,setTab};
}
