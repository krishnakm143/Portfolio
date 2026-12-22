// Each range is where the viewport centre may sit while its stage is held.
// Between two ranges the result moves smoothly from one stage to the next.
export function stageAt(center, ranges) {
  if (!ranges.length || center <= ranges[0].end) return 0;
  for (let i = 1; i < ranges.length; i += 1) {
    if (center < ranges[i].start) {
      const from = ranges[i - 1].end;
      const t = (center - from) / (ranges[i].start - from);
      return i - 1 + t * t * (3 - 2 * t);
    }
    if (center <= ranges[i].end) return i;
  }
  return ranges.length - 1;
}

// Sections taller than the viewport hold their stage while they fill it; shorter ones hold at their centre.
export function measureRanges(elements, viewportHeight, scrollY) {
  return elements.map(el => {
    const {top, height} = el.getBoundingClientRect();
    const start = top + scrollY;
    const inset = Math.min(viewportHeight, height) / 2;
    return {start: start + inset, end: start + height - inset};
  });
}
