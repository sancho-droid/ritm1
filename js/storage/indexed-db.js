// IndexedDB adapter. Database name, version, store, key and persisted value shape are unchanged.
export const DB_NAME='ritm-local',DB_VERSION=1,STORE='app';
export function openLocalDB(){return new Promise((resolve,reject)=>{
  let settled=false;
  const fail=error=>{if(settled)return;settled=true;reject(error)};
  const req=indexedDB.open(DB_NAME,DB_VERSION);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
  req.onblocked=()=>fail(new Error('Открытие базы заблокировано другой вкладкой. Закройте другие вкладки Ритма и повторите попытку.'));
  req.onerror=()=>fail(req.error||new Error('Неизвестная ошибка IndexedDB при открытии базы.'));
  req.onsuccess=()=>{
    const idb=req.result;
    if(settled){idb.close();return}
    if(!idb.objectStoreNames.contains(STORE)){idb.close();fail(new Error('В локальной базе отсутствует хранилище app. Данные не удалены.'));return}
    idb.onversionchange=()=>idb.close();
    settled=true;
    resolve(idb);
  };
})}
export async function readLocalState(){const idb=await openLocalDB();return new Promise((resolve,reject)=>{let settled=false;const finish=(fn,value)=>{if(settled)return;settled=true;idb.close();fn(value)};let tx;try{tx=idb.transaction(STORE,'readonly');const req=tx.objectStore(STORE).get('state');req.onsuccess=()=>finish(resolve,req.result===undefined?null:req.result);req.onerror=()=>finish(reject,req.error||tx.error||new Error('Ошибка чтения локальной базы.'));tx.onabort=()=>finish(reject,tx.error||new Error('Транзакция чтения локальной базы прервана.'));tx.onerror=()=>finish(reject,tx.error||new Error('Ошибка транзакции чтения локальной базы.'))}catch(error){finish(reject,error)}})}
export async function writeLocalState(value){const idb=await openLocalDB();return new Promise((resolve,reject)=>{let settled=false;const finish=(fn,result)=>{if(settled)return;settled=true;idb.close();fn(result)};try{const tx=idb.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,'state');tx.oncomplete=()=>finish(resolve);tx.onerror=()=>finish(reject,tx.error||new Error('Ошибка записи локальной базы.'));tx.onabort=()=>finish(reject,tx.error||new Error('Запись локальной базы прервана.'))}catch(error){finish(reject,error)}})}
