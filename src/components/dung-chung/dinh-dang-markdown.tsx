"use client";

import React from "react";

// Xử lý các định dạng inline: bold (**), italic (*), code (`)
function formatInline(text: string): React.ReactNode[] {
  // Tách theo code blocks trước: `code`
  const codeParts = text.split(/(`[^`]+`)/g);

  return codeParts.map((codePart, cIdx) => {
    if (codePart.startsWith("`") && codePart.endsWith("`") && codePart.length > 2) {
      return (
        <code
          key={`code-${cIdx}`}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-200/80 dark:bg-slate-700/80 text-emerald-700 dark:text-emerald-400 font-mono text-[11px] sm:text-xs"
        >
          {codePart.slice(1, -1)}
        </code>
      );
    }

    // Tách bold: **bold**
    const boldParts = codePart.split(/(\*\*[^*]+\*\*)/g);
    return boldParts.map((boldPart, bIdx) => {
      if (boldPart.startsWith("**") && boldPart.endsWith("**") && boldPart.length > 4) {
        return (
          <strong
            key={`bold-${cIdx}-${bIdx}`}
            className="font-bold text-slate-900 dark:text-slate-100"
          >
            {boldPart.slice(2, -2)}
          </strong>
        );
      }

      // Tách links: [label](url) trước italic
      const linkParts = boldPart.split(/(\[[^\]]+\]\([^)]+\))/g);
      return linkParts.map((linkPart, lIdx) => {
        const linkMatch = linkPart.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (linkMatch) {
          const label = linkMatch[1];
          const href = linkMatch[2].trim();
          const isSafeUrl =
            href.startsWith("https://") || href.startsWith("http://") || href.startsWith("/");
          if (isSafeUrl) {
            return (
              <a
                key={`link-${cIdx}-${bIdx}-${lIdx}`}
                href={href}
                target={href.startsWith("/") ? undefined : "_blank"}
                rel={href.startsWith("/") ? undefined : "noopener noreferrer"}
                className="font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-800 dark:hover:text-emerald-300 break-all"
              >
                {label}
              </a>
            );
          }
          return label;
        }

        // Tách italic: *italic*
        const italicParts = linkPart.split(/(\*[^*]+\*)/g);
        return italicParts.map((italicPart, iIdx) => {
          if (italicPart.startsWith("*") && italicPart.endsWith("*") && italicPart.length > 2) {
            return (
              <em key={`italic-${cIdx}-${bIdx}-${lIdx}-${iIdx}`} className="italic text-slate-600 dark:text-slate-300">
                {italicPart.slice(1, -1)}
              </em>
            );
          }
          return italicPart;
        });
      });
    });
  });
}

interface FormattedMarkdownProps {
  content: string;
  className?: string;
}

export function FormattedMarkdown({ content, className = "" }: FormattedMarkdownProps) {
  if (!content) return null;

  const rawLines = content.split("\n");
  const elements: React.ReactNode[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    // 1. Kiểm tra bảng Markdown: dòng bắt đầu bằng | và chứa |
    if (trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.includes("|")) {
      const tableRows: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith("|") && rawLines[i].trim().endsWith("|")) {
        tableRows.push(rawLines[i].trim());
        i++;
      }

      if (tableRows.length >= 2) {
        // Dòng header
        const headerCells = tableRows[0]
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());

        // Dòng phân cách |:---|:---|
        let startIndex = 1;
        if (tableRows[1] && tableRows[1].includes("---")) {
          startIndex = 2;
        }

        const bodyRows = tableRows.slice(startIndex).map((row) =>
          row
            .slice(1, -1)
            .split("|")
            .map((c) => c.trim())
        );

        elements.push(
          <div key={`table-${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  {headerCells.map((hc, hIdx) => (
                    <th key={hIdx} className="px-3 py-2 whitespace-nowrap">
                      {formatInline(hc)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white/70 dark:bg-slate-900/60">
                {bodyRows.map((r, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-slate-50/50 dark:bg-slate-800/30" : ""}>
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-1.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {formatInline(cell)}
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
    }

    // 2. Đường kẻ ngang
    if (trimmed === "---" || trimmed === "***" || trimmed === "___") {
      elements.push(<hr key={`hr-${i}`} className="my-2 border-slate-200 dark:border-slate-700" />);
      i++;
      continue;
    }

    // 3. Tiêu đề Headers (###, ##, #)
    if (trimmed.startsWith("### ")) {
      elements.push(
        <h4 key={`h3-${i}`} className="font-bold text-slate-900 dark:text-white pt-2 pb-0.5 text-xs sm:text-sm flex items-center gap-1.5 text-emerald-800 dark:text-emerald-400">
          {formatInline(trimmed.replace(/^###\s*/, ""))}
        </h4>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      elements.push(
        <h3 key={`h2-${i}`} className="font-extrabold text-slate-900 dark:text-white pt-2.5 pb-1 text-sm sm:text-base text-emerald-700 dark:text-emerald-300">
          {formatInline(trimmed.replace(/^##\s*/, ""))}
        </h3>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      elements.push(
        <h2 key={`h1-${i}`} className="font-extrabold text-slate-900 dark:text-white pt-3 pb-1 text-base sm:text-lg">
          {formatInline(trimmed.replace(/^#\s*/, ""))}
        </h2>
      );
      i++;
      continue;
    }

    // 4. Blockquote (> text)
    if (trimmed.startsWith("> ")) {
      elements.push(
        <div key={`quote-${i}`} className="my-1.5 pl-3 py-1 border-l-3 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-slate-700 dark:text-slate-300 text-xs sm:text-sm rounded-r-lg">
          {formatInline(trimmed.replace(/^>\s*/, ""))}
        </div>
      );
      i++;
      continue;
    }

    // 5. Danh sách dấu chấm (Bullet list: -, *, +)
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("+ ")) {
      elements.push(
        <div key={`bullet-${i}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0 mt-0.5">•</span>
          <div className="flex-1 text-xs sm:text-sm leading-relaxed">{formatInline(trimmed.slice(2))}</div>
        </div>
      );
      i++;
      continue;
    }

    // 6. Danh sách có số (Numbered list: 1., 2.)
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      elements.push(
        <div key={`num-${i}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="font-bold text-emerald-700 dark:text-emerald-400 text-xs shrink-0 mt-0.5">{numMatch[1]}.</span>
          <div className="flex-1 text-xs sm:text-sm leading-relaxed">{formatInline(numMatch[2])}</div>
        </div>
      );
      i++;
      continue;
    }

    // 7. Dòng trống
    if (!trimmed) {
      elements.push(<div key={`empty-${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    // 8. Dòng văn bản bình thường
    elements.push(
      <p key={`p-${i}`} className="text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
        {formatInline(line)}
      </p>
    );
    i++;
  }

  return <div className={`space-y-1 ${className}`}>{elements}</div>;
}
