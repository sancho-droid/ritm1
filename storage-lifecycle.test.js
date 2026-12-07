import assert from 'node:assert/strict';
import { createStorageLifecycleController } from './js/storage/lifecycle-controller.js';

const seed={tasks:[],family:[],lists:[]};
function harness({stored=null,readError=null,legacy=null,oldTasks=null,valid=value=>!!value&&Array.isArray(value.tasks),ready=false,writeStateSnapshot=null}={}){
  let db={tasks:[],family:[],lists:[]},isReady=ready;
  const calls={reads:0,writes:[],renders:0,afterRender:0,releases:0,alerts:[],errors:[]};
  const local={getItem:key=>key==='ritm_v2_demo'?legacy:key==='ritm_tasks_v1'?oldTasks:null};
  const readiness={isReady:()=>isReady,release:()=>{isReady=true;calls.releases++}};
  const writer=value=>{calls.writes.push(structuredClone(value));return Promise.resolve()};
  const controller=createStorageLifecycleController({
    readLocalState:async()=>{calls.reads++;if(readError)throw readError;return stored},
    writeLocalState:async value=>{calls.writes.push(structuredClone(value))},
    validState:valid,normalizeState:value=>({...value,normalized:true}),seed,
    getDb:()=>db,setDb:value=>{db=value},storageReadiness:readiness,
    writeStateSnapshot:writeStateSnapshot||writer,render:()=>{calls.renders++},afterRender:()=>{calls.afterRender++},
    localStorage:local,alertUser:message=>calls.alerts.push(message),
    logger:{error:(...args)=>calls.errors.push(args)},
  });
  return {controller,calls,get db(){return db},get ready(){return isReady}};
}
const existing={tasks:[{id:'saved'}],family:[],lists:[],custom:'keep'};
const loaded=harness({stored:existing});
await loaded.controller.bootStorage();
assert.equal(loaded.db.normalized,true);
assert.equal(loaded.db.custom,'keep');
assert.equal(loaded.calls.writes.length,0,'a valid database is normalized in memory without a rewrite');
assert.equal(loaded.calls.releases,1);
assert.equal(loaded.ready,true);

const failedRead=harness({readError:new Error('IDB blocked')});
await failedRead.controller.bootStorage();
assert.equal(failedRead.ready,false,'failed reads keep the application gated');
assert.equal(failedRead.calls.writes.length,0);
assert.equal(failedRead.calls.renders,1);
assert.equal(failedRead.calls.alerts.length,1);

const corrupt=harness({stored:false});
await corrupt.controller.bootStorage();
assert.equal(corrupt.ready,false,'malformed persisted values never release the gate');
assert.equal(corrupt.calls.writes.length,0,'corrupt persisted data is never overwritten');
assert.equal(corrupt.calls.alerts.length,1);

const legacyState={tasks:[{id:'legacy'}],family:[],lists:[],legacyFlag:true};
const migrated=harness({legacy:JSON.stringify(legacyState)});
await migrated.controller.bootStorage();
assert.equal(migrated.db.legacyFlag,true);
assert.equal(migrated.calls.writes.length,1);
assert.equal(migrated.calls.releases,1);

const oldTaskMigration=harness({oldTasks:JSON.stringify([{id:'old',shared:true}])});
await oldTaskMigration.controller.bootStorage();
assert.equal(oldTaskMigration.db.tasks[0].shared,false,'legacy personal tasks remain unshared after migration');
assert.equal(oldTaskMigration.calls.writes.length,1);

const blockedPersist=harness({ready:false});
blockedPersist.controller.persist();
assert.equal(blockedPersist.calls.renders,0);
assert.equal(blockedPersist.calls.writes.length,0);

const saved=harness({ready:true});
saved.controller.persist();
assert.equal(saved.calls.renders,1);
assert.equal(saved.calls.afterRender,1);
assert.equal(saved.calls.writes.length,1);

const syncSerializationFailure=harness({ready:true,writeStateSnapshot:()=>{throw new TypeError('serialization failed')}});
syncSerializationFailure.controller.persist();
assert.equal(syncSerializationFailure.calls.renders,1,'render remains responsive when serialization fails');
assert.equal(syncSerializationFailure.calls.alerts.length,1,'synchronous serialization failures are reported to the user');
assert.match(syncSerializationFailure.calls.alerts[0],/Не удалось сохранить изменения/);
assert.equal(syncSerializationFailure.calls.errors.length,1);
console.log('storage lifecycle: safe boot, no-rewrite normalization, fail-closed behavior, legacy migration, guarded persistence and synchronous write errors passed');
