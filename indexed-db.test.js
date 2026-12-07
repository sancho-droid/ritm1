import assert from 'node:assert/strict';
import { readLocalState } from './js/storage/indexed-db.js';

const originalIndexedDB=globalThis.indexedDB;

function installFakeIndexedDB(value){
  let closed=0;
  globalThis.indexedDB={
    open(name,version){
      assert.equal(name,'ritm-local');
      assert.equal(version,1);
      const request={};
      queueMicrotask(()=>{
        request.result={
          objectStoreNames:{contains:name=>name==='app'},
          transaction(store,mode){
            assert.equal(store,'app');
            assert.equal(mode,'readonly');
            return {
              error:null,
              objectStore(){
                return {get(key){
                  assert.equal(key,'state');
                  const readRequest={};
                  queueMicrotask(()=>{
                    readRequest.result=value;
                    readRequest.onsuccess?.();
                  });
                  return readRequest;
                }};
              },
            };
          },
          close(){closed++},
        };
        request.onsuccess?.();
      });
      return request;
    },
  };
  return ()=>closed;
}

try{
  for(const value of [false,0,'']){
    const getClosed=installFakeIndexedDB(value);
    assert.equal(await readLocalState(),value, 'non-null malformed values must reach validation rather than look like an empty database');
    assert.equal(getClosed(),1,'database connection closes after read');
  }
  const getClosed=installFakeIndexedDB(null);
  assert.equal(await readLocalState(),null,'a genuinely empty state remains null');
  assert.equal(getClosed(),1);
  const getUndefinedClosed=installFakeIndexedDB(undefined);
  assert.equal(await readLocalState(),null,'an absent IndexedDB key remains null');
  assert.equal(getUndefinedClosed(),1);
}finally{
  if(originalIndexedDB===undefined)delete globalThis.indexedDB;
  else globalThis.indexedDB=originalIndexedDB;
}
console.log('IndexedDB adapter: malformed falsy values are preserved for validation');
