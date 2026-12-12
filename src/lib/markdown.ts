import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

marked.setOptions({ gfm: true, breaks: true });

/** Markdown → 安全 HTML（服务端渲染，用户内容统一消毒，防 XSS） */
export function renderMarkdown(markdown: string | null | undefined) {
  if (!markdown) return '';
  const raw = marked.parse(markdown, { async: false }) as string;
  return sanitizeHtml(raw, {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li',
      'blockquote', 'pre', 'code', 'em', 'strong', 'del', 'a', 'img', 'table',
      'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'span',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title', 'loading'],
      th: ['align'],
      td: ['align'],
      code: ['class'],
      span: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }),
      img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }),
    },
  });
}

export interface TocItem {
  level: number;
  text: string;
  id: string;
}

/** 提取标题目录（用于文章右侧目录导航与 GEO 结构化） */
export function extractToc(markdown: string | null | undefined): TocItem[] {
  if (!markdown) return [];
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  for (const line of markdown.split('\n')) {
    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    const text = match[2].replace(/[*`_]/g, '').trim();
    const base = text.toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '');
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    items.push({ level: match[1].length, text, id: count > 1 ? `${base}-${count}` : base });
  }
  return items;
}
