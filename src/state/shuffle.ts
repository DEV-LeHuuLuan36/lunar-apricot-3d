export function shuffleOrder<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = copy[index];
    const target = copy[swapIndex];
    if (current === undefined || target === undefined) continue;
    copy[index] = target;
    copy[swapIndex] = current;
  }
  return copy;
}
