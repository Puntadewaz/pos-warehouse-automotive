/** Urutan teks yang deterministik (tidak bergantung pada locale atau ICU). */
export function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
