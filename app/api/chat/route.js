import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { runConnorWorkflow } from '@/lib/graph';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { extractUploadedAttachments, readMultipartFiles } from '@/lib/files/extractAttachment';
import { redactSensitiveSecrets } from '@/lib/security/indicatorAnalyzer';
import { analyzeSuspiciousContentDeep } from '@/lib/security/linkThreatIntel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Connor LangGraph Conversational API Endpoint with Supabase Auth & RLS
 *
 * POST /api/chat
 * Payload:
 * {
 *   "message": "Someone sent me a fake electricity bill SMS with a link",
 *   "history": [
 *     { "role": "user", "content": "Hi" },
 *     { "role": "assistant", "content": "Hello, how can I assist you?" }
 *   ],
 *   "conversationId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
 *   "clarificationsAsked": ["Did you click the link?"]
 * }
 */
export async function POST(req) {
  try {
    // 1. Authenticate User via Server-Side Supabase Session / JWT
    const { user, error: authError, supabase } = await getAuthenticatedUser(req);

    if (!user || authError || !supabase) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized. Please sign in to Connor to access the AI assistant.',
        },
        { status: 401 }
      );
    }

    let body = null;
    let uploadedFiles = [];
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData().catch(() => null);
      if (!formData) {
        return NextResponse.json(
          { success: false, error: 'Invalid multipart form payload.' },
          { status: 400 }
        );
      }
      const rawPayload = formData.get('payload');
      if (typeof rawPayload === 'string' && rawPayload.trim()) {
        try {
          body = JSON.parse(rawPayload);
        } catch {
          body = null;
        }
      } else {
        body = {
          message: String(formData.get('message') || ''),
          conversationId: formData.get('conversationId') || undefined,
        };
      }
      uploadedFiles = await readMultipartFiles(formData, 'files');
    } else {
      body = await req.json().catch(() => null);
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request body. Expected JSON object or multipart payload.',
        },
        { status: 400 }
      );
    }

    const { message, history = [], conversationId, clarificationsAsked = [] } = body;

    // 2. Process attached screenshots/documents (if provided) and validate message
    const extraction = await extractUploadedAttachments(uploadedFiles);
    if (extraction.errors.length > 0 && extraction.attachments.length === 0 && (!message || !String(message).trim())) {
      return NextResponse.json(
        { success: false, error: extraction.errors[0] },
        { status: 400 }
      );
    }
    if (extraction.errors.length > 0 && uploadedFiles.length > 0 && extraction.attachments.length === 0) {
      return NextResponse.json(
        { success: false, error: extraction.errors[0] },
        { status: 400 }
      );
    }

    const rawTypedMessage = typeof message === 'string' ? message.trim() : '';
    const hasValidAttachments = extraction.attachments.length > 0;

    if (!rawTypedMessage && !hasValidAttachments) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please enter a message or attach a screenshot/document to analyze.',
        },
        { status: 400 }
      );
    }

    const effectiveRawMessage =
      rawTypedMessage ||
      `Please analyze the attached file(s) (${extraction.attachments.map((a) => a.name).join(', ')}) for potential scams, suspicious links, or security risks and guide me on what to do next.`;

    if (effectiveRawMessage.length > 4000) {
      return NextResponse.json(
        {
          success: false,
          error: 'Message exceeds maximum allowed character length of 4000 characters.',
        },
        { status: 400 }
      );
    }

    const messageRedaction = redactSensitiveSecrets(effectiveRawMessage);
    const trimmedMessage = messageRedaction.sanitizedText;
    const titleSeed = rawTypedMessage || extraction.attachments[0]?.name || trimmedMessage;

    if (history && !Array.isArray(history)) {
      return NextResponse.json(
        {
          success: false,
          error: 'The "history" field must be an array of message objects { role, content }.',
        },
        { status: 400 }
      );
    }

    // Sanitize history array
    const sanitizedHistory = (Array.isArray(history) ? history : [])
      .slice(-20)
      .filter((m) => m && typeof m === 'object' && typeof m.content === 'string')
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content.slice(0, 4000),
      }));

    // Sanitize clarifications list
    const sanitizedClarifications = (Array.isArray(clarificationsAsked) ? clarificationsAsked : [])
      .filter((q) => typeof q === 'string' && q.trim().length > 0)
      .slice(-15);

    // 3. Conversation Ownership & Thread Isolation
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let targetConvId = typeof conversationId === 'string' && uuidRegex.test(conversationId.trim())
      ? conversationId.trim()
      : null;

    if (targetConvId) {
      // Query conversation within the authenticated user's RLS scope
      const { data: existingConv } = await supabase
        .from('conversations')
        .select('id, user_id, title')
        .eq('id', targetConvId)
        .maybeSingle();

      if (existingConv) {
        if (existingConv.user_id !== user.id) {
          return NextResponse.json(
            {
              success: false,
              error: 'Forbidden. You do not have permission to access or modify this conversation.',
            },
            { status: 403 }
          );
        }
      } else {
        // Not found in user's visible rows. Attempt to create with this ID.
        // If it already belongs to another user, PostgreSQL returns error 23505 (unique_violation).
        const newTitle = titleSeed.length > 34
          ? titleSeed.slice(0, 34) + '...'
          : titleSeed;

        const { data: createdConv, error: createErr } = await supabase
          .from('conversations')
          .insert([
            {
              id: targetConvId,
              user_id: user.id,
              title: newTitle,
            },
          ])
          .select('id')
          .single();

        if (createErr) {
          // If code 23505 or duplicate key violation, this conversation belongs to another user!
          if (
            createErr.code === '23505' ||
            createErr.message?.includes('duplicate key') ||
            createErr.message?.includes('unique constraint')
          ) {
            return NextResponse.json(
              {
                success: false,
                error: 'Forbidden. You do not have permission to access or modify this conversation.',
              },
              { status: 403 }
            );
          }

          console.error('[API /api/chat] Error creating initial conversation:', createErr.message);
          return NextResponse.json(
            {
              success: false,
              error: 'Failed to initialize conversation in database.',
            },
            { status: 500 }
          );
        }

        if (createdConv) {
          targetConvId = createdConv.id;
        }
      }
    } else {
      // No valid UUID conversation provided: generate a new one
      targetConvId = crypto.randomUUID();
      const newTitle = titleSeed.length > 34
        ? titleSeed.slice(0, 34) + '...'
        : titleSeed;

      const { data: createdConv, error: createErr } = await supabase
        .from('conversations')
        .insert([
          {
            id: targetConvId,
            user_id: user.id,
            title: newTitle,
          },
        ])
        .select('id')
        .single();

      if (createErr) {
        console.error('[API /api/chat] Error auto-generating conversation:', createErr.message);
      }
    }

    // 4. Save User Message in PostgreSQL (Strictly checked against RLS; binary files never stored in DB)
    const safeAttachmentMeta = extraction.attachments.map((att) => ({
      name: att.name,
      kind: att.kind,
      size: att.size,
    }));

    const { data: savedUserMsg, error: userMsgErr } = await supabase
      .from('messages')
      .insert([
        {
          conversation_id: targetConvId,
          role: 'user',
          content: trimmedMessage,
          metadata: {
            attachments: safeAttachmentMeta,
          },
        },
      ])
      .select('id, created_at')
      .single();

    if (userMsgErr) {
      console.error('[API /api/chat] Message insert blocked by RLS:', userMsgErr.message);
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. You do not have permission to add messages to this conversation.',
        },
        { status: 403 }
      );
    }

    // 5. Run Safe Pre-Click Indicator Scan across user text + extracted attachment content
    const combinedScanInput = [trimmedMessage, extraction.combinedText].filter(Boolean).join('\n\n');
    const scanReport = await analyzeSuspiciousContentDeep(combinedScanInput, { timeoutMs: 2500 });

    const compactScanReport = scanReport?.hasIndicators
      ? {
          hasIndicators: true,
          riskScore: scanReport.riskScore,
          riskLevel: scanReport.riskLevel,
          riskLabel: scanReport.riskLabel,
          urls: scanReport.urls,
          upiIds: scanReport.upiIds,
          smsHeaders: scanReport.smsHeaders,
          phones: scanReport.phones,
          findings: scanReport.findings,
          intel: scanReport.intel || null,
          sensitiveWarning: Boolean(scanReport.sensitiveWarning || extraction.sensitiveWarning),
        }
      : null;

    const persistAssistantTurn = async (workflowResult) => {
      const assistantMetadata = {
        ragUsed: Boolean(workflowResult.ragUsed),
        webUsed: Boolean(workflowResult.webUsed),
        retrievedSources: workflowResult.retrievedSources || [],
        webSources: workflowResult.webSources || [],
        intent: workflowResult.intent,
        clarificationsAsked: workflowResult.clarificationsAsked || [],
        scanReport: compactScanReport,
        attachmentsAnalyzed: safeAttachmentMeta,
        metadata: workflowResult.metadata || {},
      };

      const { data: savedAssistantMsg } = await supabase
        .from('messages')
        .insert([
          {
            conversation_id: targetConvId,
            role: 'assistant',
            content: workflowResult.response,
            metadata: assistantMetadata,
          },
        ])
        .select('id, created_at')
        .single();

      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', targetConvId);

      return {
        ...workflowResult,
        scanReport: compactScanReport,
        attachments: safeAttachmentMeta,
        conversationId: targetConvId,
        userMessageId: savedUserMsg?.id || null,
        assistantMessageId: savedAssistantMsg?.id || null,
      };
    };

    const acceptHeader = (req.headers.get('accept') || '').toLowerCase();
    const wantsStream = Boolean(body.stream) || acceptHeader.includes('text/event-stream');

    // 6a. Real-Time SSE Streaming Mode (Idea 7)
    if (wantsStream) {
      const encoder = new TextEncoder();
      const graphAbort = new AbortController();

      const sseStream = new ReadableStream({
        async start(controller) {
          let closed = false;
          const safeClose = () => {
            if (closed) return;
            closed = true;
            try {
              controller.close();
            } catch {}
          };

          const onClientAbort = () => {
            graphAbort.abort();
            safeClose();
          };
          req.signal?.addEventListener('abort', onClientAbort, { once: true });

          const sendEvent = (eventName, payload) => {
            if (closed || graphAbort.signal.aborted) return;
            try {
              const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
              controller.enqueue(encoder.encode(frame));
            } catch {
              closed = true;
            }
          };

          try {
            sendEvent('meta', {
              conversationId: targetConvId,
              userMessageId: savedUserMsg?.id || null,
              attachments: safeAttachmentMeta,
              scanReport: compactScanReport,
            });

            const result = await runConnorWorkflow({
              message: trimmedMessage,
              history: sanitizedHistory,
              conversationId: targetConvId,
              clarificationsAsked: sanitizedClarifications,
              attachmentContext: extraction.attachmentContext,
              scanReport: scanReport?.hasIndicators ? scanReport : null,
              signal: graphAbort.signal,
              onStage: (stage) => sendEvent('stage', { stage }),
              onToken: (text) => sendEvent('token', { text }),
            });

            if (graphAbort.signal.aborted) {
              if (result?.response?.trim()) {
                await persistAssistantTurn(result).catch(() => {});
              }
              safeClose();
              return;
            }

            const finalPayload = await persistAssistantTurn(result);
            sendEvent('done', finalPayload);
            safeClose();
          } catch (streamErr) {
            if (!graphAbort.signal.aborted) {
              console.error('[API /api/chat] Stream Error:', streamErr);
              const safeErrorMessage =
                streamErr?.message && !streamErr.message.includes('apiKey') && !streamErr.message.includes('sk-')
                  ? streamErr.message
                  : 'An unexpected error occurred while streaming your response.';
              sendEvent('error', { error: safeErrorMessage });
            }
            safeClose();
          } finally {
            req.signal?.removeEventListener('abort', onClientAbort);
          }
        },
        cancel() {
          graphAbort.abort();
        },
      });

      return new Response(sseStream, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    // 6b. Standard Backwards-Compatible JSON Execution
    const result = await runConnorWorkflow({
      message: trimmedMessage,
      history: sanitizedHistory,
      conversationId: targetConvId,
      clarificationsAsked: sanitizedClarifications,
      attachmentContext: extraction.attachmentContext,
      scanReport: scanReport?.hasIndicators ? scanReport : null,
    });

    const jsonPayload = await persistAssistantTurn(result);
    return NextResponse.json(jsonPayload, { status: 200 });
  } catch (error) {
    console.error('[API /api/chat] LangGraph Error:', error);
    const safeErrorMessage =
      error?.message && !error.message.includes('apiKey') && !error.message.includes('sk-')
        ? error.message
        : 'An unexpected error occurred while processing your request. Please try again.';

    return NextResponse.json(
      {
        success: false,
        error: safeErrorMessage,
      },
      { status: 500 }
    );
  }
}
