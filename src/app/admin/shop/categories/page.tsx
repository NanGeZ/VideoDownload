import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  StatusBadge,
  Td,
} from '@/components/admin/ui';
import { deleteShopCategoryAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

export default async function AdminShopCategoriesPage() {
  const categories = await db.category.findMany({
    where: { type: 'shop' },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: { _count: { select: { products: true } } },
  });

  return (
    <div>
      <AdminHeader
        title="商品分类"
        description="仅管理商城（shop）分类；内容分类请在「内容管理 · 分类管理」维护"
        actions={
          <Link href="/admin/shop/categories/new" className="btn-primary btn-sm">
            + 新建分类
          </Link>
        }
      />

      <DataTable head={['分类名称', 'slug', '描述', '商品数', '排序', '状态', '创建时间', '操作']}>
        {categories.map((c) => (
          <tr key={c.id}>
            <Td className="font-medium text-forest">{c.name}</Td>
            <Td className="text-xs text-ink-soft">/{c.slug}</Td>
            <Td className="max-w-[280px]">
              <p className="truncate text-xs text-ink-soft">{c.description || '—'}</p>
            </Td>
            <Td>{c._count.products}</Td>
            <Td>{c.sortOrder}</Td>
            <Td>
              <StatusBadge status={c.status} />
            </Td>
            <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(c.createdAt)}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/admin/shop/categories/${c.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                {c._count.products === 0 ? (
                  <ActionButton
                    action={deleteShopCategoryAction.bind(null, c.id)}
                    confirm={`确认删除分类「${c.name}」？`}
                    className="text-maple"
                  >
                    删除
                  </ActionButton>
                ) : (
                  <span className="text-xs text-ink-faint">有商品，不可删除</span>
                )}
              </div>
            </Td>
          </tr>
        ))}
        {categories.length === 0 && (
          <tr>
            <td colSpan={8} className="px-4 py-6 text-center text-ink-faint">
              暂无商品分类，点击右上角「新建分类」创建
            </td>
          </tr>
        )}
      </DataTable>
    </div>
  );
}
