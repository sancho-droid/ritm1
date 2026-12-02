import assert from 'node:assert/strict';
import { createSecondaryScreenRenderers } from './js/screens/secondary-screens.js';
let state = { childMoney: [{kind:'in',amount:125},{kind:'out',amount:30},{kind:'in',amount:'45.5'},{kind:'out',amount:'invalid'}] };
const screens = createSecondaryScreenRenderers({getDb:()=>state,persist:()=>{},key:()=> '2026-12-02',dateObj:v=>new Date(v+'T00:00:00')});
assert.equal(screens.moneyTotal(),140.5);
state = {childMoney:[{kind:'in',amount:10}]};
assert.equal(screens.moneyTotal(),10,'reads latest replaced app state');
for (const name of ['renderLists','renderDiary','renderHabits','renderChild','renderShelf']) assert.equal(typeof screens[name],'function');
console.log('secondary screen renderers: state binding and exports passed');
