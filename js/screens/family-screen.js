import { isValidDateKey } from '../calendar/date-utils.js?v=20261202-2';
// Рендер семейного календаря. Изменения состояния остаются в общем объекте приложения.
export function getSortedFamilyEvents(family = []) {
  const sortKey = event => {
    const date = isValidDateKey(event?.date) ? event.date : '';
    const time = typeof event?.time === 'string' ? event.time : '';
    return date + time;
  };
  return [...family].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export function formatFamilyDate(value, labelDate) {
  if (!isValidDateKey(value)) return 'Дата не указана';
  const date = new Date(value + 'T12:00:00');
  if (!Number.isFinite(date.getTime())) return 'Дата не указана';
  return labelDate(date);
}

export function createFamilyScreenRenderer({ getDb, persist, labelDate }) {
  return {
    render() {
      const db = getDb();
      const root = document.querySelector('#familyItems');
      root.replaceChildren();
      const items = getSortedFamilyEvents(db.family || []).filter(event => event && typeof event === 'object' && !Array.isArray(event));
      document.querySelector('#familyCount').textContent = items.length ? ' · ' + items.length : '';
      if (!items.length) {
        root.innerHTML = '<div class="empty">Пока нет семейных событий. Добавьте первое.</div>';
        return;
      }
      items.forEach(x => {
        const el = document.createElement('article');
        el.className = 'familyitem';
        const active = x.state === 'active';
        el.innerHTML = `<div class="familytop"><div><div class="familytitle"></div><div class="familymeta"></div><div class="familymeta"></div></div><span class="state"></span></div><div class="familyactions"><button class="toggle"></button><button class="smallbtn">Скрыть у меня</button></div>`;
        el.querySelector('.familytitle').textContent = typeof x.name === 'string' && x.name ? x.name : 'Событие без названия';
        el.querySelectorAll('.familymeta')[0].textContent = formatFamilyDate(x.date, labelDate) + (typeof x.time === 'string' && x.time ? ' · ' + x.time + (typeof x.endTime === 'string' && x.endTime && x.endTime !== x.time ? ' – ' + x.endTime : '') : '');
        el.querySelectorAll('.familymeta')[1].textContent = 'Добавил(а): ' + (typeof x.author === 'string' && x.author ? x.author : 'Автор не указан') + (typeof x.note === 'string' && x.note ? ' · ' + x.note : '');
        const badge = el.querySelector('.state');
        badge.className = 'state ' + (active ? 'active' : 'background');
        badge.textContent = active ? 'В моём плане' : 'Фоном';
        const btn = el.querySelector('.toggle');
        btn.className = active ? 'smallbtn' : 'primary';
        btn.textContent = active ? 'Убрать из моего плана' : '＋ Взять на себя';
        btn.onclick = () => { x.state = active ? 'background' : 'active'; persist(); };
        const hideBtn = el.querySelector('.familyactions button:last-child');
        hideBtn.textContent = x.hidden ? 'Вернуть в календарь' : 'Скрыть у меня';
        hideBtn.onclick = () => { x.hidden = !x.hidden; persist(); };
        if (x.hidden) {
          el.style.opacity = '.45';
          btn.disabled = true;
          const hint = document.createElement('div');
          hint.className = 'muted';
          hint.textContent = 'Скрыто в твоём семейном календаре';
          el.append(hint);
        }
        root.append(el);
      });
    }
  };
}
