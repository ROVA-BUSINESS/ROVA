/**
 * Opens an official Nigerian government tax portal in a docked right-half browser window
 * right next to RovaFlow so users can copy figures from RovaFlow and paste into the portal.
 */
export function openTaxPortalSideBySide(url: string): void {
  const availW = window.screen?.availWidth || 1366;
  const availH = window.screen?.availHeight || 768;
  const width = Math.max(620, Math.floor(availW * 0.52));
  const height = Math.max(680, availH - 40);
  const left = Math.max(0, availW - width);
  window.open(
    url,
    'rova_tax_portal_window',
    `popup=yes,width=${width},height=${height},left=${left},top=0,resizable=yes,scrollbars=yes`
  );
}
