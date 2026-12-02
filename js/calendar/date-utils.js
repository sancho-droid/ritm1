// Shared local-calendar date helpers. Dates are normalized in local time to avoid UTC day shifts.
export function dateKey(date){const pad=n=>String(n).padStart(2,'0');return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`}
export function createDateUtils(getToday){
  function dateObj(value){
    if(value instanceof Date&&Number.isFinite(value.getTime()))return new Date(value.getFullYear(),value.getMonth(),value.getDate());
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)){console.warn('Ритм: некорректная дата, безопасно использована текущая дата',value);const today=getToday();return new Date(today.getFullYear(),today.getMonth(),today.getDate())}
    const [year,month,day]=value.split('-').map(Number),parsed=new Date(year,month-1,day);
    if(parsed.getFullYear()!==year||parsed.getMonth()!==month-1||parsed.getDate()!==day){console.warn('Ритм: некорректное значение даты, безопасно использована текущая дата',value);const today=getToday();return new Date(today.getFullYear(),today.getMonth(),today.getDate())}
    return parsed;
  }
  function addDays(date,amount){const result=new Date(date.getFullYear(),date.getMonth(),date.getDate());result.setDate(result.getDate()+amount);return result}
  function weekBounds(date){const d=dateObj(date),monday=addDays(d,-((d.getDay()+6)%7));return {start:dateKey(monday),end:dateKey(addDays(monday,6))}}
  return {dateObj,addDays,weekBounds};
}
