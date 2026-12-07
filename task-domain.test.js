import assert from 'node:assert/strict';
import { createDateUtils } from './js/calendar/date-utils.js';
import { createTaskDomain, createTaskOccurrenceEditor } from './js/tasks/task-domain.js';
const today=new Date(2026,11,2),{dateObj,addDays}=createDateUtils(()=>today);
const db={
  tasks:[
    {id:'once',name:'Обычная',date:'2026-12-02',time:'09:00'},
    {id:'daily',name:'Ежедневная',date:'2026-12-01',repeat:{type:'daily'}},
    {id:'weekly',name:'По дням',date:'2026-11-30',repeat:{type:'weekly',weekdays:[1,3]}},
    {id:'moved',name:'Переносимая',date:'2026-12-01',repeat:{type:'daily'}},
    {id:'monthly',name:'Месячная',date:'2026-01-31',repeat:{type:'monthly'}},
    {id:'yearly',name:'Годовая',date:'2024-02-29',repeat:{type:'yearly'}},
    {id:'interval',name:'Интервал',date:'2026-12-01',repeat:{type:'interval',every:3}},
    {id:'bounded',name:'До даты',date:'2026-12-01',repeat:{type:'daily',end:'2026-12-02'}}
  ],
  occurrences:{
    'once@2026-12-02':{done:true,name:'Изменённая'},
    'daily@2026-12-02':{skipped:true},
    'moved@2026-12-01':{movedTo:'2026-12-02',movedFrom:true,time:'11:30'}
  }
};
const domain=createTaskDomain({getDb:()=>db,key:d=>typeof d==='string'?d:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,dateObj});
assert.equal(domain.occursOn(db.tasks[1],'2026-12-02'),true);
assert.equal(domain.occursOn(db.tasks[2],'2026-12-02'),true);
assert.equal(domain.occursOn(db.tasks[2],'2026-12-03'),false);
assert.equal(domain.occursOn(db.tasks[4],'2026-02-28'),true,'monthly recurrence clamps to the last day of shorter months');
assert.equal(domain.occursOn(db.tasks[4],'2026-03-30'),false);
assert.equal(domain.occursOn(db.tasks[5],'2025-02-28'),true,'yearly leap-day recurrence clamps to February end');
assert.equal(domain.occursOn(db.tasks[5],'2025-02-27'),false);
assert.equal(domain.occursOn(db.tasks[6],'2026-12-04'),true,'day interval recurrence uses the configured interval');
assert.equal(domain.occursOn(db.tasks[6],'2026-12-03'),false);
assert.equal(domain.occursOn(db.tasks[7],'2026-12-03'),false,'repeat end date is exclusive after its configured date');
assert.equal(domain.occursOn({id:'missing-date',repeat:{type:'daily'}},'2026-12-02'),false,'daily recurrence without a valid start date is ignored safely');
assert.equal(domain.occursOn({id:'string-repeat',date:'2026-12-02',repeat:'daily'},'2026-12-02'),true,'malformed primitive recurrence data preserves the original task date');
assert.equal(domain.occursOn({id:'string-repeat-later',date:'2026-12-02',repeat:'daily'},'2026-12-03'),false,'malformed primitive recurrence data does not create future executions');
assert.equal(domain.occursOn({id:'unknown-repeat',date:'2026-12-02',repeat:{type:'fortnightly'}},'2026-12-03'),false,'unknown recurrence types fall back to a single task');
assert.equal(domain.occursOn({id:'array-repeat',date:'2026-12-02',repeat:['daily']},'2026-12-03'),false,'array-shaped recurrence metadata is not treated as a valid rule');
assert.equal(domain.occursOn({id:'bad-date',date:'2026-02-30',repeat:{type:'daily'}},'2026-12-02'),false,'invalid calendar dates are not treated as recurring tasks');
assert.equal(domain.occursOn({id:'bad-weekdays',date:'2026-12-01',repeat:{type:'weekly',weekdays:{monday:true}}},'2026-12-02'),false,'malformed weekly weekday data falls back to the original date without throwing');
assert.equal(domain.occursOn({id:'bad-weekdays-base',date:'2026-12-02',repeat:{type:'weekly',weekdays:{monday:true}}},'2026-12-02'),true,'malformed weekly data does not hide the original task date');
assert.equal(domain.occursOn({id:'empty-weekdays',date:'2026-12-02',repeat:{type:'weekly',weekdays:[]}},'2026-12-02'),true,'empty weekly weekdays preserve the original task date');
assert.equal(domain.occursOn({id:'empty-weekdays-later',date:'2026-12-02',repeat:{type:'weekly',weekdays:[]}},'2026-12-09'),false,'empty weekly weekdays do not create phantom future occurrences');
assert.equal(domain.occursOn({id:'invalid-weekdays',date:'2026-12-02',repeat:{type:'weekly',weekdays:[8,-1,'monday']}},'2026-12-02'),true,'invalid weekday values preserve the original task date');
assert.equal(domain.occursOn({id:'bad-interval',date:'2026-12-01',repeat:{type:'interval',every:-4}},'2026-12-03'),true,'invalid interval values safely use the established two-day default');
assert.equal(domain.occursOn({id:'bad-end',date:'2026-12-01',repeat:{type:'daily',end:'not-a-date'}},'2026-12-03'),false,'a malformed repeat end cannot silently create an unbounded recurrence');
assert.equal(domain.occursOn({id:'bad-end-base',date:'2026-12-01',repeat:{type:'daily',end:'not-a-date'}},'2026-12-01'),true,'a malformed repeat end keeps the original task visible');
const items=domain.tasksForDate('2026-12-02');
assert.equal(items.some(item=>item.seriesId==='daily'),false,'skipped occurrence is hidden');
const once=items.find(item=>item.seriesId==='once');
assert.equal(once.name,'Изменённая');
assert.equal(once.done,true);
const moved=items.find(item=>item.seriesId==='moved'&&item.occurrenceDate==='2026-12-01');
assert.equal(moved.displayDate,'2026-12-02');
assert.equal(moved.occurrenceDate,'2026-12-01');
assert.equal(moved.time,'11:30');
assert.equal(domain.tasksForDate('2026-12-01').some(item=>item.seriesId==='moved'),false,'moved occurrence is not duplicated on source date');
console.log('task domain: occurrence and transfer assertions passed');

const emptyOverrideDb={
  tasks:[
    {id:'clear-source',name:'Исходное название',date:'2026-12-01',repeat:{type:'daily'},note:'Исходная заметка',icon:'star',category:'Работа'},
    {id:'clear-moved',name:'Перенесённое',date:'2026-12-01',repeat:{type:'daily'},note:'Заметка серии',icon:'star'},
  ],
  occurrences:{
    'clear-source@2026-12-02':{name:'',note:'',icon:'',category:''},
    'clear-moved@2026-12-01':{movedTo:'2026-12-02',movedFrom:true,note:'',icon:''},
  },
};
const emptyOverrideDomain=createTaskDomain({getDb:()=>emptyOverrideDb,key:d=>typeof d==='string'?d:'2026-12-02',dateObj});
const cleared=emptyOverrideDomain.tasksForDate('2026-12-02').find(item=>item.seriesId==='clear-source');
assert.equal(cleared.name,'','an explicitly cleared occurrence name must not fall back to the series name');
assert.equal(cleared.note,'','an explicitly cleared occurrence note must not fall back to the series note');
assert.equal(cleared.icon,'','an explicitly cleared occurrence icon must not fall back to the series icon');
assert.equal(cleared.category,'','an explicit category override is retained even when empty');
const clearedMoved=emptyOverrideDomain.tasksForDate('2026-12-02').find(item=>item.seriesId==='clear-moved'&&item.occurrenceDate==='2026-12-01');
assert.equal(clearedMoved.note,'','moved occurrence projection respects an explicitly cleared note');
assert.equal(clearedMoved.icon,'','moved occurrence projection respects an explicitly cleared icon');
console.log('task domain: explicit empty occurrence field overrides passed');

// A large set of moved occurrences is projected without repeatedly scanning the
// full task list or the already-projected result list for each occurrence.
const bulkDb={tasks:[],occurrences:{}};
for(let i=0;i<300;i++){
  const id='bulk-'+i;
  bulkDb.tasks.push({id,name:'Задача '+i,date:'2026-12-01'});
  bulkDb.occurrences[id+'@2026-12-01']={movedTo:'2026-12-02',time:'10:00'};
}
const bulkDomain=createTaskDomain({getDb:()=>bulkDb,key:d=>typeof d==='string'?d:'2026-12-02',dateObj});
const bulkItems=bulkDomain.tasksForDate('2026-12-02');
assert.equal(bulkItems.length,300,'all moved occurrences are projected exactly once');
assert.equal(new Set(bulkItems.map(item=>item.seriesId+'@'+item.occurrenceDate)).size,300,'moved occurrence identity remains unique');
assert.equal(bulkItems[299].seriesId,'bulk-299','the original occurrence iteration order is preserved');
console.log('task domain: bulk moved-occurrence projection passed');


const occurrenceDb={
  tasks:[],
  occurrences:{
    'series@2026-12-01':{done:true,customField:'keep'},
    'series@2026-12-02':{skipped:true,customField:'skip'},
  },
};
const occurrenceEditor=createTaskOccurrenceEditor({
  getDb:()=>occurrenceDb,key:value=>typeof value==='string'?value:`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`,
  dateObj,addDays,occursOn:domain.occursOn,
  occurrenceKey:(id,date)=>id+'@'+date,
});
const series={id:'series',date:'2026-12-01',repeat:{type:'daily'},name:'Исходная',time:'08:00',duration:30};
occurrenceEditor.preservePastOccurrences(series,'2026-12-03');
assert.deepEqual(occurrenceDb.occurrences['series@2026-12-01'],{
  name:'Исходная',time:'08:00',endTime:'',duration:30,scheduleMode:'fixed',
  category:'Личное',icon:'',note:'',done:true,customField:'keep',preserved:true,
},'past snapshot preserves completion and unknown occurrence metadata');
assert.equal(occurrenceDb.occurrences['series@2026-12-02'].skipped,true,'skipped occurrences remain untouched');
assert.equal(occurrenceDb.occurrences['series@2026-12-03'].preserved,true);
occurrenceEditor.applyOccurrenceEdit(series,'2026-12-01',{name:'Изменено',time:'10:00',category:'Работа'});
assert.equal(occurrenceDb.occurrences['series@2026-12-01'].name,'Изменено');
assert.equal(occurrenceDb.occurrences['series@2026-12-01'].time,'10:00');
assert.equal(occurrenceDb.occurrences['series@2026-12-01'].customField,'keep','editing preserves unknown occurrence metadata');
assert.equal(occurrenceDb.occurrences['series@2026-12-01'].preserved,true,'editing keeps the preserved-history flag');
