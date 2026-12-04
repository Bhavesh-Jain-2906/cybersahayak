import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { extractUploadedAttachments, readMultipartFiles } from '@/lib/files/extractAttachment';
import { analyzeSuspiciousContentDeep } from '@/lib/security/linkThreatIntel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/scan
 * Authenticated safe pre-click scanner for suspicious URLs, SMS messages,
 * UPI VPAs, phone numbers, and uploaded screenshots/PDF/chat/email exports.
 * Strictly never fetches external links or executes uploaded files.
 */
export async function POST(req) {
  try {
    const { user, error: authError, supabase } = await getAuthenticatedUser(req);
    if (!user || authError || !supabase) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please sign in to use Connor Scanner.' },
        { status: 401 }
      );
    }

    const contentType = req.headers.get('content-type') || '';
    let inputText = '';
    let uploadedFiles = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData().catch(() => null);
      if (!formData) {
        return NextResponse.json(
          { success: false, error: 'Invalid multipart upload.' },
          { status: 400 }
        );
      }
      inputText = String(formData.get('text') || '');
      uploadedFiles = await readMultipartFiles(formData, 'files');
    } else {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        return NextResponse.json(
          { success: false, error: 'Invalid request body. Provide { text } or upload file(s).' },
          { status: 400 }
        );
      }
      inputText = String(body.text || '');
    }

    const extraction = await extractUploadedAttachments(uploadedFiles);
    if (extraction.errors.length > 0 && extraction.attachments.length === 0) {
      return NextResponse.json(
        { success: false, error: extraction.errors[0] },
        { status: 400 }
      );
    }

    const combinedText = [inputText.trim(), extraction.combinedText].filter(Boolean).join('\n\n');
    if (!combinedText && extraction.attachments.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Paste a suspicious link, SMS/WhatsApp message, UPI ID, phone number, or attach a file to scan.',
        },
        { status: 400 }
      );
    }

    if (combinedText.length > 25000) {
      return NextResponse.json(
        { success: false, error: 'Submitted text exceeds maximum scan length of 25,000 characters.' },
        { status: 400 }
      );
    }

    const report = await analyzeSuspiciousContentDeep(combinedText, { timeoutMs: 4500 });

    return NextResponse.json(
      {
        success: true,
        report: {
          hasIndicators: report.hasIndicators,
          riskScore: report.riskScore,
          riskLevel: report.riskLevel,
          riskLabel: report.riskLabel,
          urls: report.urls,
          upiIds: report.upiIds,
          smsHeaders: report.smsHeaders,
          phones: report.phones,
          findings: report.findings,
          intel: report.intel || null,
          sensitiveWarning: Boolean(report.sensitiveWarning || extraction.sensitiveWarning),
          redactedTypes: report.redactedTypes,
          summaryPromptText: report.summaryPromptText,
        },
        attachments: extraction.attachments,
        extractedPreview: extraction.combinedText ? extraction.combinedText.slice(0, 1800) : '',
        blockedExecutables: extraction.blockedExecutables,
        warnings: extraction.errors,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[API /api/scan] Scan Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to inspect input safely.' },
      { status: 500 }
    );
  }
}
