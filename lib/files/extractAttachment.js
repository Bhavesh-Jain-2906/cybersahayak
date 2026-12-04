/**
 * Connor Safe File & Screenshot Extraction Pipeline (Idea 1)
 *
 * Safely inspects user-uploaded screenshots (.png, .jpg, .webp) via Gemini Vision
 * and documents (.pdf, .txt, .eml, .csv, .log, .md) server-side.
 * Rejects dangerous executable binaries (.apk, .exe, .bat, etc.) safely with
 * clear guidance, and redacts accidental secrets before AI/DB usage.
 */

const path = require('path');
const { HumanMessage } = require('@langchain/core/messages');
const { getChatModel } = require('../llm/model');
const { redactSensitiveSecrets } = require('../security/indicatorAnalyzer');

const MAX_FILES_PER_MESSAGE = 3;
const MAX_SINGLE_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_TOTAL_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_EXTRACTED_CHARS = 5500;

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const TEXT_EXTENSIONS = new Set(['.txt', '.eml', '.csv', '.log', '.md']);
const DANGEROUS_EXTENSIONS = new Set(['.apk', '.exe', '.bat', '.cmd', '.msi', '.scr', '.vbs', '.sh', '.ps1', '.jar']);

const EMAIL_HEADER_KEYS = /^(from|to|reply-to|return-path|subject|date|received|authentication-results|received-spf|dkim-signature|x-originating-ip)\s*:/i;

function truncateClean(text, limit = MAX_EXTRACTED_CHARS) {
  const trimmed = (text || '').trim();
  if (trimmed.length <= limit) return trimmed;
  return `${trimmed.slice(0, limit)}\n...[truncated ${trimmed.length - limit} chars for safety]`;
}

/**
 * Extracts security-relevant headers and readable body from a raw .eml email export.
 */
function parseEmlText(rawText) {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const splitIdx = normalized.indexOf('\n\n');
  const headerPart = splitIdx !== -1 ? normalized.slice(0, splitIdx) : normalized.slice(0, 2500);
  const bodyPart = splitIdx !== -1 ? normalized.slice(splitIdx + 2) : normalized.slice(2500);

  const selectedHeaders = [];
  for (const line of headerPart.split('\n')) {
    if (EMAIL_HEADER_KEYS.test(line.trim())) {
      selectedHeaders.push(line.trim());
    }
  }

  // Strip basic HTML tags if email body is HTML-only while preserving href URLs
  const readableBody = bodyPart
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const sections = [];
  if (selectedHeaders.length > 0) {
    sections.push(`Email Security Headers:\n${selectedHeaders.slice(0, 20).join('\n')}`);
  }
  if (readableBody) {
    sections.push(`Email Body Content:\n${readableBody}`);
  }
  return sections.join('\n\n') || rawText;
}

async function callGeminiVisionRestFallback(apiKey, mimeType, base64Data, promptText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: { temperature: 0.1 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Gemini REST ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p?.text || '')
    .join('\n')
    .trim();
  if (!text) {
    throw new Error('Empty vision output from REST fallback.');
  }
  return text;
}

/**
 * Extracts visible text, URLs, UPI handles, phone numbers, sender IDs, and scam indicators from a screenshot.
 */
async function analyzeImageWithVision(buffer, mimeType, fileName) {
  const googleKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!googleKey) {
    return {
      ok: false,
      text: `[Image "${fileName}" uploaded (${Math.round(buffer.length / 1024)} KB). Server multimodal vision is unavailable because GOOGLE_API_KEY/GEMINI_API_KEY is not configured; advise user to also describe or paste key text/links from the screenshot.]`,
    };
  }

  const cleanMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  const base64Data = buffer.toString('base64');

  const promptText = `Analyze this user-submitted screenshot strictly for cybercrime triage and digital evidence inspection.
Extract and summarize in concise, factual plain text:
1. Type of screenshot (e.g., SMS alert, WhatsApp chat, UPI payment/collect request, email, fake notice, webpage).
2. Verbatim visible URLs, domains, email addresses, UPI VPA IDs, SMS sender IDs, phone numbers, amounts, and transaction/UTR references.
3. Red flags visible (urgency threats, mismatched domains, QR/PIN-to-receive traps, impersonated brands).
STRICT PRIVACY RULE: If any OTP, ATM/UPI PIN, password, or CVV digits are visible in the screenshot, NEVER repeat those secret digits — write [REDACTED] and note that the user should crop/blur them.`;

  // Note: @langchain/google-genai requires model prefixes like gemini-3* / gemini-2* for client-side _isMultimodalModel check.
  const visionCandidates = [
    process.env.GOOGLE_VISION_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
  ].filter(Boolean);

  let lastErr = null;
  for (const candidateModel of [...new Set(visionCandidates)]) {
    try {
      const modelInfo = await getChatModel({
        provider: 'google',
        modelName: candidateModel,
        temperature: 0.1,
      });
      if (!modelInfo?.model || modelInfo.isDemo) {
        continue;
      }

      const msg = new HumanMessage({
        content: [
          { type: 'text', text: promptText },
          { type: 'image_url', image_url: { url: `data:${cleanMime};base64,${base64Data}` } },
        ],
      });

      const result = await modelInfo.model.invoke([msg]);
      const extracted = typeof result === 'string' ? result : result?.content || '';
      if (extracted.trim()) {
        return { ok: true, text: extracted.trim() };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[extractAttachment] Vision attempt "${candidateModel}" failed for "${fileName}":`, err?.message || err);
    }
  }

  // Fallback to direct Gemini REST API with gemini-flash-latest alias (bypasses SDK prefix restrictions)
  try {
    const restText = await callGeminiVisionRestFallback(googleKey, cleanMime, base64Data, promptText);
    return { ok: true, text: restText };
  } catch (restErr) {
    lastErr = restErr;
    console.warn(`[extractAttachment] Vision inspection failed for "${fileName}":`, restErr?.message || restErr);
  }

  return {
    ok: false,
    text: `[Screenshot "${fileName}" received, but automated OCR could not read it right now (${lastErr?.message || 'vision error'}). Ask user to paste any URLs or message text shown in the image.]`,
  };
}

/**
 * Parses uploaded files into sanitized, safe text summaries and file metadata.
 * Accepts array of `{ name, type, size, buffer }`.
 */
async function extractUploadedAttachments(fileEntries = []) {
  if (!Array.isArray(fileEntries) || fileEntries.length === 0) {
    return {
      attachments: [],
      combinedText: '',
      attachmentContext: '',
      sensitiveWarning: false,
      blockedExecutables: [],
      errors: [],
    };
  }

  if (fileEntries.length > MAX_FILES_PER_MESSAGE) {
    return {
      attachments: [],
      combinedText: '',
      attachmentContext: '',
      sensitiveWarning: false,
      blockedExecutables: [],
      errors: [`Maximum ${MAX_FILES_PER_MESSAGE} files can be attached per message.`],
    };
  }

  const totalBytes = fileEntries.reduce((sum, f) => sum + (f.size || f.buffer?.length || 0), 0);
  if (totalBytes > MAX_TOTAL_BYTES) {
    return {
      attachments: [],
      combinedText: '',
      attachmentContext: '',
      sensitiveWarning: false,
      blockedExecutables: [],
      errors: ['Combined attachment size exceeds the 8 MB limit.'],
    };
  }

  const attachments = [];
  const extractedSections = [];
  const blockedExecutables = [];
  const errors = [];
  let sensitiveWarning = false;

  for (const entry of fileEntries) {
    const safeName = path.basename(String(entry.name || 'attachment')).slice(0, 120);
    const ext = path.extname(safeName).toLowerCase();
    const mime = String(entry.type || '').toLowerCase();
    const byteSize = entry.size || entry.buffer?.length || 0;

    if (DANGEROUS_EXTENSIONS.has(ext)) {
      blockedExecutables.push(safeName);
      attachments.push({
        name: safeName,
        kind: 'blocked_executable',
        size: byteSize,
        summaryPreview: `Executable package (${ext}) blocked from parsing for safety.`,
      });
      extractedSections.push(
        `[Blocked Executable Attachment: "${safeName}" (${ext}) — NEVER install or open this file. Advise the user on malware/APK safety if it arrived via SMS/WhatsApp.]`
      );
      continue;
    }

    if (byteSize > MAX_SINGLE_FILE_BYTES) {
      errors.push(`"${safeName}" exceeds the 4 MB per-file limit.`);
      continue;
    }

    const buffer = Buffer.isBuffer(entry.buffer) ? entry.buffer : Buffer.from(entry.buffer || '');
    if (buffer.length === 0) {
      errors.push(`"${safeName}" is empty.`);
      continue;
    }

    let rawExtracted = '';
    let kind = 'document';

    if (IMAGE_MIME_TYPES.has(mime) || IMAGE_EXTENSIONS.has(ext)) {
      kind = 'image';
      const effectiveMime = IMAGE_MIME_TYPES.has(mime)
        ? mime
        : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
        ? 'image/webp'
        : 'image/jpeg';
      const vision = await analyzeImageWithVision(buffer, effectiveMime, safeName);
      rawExtracted = vision.text;
    } else if (mime === 'application/pdf' || ext === '.pdf') {
      kind = 'pdf';
      try {
        const pdfParse = require('pdf-parse/lib/pdf-parse.js');
        const parsed = await pdfParse(buffer);
        rawExtracted = parsed?.text?.trim() || '[PDF contained no selectable text (it may be a scanned image PDF — try uploading a screenshot image of the page instead).]';
      } catch (pdfErr) {
        console.warn(`[extractAttachment] PDF parse failed for "${safeName}":`, pdfErr?.message);
        rawExtracted = `[Could not parse PDF "${safeName}": ${pdfErr?.message || 'invalid PDF format'}.]`;
      }
    } else if (TEXT_EXTENSIONS.has(ext) || mime.startsWith('text/')) {
      kind = ext === '.eml' ? 'email' : 'text';
      const utf8 = buffer.toString('utf8');
      rawExtracted = ext === '.eml' ? parseEmlText(utf8) : utf8;
    } else {
      errors.push(`Unsupported file type for "${safeName}". Supported: PNG, JPG, WEBP, PDF, TXT, EML, CSV, LOG.`);
      continue;
    }

    const { sanitizedText, redactionCount } = redactSensitiveSecrets(truncateClean(rawExtracted));
    if (redactionCount > 0) {
      sensitiveWarning = true;
    }

    attachments.push({
      name: safeName,
      kind,
      size: byteSize,
      summaryPreview: sanitizedText.replace(/\s+/g, ' ').slice(0, 160),
    });

    extractedSections.push(`--- Attachment (${kind.toUpperCase()}): ${safeName} ---\n${sanitizedText}`);
  }

  const combinedText = extractedSections.join('\n\n');
  return {
    attachments,
    combinedText,
    attachmentContext: combinedText,
    sensitiveWarning,
    blockedExecutables,
    errors,
  };
}

/**
 * Converts Web FormData file fields into `{ name, type, size, buffer }` objects cleanly.
 */
async function readMultipartFiles(formData, fieldName = 'files') {
  if (!formData || typeof formData.getAll !== 'function') return [];
  const rawEntries = formData.getAll(fieldName);
  const prepared = [];

  for (const item of rawEntries) {
    if (!item || typeof item.arrayBuffer !== 'function' || item.size === 0) continue;
    const arrayBuf = await item.arrayBuffer();
    prepared.push({
      name: item.name || 'attachment',
      type: item.type || 'application/octet-stream',
      size: typeof item.size === 'number' ? item.size : arrayBuf.byteLength,
      buffer: Buffer.from(arrayBuf),
    });
  }

  return prepared;
}

module.exports = {
  extractUploadedAttachments,
  readMultipartFiles,
  MAX_FILES_PER_MESSAGE,
  MAX_SINGLE_FILE_BYTES,
};
