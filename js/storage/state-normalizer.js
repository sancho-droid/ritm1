const DEFAULT_CATEGORIES=['Личное','Работа','Здоровье','Развитие','Дом','Семья','Отдых','Другое'];
const CATEGORY_PALETTE=['#8b7cf6','#42b98b','#4388e8','#e5a63b','#dc6c91','#26a6ad','#9a78d1','#7d91a8'];

export function validState(value){
  return !!value&&Array.isArray(value.tasks)&&Array.isArray(value.family)&&Array.isArray(value.lists);
}

// Keep the existing persisted shape and migration semantics. This function only
// supplies missing optional collections/defaults; it never writes to IndexedDB.
export function normalizeState(value){
  const tasks=value.tasks||[];
  tasks.forEach(task=>{if(!task.scheduleMode)task.scheduleMode='fixed'});
  const categories=Array.isArray(value.categories)?[...value.categories]:[...DEFAULT_CATEGORIES];
  (value.tasks||[]).forEach(task=>{if(task.category&&!categories.includes(task.category))categories.push(task.category)});
  const categoryColors={...(value.categoryColors||{})};
  categories.forEach((name,index)=>{if(!categoryColors[name])categoryColors[name]=CATEGORY_PALETTE[index%CATEGORY_PALETTE.length]});
  return {
    ...value,
    categories,
    categoryColors,
    occurrences:value.occurrences||{},
    shelf:Array.isArray(value.shelf)?value.shelf:[],
    diary:Array.isArray(value.diary)?value.diary:[],
    habits:Array.isArray(value.habits)?value.habits:[],
    childTasks:Array.isArray(value.childTasks)?value.childTasks:[],
    childMoney:Array.isArray(value.childMoney)?value.childMoney:[],
    childGoal:value.childGoal||null
  };
}
