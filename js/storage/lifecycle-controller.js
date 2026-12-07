/** Owns local-state boot, legacy migration and guarded persistence lifecycle. */
export function createStorageLifecycleController({
  readLocalState,writeLocalState,validState,normalizeState,seed,
  getDb,setDb,storageReadiness,writeStateSnapshot,render,afterRender=()=>{},
  localStorage,alertUser,logger=console,
}){
  async function bootStorage(){
    let stored;
    try{stored=await readLocalState()}
    catch(error){
      logger.error('Не удалось прочитать локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});
      alertUser('Не удалось прочитать локальную базу. Данные не удалены. Не очищайте данные сайта. Закройте другие вкладки Ритма и повторите попытку.');
      render();
      return;
    }
    try{
      if(validState(stored)){
        setDb(normalizeState(stored));
        // Normalize in memory only. Do not rewrite the user's database on every launch.
        render();
        storageReadiness.release();
        return;
      }
      if(stored!==null&&stored!==undefined)throw new Error('В IndexedDB найдена сохранённая запись, но её структура не прошла проверку. Запись оставлена без изменений для защиты данных.');
      let legacy=null;
      try{legacy=JSON.parse(localStorage.getItem('ritm_v2_demo')||'null')}catch{}
      if(validState(legacy))setDb(normalizeState(legacy));
      else{
        let oldTasks=[];
        try{oldTasks=JSON.parse(localStorage.getItem('ritm_tasks_v1')||'[]')}catch{}
        setDb(normalizeState({...seed,tasks:Array.isArray(oldTasks)?oldTasks.map(task=>({...task,shared:false})):[],occurrences:{}}));
      }
      await writeLocalState(getDb());
      render();
      storageReadiness.release();
    }catch(error){
      const detail=[error?.name,error?.message,error?.code!==undefined?'code='+error.code:null].filter(Boolean).join(' | ');
      logger.error('Не удалось подготовить локальную базу Ритма:',{name:error?.name,message:error?.message,code:error?.code,error});
      alertUser('Не удалось подготовить локальную базу. Существующие данные не изменены. Причина: '+(detail||'неизвестная ошибка')+'. Не очищайте данные сайта.');
      render();
    }
  }

  function persist(){
    if(!storageReadiness.isReady()){
      logger.error('Изменения заблокированы: локальное хранилище ещё не готово.');
      return;
    }
    render();
    afterRender();
    const reportWriteError=error=>{
      logger.error('Не удалось сохранить снимок состояния Ритма:',error);
      alertUser('Не удалось сохранить изменения в локальную базу. Проверьте свободное место и обновите страницу.');
    };
    try{
      Promise.resolve(writeStateSnapshot(getDb())).catch(reportWriteError);
    }catch(error){
      // A snapshot may fail before a Promise exists (for example JSON serialization).
      reportWriteError(error);
    }
  }

  return {bootStorage,persist};
}
