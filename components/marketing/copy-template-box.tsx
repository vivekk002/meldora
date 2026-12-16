"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Interactive copy-and-download box for public Markdown and CSV engineering templates. */
export function CopyTemplateBox({
  label,
  content,
  fileName,
  csvContent,
  csvFileName,
}: {
  label: string;
  content: string;
  fileName?: string;
  csvContent?: string;
  csvFileName?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/35 px-4 py-2.5">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()}>
            {copied ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            <span>{copied ? "Copied" : "Copy Markdown"}</span>
          </Button>
          {fileName && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => triggerDownload(fileName, content, "text/markdown;charset=utf-8")}
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Download .md</span>
            </Button>
          )}
          {csvContent && csvFileName && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => triggerDownload(csvFileName, csvContent, "text/csv;charset=utf-8")}
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Download .csv</span>
            </Button>
          )}
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? "Template copied to clipboard." : ""}
      </span>
      <pre
        tabIndex={0}
        aria-label={label}
        className="overflow-x-auto whitespace-pre-wrap break-words p-5 text-sm leading-7 focus-visible:outline-2 focus-visible:outline-ring sm:p-6"
      >
        <code>{content}</code>
      </pre>
    </div>
  );
}
