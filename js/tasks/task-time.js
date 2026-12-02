/** Shared task time conversions. The time engine is injected to keep this helper testable. */
export function createTaskTimeHelpers(TimeEngine){
  const pad=value=>String(value).padStart(2,'0');
  function minutesToClock(total){
    total=((total%1440)+1440)%1440;
    return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
  }
  function formatDuration(total){
    const minutes=Math.max(0,Number(total)||0);
    return pad(Math.floor(minutes/60))+':'+pad(minutes%60);
  }
  function taskStartMinutes(task){return TimeEngine.parseClock(task?.time)}
  function taskDurationMinutes(task){return TimeEngine.durationOf(task)}
  return {minutesToClock,formatDuration,taskStartMinutes,taskDurationMinutes};
}
