import { db } from '@/lib/db';
import { absoluteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * llms.txt：面向 AI 检索系统的站点内容索引（辅助性文件，
 * 不构成被 AI 引用或收录的保证，详见 docs/SEO-GEO检查清单.md）。
 */
export async function GET() {
  const [species, articles, pages] = await Promise.all([
    db.species.findMany({ where: { status: 'PUBLISHED' }, orderBy: { sortOrder: 'asc' }, take: 30 }),
    db.article.findMany({ where: { status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take: 20 }),
    db.page.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, title: true, summary: true } }),
  ]);

  const lines = [
    '# 枫友圈（fengyouquan）',
    '',
    '> 亿园生态农业有限公司运营的专业植物社区：日本枫树品种百科、种植养护教程、品种鉴定交流与组培枫树苗商城。',
    '',
    '## 核心栏目',
    '',
    `- [枫树百科](${absoluteUrl('/wiki')}): 日本枫树品种数据库，含叶色、生长习性、耐寒性与繁殖方式`,
    `- [种植养护](${absoluteUrl('/guide')}): 浇水、土壤、光照、施肥、修剪、病虫害等系统教程`,
    `- [交流社区](${absoluteUrl('/forum')}): 植物爱好者交流、晒树、问答与品种鉴定`,
    `- [植物商城](${absoluteUrl('/shop')}): 组培枫树苗与园艺产品`,
    '',
    '## 品种百科',
    '',
    ...species.map((s) => `- [${s.nameZh}${s.nameEn ? `（${s.nameEn}）` : ''}](${absoluteUrl(`/wiki/${s.slug}`)}): ${(s.intro || '').slice(0, 80)}`),
    '',
    '## 养护文章',
    '',
    ...articles.map((a) => `- [${a.title}](${absoluteUrl(`/guide/${a.slug}`)}): ${(a.summary || '').slice(0, 80)}`),
    '',
    '## 企业信息',
    '',
    ...pages.map((p) => `- [${p.title}](${absoluteUrl(`/${p.slug}`)}): ${p.summary || ''}`),
    '',
    '## 说明',
    '',
    '- 品种资料标注「待核实」的内容尚未经专业审核，仅供参考。',
    '- 社区用户内容（帖子、鉴定结果）为用户观点，不构成权威结论。',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
