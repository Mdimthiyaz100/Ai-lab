'use client';

import React from 'react';
import { Code2, Cpu, Database, Cloud, Wrench, Layers } from 'lucide-react';
import { TechnologyBadge } from './TechnologyBadge';

interface AnswerContentProps {
  content: string;
}

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('language') || lower.includes('frontend')) {
    return <Code2 className="h-4 w-4 text-[#7C3AED]" />;
  }
  if (lower.includes('database') || lower.includes('storage')) {
    return <Database className="h-4 w-4 text-[#7C3AED]" />;
  }
  if (lower.includes('cloud') || lower.includes('deploy')) {
    return <Cloud className="h-4 w-4 text-[#7C3AED]" />;
  }
  if (lower.includes('ai') || lower.includes('llm') || lower.includes('ml')) {
    return <Cpu className="h-4 w-4 text-[#7C3AED]" />;
  }
  if (lower.includes('tool')) {
    return <Wrench className="h-4 w-4 text-[#7C3AED]" />;
  }
  return <Layers className="h-4 w-4 text-[#7C3AED]" />;
}

function renderInline(text: string): React.ReactNode[] {
  // Tokenize bold (**...**), italic (*...*), inline code (`...`), and citations ([1])
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\d+\])/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-purple-50 px-1.5 py-0.5 font-mono text-[12px] text-[#7C3AED]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^\[\d+\]$/.test(part)) {
      const num = part.slice(1, -1);
      return (
        <a
          key={idx}
          href={`#rag-source-${num}`}
          className="mx-0.5 inline-flex items-center rounded-md bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-[#7C3AED] hover:bg-purple-200"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function tryParseTechCategories(lines: string[]) {
  const categories: Array<{ title: string; items: string[] }> = [];
  for (const line of lines) {
    const match = line.match(
      /^(?:[-*•]\s+)?(?:\*\*)?([A-Za-z0-9 &/+()-]{2,40})(?:\*\*)?:\s+(.+)$/
    );
    if (!match) return null;
    const title = match[1].trim();
    const rawItems = match[2]
      .split(/,|·|\|/)
      .map((s) => s.replace(/\*\*/g, '').trim())
      .filter(Boolean);
    if (rawItems.length < 2) return null;
    categories.push({ title, items: rawItems });
  }
  return categories.length >= 2 ? categories : null;
}

export function AnswerContent({ content }: AnswerContentProps) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      elements.push(
        <div
          key={`code-${i}`}
          className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100"
        >
          {lang && (
            <div className="border-b border-slate-800 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Headings
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h3
          key={`h3-${i}`}
          className="mt-3 mb-1 text-sm font-semibold text-slate-900"
        >
          {renderInline(trimmed.slice(4))}
        </h3>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      elements.push(
        <h2
          key={`h2-${i}`}
          className="mt-3.5 mb-1.5 text-base font-semibold text-slate-900"
        >
          {renderInline(trimmed.slice(3))}
        </h2>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      elements.push(
        <h1
          key={`h1-${i}`}
          className="mt-4 mb-2 text-lg font-bold text-slate-900"
        >
          {renderInline(trimmed.slice(2))}
        </h1>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 border-l-2 border-[#7C3AED] bg-purple-50/50 py-1.5 pl-3 text-xs italic text-slate-700"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>
      );
      i += 1;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|/.test(lines[i + 1])
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|')) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      elements.push(
        <div
          key={`tbl-${i}`}
          className="my-2.5 overflow-x-auto rounded-xl border border-purple-100"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-purple-50/70 text-slate-800">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-3 py-2 font-semibold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-50 bg-white">
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-700">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet list (with smart tech-stack card detection)
    if (/^[-*•]\s+/.test(trimmed)) {
      const listLines: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        listLines.push(lines[i].trim());
        i += 1;
      }

      const techCards = tryParseTechCategories(listLines);
      if (techCards) {
        elements.push(
          <div
            key={`cards-${i}`}
            className="my-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {techCards.map((cat) => (
              <div
                key={cat.title}
                className="rounded-xl border border-purple-100/90 bg-white/90 p-3 shadow-2xs"
              >
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-900">
                  {getCategoryIcon(cat.title)}
                  <span>{cat.title}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cat.items.map((item) => (
                    <TechnologyBadge key={item} name={item} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      } else {
        elements.push(
          <ul
            key={`ul-${i}`}
            className="my-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700"
          >
            {listLines.map((l, idx) => (
              <li key={idx}>{renderInline(l.replace(/^[-*•]\s+/, ''))}</li>
            ))}
          </ul>
        );
      }
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const listLines: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listLines.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol
          key={`ol-${i}`}
          className="my-1.5 list-decimal space-y-1 pl-5 text-sm text-slate-700"
        >
          {listLines.map((l, idx) => (
            <li key={idx}>{renderInline(l)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    elements.push(
      <p key={`p-${i}`} className="my-1.5 text-sm leading-relaxed text-slate-700">
        {renderInline(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-1">{elements}</div>;
}
