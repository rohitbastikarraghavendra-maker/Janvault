/**
 * Reads the text layer of a PDF in the browser (pdf.js). Nothing is uploaded.
 *
 * Scanned replies are images with no text layer; for those the citizen pastes the text
 * instead (or uses OCR elsewhere), and we say so clearly rather than guessing.
 */

export interface ExtractedPdf {
  text: string;
  pageCount: number;
}

export const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_PAGES = 60;

export class PdfTextError extends Error {}

export async function extractPdfText(file: File): Promise<ExtractedPdf> {
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfTextError('This PDF is larger than 15 MB. Please upload a smaller file or paste the text.');
  }
  if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new PdfTextError('Please choose a PDF file.');
  }

  // Loaded on demand so pdf.js is not part of the main bundle.
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  let doc;
  try {
    doc = await loadingTask.promise;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    throw new PdfTextError(
      name === 'PasswordException'
        ? 'This PDF is password-protected. Please remove the password or paste the text.'
        : 'This file could not be read as a PDF.'
    );
  }

  const pages: string[] = [];
  const count = Math.min(doc.numPages, MAX_PAGES);
  for (let n = 1; n <= count; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let pageText = '';
    for (const item of content.items) {
      if (!('str' in item)) continue;
      pageText += item.str;
      pageText += item.hasEOL ? '\n' : ' ';
    }
    pages.push(pageText.replace(/[ \t]+\n/g, '\n').trim());
  }
  const pageCount = doc.numPages;
  await loadingTask.destroy();

  const text = pages.join('\n\n').trim();
  if (text.replace(/\s/g, '').length < 40) {
    throw new PdfTextError(
      'No readable text was found in this PDF. It is probably a scanned image — please paste the text of the reply below instead.'
    );
  }
  return { text, pageCount };
}
