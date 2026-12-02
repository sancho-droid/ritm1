/** Pre-indexes timeline gaps and overlap boundaries for linear-time DOM rendering. */
export function createTimelineRenderIndex({ freeGaps = [], overlapGroups = [], groupByIndex = new Map() }) {
  const freeGapByAfterIndex = new Map();
  for (const gap of freeGaps) {
    if (!freeGapByAfterIndex.has(gap.afterIndex)) freeGapByAfterIndex.set(gap.afterIndex, gap);
  }

  const lastIndexByGroup = new Map();
  for (const group of overlapGroups) {
    let lastIndex = -1;
    for (const index of group.indices || []) lastIndex = Math.max(lastIndex, index);
    lastIndexByGroup.set(group, lastIndex);
  }

  // Preserve the original freeGaps order: the first gap belonging to a group wins.
  const gapByGroup = new Map();
  for (const gap of freeGaps) {
    const group = groupByIndex.get(gap.afterIndex);
    if (group && group.indices?.length > 1 && !gapByGroup.has(group)) gapByGroup.set(group, gap);
  }

  return { freeGapByAfterIndex, lastIndexByGroup, gapByGroup };
}
