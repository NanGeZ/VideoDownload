import { db } from '@/lib/db';
import { AdminHeader, DataTable, SearchBar, Td } from '@/components/admin/ui';
import { FeaturedToggle } from './FeaturedToggle';

export const dynamic = 'force-dynamic';

export default async function AdminFeaturedPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const q = (searchParams.q ?? '').trim();

  const [species, products] = await Promise.all([
    db.species.findMany({
      where: q ? { nameZh: { contains: q } } : undefined,
      orderBy: [{ isRecommended: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      take: 50,
      select: { id: true, nameZh: true, scientificName: true, isRecommended: true },
    }),
    db.product.findMany({
      where: q ? { name: { contains: q } } : undefined,
      orderBy: [{ isRecommended: 'desc' }, { updatedAt: 'desc' }],
      take: 50,
      select: { id: true, name: true, status: true, isRecommended: true },
    }),
  ]);

  return (
    <div>
      <AdminHeader
        title="推荐位管理"
        description="勾选即推荐：被推荐的品种 / 商品将出现在首页与商城的推荐位"
      />

      <div className="mb-5">
        <SearchBar action="/admin/marketing/featured" placeholder="按名称筛选品种与商品…" defaultValue={q} />
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold text-forest">品种推荐（Species）</h2>
        <DataTable head={['品种', '学名', '当前推荐状态', '设为推荐']}>
          {species.map((s) => (
            <tr key={s.id}>
              <Td className="font-medium text-forest">{s.nameZh}</Td>
              <Td className="text-xs text-ink-soft italic">{s.scientificName || '—'}</Td>
              <Td>
                {s.isRecommended ? (
                  <span className="badge-gold">已推荐</span>
                ) : (
                  <span className="badge-neutral">未推荐</span>
                )}
              </Td>
              <Td>
                <FeaturedToggle
                  targetType="species"
                  targetId={s.id}
                  checked={s.isRecommended}
                  label={`推荐品种 ${s.nameZh}`}
                />
              </Td>
            </tr>
          ))}
          {species.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-ink-faint">
                暂无符合条件的品种
              </td>
            </tr>
          )}
        </DataTable>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold text-forest">商品推荐（Product）</h2>
        <DataTable head={['商品', '商品状态', '当前推荐状态', '设为推荐']}>
          {products.map((p) => (
            <tr key={p.id}>
              <Td className="font-medium text-forest">{p.name}</Td>
              <Td>{p.status}</Td>
              <Td>
                {p.isRecommended ? (
                  <span className="badge-gold">已推荐</span>
                ) : (
                  <span className="badge-neutral">未推荐</span>
                )}
              </Td>
              <Td>
                <FeaturedToggle
                  targetType="product"
                  targetId={p.id}
                  checked={p.isRecommended}
                  label={`推荐商品 ${p.name}`}
                />
              </Td>
            </tr>
          ))}
          {products.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-ink-faint">
                暂无符合条件的商品
              </td>
            </tr>
          )}
        </DataTable>
      </section>

      <p className="mt-4 text-xs text-ink-faint">
        说明：每次最多展示 50 条，可用上方搜索框缩小范围；勾选后自动保存。
      </p>
    </div>
  );
}
