"use client";

import { Fragment, type ReactNode } from "react";

const FENCE_SOURCE = "```(?:[a-zA-Z0-9_+-]+)?\\r?\\n?([\\s\\S]*?)```";
const INLINE_SOURCE = "(`[^`\\n]+`|https?:\\/\\/[^\\s<]+)";

function splitTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = "";
  while (url.length > 0 && /[.,;:!?)]$/.test(url)) {
    // Keep balanced closing parens (e.g. Wikipedia URLs).
    if (url.endsWith(")")) {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes <= opens) break;
    }
    trailing = url.slice(-1) + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}

function isSafeHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function renderInline(text: string, own: boolean, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = new RegExp(INLINE_SOURCE, "g");
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={`${keyPrefix}-t-${lastIndex}`}>{text.slice(lastIndex, match.index)}</Fragment>);
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${match.index}`}
          className={`rounded px-1.5 py-0.5 font-mono text-[0.8125rem] ${
            own
              ? "bg-primary-foreground/15 text-primary-foreground"
              : "border border-border/70 bg-background/80 text-foreground"
          }`}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const { url, trailing } = splitTrailingPunctuation(token);
      if (isSafeHttpUrl(url)) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${match.index}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={`break-all underline underline-offset-2 transition-opacity hover:opacity-80 ${
              own ? "text-primary-foreground" : "text-primary"
            }`}
          >
            {url}
          </a>,
        );
        if (trailing) nodes.push(<Fragment key={`${keyPrefix}-p-${match.index}`}>{trailing}</Fragment>);
      } else {
        nodes.push(<Fragment key={`${keyPrefix}-u-${match.index}`}>{token}</Fragment>);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`${keyPrefix}-end`}>{text.slice(lastIndex)}</Fragment>);
  }

  return nodes;
}

export function MessageContent({ content, own }: { content: string; own: boolean }) {
  const parts: ReactNode[] = [];
  const fencePattern = new RegExp(FENCE_SOURCE, "g");
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fencePattern.exec(content)) !== null) {
    const before = content.slice(lastIndex, match.index);
    if (before) {
      parts.push(
        <p key={`txt-${lastIndex}`} className="whitespace-pre-wrap break-words text-sm leading-6">
          {renderInline(before, own, `txt-${lastIndex}`)}
        </p>,
      );
    }

    const code = (match[1] ?? "").replace(/\r?\n$/, "");
    parts.push(
      <pre
        key={`pre-${match.index}`}
        className={`my-1.5 overflow-x-auto rounded-lg px-3 py-2 font-mono text-xs leading-5 ${
          own
            ? "border border-primary-foreground/20 bg-primary-foreground/12 text-primary-foreground"
            : "border border-border bg-background/85 text-foreground"
        }`}
      >
        <code>{code}</code>
      </pre>,
    );

    lastIndex = match.index + match[0].length;
  }

  const tail = content.slice(lastIndex);
  if (tail) {
    parts.push(
      <p key={`txt-${lastIndex}`} className="whitespace-pre-wrap break-words text-sm leading-6">
        {renderInline(tail, own, `txt-${lastIndex}`)}
      </p>,
    );
  }

  return <div className="space-y-1">{parts}</div>;
}
