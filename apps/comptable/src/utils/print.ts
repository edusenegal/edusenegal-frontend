/**
 * Impression fiable d'un fragment HTML (ou du HTML rendu d'un nœud) via un
 * iframe caché et autonome — permet « Enregistrer au format PDF » depuis la
 * boîte d'impression du navigateur. Plus robuste que `window.print()` global
 * (pas de bricolage `visibility:hidden` sur toute la page). Renvoie `false`
 * si le navigateur a bloqué l'impression.
 *
 * `bodyHtml` doit être autonome : couleurs en dur (pas de variables CSS de
 * l'app, absentes dans le document de l'iframe).
 */
export function printHtml(title: string, bodyHtml: string, extraCss = ''): boolean {
  if (typeof document === 'undefined') return false;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
      *{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;box-sizing:border-box;}
      body{margin:24px;color:#1a1a1a;background:#fff;}
      @page{margin:14mm;}
      ${extraCss}
    </style></head><body>${bodyHtml}</body></html>`,
  );
  doc.close();
  win.onafterprint = () => setTimeout(() => iframe.remove(), 800);
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      iframe.remove();
    }
  }, 200);
  return true;
}
