import { renderMarkdown } from '@/lib/markdown';

/** 服务端渲染 Markdown 正文（已消毒的 HTML） */
export function MarkdownBody({ content, className = '' }: { content: string | null | undefined; className?: string }) {
  return (
    <div
      className={`md-body ${className}`}
      dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
    />
  );
}
