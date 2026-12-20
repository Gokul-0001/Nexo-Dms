/**
 * Save part of the page as a PDF file (A4, white paper, light theme even when the app is in dark mode).
 * Elements marked .no-print inside it are left out. The libraries load only when this is used.
 */
export async function downloadPdf(el: HTMLElement, fileName: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    ignoreElements: (n) => n.classList?.contains('no-print'),
    onclone: (doc, clone) => {
      doc.documentElement.classList.remove('dark');
      clone.style.border = '0';
      clone.style.boxShadow = 'none';
      clone.style.borderRadius = '0';
    },
  });
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 10;
  const w = pdf.internal.pageSize.getWidth() - margin * 2;
  const pageH = pdf.internal.pageSize.getHeight() - margin * 2;
  const h = (canvas.height * w) / canvas.width;
  const img = canvas.toDataURL('image/jpeg', 0.92);
  // Tall invoices continue on the next page.
  for (let y = 0; y < h; y += pageH) {
    if (y > 0) pdf.addPage();
    pdf.addImage(img, 'JPEG', margin, margin - y, w, h);
  }
  pdf.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}
