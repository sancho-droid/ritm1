export function safeDateSortValue(value){
  return typeof value==='string'?value:'';
}

export function safeDateLabel(value,dateObj,formatter){
  if(typeof value!=='string'||!value.trim())return 'Дата не указана';
  try{
    const date=dateObj(value);
    return date instanceof Date&&Number.isFinite(date.getTime())?formatter.format(date):'Дата не указана';
  }catch{return 'Дата не указана'}
}

export function safeTimestampLabel(value,formatter){
  if(typeof value!=='string'&&typeof value!=='number')return 'Дата не указана';
  const date=new Date(value);
  return Number.isFinite(date.getTime())?formatter.format(date):'Дата не указана';
}

export function getHabitDoneDates(habit){
  if(habit.doneDates===undefined||habit.doneDates===null)return [];
  return Array.isArray(habit.doneDates)&&habit.doneDates.every(value=>typeof value==='string')?habit.doneDates:null;
}

export function safeMoneyAmount(value){
  if(value===null||value===undefined||value==='')return null;
  const amount=Number(value);
  return Number.isFinite(amount)&&amount>=0?amount:null;
}
