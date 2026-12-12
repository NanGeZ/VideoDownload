import { JsonLdData } from '@/lib/seo';

/** 将 Schema.org 结构化数据注入页面（与页面可见内容保持一致） */
export function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JsonLdData(data) }}
    />
  );
}
