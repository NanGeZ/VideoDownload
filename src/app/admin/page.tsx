import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate, formatRelative } from '@/lib/utils';
import { AdminHeader, Panel, DataTable, Td } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const EVENT_TYPES = [
  { type: 'PAGE_VIEW', label: '页面浏览', color: '#3E6B4A' },
  { type: 'REGISTER', label: '注册', color: '#B23A2E' },
  { type: 'PRODUCT_CLICK', label: '商品点击', color: '#C9A24B' },
  { type: 'CONSULT', label: '咨询', color: '#7A9E9F' },
  { type: 'ORDER_CREATE', label: '下单', color: '#8A5A9E' },
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default async function AdminDashboardPage() {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    userTotal,
    userToday,
    postTotal,
    commentTotal,
    articleTotal,
    speciesTotal,
    productTotal,
    orderTotal,
    pendingReports,
    pendingCorrections,
    draftArticles,
    recentUsers,
    latestPosts,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: todayStart } } }),
    db.post.count(),
    db.comment.count(),
    db.article.count(),
    db.species.count(),
    db.product.count(),
    db.order.count(),
    db.report.count({ where: { status: 'PENDING' } }),
    db.speciesCorrection.count({ where: { status: 'PENDING' } }),
    db.article.count({ where: { status: 'DRAFT' } }),
    db.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    db.post.findMany({
      where: { status: { not: 'DELETED' } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { user: { select: { nickname: true } } },
    }),
  ]);

  // 近 14 天事件趋势（本地按日 + 类型聚合）
  const chartStart = new Date(todayStart);
  chartStart.setDate(chartStart.getDate() - 13);
  const events = await db.event.findMany({
    where: { createdAt: { gte: chartStart } },
    select: { type: true, createdAt: true },
  });

  const days: Array<{ key: string; label: string }> = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(chartStart);
    d.setDate(d.getDate() + i);
    days.push({ key: dayKey(d), label: `${pad(d.getMonth() + 1)}-${pad(d.getDate())}` });
  }
  const dayIndex = new Map(days.map((d, i) => [d.key, i]));
  const series: Record<string, number[]> = {};
  for (const t of EVENT_TYPES) series[t.type] = new Array(14).fill(0);
  for (const ev of events) {
    const idx = dayIndex.get(dayKey(ev.createdAt));
    if (idx !== undefined && series[ev.type]) series[ev.type][idx] += 1;
  }
  const maxValue = Math.max(1, ...EVENT_TYPES.flatMap((t) => series[t.type]));

  const stats = [
    { label: '用户总数', value: userTotal },
    { label: '今日新增注册', value: userToday },
    { label: '帖子总数', value: postTotal },
    { label: '评论总数', value: commentTotal },
    { label: '文章总数', value: articleTotal },
    { label: '品种总数', value: speciesTotal },
    { label: '商品总数', value: productTotal },
    { label: '订单总数', value: orderTotal },
  ];

  const todos = [
    { label: '待处理举报', value: pendingReports, href: '/admin/community/reports?status=PENDING' },
    { label: '待审核纠错', value: pendingCorrections, href: '/admin/content/corrections?status=PENDING' },
    { label: '草稿文章', value: draftArticles, href: '/admin/content/articles?status=DRAFT' },
  ];

  return (
    <div>
      <AdminHeader title="仪表盘" description="站点运营数据总览（数据均为实时统计）" />

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <Panel key={s.label} className="p-4">
            <p className="text-xs text-ink-soft">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-forest">{s.value}</p>
          </Panel>
        ))}
      </div>

      {/* 近 14 天事件趋势 */}
      <Panel className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-forest">近 14 天事件趋势</h2>
          <div className="flex flex-wrap items-center gap-3">
            {EVENT_TYPES.map((t) => (
              <span key={t.type} className="flex items-center gap-1.5 text-xs text-ink-soft">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: t.color }} />
                {t.label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 flex h-48 items-end gap-2">
          {days.map((day, i) => (
            <div key={day.key} className="flex h-full flex-1 items-end gap-[2px]">
              {EVENT_TYPES.map((t) => {
                const count = series[t.type][i];
                return (
                  <div
                    key={t.type}
                    className="min-w-0 flex-1 rounded-t-[2px]"
                    style={{
                      height: count > 0 ? `${Math.max((count / maxValue) * 100, 2)}%` : '0',
                      backgroundColor: t.color,
                    }}
                    title={`${day.label} ${t.label}：${count}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2 border-t border-warm-line pt-2">
          {days.map((day) => (
            <div key={day.key} className="flex-1 text-center text-[9px] leading-tight text-ink-faint">
              {day.label}
            </div>
          ))}
        </div>
      </Panel>

      {/* 待办区 */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {todos.map((t) => (
          <Link key={t.label} href={t.href} className="card card-hover block p-4">
            <p className="text-xs text-ink-soft">{t.label}</p>
            <p className="mt-1.5 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-maple">{t.value}</span>
              <span className="text-xs text-ink-faint">待处理 →</span>
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 最近注册用户 */}
        <div>
          <h2 className="mb-3 text-base font-semibold text-forest">最近注册用户</h2>
          <DataTable head={['昵称', '手机 / 邮箱', '角色', '注册时间']}>
            {recentUsers.map((u) => (
              <tr key={u.id}>
                <Td>{u.nickname}</Td>
                <Td className="text-ink-soft">{u.phone || u.email || '—'}</Td>
                <Td>{u.role}</Td>
                <Td className="whitespace-nowrap text-ink-soft">{formatDate(u.createdAt, true)}</Td>
              </tr>
            ))}
          </DataTable>
        </div>

        {/* 最新帖子 */}
        <div>
          <h2 className="mb-3 text-base font-semibold text-forest">最新帖子</h2>
          <DataTable head={['标题', '作者', '发布时间']}>
            {latestPosts.map((p) => (
              <tr key={p.id}>
                <Td>
                  <Link href={`/post/${p.id}`} target="_blank" className="link-grow">
                    {p.title}
                  </Link>
                </Td>
                <Td className="whitespace-nowrap text-ink-soft">{p.user.nickname}</Td>
                <Td className="whitespace-nowrap text-ink-soft">{formatRelative(p.createdAt)}</Td>
              </tr>
            ))}
          </DataTable>
        </div>
      </div>
    </div>
  );
}
