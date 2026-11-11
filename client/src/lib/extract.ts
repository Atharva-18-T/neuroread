import {
  ACCEPTED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  correctOcrText,
  type SourceType,
  type WordCorrection,
} from '@neuroread/shared';

/**
 * Turning a file into text, entirely in the browser (plan section 5).
 *
 * Nothing here uploads anything. The file is opened locally and only the text
 * it yields is ever sent to the server, which satisfies the brief's privacy
 * requirement by construction rather than by policy, costs no server CPU, and
 * keeps the heaviest feature off a free-tier request timeout.
 *
 * Every library below is imported dynamically. Together they are far larger
 * than the rest of the application, and a reader who only ever pastes text
 * should never pay for them.
 */

export interface ExtractionProgress {
  stage: 'reading' | 'extracting' | 'recognising' | 'correcting' | 'done';
  /** 0 to 1 where the library reports it, otherwise indeterminate. */
  percent: number | null;
  message: string;
}

export interface ExtractionResult {
  text: string;
  sourceType: SourceType;
  pageCount: number | null;
  corrections: WordCorrection[];
  /** True when the text came from recognition and is worth a careful read. */
  needsReview: boolean;
}

export class ExtractionError extends Error {
  readonly hint: string;

  constructor(message: string, hint: string) {
    super(message);
    this.name = 'ExtractionError';
    this.hint = hint;
  }
}

type OnProgress = (progress: ExtractionProgress) => void;

export function sourceTypeFor(file: File): SourceType | null {
  if (file.type === 'application/pdf') return 'PDF';
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return 'DOCX';
  }
  if (file.type === 'text/plain') return 'TXT';
  if ((ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) return 'IMAGE';
  return null;
}

export function validateFile(file: File): void {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ExtractionError(
      `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB.`,
      `The limit is ${MAX_UPLOAD_BYTES / 1024 / 1024} MB. Try splitting it, or saving it smaller.`,
    );
  }

  if (!sourceTypeFor(file)) {
    throw new ExtractionError(
      `We cannot read ${file.name.split('.').pop()?.toUpperCase() ?? 'that'} files.`,
      'Try a PDF, a Word file, a plain text file, or a photo.',
    );
  }
}

async function extractPdf(file: File, onProgress: OnProgress) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    onProgress({
      stage: 'extracting',
      percent: pageNumber / document.numPages,
      message: `Reading page ${pageNumber} of ${document.numPages}`,
    });

    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();

    // Rebuild line breaks from the text items' own end-of-line flags, so
    // paragraphs survive rather than arriving as one run-on block.
    let pageText = '';
    for (const item of content.items) {
      if (!('str' in item)) continue;
      pageText += item.str;
      if (item.hasEOL) pageText += '\n';
    }
    pages.push(pageText.trim());
  }

  const text = pages
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // A PDF of scans has pages but almost no extractable text.
  if (text.replace(/\s/g, '').length < 20 * document.numPages) {
    throw new ExtractionError(
      'This PDF has almost no text in it.',
      'It looks like a scan. Photograph the pages instead and we will read the text off them.',
    );
  }

  return { text, pageCount: document.numPages };
}

async function extractDocx(file: File) {
  const mammoth = await import('mammoth/mammoth.browser.js');
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return { text: result.value.replace(/\n{3,}/g, '\n\n').trim(), pageCount: null };
}

async function extractImage(file: File, onProgress: OnProgress) {
  const { createWorker } = await import('tesseract.js');

  onProgress({ stage: 'recognising', percent: 0, message: 'Starting the text reader' });

  const worker = await createWorker('eng', 1, {
    logger: (entry: { status: string; progress: number }) => {
      if (entry.status === 'recognizing text') {
        onProgress({
          stage: 'recognising',
          percent: entry.progress,
          message: 'Reading the text off the picture',
        });
      }
    },
  });

  try {
    const { data } = await worker.recognize(file);
    const text = data.text.replace(/\n{3,}/g, '\n\n').trim();

    if (text.replace(/\s/g, '').length < 10) {
      throw new ExtractionError(
        'We could not find any text in that picture.',
        'Try again with more light, holding the camera straight on to the page.',
      );
    }

    return { text, pageCount: 1 };
  } finally {
    await worker.terminate();
  }
}

/** A small dictionary built from the text itself plus the commonest English words. */
async function buildDictionary(text: string): Promise<Set<string>> {
  const { COMMON_WORDS } = await import('./common-words.js');
  const dictionary = new Set(COMMON_WORDS);

  // Words that occur more than once are probably real, even if unusual —
  // names, say — so they are not candidates for "correction".
  const counts = new Map<string, number>();
  for (const match of text.toLowerCase().matchAll(/[a-z']+/g)) {
    counts.set(match[0], (counts.get(match[0]) ?? 0) + 1);
  }
  for (const [word, count] of counts) {
    if (count > 1) dictionary.add(word);
  }

  return dictionary;
}

export async function extractText(file: File, onProgress: OnProgress): Promise<ExtractionResult> {
  validateFile(file);
  const sourceType = sourceTypeFor(file)!;

  onProgress({ stage: 'reading', percent: null, message: 'Opening the file' });

  let extracted: { text: string; pageCount: number | null };

  switch (sourceType) {
    case 'PDF':
      extracted = await extractPdf(file, onProgress);
      break;
    case 'DOCX':
      extracted = await extractDocx(file);
      break;
    case 'TXT':
      extracted = { text: (await file.text()).trim(), pageCount: null };
      break;
    case 'IMAGE':
      extracted = await extractImage(file, onProgress);
      break;
    default:
      throw new ExtractionError('We cannot read that file.', 'Try a PDF, a Word file or a photo.');
  }

  if (extracted.text.length === 0) {
    throw new ExtractionError('There was no text in that file.', 'Try a different file.');
  }

  // Only recognised text is worth correcting: a PDF's own text layer is not
  // misread, it is exact.
  if (sourceType !== 'IMAGE') {
    return { ...extracted, sourceType, corrections: [], needsReview: false };
  }

  onProgress({ stage: 'correcting', percent: null, message: 'Checking for misread words' });
  const { text, corrections } = correctOcrText(
    extracted.text,
    await buildDictionary(extracted.text),
  );

  onProgress({ stage: 'done', percent: 1, message: 'Done' });
  return { text, pageCount: extracted.pageCount, sourceType, corrections, needsReview: true };
}
