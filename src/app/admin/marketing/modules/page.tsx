import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { AdminHeader, DataTable, Td } from '@/components/admin/ui';
import { saveHomeModuleAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

export default async function AdminHomeModulesPage() {
  const modules = await db.homeModule.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });

  return (
    <div>
      <AdminHeader title="首页模块" description="控制首页各模块的显示、排序与标题" />

      <DataTable head={['模块 key', '标题', '显示', '排序', '更新时间', '操作']}>
        {modules.map((m) => {
          const formId = `hm-form-${m.id}`;
          return (
            <tr key={m.id}>
              <Td>
                <form id={formId} action={saveHomeModuleAction.bind(null, m.id)} />
                <span className="font-mono text-xs text-ink-soft">{m.key}</span>
              </Td>
              <Td>
                <input
                  form={formId}
                  name="title"
                  defaultValue={m.title}
                  required
                  className="input min-w-[180px] px-3 py-1.5 text-sm"
                />
              </Td>
              <Td>
                <input
                  form={formId}
                  type="checkbox"
                  name="enabled"
                  value="on"
                  defaultChecked={m.enabled}
                  className="h-4 w-4"
                  aria-label={`显示 ${m.title}`}
                />
                <input form={formId} type="hidden" name="enabled" value="off" />
              </Td>
              <Td>
                <input
                  form={formId}
                  type="number"
                  name="sortOrder"
                  defaultValue={m.sortOrder}
                  className="input w-20 px-2 py-1.5 text-sm"
                />
              </Td>
              <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(m.updatedAt, true)}</Td>
              <Td>
                <button type="submit" form={formId} className="btn-primary btn-sm">
                  保存
                </button>
              </Td>
            </tr>
          );
        })}
        {modules.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-6 text-center text-ink-faint">
              暂无首页模块数据，请先初始化种子数据
            </td>
          </tr>
        )}
      </DataTable>

      <p className="mt-4 text-xs text-ink-faint">
        说明：每个模块单独保存，修改标题、显示开关或排序后点击该行「保存」立即生效。
      </p>
    </div>
  );
}
