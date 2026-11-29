import React from 'react';

/**
 * Cleanly renders RovaFlow AI output with zero raw markdown symbols (*, **, >, #, `, ---)
 * and renders any markdown table as a clean HTML table with continuous straight lines.
 */

function isTableSeparatorLine(line: string): boolean {
  const t = line.trim();
  if (!t.includes('-')) return false;
  // Matches lines like |---|---| or ---|--- or | :---: | ---: |
  return /^\|?[\s:|-]+\|?$/.test(t) && t.replace(/[\s|:]/g, '').length >= 2;
}

function isTableRow(line: string): boolean {
  const t = line.trim();
  if (!t.includes('|')) return false;
  // Ignore single pipe in normal prose unless it has at least 2 cells
  const cells = splitTableCells(t);
  return cells.length >= 2;
}

function splitTableCells(line: string): string[] {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

/**
 * Parses inline formatting (**bold**, *italic*, `code`) and strips any leftover stray
 * markdown symbols (*, _, `, >, #) so they never leak into rendered text.
 */
function renderInline(raw: string): React.ReactNode[] {
  // Remove stray leading/trailing blockquote or heading markers if any remain
  const cleaned = raw
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*>+\s?/, '');

  // Tokenize **bold**, __bold__, *italic*, `code`
  const tokenRegex = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|`[^`]+`)/g;
  const parts = cleaned.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if ((part.startsWith('**') && part.endsWith('**')) || (part.startsWith('__') && part.endsWith('__'))) {
      const inner = part.slice(2, -2).replace(/[*`]/g, '');
      return (
        <strong key={idx} style={{ fontWeight: 700 }}>
          {inner}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      const inner = part.slice(1, -1).replace(/[*`]/g, '');
      return (
        <em key={idx} style={{ fontStyle: 'italic' }}>
          {inner}
        </em>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <span
          key={idx}
          style={{
            fontFamily: 'monospace',
            fontSize: '0.92em',
            padding: '1px 5px',
            borderRadius: 4,
            background: 'rgba(128, 128, 128, 0.14)',
          }}
        >
          {part.slice(1, -1)}
        </span>
      );
    }

    // Strip any stray unmatched *, `, or leading > symbols from plain text segments
    const sanitized = part
      .replace(/\*+/g, '')
      .replace(/`+/g, '')
      .replace(/(^|\s)>+(\s|$)/g, ' ');

    return <React.Fragment key={idx}>{sanitized}</React.Fragment>;
  });
}

interface Props {
  content: string;
}

export default function FormattedAiMessage({ content }: Props) {
  if (!content) return null;

  // Strip fenced code block markers (```markdown, ```, etc.) cleanly
  const normalized = content
    .replace(/\r\n/g, '\n')
    .replace(/^```[a-zA-Z0-9_-]*\s*$/gm, '');

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Blank line -> vertical spacing
    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} style={{ height: 6 }} />);
      i += 1;
      continue;
    }

    // 2. Markdown Table Block -> Clean HTML table with continuous straight lines
    if (isTableRow(line)) {
      const tableLines: string[] = [];
      let j = i;
      while (j < lines.length && (isTableRow(lines[j]) || isTableSeparatorLine(lines[j]))) {
        tableLines.push(lines[j]);
        j += 1;
      }

      const hasSeparator = tableLines.some((l) => isTableSeparatorLine(l));
      if (hasSeparator || tableLines.length >= 2) {
        const dataRows = tableLines.filter((l) => !isTableSeparatorLine(l)).map(splitTableCells);
        const headerRow = dataRows[0] || [];
        const bodyRows = dataRows.slice(1);
        const colCount = Math.max(headerRow.length, ...bodyRows.map((r) => r.length), 1);

        blocks.push(
          <div
            key={`tbl-${i}`}
            style={{
              width: '100%',
              overflowX: 'auto',
              margin: '10px 0',
              borderRadius: 6,
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                borderSpacing: 0,
                fontSize: 12.5,
                lineHeight: 1.45,
                border: '1px solid var(--bg-border)',
              }}
            >
              <thead>
                <tr style={{ background: 'var(--bg-elevated)' }}>
                  {Array.from({ length: colCount }, (_, cIdx) => (
                    <th
                      key={cIdx}
                      style={{
                        padding: '8px 10px',
                        textAlign: 'left',
                        fontWeight: 700,
                        border: '1px solid var(--bg-border)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderInline(headerRow[cIdx] || '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {Array.from({ length: colCount }, (_, cIdx) => (
                      <td
                        key={cIdx}
                        style={{
                          padding: '7px 10px',
                          border: '1px solid var(--bg-border)',
                          verticalAlign: 'top',
                        }}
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

        i = j;
        continue;
      }
    }

    // 3. Horizontal rule (---, ***, ___) -> Continuous straight line
    if (/^([-*_]){3,}\s*$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr-${i}`}
          style={{
            border: 'none',
            borderTop: '1px solid var(--bg-border)',
            margin: '10px 0',
          }}
        />
      );
      i += 1;
      continue;
    }

    // 4. Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const fontSize = level <= 2 ? 15 : 14;
      blocks.push(
        <div
          key={`hd-${i}`}
          style={{
            fontSize,
            fontWeight: 700,
            marginTop: 8,
            marginBottom: 4,
            lineHeight: 1.35,
          }}
        >
          {renderInline(headingMatch[2])}
        </div>
      );
      i += 1;
      continue;
    }

    // 5. Blockquote (> text) -> Clean left-bordered callout without '>'
    if (/^>+\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      let j = i;
      while (j < lines.length && /^>+\s?/.test(lines[j].trim())) {
        quoteLines.push(lines[j].trim().replace(/^>+\s?/, ''));
        j += 1;
      }
      blocks.push(
        <div
          key={`bq-${i}`}
          style={{
            borderLeft: '3px solid var(--bg-border)',
            paddingLeft: 10,
            margin: '6px 0',
            color: 'var(--text-secondary)',
          }}
        >
          {quoteLines.map((ql, qIdx) => (
            <div key={qIdx}>{renderInline(ql)}</div>
          ))}
        </div>
      );
      i = j;
      continue;
    }

    // 6. Unordered bullet list (* , - , • , + )
    if (/^([•*+-])\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^([•*+-])\s+/, '');
      blocks.push(
        <div key={`ul-${i}`} style={{ display: 'flex', gap: 7, alignItems: 'flex-start', margin: '3px 0' }}>
          <span style={{ opacity: 0.7, fontSize: 13, lineHeight: '20px' }}>•</span>
          <span style={{ flex: 1 }}>{renderInline(itemText)}</span>
        </div>
      );
      i += 1;
      continue;
    }

    // 7. Numbered list (1. , 2. )
    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      blocks.push(
        <div key={`ol-${i}`} style={{ display: 'flex', gap: 7, alignItems: 'flex-start', margin: '3px 0' }}>
          <span style={{ fontWeight: 600, opacity: 0.85, minWidth: 18 }}>{orderedMatch[1]}.</span>
          <span style={{ flex: 1 }}>{renderInline(orderedMatch[2])}</span>
        </div>
      );
      i += 1;
      continue;
    }

    // 8. Standard paragraph line
    blocks.push(
      <div key={`p-${i}`} style={{ margin: '2px 0' }}>
        {renderInline(line)}
      </div>
    );
    i += 1;
  }

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{blocks}</div>;
}
