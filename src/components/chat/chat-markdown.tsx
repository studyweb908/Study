"use client";

import { memo, useEffect, useState, type ComponentType } from "react";
import type { Components } from "react-markdown";

type ChatMarkdownProps = {
  content: string;
};

type MarkdownRendererComponent = ComponentType<{ content: string }>;

const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => <p className="mb-3 break-words last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-3 list-disc space-y-1.5 pl-5 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1.5 pl-5 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li className="text-foreground/85">{children}</li>,
  strong: ({ children }) => (
    <span className="font-semibold text-foreground">{children}</span>
  ),
  h1: ({ children }) => (
    <h3 className="mb-2 mt-1 text-base font-semibold text-foreground">{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className="mb-2 mt-1 text-base font-semibold text-foreground">{children}</h3>
  ),
  h3: ({ children }) => (
    <h4 className="mb-2 mt-1 text-sm font-semibold text-foreground">{children}</h4>
  ),
  code: ({ className, children }) => {
    const inline = !className;
    if (inline) {
      return (
        <code className="break-words rounded-md border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-[13px] text-foreground">
          {children}
        </code>
      );
    }
    return (
      <code className="block overflow-x-auto rounded-xl border border-[var(--panel-border)] bg-[var(--canvas-bg)] p-3 font-mono text-[13px] text-foreground">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="mb-3 max-w-full overflow-x-auto last:mb-0">{children}</pre>
  ),
  table: ({ children }) => (
    <div className="my-3 w-full max-w-full overflow-x-auto rounded-xl border border-[var(--panel-border)]">
      <table className="w-full border-collapse text-left text-xs sm:text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-[var(--panel-border)] bg-[var(--panel-subtle)] text-xs font-semibold text-foreground">
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-foreground">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-t border-[var(--panel-divider)] px-3 py-2 align-top text-foreground/85">
      {children}
    </td>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className="break-all font-medium text-foreground underline underline-offset-4 hover:opacity-75"
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  ),
};

let cachedRenderer: MarkdownRendererComponent | null = null;
let loaderPromise: Promise<MarkdownRendererComponent> | null = null;

function loadMarkdownRenderer(): Promise<MarkdownRendererComponent> {
  if (cachedRenderer) return Promise.resolve(cachedRenderer);
  if (!loaderPromise) {
    loaderPromise = Promise.all([import("react-markdown"), import("remark-gfm")]).then(
      ([mdMod, gfmMod]) => {
        const ReactMarkdown = mdMod.default;
        const remarkPlugins = [gfmMod.default];
        const LoadedRenderer: MarkdownRendererComponent = function LoadedChatMarkdown({
          content,
        }) {
          return (
            <ReactMarkdown remarkPlugins={remarkPlugins} components={MARKDOWN_COMPONENTS}>
              {content}
            </ReactMarkdown>
          );
        };
        cachedRenderer = LoadedRenderer;
        return LoadedRenderer;
      }
    );
  }
  return loaderPromise;
}

export const ChatMarkdown = memo(function ChatMarkdown({ content }: ChatMarkdownProps) {
  const [Renderer, setRenderer] = useState<MarkdownRendererComponent | null>(() => cachedRenderer);

  useEffect(() => {
    if (Renderer) return;
    let active = true;
    void loadMarkdownRenderer().then((loaded) => {
      if (active) setRenderer(() => loaded);
    });
    return () => {
      active = false;
    };
  }, [Renderer]);

  return (
    <div className="chat-markdown min-w-0 max-w-full break-words text-[15px] leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
      {Renderer ? (
        <Renderer content={content} />
      ) : (
        <p className="mb-0 whitespace-pre-wrap break-words">{content}</p>
      )}
    </div>
  );
});

