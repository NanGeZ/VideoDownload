import Link from 'next/link';
import { db } from '@/lib/db';
import { formatPrice, formatDate } from '@/lib/utils';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Td,
} from '@/components/admin/ui';
import { deleteProductAction, toggleProductStatusAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'DRAFT', label: '草稿' },
  { value: 'ON_SALE', label: '已上架' },
  { value: 'OFF_SALE', label: '已下架' },
];

const PER_PAGE = 20;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; category?: string; page?: string };
}) {
  const q = (searchParams.q ?? '').trim();
  const status = (searchParams.status ?? '').trim();
  const categoryId = Number(searchParams.category) || 0;
  const page = Math.max(1, Number(searchParams.page) || 1);

  const where = {
    ...(q ? { name: { contains: q } } : {}),
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
  };

  const [total, products, categories] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        category: { select: { name: true } },
        species: { select: { nameZh: true } },
        skus: { select: { price: true } },
      },
    }),
    db.category.findMany({
      where: { type: 'shop' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    }),
  ]);

  const buildQuery = (nextPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (categoryId) params.set('category', String(categoryId));
    if (nextPage > 1) params.set('page', String(nextPage));
    const qs = params.toString();
    return `/admin/shop/products${qs ? `?${qs}` : ''}`;
  };

  return (
    <div>
      <AdminHeader
        title="商品管理"
        description="管理商城商品、规格 SKU、上下架与推荐状态"
        actions={
          <Link href="/admin/shop/products/new" className="btn-primary btn-sm">
            + 新建商品
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <SearchBar action="/admin/shop/products" placeholder="搜索商品名称…" defaultValue={q} />
        <form action="/admin/shop/products" method="get" className="flex items-center gap-2">
          {q && <input type="hidden" name="q" value={q} />}
          <select name="status" defaultValue={status} className="input max-w-[140px]">
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select name="category" defaultValue={categoryId || ''} className="input max-w-[160px]">
            <option value="">全部分类</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-ghost btn-sm">
            筛选
          </button>
        </form>
      </div>

      <DataTable
        head={['商品名', '分类', '关联品种', '最低价', '状态', '推荐', '销量', '浏览', '更新时间', '操作']}
      >
        {products.map((p) => {
          const minPrice = p.priceFrom ?? (p.skus.length ? Math.min(...p.skus.map((s) => s.price)) : null);
          return (
            <tr key={p.id}>
              <Td>
                <p className="font-medium text-forest">{p.name}</p>
                <p className="text-xs text-ink-faint">/{p.slug}</p>
              </Td>
              <Td>{p.category?.name || '—'}</Td>
              <Td>{p.species?.nameZh || '—'}</Td>
              <Td>{formatPrice(minPrice)}</Td>
              <Td>
                <StatusBadge status={p.status} />
              </Td>
              <Td>{p.isRecommended ? <span className="badge-gold">推荐</span> : <span className="text-ink-faint">—</span>}</Td>
              <Td>{p.salesCount}</Td>
              <Td>{p.views}</Td>
              <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(p.updatedAt, true)}</Td>
              <Td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link href={`/admin/shop/products/${p.id}`} className="btn-ghost btn-sm">
                    编辑
                  </Link>
                  <ActionButton action={toggleProductStatusAction.bind(null, p.id)}>
                    {p.status === 'ON_SALE' ? '下架' : '上架'}
                  </ActionButton>
                  <ActionButton
                    action={deleteProductAction.bind(null, p.id)}
                    confirm={`确认删除商品「${p.name}」？若商品已被订单引用将自动改为下架。`}
                    className="text-maple"
                  >
                    删除
                  </ActionButton>
                </div>
              </Td>
            </tr>
          );
        })}
        {products.length === 0 && (
          <tr>
            <td colSpan={10} className="px-4 py-6 text-center text-ink-faint">
              暂无符合条件的商品
            </td>
          </tr>
        )}
      </DataTable>

      <div className="mt-4 flex items-center justify-between">
        <PagerInfo page={page} total={total} perPage={PER_PAGE} />
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={buildQuery(page - 1)} className="page-btn">
              上一页
            </Link>
          )}
          {page * PER_PAGE < total && (
            <Link href={buildQuery(page + 1)} className="page-btn">
              下一页
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
