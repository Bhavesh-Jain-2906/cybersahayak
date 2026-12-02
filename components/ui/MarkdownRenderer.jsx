'use client';

import React from 'react';

/**
 * A lightweight, safe, zero-dependency Markdown renderer for Connor chat bubbles.
 * Handles headings, bold, italics, code blocks, lists, blockquotes, links, and line breaks.
 */
export default function MarkdownRenderer({ content = '' }) {
  if (!content) return null;

  // Split by code blocks first
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200 min-w-0 max-w-full break-words">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          // Code block
          const lines = part.slice(3, -3).trim().split('\n');
          const language = lines[0].match(/^[a-zA-Z0-9_-]+$/) ? lines[0] : '';
          const code = (language ? lines.slice(1) : lines).join('\n');

          return (
            <div key={index} className="my-2.5 overflow-hidden rounded-xl border border-slate-700/60 dark:border-white/10 bg-slate-900 dark:bg-[#0B0914]/80 text-slate-100">
              {language && (
                <div className="flex items-center justify-between border-b border-slate-800 dark:border-white/10 px-3.5 py-1.5 text-xs font-mono text-slate-400 dark:text-purple-300 bg-slate-800/50 dark:bg-black/40">
                  <span>{language}</span>
                </div>
              )}
              <pre className="overflow-x-auto p-3.5 text-xs font-mono leading-normal text-purple-100">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        // Regular markdown text
        return <FormattedBlock key={index} text={part} />;
      })}
    </div>
  );
}

const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const HR_RE = /^([-*_])\1{2,}$/;
const TOP_ORDERED_RE = /^\d+[.)]\s+(.*)$/;
const TOP_UNORDERED_RE = /^[-*•]\s+(.*)$/;
const NESTED_ITEM_RE = /^\s{2,}(?:[-*•]|\d+[.)])\s+(.*)$/;

function isTableSeparatorLine(line) {
  const cleaned = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = cleaned.split('|');
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function splitTableRow(line) {
  const cleaned = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return cleaned.split('|').map((cell) => cell.trim());
}

/**
 * Parses markdown lines into headings, horizontal rules, blockquotes, tables, lists, and paragraphs
 * even when adjacent blocks are separated by a single newline.
 */
function parseMarkdownBlocks(rawText) {
  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let paraLines = [];

  const flushParagraph = () => {
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
      paraLines = [];
    }
  };

  let idx = 0;
  while (idx < rawLines.length) {
    const line = rawLines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      idx += 1;
      continue;
    }

    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      flushParagraph();
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
      idx += 1;
      continue;
    }

    if (HR_RE.test(trimmed)) {
      flushParagraph();
      blocks.push({ type: 'hr' });
      idx += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      flushParagraph();
      const quoteLines = [];
      while (idx < rawLines.length && rawLines[idx].trim().startsWith('>')) {
        quoteLines.push(rawLines[idx].trim().replace(/^>\s?/, ''));
        idx += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    const next = idx + 1 < rawLines.length ? rawLines[idx + 1].trim() : '';
    if (trimmed.includes('|') && isTableSeparatorLine(next)) {
      flushParagraph();
      const headers = splitTableRow(line);
      idx += 2;
      const rows = [];
      while (idx < rawLines.length && rawLines[idx].trim().includes('|')) {
        rows.push(splitTableRow(rawLines[idx]));
        idx += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    const isOrdered = TOP_ORDERED_RE.test(line);
    const isUnordered = TOP_UNORDERED_RE.test(line);
    if (isOrdered || isUnordered) {
      flushParagraph();
      const ordered = isOrdered;
      const itemRe = ordered ? TOP_ORDERED_RE : TOP_UNORDERED_RE;
      const items = [];

      while (idx < rawLines.length) {
        const curLine = rawLines[idx];
        const curTrimmed = curLine.trim();
        if (!curTrimmed) break;

        const topMatch = curLine.match(itemRe);
        if (topMatch) {
          items.push({ text: topMatch[1], subItems: [] });
          idx += 1;
          continue;
        }

        const nestedMatch = curLine.match(NESTED_ITEM_RE);
        if (nestedMatch && items.length > 0) {
          items[items.length - 1].subItems.push(nestedMatch[1]);
          idx += 1;
          continue;
        }

        // Handle indented continuation lines inside the active list item
        if (/^\s{2,}\S/.test(curLine) && items.length > 0) {
          items[items.length - 1].text += ` ${curTrimmed}`;
          idx += 1;
          continue;
        }

        break;
      }

      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    paraLines.push(trimmed);
    idx += 1;
  }

  flushParagraph();
  return blocks;
}

const HEADING_CLASSES = {
  1: 'text-xl font-bold text-slate-900 dark:text-white mt-4 mb-2',
  2: 'text-lg font-bold text-slate-900 dark:text-white mt-4 mb-2',
  3: 'text-base font-semibold text-slate-900 dark:text-purple-100 mt-3.5 mb-1.5',
  4: 'text-sm font-semibold text-slate-900 dark:text-purple-200 mt-3 mb-1',
};

function FormattedBlock({ text }) {
  const blocks = parseMarkdownBlocks(text);

  return (
    <>
      {blocks.map((block, bIdx) => {
        if (block.type === 'table') {
          return (
            <div
              key={bIdx}
              className="my-3 overflow-x-auto max-w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#120E1D]/60"
            >
              <table className="w-full text-left border-collapse text-xs md:text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-purple-500/10">
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-purple-100 whitespace-normal break-words"
                      >
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-slate-100/50 dark:hover:bg-white/5 transition-colors"
                    >
                      {block.headers.map((_, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-3.5 py-2.5 text-slate-700 dark:text-zinc-200 align-top leading-relaxed whitespace-normal break-words"
                        >
                          {renderInline(row[cIdx] || '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'heading') {
          const HeadingTag = block.level === 1 ? 'h2' : block.level === 2 ? 'h3' : block.level === 3 ? 'h4' : 'h5';
          return (
            <HeadingTag key={bIdx} className={HEADING_CLASSES[block.level] || HEADING_CLASSES[3]}>
              {renderInline(block.text)}
            </HeadingTag>
          );
        }

        if (block.type === 'hr') {
          return <hr key={bIdx} className="my-3 border-slate-200 dark:border-white/10" />;
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={bIdx}
              className="border-l-4 border-[#6366F1] dark:border-purple-400 bg-indigo-50/60 dark:bg-purple-500/10 px-3.5 py-2 text-xs md:text-sm italic text-slate-700 dark:text-purple-100 rounded-r-lg"
            >
              {block.lines.map((line, lIdx) => (
                <React.Fragment key={lIdx}>
                  {lIdx > 0 && <br />}
                  {renderInline(line)}
                </React.Fragment>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          const listStyle = block.ordered ? 'list-decimal' : 'list-disc';
          return (
            <ListTag
              key={bIdx}
              className={`${listStyle} list-outside space-y-1.5 my-1.5 pl-5 text-slate-800 dark:text-zinc-200`}
            >
              {block.items.map((item, i) => (
                <li key={i} className="leading-relaxed">
                  <span>{renderInline(item.text)}</span>
                  {item.subItems.length > 0 && (
                    <ul className="list-disc list-outside space-y-1 mt-1 pl-4 text-slate-700 dark:text-zinc-300">
                      {item.subItems.map((sub, sIdx) => (
                        <li key={sIdx}>{renderInline(sub)}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ListTag>
          );
        }

        return (
          <p key={bIdx} className="leading-relaxed">
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

function renderInline(text) {
  const tokens = [];
  const pattern = /(\*\*.*?\*\*|\*[^*\n]+?\*|`[^`\n]+?`|\[[^\]]+?\]\([^)]+?\))/g;
  let match;
  let lastIndex = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', val: text.substring(lastIndex, match.index) });
    }

    const m = match[0];
    if (m.startsWith('**') && m.endsWith('**')) {
      tokens.push({ type: 'bold', val: m.slice(2, -2) });
    } else if (m.startsWith('*') && m.endsWith('*')) {
      tokens.push({ type: 'italic', val: m.slice(1, -1) });
    } else if (m.startsWith('`') && m.endsWith('`')) {
      tokens.push({ type: 'code', val: m.slice(1, -1) });
    } else if (m.startsWith('[') && m.includes('](') && m.endsWith(')')) {
      const splitIdx = m.lastIndexOf('](');
      tokens.push({ type: 'link', text: m.slice(1, splitIdx), url: m.slice(splitIdx + 2, -1) });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', val: text.substring(lastIndex) });
  }

  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'bold':
        return <strong key={idx} className="font-semibold text-slate-900 dark:text-white">{token.val}</strong>;
      case 'italic':
        return <em key={idx} className="italic text-slate-700 dark:text-purple-200">{token.val}</em>;
      case 'code':
        return (
          <code key={idx} className="rounded bg-indigo-50/80 dark:bg-purple-500/15 px-1.5 py-0.5 font-mono text-xs text-indigo-700 dark:text-purple-200 border border-indigo-200/80 dark:border-purple-400/25">
            {token.val}
          </code>
        );
      case 'link': {
        const rawUrl = (token.url || '').trim();
        // Prevent javascript:, data:, and other malicious URL protocols
        const isSafeProtocol = /^(https?:\/\/|tel:|mailto:|\/|#)/i.test(rawUrl);
        const safeHref = isSafeProtocol ? rawUrl : '#';

        return (
          <a
            key={idx}
            href={safeHref}
            target={safeHref.startsWith('http') ? '_blank' : undefined}
            rel={safeHref.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="text-[#6366F1] dark:text-purple-300 underline underline-offset-2 hover:text-indigo-800 dark:hover:text-purple-200 font-medium transition-colors"
          >
            {token.text}
          </a>
        );
      }
      default:
        return <span key={idx}>{token.val}</span>;
    }
  });
}
