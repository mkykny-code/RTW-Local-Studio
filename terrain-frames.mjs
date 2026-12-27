// Count submitted frames only. No render loop is kept alive for measurement.
export function frameMeter() {
  let start, last, count;
  return now => {
    if (!Number.isFinite(now)) return null;
    if (last === undefined || now <= last || now - last > 250) {
      start = last = now;
      count = 0;
      return null;
    }
    last = now;
    count++;
    const elapsed = now - start;
    if (elapsed < 500) return undefined;
    const sample = {fps: count * 1000 / elapsed, ms: elapsed / count};
    start = now;
    count = 0;
    return sample;
  };
}
