import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { SectionHeader } from '@/components/ui/SectionHeader';

export const dynamic = 'force-dynamic';

type SearchParams = { [key: string]: string | string[] | undefined };

/** 兼容 ?ids=1,2,3 与 ?ids=1&ids=2 两种写法，去重后取前 4 个 */
function parseIds(value: string | string[] | undefined): number[] {
  const raw = (Array.isArray(value) ? value.join(',') : (value ?? '')).split(',');
  const ids = raw
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, 4);
}

interface CompareSpecies {
  id: number;
  slug: string;
  nameZh: string;
  nameEn: string | null;
  coverUrl: string | null;
  alias: string | null;
  leafTrait: string | null;
  springColor: string | null;
  summerColor: string | null;
  autumnColor: string | null;
  plantShape: string | null;
  growthRate: string | null;
  hardiness: string | null;
  lightNeed: string | null;
  careDifficulty: string | null;
  propagation: string | null;
}

const ROWS: Array<{ label: string; value: (s: CompareSpecies) => React.ReactNode }> = [
  {
    label: '名称',
    value: (s) => (
      <span>
        <span className="block font-semibold text-forest">{s.nameZh}</span>
        {s.nameEn && <span className="block font-display text-xs italic text-ink-faint">{s.nameEn}</span>}
      </span>
    ),
  },
  { label: '别名', value: (s) => s.alias },
  { label: '叶形', value: (s) => s.leafTrait },
  { label: '春叶色', value: (s) => s.springColor },
  { label: '夏叶色', value: (s) => s.summerColor },
  { label: '秋叶色', value: (s) => s.autumnColor },
  { label: '株型', value: (s) => s.plantShape },
  { label: '生长速度', value: (s) => s.growthRate },
  { label: '耐寒性', value: (s) => s.hardiness },
  { label: '光照需求', value: (s) => s.lightNeed },
  { label: '养护难度', value: (s) => s.careDifficulty },
  { label: '繁殖方式', value: (s) => s.propagation },
];

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const ids = parseIds(searchParams.ids);
  if (ids.length >= 2) {
    const list = await db.species.findMany({
      where: { id: { in: ids }, status: 'PUBLISHED' },
      select: { nameZh: true },
    });
    const names = list.map((s) => s.nameZh).join(' vs ');
    if (names) {
      return buildMetadata({
        title: `${names}品种对比 - 枫树百科`,
        description: `${names}的叶形、四季叶色、株型、生长速度、耐寒性、光照需求与养护难度并排对比。`,
        path: '/compare',
      });
    }
  }
  return buildMetadata({
    title: '品种对比 - 枫树百科',
    description: '选择 2-4 个日本枫树品种，并排对比叶形、四季叶色、株型、生长速度、耐寒性与养护难度。',
    path: '/compare',
  });
}

export default async function ComparePage({ searchParams }: { searchParams: SearchParams }) {
  const ids = parseIds(searchParams.ids);

  let speciesList: CompareSpecies[] = [];
  if (ids.length > 0) {
    const found = await db.species.findMany({ where: { id: { in: ids }, status: 'PUBLISHED' } });
    const byId = new Map(found.map((s) => [s.id, s]));
    speciesList = ids.map((id) => byId.get(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));
  }

  const allSpecies =
    speciesList.length < 2
      ? await db.species.findMany({
          where: { status: 'PUBLISHED' },
          orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
          select: { id: true, slug: true, nameZh: true, nameEn: true, coverUrl: true },
        })
      : [];

  return (
    <section className="container-site py-12">
      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
        <Link href="/" className="hover:text-forest">首页</Link>
        <span aria-hidden>/</span>
        <Link href="/wiki" className="hover:text-forest">枫树百科</Link>
        <span aria-hidden>/</span>
        <span className="text-ink-soft">品种对比</span>
      </nav>

      <div className="mt-6">
        <SectionHeader
          kicker="Compare"
          title="品种对比"
          description="选择 2-4 个品种并排对比关键性状，快速看清叶色表现、株型与养护难度差异。"
          more="/wiki"
          moreLabel="浏览品种百科"
        />
      </div>

      {speciesList.length >= 2 ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-faint">正在对比 {speciesList.length} 个品种，点击品种名可查看详情。</p>
            <Link href="/compare" className="btn-ghost btn-sm">重新选择品种</Link>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-28 border-b-2 border-forest/25 bg-forest-mist/50 px-4 py-3 text-left text-xs font-semibold text-forest">
                    对比项
                  </th>
                  {speciesList.map((s) => (
                    <th
                      key={s.id}
                      className="min-w-[11rem] border-b-2 border-forest/25 bg-forest-mist/50 px-4 py-3 text-left align-top"
                    >
                      <Link href={`/wiki/${s.slug}`} className="group flex items-center gap-3">
                        <span className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-warm-line bg-cream-paper">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={s.coverUrl || '/images/placeholder-plant.svg'}
                            alt={s.nameZh}
                            className="h-full w-full object-cover"
                          />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-forest group-hover:text-maple">
                            {s.nameZh}
                          </span>
                          {s.nameEn && (
                            <span className="block font-display text-xs italic text-ink-faint">{s.nameEn}</span>
                          )}
                        </span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.label} className="border-b border-warm-line last:border-b-0">
                    <th
                      scope="row"
                      className="px-4 py-3.5 text-left align-top text-xs font-medium text-ink-faint"
                    >
                      {row.label}
                    </th>
                    {speciesList.map((s) => (
                      <td key={s.id} className="px-4 py-3.5 align-top text-sm leading-relaxed text-ink">
                        {row.value(s) || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-xs text-ink-faint">
            品种资料持续核实完善中，标注「资料待核实」的品种请以实物与专业资料为准。
          </p>
        </>
      ) : (
        <>
          {ids.length === 1 && (
            <p className="mb-5 rounded-lg border border-gold/30 bg-[#F6EEDC]/70 px-4 py-3 text-xs text-[#8A6D25]">
              请至少选择 2 个品种进行对比（最多 4 个）。
            </p>
          )}

          <form method="get" action="/compare">
            <p className="text-sm text-ink-soft">勾选 2-4 个品种，点击「开始对比」生成并排对比表。</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allSpecies.map((s) => (
                <label
                  key={s.id}
                  className="card card-hover flex cursor-pointer items-center gap-3 p-3"
                >
                  <input
                    type="checkbox"
                    name="ids"
                    value={s.id}
                    defaultChecked={ids.includes(s.id)}
                    className="h-4 w-4 shrink-0 accent-[#B23A2E]"
                  />
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-warm-line bg-forest-mist">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.coverUrl || '/images/placeholder-plant.svg'}
                      alt={s.nameZh}
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-forest">{s.nameZh}</span>
                    {s.nameEn && (
                      <span className="block truncate font-display text-xs italic text-ink-faint">{s.nameEn}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>

            {allSpecies.length === 0 ? (
              <p className="mt-6 text-sm text-ink-soft">暂无可对比的品种，资料上架后即可使用。</p>
            ) : (
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button type="submit" className="btn-primary">开始对比</button>
                <Link href="/wiki" className="btn-ghost">先去了解品种</Link>
              </div>
            )}
          </form>
        </>
      )}
    </section>
  );
}
