import assert from 'node:assert/strict';
import { createTimelineRenderIndex } from './js/timeline/timeline-render-index.js';

const groupA = { indices: [1, 4, 2] };
const groupB = { indices: [5, 6] };
const groupByIndex = new Map([[1, groupA], [2, groupA], [4, groupA], [5, groupB], [6, groupB]]);
const firstGap = { id: 'first', afterIndex: -1 };
const afterGroupA = { id: 'group-a-first', afterIndex: 2 };
const laterGroupA = { id: 'group-a-later', afterIndex: 4 };
const afterTask = { id: 'ordinary', afterIndex: 0 };
const afterGroupB = { id: 'group-b', afterIndex: 6 };
const index = createTimelineRenderIndex({
  freeGaps: [firstGap, afterGroupA, laterGroupA, afterTask, afterGroupB],
  overlapGroups: [groupA, groupB], groupByIndex,
});
assert.equal(index.freeGapByAfterIndex.get(-1), firstGap, 'the initial gap is indexed');
assert.equal(index.freeGapByAfterIndex.get(0), afterTask, 'ordinary task gaps are indexed by their preceding task');
assert.equal(index.lastIndexByGroup.get(groupA), 4, 'last overlap index is computed once even if indices are unordered');
assert.equal(index.lastIndexByGroup.get(groupB), 6);
assert.equal(index.gapByGroup.get(groupA), afterGroupA, 'the first matching gap in original free-gap order is preserved');
assert.equal(index.gapByGroup.get(groupB), afterGroupB);
console.log('timeline render index: assertions passed');
