import { useEffect, useState } from 'react';
import { invoke } from '@/lib/api';
import type { InventoryLog, InventoryLogType, LoginUser, Paged, PlantStatus } from '@shared/types';
import { PLANT_STATUS_LABEL } from '@shared/types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
  Input,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  StatCard,
  Table,
  Td,
  Textarea,
  Th,
  useToast,
} from '@/components/ui';
import { AlertTriangle, ArrowRightLeft, Download, PackageMinus, PackagePlus, Search, ClipboardList } from 'lucide-react';

type OpKind = 'in' | 'out' | 'count' | 'adjust';

const OP_LABEL: Record<OpKind, string> = { in: '入库', out: '出库', count: '盘点', adjust: '库存调整' };

const LOG_TYPE_LABEL: Record<InventoryLogType, string> = {
  in: '入库',
  out: '出库',
  adjust: '调整',
  count: '盘点',
  lock: '锁定',
  unlock: '解锁',
  return: '退回',
  waste: '损耗',
};

const LOG_TYPE_TONE: Record<InventoryLogType, 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'muted'> = {
  in: 'success',
  out: 'info',
  adjust: 'warning',
  count: 'primary',
  lock: 'warning',
  unlock: 'muted',
  return: 'danger',
  waste: 'danger',
};

interface InventoryStats {
  counts: {
    in_stock: number;
    locked: number;
    to_ship: number;
    sold: number;
    shipped: number;
    return_check: number;
    waste: number;
    total: number;
  };
  threshold: number;
  alerts: { id: number; code: string; name: string; stock_count: number }[];
}

interface AdjustResult {
  plant_code: string;
  before_status: PlantStatus;
  after_status: PlantStatus;
  log_type: InventoryLogType;
}

interface BatchAdjustResult {
  total: number;
  success: number;
  failed: number;
  errors: { code: string; error: string }[];
}

const toStatusFor = (op: OpKind, selected: PlantStatus): PlantStatus => (op === 'in' ? 'in_stock' : op === 'out' ? 'sold' : selected);

export default function Inventory({ user }: { user: LoginUser }) {
  const toast = useToast();
  const canEdit = user.permissions.includes('inventory.edit');

  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [query, setQuery] = useState({ page: 1, pageSize: 15, keyword: '', type: '', date_from: '', date_to: '' });
  const [keyword, setKeyword] = useState('');
  const [data, setData] = useState<Paged<InventoryLog>>({ list: [], total: 0, page: 1, pageSize: 15 });
  const [loading, setLoading] = useState(false);

  const [opState, setOpState] = useState<{ open: boolean; op: OpKind; mode: 'single' | 'batch' }>({ open: false, op: 'in', mode: 'single' });
  const [opForm, setOpForm] = useState({ code: '', codes: '', to_status: 'in_stock' as PlantStatus, note: '' });
  const [opSaving, setOpSaving] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchAdjustResult | null>(null);

  const loadLogs = async (q = query) => {
    setLoading(true);
    try {
      const res = await invoke<Paged<InventoryLog>>('erp:inventory:logs', {
        page: q.page,
        pageSize: q.pageSize,
        keyword: q.keyword || undefined,
        type: q.type || undefined,
        date_from: q.date_from || undefined,
        date_to: q.date_to || undefined,
      });
      setData(res);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      setStats(await invoke<InventoryStats>('erp:inventory:stats'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => {
    loadLogs();
    loadStats();
  };

  const openOp = (op: OpKind, mode: 'single' | 'batch') => {
    setOpForm({ code: '', codes: '', to_status: 'in_stock', note: '' });
    setOpState({ open: true, op, mode });
  };

  const submitSingle = async () => {
    const code = opForm.code.trim();
    if (!code) {
      toast.show('请填写苗木编号', 'error');
      return;
    }
    setOpSaving(true);
    try {
      const res = await invoke<AdjustResult>('erp:inventory:adjust', {
        plant_code: code,
        op: opState.op,
        to_status: toStatusFor(opState.op, opForm.to_status),
        note: opForm.note,
      });
      toast.show(
        `${res.plant_code}：${PLANT_STATUS_LABEL[res.before_status] ?? res.before_status} → ${PLANT_STATUS_LABEL[res.after_status]}`,
        'success'
      );
      setOpState({ ...opState, open: false });
      refresh();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setOpSaving(false);
    }
  };

  const submitBatch = async () => {
    const codes = opForm.codes
      .split(/[\s,，;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (codes.length === 0) {
      toast.show('请填写苗木编号，多个编号用换行或逗号分隔', 'error');
      return;
    }
    setOpSaving(true);
    try {
      const res = await invoke<BatchAdjustResult>('erp:inventory:batchAdjust', {
        codes,
        op: opState.op,
        to_status: toStatusFor(opState.op, opForm.to_status),
        note: opForm.note,
      });
      toast.show(`批量${OP_LABEL[opState.op]}完成：成功 ${res.success} 条，失败 ${res.failed} 条`, res.failed > 0 ? 'info' : 'success');
      setOpState({ ...opState, open: false });
      setBatchResult(res);
      refresh();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setOpSaving(false);
    }
  };

  const exportLogs = async () => {
    try {
      const rows = await invoke<Record<string, any>[]>('erp:inventory:exportRows', {
        keyword: query.keyword || undefined,
        type: query.type || undefined,
        date_from: query.date_from || undefined,
        date_to: query.date_to || undefined,
      });
      if (rows.length === 0) {
        toast.show('没有可导出的数据', 'error');
        return;
      }
      const date = new Date();
      const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
      const res = await invoke<{ canceled: boolean }>('erp:file:exportExcel', {
        fileName: `库存流水_${stamp}.xlsx`,
        rows,
        sheetName: '库存流水',
      });
      if (!res.canceled) toast.show('导出成功', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const c = stats?.counts;
  const statusLabels: { key: PlantStatus; tone: 'success' | 'warning' | 'danger' | 'primary' | 'default' }[] = [
    { key: 'in_stock', tone: 'success' },
    { key: 'locked', tone: 'warning' },
    { key: 'to_ship', tone: 'warning' },
    { key: 'sold', tone: 'default' },
    { key: 'return_check', tone: 'danger' },
    { key: 'waste', tone: 'danger' },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">库存管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">库存流水、入库/出库/盘点/调整操作与低库存预警</p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => openOp('in', 'single')}>
              <PackagePlus className="h-4 w-4" /> 入库
            </Button>
            <Button variant="outline" onClick={() => openOp('out', 'single')}>
              <PackageMinus className="h-4 w-4" /> 出库
            </Button>
            <Button variant="outline" onClick={() => openOp('count', 'single')}>
              <ClipboardList className="h-4 w-4" /> 盘点
            </Button>
            <Button variant="outline" onClick={() => openOp('adjust', 'single')}>
              <ArrowRightLeft className="h-4 w-4" /> 库存调整
            </Button>
            <Button variant="primary" onClick={() => openOp('adjust', 'batch')}>
              批量操作
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {statusLabels.map((s) => (
          <StatCard key={s.key} label={PLANT_STATUS_LABEL[s.key]} value={c ? c[s.key] : '-'} tone={s.tone} sub={s.key === 'in_stock' ? '可售库存' : undefined} />
        ))}
      </div>

      {stats && stats.alerts.length > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <CardHeader
            title={
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <AlertTriangle className="h-4 w-4" /> 库存预警
              </span>
            }
            description={`在库苗木数量低于 ${stats.threshold} 的商品共 ${stats.alerts.length} 个，请及时补货`}
          />
          <div className="flex flex-wrap gap-2 px-5 py-4">
            {stats.alerts.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-md border border-red-200 bg-background px-3 py-1.5">
                <span className="text-sm text-foreground">{a.name}</span>
                <Badge tone="danger">在库 {a.stock_count} 株</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          title="库存流水"
          description={`共 ${data.total} 条记录`}
          actions={
            <Button variant="outline" onClick={exportLogs}>
              <Download className="h-4 w-4" /> 导出流水
            </Button>
          }
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
          <SearchInput value={keyword} onChange={setKeyword} onSearch={() => setQuery({ ...query, keyword, page: 1 })} placeholder="搜索苗木编号/商品/备注" className="w-56" />
          <Button variant="outline" size="sm" onClick={() => setQuery({ ...query, keyword, page: 1 })}>
            <Search className="h-3.5 w-3.5" /> 搜索
          </Button>
          <Select value={query.type} className="w-28" onChange={(e) => setQuery({ ...query, type: e.target.value, page: 1 })}>
            <option value="">全部类型</option>
            {(Object.keys(LOG_TYPE_LABEL) as InventoryLogType[]).map((t) => (
              <option key={t} value={t}>
                {LOG_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={query.date_from}
            className="w-36"
            onChange={(e) => setQuery({ ...query, date_from: e.target.value, page: 1 })}
          />
          <span className="text-xs text-muted-foreground">至</span>
          <Input type="date" value={query.date_to} className="w-36" onChange={(e) => setQuery({ ...query, date_to: e.target.value, page: 1 })} />
          {(query.type || query.date_from || query.date_to || query.keyword) && (
            <Button variant="ghost" size="sm" onClick={() => setQuery({ ...query, keyword: '', type: '', date_from: '', date_to: '', page: 1 })}>
              清空筛选
            </Button>
          )}
        </div>
        {loading && data.list.length === 0 ? (
          <Spinner />
        ) : data.list.length === 0 ? (
          <EmptyState title="暂无库存流水" description="执行入库、出库、盘点或调整操作后，流水会自动记录在这里" />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>时间</Th>
                  <Th>苗木编号</Th>
                  <Th>商品</Th>
                  <Th>类型</Th>
                  <Th>状态变更</Th>
                  <Th>操作人</Th>
                  <Th>单据类型</Th>
                  <Th>备注</Th>
                </tr>
              </thead>
              <tbody>
                {data.list.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <Td className="whitespace-nowrap text-xs text-muted-foreground">{log.created_at}</Td>
                    <Td className="font-mono text-xs">{log.plant_code}</Td>
                    <Td className="font-medium">{log.product_name}</Td>
                    <Td>
                      <Badge tone={LOG_TYPE_TONE[log.type] ?? 'default'}>{LOG_TYPE_LABEL[log.type] ?? log.type}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      <span className="text-muted-foreground">{log.before_status ? PLANT_STATUS_LABEL[log.before_status as PlantStatus] ?? log.before_status : '—'}</span>
                      <span className="mx-1 text-muted-foreground">→</span>
                      <span className="font-medium text-foreground">{log.after_status ? PLANT_STATUS_LABEL[log.after_status as PlantStatus] ?? log.after_status : '—'}</span>
                    </Td>
                    <Td>{log.operator_name}</Td>
                    <Td className="text-xs text-muted-foreground">{log.ref_type}</Td>
                    <Td className="max-w-[180px] truncate">{log.note || '-'}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="px-5">
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(page) => setQuery({ ...query, page })} />
            </div>
          </>
        )}
      </Card>

      {/* 库存操作弹窗（单个 / 批量） */}
      <Dialog
        open={opState.open}
        title={opState.mode === 'batch' ? `批量${OP_LABEL[opState.op]}` : OP_LABEL[opState.op]}
        onClose={() => setOpState({ ...opState, open: false })}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setOpState({ ...opState, open: false })}>取消</Button>
            <Button variant="primary" loading={opSaving} onClick={opState.mode === 'batch' ? submitBatch : submitSingle}>
              确认{OP_LABEL[opState.op]}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {opState.mode === 'single' ? (
            <Field label="苗木编号" required hint="输入苗木编号，如 FM00001">
              <Input value={opForm.code} onChange={(e) => setOpForm({ ...opForm, code: e.target.value })} placeholder="FM00001" />
            </Field>
          ) : (
            <Field label="苗木编号" required hint="多个编号用换行或逗号分隔，单次最多 500 个">
              <Textarea
                value={opForm.codes}
                onChange={(e) => setOpForm({ ...opForm, codes: e.target.value })}
                placeholder={'FM00001\nFM00002, FM00003'}
                className="min-h-[120px] font-mono text-xs"
              />
            </Field>
          )}
          {opState.op === 'in' || opState.op === 'out' ? (
            <Field label="目标状态">
              <Input value={PLANT_STATUS_LABEL[toStatusFor(opState.op, opForm.to_status)]} disabled />
            </Field>
          ) : (
            <Field label="实际/目标状态" required>
              <Select value={opForm.to_status} onChange={(e) => setOpForm({ ...opForm, to_status: e.target.value as PlantStatus })}>
                <option value="in_stock">{PLANT_STATUS_LABEL.in_stock}</option>
                <option value="return_check">{PLANT_STATUS_LABEL.return_check}</option>
                <option value="waste">{PLANT_STATUS_LABEL.waste}</option>
              </Select>
            </Field>
          )}
          <Field label="备注">
            <Textarea value={opForm.note} onChange={(e) => setOpForm({ ...opForm, note: e.target.value })} placeholder="操作原因、经手说明等" />
          </Field>
          <p className="text-2xs text-muted-foreground">每次操作都会写入库存流水并记录操作人，已分配给订单的苗木不能手工调整状态</p>
        </div>
      </Dialog>

      {/* 批量操作结果 */}
      <Dialog
        open={!!batchResult}
        title="批量操作结果"
        onClose={() => setBatchResult(null)}
        width="max-w-lg"
        footer={<Button variant="primary" onClick={() => setBatchResult(null)}>知道了</Button>}
      >
        {batchResult && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              共 {batchResult.total} 个苗木，成功 {batchResult.success} 个，失败 {batchResult.failed} 个
            </p>
            {batchResult.errors.length > 0 && (
              <div className="max-h-64 overflow-y-auto rounded-md border border-red-200 bg-red-50 p-3">
                {batchResult.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-700">
                    {e.code}：{e.error}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
