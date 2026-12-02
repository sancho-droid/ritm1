/** Clock text parsing and field formatting used by task time inputs. */
export function parseClockInput(value,allowLong=false){
  const normalized=String(value||'').trim();
  if(!normalized)return null;
  const match=normalized.match(/^(\d{1,2}):(\d{2})$/);
  if(!match)return NaN;
  const hours=Number(match[1]),minutes=Number(match[2]);
  if(minutes>59||hours>(allowLong?99:23))return NaN;
  return hours*60+minutes;
}

export function formatClockInput(field,allowLong=false){
  let value=field.value.trim();
  if(!value)return true;
  if(/^\d{3,4}$/.test(value)){
    value=value.length===3?value[0]+':'+value.slice(1):value.slice(0,2)+':'+value.slice(2);
    field.value=value;
  }
  const total=parseClockInput(value,allowLong);
  if(!Number.isFinite(total))return false;
  const hours=Math.floor(total/60),minutes=total%60;
  field.value=String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0');
  return true;
}

export function maskClockDigits(field){
  const digits=field.value.replace(/\D/g,'').slice(0,4);
  if(digits.length<=2){field.value=digits;return;}
  field.value=digits.length===3?digits[0]+':'+digits.slice(1):digits.slice(0,2)+':'+digits.slice(2);
}
