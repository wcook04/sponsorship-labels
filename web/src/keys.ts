/** Tab goes round inside an open sheet, never out to the browser's own bar or the page beneath. */
export function stayInside(event: { key: string; shiftKey: boolean; preventDefault(): void }, sheet: HTMLElement | null): void {
  if (event.key !== "Tab" || !sheet) return;
  const stops = [...sheet.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='0']")].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
  if (!stops.length) return;
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const edge = event.shiftKey ? at <= 0 : at < 0 || at === stops.length - 1;
  if (!edge) return;
  event.preventDefault();
  stops[event.shiftKey ? stops.length - 1 : 0].focus();
}
