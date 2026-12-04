/**
 * Client-side file validation and formatting helpers shared across
 * MessageComposer and ScannerView.
 */

export const ALLOWED_FILE_ACCEPT = '.png,.jpg,.jpeg,.webp,.pdf,.txt,.eml,.csv,.log,.md';
export const MAX_ATTACHMENTS = 3;
export const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_TOTAL_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.pdf',
  '.txt',
  '.eml',
  '.csv',
  '.log',
  '.md',
]);

const DANGEROUS_EXTENSIONS = new Set([
  '.apk',
  '.exe',
  '.bat',
  '.cmd',
  '.msi',
  '.scr',
  '.vbs',
  '.sh',
  '.ps1',
  '.jar',
]);

export function getExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  return idx !== -1 ? filename.slice(idx).toLowerCase() : '';
}

export function formatFileSize(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function inferFileKind(file) {
  const ext = getExtension(file?.name || '');
  const mime = String(file?.type || '').toLowerCase();
  if (mime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) return 'image';
  if (mime === 'application/pdf' || ext === '.pdf') return 'pdf';
  if (ext === '.eml') return 'email';
  return 'text';
}

/**
 * Validates newly selected or dropped files against safety, count, and size caps.
 */
export function validateClientFiles(incomingFiles, existingFiles = []) {
  const accepted = [...existingFiles];
  const errors = [];

  for (const file of Array.from(incomingFiles || [])) {
    if (accepted.length >= MAX_ATTACHMENTS) {
      errors.push(`Maximum ${MAX_ATTACHMENTS} files can be attached at once.`);
      break;
    }

    const ext = getExtension(file.name);
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      errors.push(
        `"${file.name}" (${ext}) looks like an executable/installer and is blocked for your safety. Never install files sent via SMS or WhatsApp; paste the message or link instead.`
      );
      continue;
    }

    if (!ALLOWED_EXTENSIONS.has(ext) && !String(file.type || '').startsWith('image/') && file.type !== 'application/pdf' && !String(file.type || '').startsWith('text/')) {
      errors.push(`Unsupported format for "${file.name}". Use PNG, JPG, WEBP, PDF, TXT, EML, CSV, or LOG.`);
      continue;
    }

    if (file.size > MAX_FILE_BYTES) {
      errors.push(`"${file.name}" (${formatFileSize(file.size)}) exceeds the 4 MB per-file limit.`);
      continue;
    }

    const totalNext = accepted.reduce((sum, f) => sum + f.size, 0) + file.size;
    if (totalNext > MAX_TOTAL_BYTES) {
      errors.push(`Adding "${file.name}" exceeds the 8 MB combined upload limit.`);
      continue;
    }

    const alreadyAdded = accepted.some((f) => f.name === file.name && f.size === file.size);
    if (!alreadyAdded) {
      accepted.push(file);
    }
  }

  return { accepted, errors };
}
