import Link from 'next/link';
import { db } from '@/lib/db';
import { deleteSpeciesAction } from '@/lib/actions/admin';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Tabs,
  Td,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;
const BASE = '/admin/content/species';

export default async function AdminSpeciesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const status = Array.isArray(searchParams.status) ? searchParams.status[0] : (searchParams.status ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const where = {
    ...(status ? { verificationStatus: status } : {}),
    ...(q ? { OR: [{ nameZh: { contains: q } }, { nameEn: { contains: q } }] } : {}),
  };

  const [total, speciesList] = await Promise.all([
    db.species.count({ where }),
    db.species.findMany({
      where,
      orderBy: [{ sortOrder: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  const tabHref = (s?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (s) params.set('status', s);
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div>
      <AdminHeader
        title="品种百科"
        description="枫树品种数据库的维护与核实"
        actions={
          <Link href="/admin/content/species/new" className="btn-primary btn-sm">
            新建品种
          </Link>
        }
      />

      <Tabs
        active={tabHref(status || undefined)}
        tabs={[
          { label: '全部', href: tabHref() },
          { label: '已核实', href: tabHref('VERIFIED') },
          { label: '待核实', href: tabHref('PENDING') },
        ]}
      />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索中文名 / 英文名…" defaultValue={q} />
      </div>

      <DataTable head={['名称', '英文名', '分类', '核实状态', '推荐', '浏览', '操作']}>
        {speciesList.map((s) => (
          <tr key={s.id}>
            <Td className="max-w-[220px]">
              <Link href={`/admin/content/species/${s.id}`} className="link-grow">
                {s.nameZh}
              </Link>
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{s.nameEn ?? '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{[s.family, s.genus].filter(Boolean).join(' · ') || '—'}</Td>
            <Td>
              <StatusBadge status={s.verificationStatus} />
            </Td>
            <Td>{s.isRecommended ? <span className="badge-gold">推荐</span> : '—'}</Td>
            <Td className="text-ink-soft">{s.views}</Td>
            <Td>
              <div className="flex items-center gap-2">
                <Link href={`/admin/content/species/${s.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                <ActionButton
                  action={deleteSpeciesAction.bind(null, s.id)}
                  confirm={`确定删除品种「${s.nameZh}」吗？`}
                >
                  删除
                </ActionButton>
              </div>
            </Td>
          </tr>
        ))}
        {speciesList.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-6 text-center text-ink-faint">
              暂无数据
            </td>
          </tr>
        )}
      </DataTable>

      <PagerInfo page={page} total={total} perPage={PER_PAGE} />
      <div className="mt-3 flex items-center gap-2">
        {page > 1 ? (
          <Link href={pageHref(page - 1)} className="page-btn">
            上一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">上一页</span>
        )}
        {page < totalPages ? (
          <Link href={pageHref(page + 1)} className="page-btn">
            下一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">下一页</span>
        )}
      </div>
    </div>
  );
}
