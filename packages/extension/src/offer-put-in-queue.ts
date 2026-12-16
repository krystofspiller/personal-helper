const workTitleTypes: ReadonlySet<string> = new Set([
  "movie",
  "tvMovie",
  "tvSeries",
  "tvMiniSeries",
]);

export function offerPutInQueue(titleType: string | null): boolean {
  return titleType !== null && workTitleTypes.has(titleType);
}
