import { isValidDateKey } from '../calendar/date-utils.js?v=20261202-2';
export function safeDateSortKey(value){if(typeof value!=='string'||!isValidDateKey(value.slice(0,10)))return '';const date=new Date(value.length===10?value+'T12:00:00':value);return Number.isFinite(date.getTime())?value:''}
export function formatSafeDate(value,options={day:'numeric',month:'short'}){if(typeof value!=='string'||!isValidDateKey(value.slice(0,10)))return 'Дата не указана';const date=new Date(value.length===10?value+'T12:00:00':value);if(!Number.isFinite(date.getTime()))return 'Дата не указана';return new Intl.DateTimeFormat('ru-RU',options).format(date)}
export function safeHabitDates(value){if(value===undefined||value===null)return [];return Array.isArray(value)&&value.every(date=>typeof date==='string'&&isValidDateKey(date))?value:null}
export function safeShelfItems(value){return Array.isArray(value)?value.filter(item=>item&&typeof item==='object'&&!Array.isArray(item)):[]}
export function safeMoneyAmount(value){if(typeof value!=='number'&&typeof value!=='string')return null;if(typeof value==='string'&&!value.trim())return null;const amount=Number(value);return Number.isFinite(amount)&&amount>0?amount:null}
export function safeGoalAmount(value){if(typeof value!=='number'&&typeof value!=='string')return null;if(typeof value==='string'&&!value.trim())return null;const amount=Number(value);return Number.isFinite(amount)&&amount>0?amount:null}
export function formatMoneyAmount(entry){const amount=safeMoneyAmount(entry?.amount);if(amount===null)return 'Сумма недоступна';if(entry?.kind==='in')return '+'+amount.toLocaleString('ru-RU')+' ₽';if(entry?.kind==='out')return '−'+amount.toLocaleString('ru-RU')+' ₽';return 'Тип операции недоступен'}

// Независимые рендереры вспомогательных экранов. Состояние приложения передаётся через getDb.
export function createSecondaryScreenRenderers({ getDb, persist, key, dateObj }) {
  const $ = selector => document.querySelector(selector);
  let db;
  const refreshDb = () => { db = getDb(); };

  function renderShelf(){const root=$('#shelfItems');root.replaceChildren();const card=document.createElement('article');card.className='listcard shelf-listcard';const head=document.createElement('div');head.className='familytop';const title=document.createElement('div');const name=document.createElement('h3');name.textContent='Полка';const subtitle=document.createElement('div');subtitle.className='muted';subtitle.textContent='Несрочные дела без даты и времени';title.append(name,subtitle);head.append(title);card.append(head);const items=db.shelf||[];items.forEach(item=>{if(!item||typeof item!=='object'||Array.isArray(item))return;const row=document.createElement('div');row.className='listitem';const label=document.createElement('span');label.className='shelf-item-name';label.textContent=typeof item.name==='string'?item.name:'Пункт без названия';const remove=document.createElement('button');remove.type='button';remove.className='smallbtn';remove.textContent='Убрать';remove.setAttribute('aria-label','Убрать '+(typeof item.name==='string'?item.name:'пункт')+' с Полки');remove.onclick=()=>{db.shelf=db.shelf.filter(x=>x!==item);persist()};row.append(label,remove);card.append(row)});const foot=document.createElement('form');foot.className='listfoot';const input=document.createElement('input');input.placeholder='Добавить пункт';input.maxLength=100;input.required=true;const add=document.createElement('button');add.type='submit';add.className='smallbtn';add.textContent='Добавить';foot.append(input,add);foot.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(!value)return;db.shelf=db.shelf||[];db.shelf.push({id:crypto.randomUUID(),name:value,category:'Личное',createdAt:new Date().toISOString()});persist()};card.append(foot);root.append(card)}

  function renderLists(){
    renderShelf();
    const root=$('#lists');
    root.replaceChildren();
    const lists=Array.isArray(db.lists)?db.lists:[];
    const visibleLists=lists.filter(list=>list&&typeof list==='object'&&!Array.isArray(list));
    if(!visibleLists.length){
      root.innerHTML='<div class="empty">Обычных списков пока нет</div>';
      return;
    }
    visibleLists.forEach(l=>{
      const el=document.createElement('article');
      el.className='listcard';
      const h=document.createElement('div');
      h.className='familytop';
      const title=document.createElement('div');
      const name=document.createElement('h3');
      name.textContent=typeof l.name==='string'&&l.name?l.name:'Список без названия';
      const sub=document.createElement('div');
      sub.className='muted';
      sub.textContent=typeof l.type==='string'?l.type:'';
      title.append(name,sub);
      const del=document.createElement('button');
      del.className='smallbtn';
      del.textContent='Удалить';
      del.onclick=()=>{
        if(confirm('Удалить список?')){
          db.lists=db.lists.filter(x=>x!==l);
          persist();
        }
      };
      h.append(title,del);
      el.append(h);
      const items=Array.isArray(l.items)?l.items:[];
      items.forEach(it=>{
        if(!it||typeof it!=='object'||Array.isArray(it))return;
        const row=document.createElement('div');
        row.className='listitem'+(it.done?' done':'');
        const cb=document.createElement('input');
        cb.type='checkbox';
        cb.checked=!!it.done;
        cb.onchange=()=>{it.done=cb.checked;persist()};
        const span=document.createElement('span');
        span.textContent=typeof it.name==='string'?it.name:'Пункт без названия';
        const remove=document.createElement('button');
        remove.type='button';
        remove.className='smallbtn';
        remove.textContent='Убрать';
        remove.setAttribute('aria-label','Убрать пункт '+(typeof it.name==='string'?it.name:'без названия'));
        remove.onclick=()=>{l.items=l.items.filter(x=>x!==it);persist()};
        row.append(cb,span,remove);
        el.append(row);
      });
      const foot=document.createElement('form');
      foot.className='listfoot';
      const input=document.createElement('input');
      input.placeholder='Добавить пункт';
      input.maxLength=100;
      input.required=true;
      const add=document.createElement('button');
      add.className='smallbtn';
      add.textContent='Добавить';
      foot.append(input,add);
      foot.onsubmit=e=>{
        e.preventDefault();
        const value=input.value.trim();
        if(!value)return;
        if(!Array.isArray(l.items))l.items=[];
        l.items.push({id:crypto.randomUUID(),name:value,done:false});
        persist();
      };
      el.append(foot);
      root.append(el);
    });
  }

function moneyTotal(){return (db.childMoney||[]).reduce((s,x)=>{const amount=safeMoneyAmount(x?.amount);if(amount===null)return s;return s+(x?.kind==='in'?amount:x?.kind==='out'?-amount:0)},0)}

  function renderDiary(){const root=$('#diaryEntries');if(!root)return;root.replaceChildren();const entries=[...(db.diary||[])].sort((a,b)=>safeDateSortKey(b?.date).localeCompare(safeDateSortKey(a?.date)));if(!entries.length){root.innerHTML='<div class="empty">Дневник пока пуст. Первая запись может быть совсем короткой.</div>';return}entries.forEach(x=>{if(!x||typeof x!=='object'||Array.isArray(x))return;const card=document.createElement('article');card.className='diary-entry';const head=document.createElement('div');head.className='familytop';const title=document.createElement('strong');title.textContent=formatSafeDate(x?.date,{day:'numeric',month:'long',year:'numeric'});const del=document.createElement('button');del.className='smallbtn';del.textContent='Удалить';del.onclick=()=>{if(confirm('Удалить запись из дневника?')){db.diary=db.diary.filter(y=>y!==x);persist()}};head.append(title,del);card.append(head);if(typeof x.text==='string'&&x.text){const p=document.createElement('p');p.className='diary-text';p.textContent=x.text;card.append(p)}if(Array.isArray(x.photos)){const photos=x.photos.filter(src=>typeof src==='string'&&src);if(photos.length){const gallery=document.createElement('div');gallery.className='diary-gallery';photos.forEach(src=>{const img=document.createElement('img');img.src=src;img.alt='Фото из дневника';gallery.append(img)});card.append(gallery)}}if(typeof x.audio==='string'&&x.audio){const audio=document.createElement('audio');audio.controls=true;audio.src=x.audio;card.append(audio)}root.append(card)})}

  function renderHabits(){const root=$('#habitItems');if(!root)return;root.replaceChildren();if(!db.habits.length){root.innerHTML='<div class="empty">Добавь привычку, которую хочешь поддерживать регулярно.</div>';return}const todayKey=key(new Date());db.habits.forEach(h=>{if(!h||typeof h!=='object'||Array.isArray(h))return;const row=document.createElement('article');row.className='habit-row';const check=document.createElement('input');check.type='checkbox';const doneDates=safeHabitDates(h.doneDates);check.checked=Array.isArray(doneDates)&&doneDates.includes(todayKey);check.disabled=doneDates===null;check.onchange=()=>{const current=safeHabitDates(h.doneDates);if(current===null)return;h.doneDates=check.checked?[...new Set([...current,todayKey])]:current.filter(d=>d!==todayKey);persist()};const title=document.createElement('strong');title.textContent=typeof h.name==='string'&&h.name?h.name:'Привычка без названия';const count=document.createElement('span');count.className='muted';count.textContent=doneDates===null?'История недоступна':doneDates.length+' выполнений';const del=document.createElement('button');del.className='smallbtn';del.textContent='×';del.setAttribute('aria-label','Удалить привычку');del.onclick=()=>{db.habits=db.habits.filter(x=>x!==h);persist()};row.append(check,title,count,del);root.append(row)})}

  function renderChild(){const tasks=$('#childTasks');if(!tasks)return;const bal=moneyTotal();$('#childBalance').textContent=bal.toLocaleString('ru-RU')+' ₽';const goal=db.childGoal;$('#childGoalTitle').textContent=goal?.name||'Пока не задана';const target=safeGoalAmount(goal?.amount)??0;$('#childGoalProgress').textContent=bal.toLocaleString('ru-RU')+' ₽ из '+target.toLocaleString('ru-RU')+' ₽';$('#childGoalBar').style.width=(target?Math.min(100,Math.max(0,bal/target*100)):0)+'%';tasks.replaceChildren();const items=[...(db.childTasks||[])].sort((a,b)=>safeDateSortKey(a?.date).localeCompare(safeDateSortKey(b?.date)));$('#childTaskCount').textContent=items.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)&&!x.done).length+' осталось';if(!items.length)tasks.innerHTML='<div class="empty">Пока нет дел. Здесь появятся задачи ребёнка и поручения родителей.</div>';items.forEach(x=>{if(!x||typeof x!=='object'||Array.isArray(x))return;const row=document.createElement('label');row.className='child-task'+(x.done?' done':'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!x.done;cb.onchange=()=>{x.done=cb.checked;persist()};const content=document.createElement('span');content.textContent=(typeof x.name==='string'&&x.name?x.name:'Дело без названия')+' · '+formatSafeDate(x?.date)+' · '+(typeof x.by==='string'&&x.by?x.by:'Автор не указан');const del=document.createElement('button');del.type='button';del.className='smallbtn';del.textContent='×';del.onclick=()=>{db.childTasks=db.childTasks.filter(y=>y!==x);persist()};row.append(cb,content,del);tasks.append(row)});const log=$('#childMoneyLog');log.replaceChildren();if(!db.childMoney.length)log.innerHTML='<div class="muted">Операций пока нет</div>';[...(db.childMoney||[])].reverse().forEach(x=>{if(!x||typeof x!=='object'||Array.isArray(x))return;const row=document.createElement('div');row.className='money-row';const left=document.createElement('span');left.textContent=(typeof x?.note==='string'?x.note:'Операция')+' · '+formatSafeDate(x?.at);const amount=document.createElement('strong');amount.textContent=formatMoneyAmount(x);row.append(left,amount);log.append(row)})}

  return {
    renderShelf: () => { refreshDb(); return renderShelf(); },
    renderLists: () => { refreshDb(); return renderLists(); },
    moneyTotal: () => { refreshDb(); return moneyTotal(); },
    renderDiary: () => { refreshDb(); return renderDiary(); },
    renderHabits: () => { refreshDb(); return renderHabits(); },
    renderChild: () => { refreshDb(); return renderChild(); }
  };
}
