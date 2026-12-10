import { useEffect, useState } from 'react';
import { Plus, Upload, Download, Eye, Pencil, Trash2, ClipboardCheck, ListChecks, X } from 'lucide-react';
import { invoke } from '@/lib/api';
import {
  Badge, Button, Card, Dialog, EmptyState, Field, Input, Pagination, SearchInput, Select, Spinner,
  Table, Td, Textarea, Th, Toolbar, useConfirm, useToast,
} from '@/components/ui';
import type { LoginUser, Order, OrderDetail, OrderSource, OrderStatus, PayStatus } from '@shared/types';
import { MATCH_STATUS_LABEL, ORDER_STATUS_LABEL, PAY_STATUS_LABEL, SHIP_STATUS_LABEL, SOURCE_LABEL } from '@shared/types';

const PAGE_SIZE = 20;

const STATUS_TONE: Record<OrderStatus, 'primary' | 'info' | 'success' | 'warning' | 'danger' | 'muted'> = {
  pending_check: 'warning',
  pending_ship: 'primary',
  pending_pickup: 'info',
  in_transit: 'info',
  delivered: 'success',
  cancelled: 'muted',
  refunded: 'muted',
  after_sale: 'danger',
  abnormal: 'danger',
};
const SOURCE_TONE: Record<OrderSource, 'primary' | 'info'> = { live: 'primary', shop_window: 'info' };

const fmtMoney = (v: number | null | undefined) => `¥${Number(v ?? 0).toFixed(2)}`;

function maskPhone(p?: string): string {
  const s = (p ?? '').trim();
  if (!s) return '-';
  if (s.length >= 7) return `${s.slice(0, 3)}****${s.slice(-4)}`;
  if (s.length > 4) return `${s.slice(0, 2)}****${s.slice(-2)}`;
  return s;
}

/** datetime-local 值 <-> 存储值 */
const toLocalInput = (s?: string) => (s ?? '').slice(0, 16).replace(' ', 'T');
const fromLocalInput = (s: string) => (s ? `${s.replace('T', ' ')}${s.length === 16 ? ':00' : ''}` : '');

interface Filters {
  keyword: string;
  source: string;
  pay_status: string;
  check_status: string;
  date_from: string;
  date_to: string;
}
const emptyFilters: Filters = { keyword: '', source: '', pay_status: '', check_status: '', date_from: '', date_to: '' };

interface ItemForm {
  product_name: string;
  spec: string;
  unit_price: string;
  quantity: string;
  plant_code: string;
}
interface OrderForm {
  platform_order_no: string;
  source: OrderSource;
  buyer_nickname: string;
  phone_tail: string;
  receiver: string;
  receiver_phone: string;
  receiver_address: string;
  total_amount: string;
  pay_status: PayStatus;
  remark: string;
  platform_created_at: string;
  items: ItemForm[];
}
const emptyItem = (): ItemForm => ({ product_name: '', spec: '', unit_price: '', quantity: '1', plant_code: '' });
const emptyForm = (): OrderForm => ({
  platform_order_no: '',
  source: 'shop_window',
  buyer_nickname: '',
  phone_tail: '',
  receiver: '',
  receiver_phone: '',
  receiver_address: '',
  total_amount: '',
  pay_status: 'paid',
  remark: '',
  platform_created_at: '',
  items: [emptyItem()],
});

interface ImportResult {
  imported: number;
  skipped: number;
  duplicates: string[];
  errors: { row: number; message: string }[];
}

export default function Orders({ user: _user }: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(false);
  const [list, setList] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<OrderStatus | ''>('');
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [selected, setSelected] = useState<number[]>([]);

  // 详情弹窗
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // 新增/编辑弹窗
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [form, setForm] = useState<OrderForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  // 导入结果弹窗
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const base = {
        keyword: applied.keyword.trim() || undefined,
        status: tab || undefined,
        source: applied.source || undefined,
        check_status: applied.check_status || undefined,
        date_from: applied.date_from || undefined,
        date_to: applied.date_to || undefined,
      };
      if (applied.pay_status) {
        // 服务端查询不支持付款状态过滤，取回后本地过滤以保证筛选真实生效
        const res = await invoke<{ list: Order[]; total: number }>('erp:orders:list', { ...base, page: 1, pageSize: 10000 });
        const filtered = res.list.filter((o) => o.pay_status === applied.pay_status);
        setTotal(filtered.length);
        setList(filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
      } else {
        const res = await invoke<{ list: Order[]; total: number }>('erp:orders:list', { ...base, page, pageSize: PAGE_SIZE });
        setList(res.list);
        setTotal(res.total);
      }
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, tab, applied]);

  const search = () => {
    setApplied(draft);
    setPage(1);
  };
  const reset = () => {
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setPage(1);
  };

  // ---------- 详情 ----------
  const openDetail = async (o: Order) => {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await invoke<OrderDetail>('erp:orders:detail', { id: o.id }));
    } catch (err: any) {
      toast.show(err.message, 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // ---------- 新增 / 编辑 ----------
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = async (o: Order) => {
    try {
      const d = await invoke<OrderDetail>('erp:orders:detail', { id: o.id });
      setEditing(o);
      setForm({
        platform_order_no: d.platform_order_no,
        source: d.source,
        buyer_nickname: d.buyer_nickname,
        phone_tail: d.phone_tail,
        receiver: d.receiver,
        receiver_phone: d.receiver_phone,
        receiver_address: d.receiver_address,
        total_amount: String(d.total_amount ?? ''),
        pay_status: d.pay_status,
        remark: d.remark ?? '',
        platform_created_at: toLocalInput(d.platform_created_at),
        items:
          d.items.length > 0
            ? d.items.map((it) => ({
                product_name: it.product_name,
                spec: it.spec ?? '',
                unit_price: String(it.unit_price ?? ''),
                quantity: String(it.quantity ?? 1),
                plant_code: it.plant_code ?? '',
              }))
            : [emptyItem()],
      });
      setFormOpen(true);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const updateItem = (idx: number, patch: Partial<ItemForm>) =>
    setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) }));

  const save = async () => {
    if (!form.receiver.trim()) return toast.show('请填写收件人', 'error');
    const items: ItemForm[] = [];
    for (const it of form.items) {
      const blank = !it.product_name.trim() && !it.spec.trim() && !it.unit_price.trim() && !it.plant_code.trim();
      if (blank && form.items.length > 1) continue;
      if (!it.product_name.trim()) return toast.show('请填写商品名称', 'error');
      if (it.unit_price.trim() === '' || !(Number(it.unit_price) >= 0)) return toast.show(`商品「${it.product_name}」的单价不正确`, 'error');
      if (!(Number(it.quantity) >= 1)) return toast.show(`商品「${it.product_name}」的数量不正确`, 'error');
      items.push(it);
    }
    if (items.length === 0) return toast.show('订单商品不能为空', 'error');
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        id: editing?.id,
        platform_order_no: form.platform_order_no.trim(),
        source: form.source,
        buyer_nickname: form.buyer_nickname.trim(),
        phone_tail: form.phone_tail.trim(),
        receiver: form.receiver.trim(),
        receiver_phone: form.receiver_phone.trim(),
        receiver_address: form.receiver_address.trim(),
        total_amount: Number(form.total_amount || 0),
        pay_status: form.pay_status,
        remark: form.remark,
        platform_created_at: fromLocalInput(form.platform_created_at),
        items: items.map((it) => ({
          product_name: it.product_name.trim(),
          spec: it.spec.trim(),
          unit_price: Number(it.unit_price || 0),
          quantity: Number(it.quantity || 1),
          plant_code: it.plant_code.trim() || undefined,
        })),
      };
      // 编辑时保留原有核对/订单状态，避免被重置
      if (editing) {
        input.check_status = editing.check_status;
        input.status = editing.status;
      }
      await invoke('erp:orders:save', input);
      toast.show(editing ? '订单更新成功' : '订单创建成功', 'success');
      setFormOpen(false);
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- 行操作 ----------
  const changeStatus = async (o: Order, status: OrderStatus) => {
    if (status === o.status) return;
    try {
      await invoke('erp:orders:setStatus', { id: o.id, status });
      toast.show('订单状态已更新', 'success');
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const toggleCheck = async (o: Order) => {
    try {
      await invoke('erp:orders:batchCheck', { ids: [o.id], check: o.check_status === 'checked' ? 'unchecked' : 'checked' });
      toast.show(o.check_status === 'checked' ? '已取消核对' : '核对成功', 'success');
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const batchCheck = async () => {
    if (selected.length === 0) return toast.show('请先勾选需要核对的订单', 'error');
    try {
      await invoke('erp:orders:batchCheck', { ids: selected, check: 'checked' });
      toast.show(`已核对 ${selected.length} 个订单`, 'success');
      setSelected([]);
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const remove = async (o: Order) => {
    const ok = await confirm({
      title: '删除订单草稿',
      message: `确定删除订单 ${o.order_no} 吗？仅允许删除未核对的草稿订单，删除后不可恢复。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:orders:delete', { id: o.id });
      toast.show('删除成功', 'success');
      setSelected((prev) => prev.filter((id) => id !== o.id));
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- Excel ----------
  const buildQuery = () => ({
    keyword: applied.keyword.trim() || undefined,
    status: tab || undefined,
    source: applied.source || undefined,
    check_status: applied.check_status || undefined,
    date_from: applied.date_from || undefined,
    date_to: applied.date_to || undefined,
  });

  const doImport = async () => {
    try {
      const res = await invoke<{ canceled: boolean; rows: Record<string, any>[] }>('erp:file:importExcel', { useFirstRowAsHeader: true });
      if (res.canceled || res.rows.length === 0) return;
      const result = await invoke<ImportResult>('erp:orders:import', { rows: res.rows });
      setImportResult(result);
      load();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const doExport = async () => {
    try {
      let rows = await invoke<Record<string, any>[]>('erp:orders:exportRows', buildQuery());
      if (applied.pay_status) rows = rows.filter((r) => r['付款状态'] === applied.pay_status);
      const out = await invoke<{ canceled: boolean; path: string }>('erp:file:exportExcel', { fileName: '订单.xlsx', rows });
      if (!out.canceled) toast.show('导出成功', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const pageIds = list.map((o) => o.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">订单管理</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">统一订单池：直播一物一拍与店铺橱窗订单集中核对、跟踪与导出</p>
        </div>
      </div>

      {/* 状态快速切换 */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1.5">
        {(['', ...Object.keys(ORDER_STATUS_LABEL)] as (OrderStatus | '')[]).map((v) => (
          <button
            key={v || 'all'}
            onClick={() => {
              setTab(v);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === v ? 'bg-primary text-primary-foreground shadow-soft' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {v === '' ? '全部' : ORDER_STATUS_LABEL[v]}
          </button>
        ))}
      </div>

      {/* 筛选栏 */}
      <Toolbar>
        <SearchInput
          value={draft.keyword}
          onChange={(v) => setDraft({ ...draft, keyword: v })}
          onSearch={search}
          placeholder="内部编号/抖店单号/买家/收件人/电话"
          className="w-64"
        />
        <Select className="w-36" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })}>
          <option value="">全部来源</option>
          {Object.entries(SOURCE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select className="w-32" value={draft.pay_status} onChange={(e) => setDraft({ ...draft, pay_status: e.target.value })}>
          <option value="">付款状态</option>
          {Object.entries(PAY_STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select className="w-32" value={draft.check_status} onChange={(e) => setDraft({ ...draft, check_status: e.target.value })}>
          <option value="">核对状态</option>
          <option value="unchecked">待核对</option>
          <option value="checked">已核对</option>
        </Select>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">创建时间</span>
          <Input type="date" className="w-36" value={draft.date_from} onChange={(e) => setDraft({ ...draft, date_from: e.target.value })} />
          <span className="text-xs text-muted-foreground">至</span>
          <Input type="date" className="w-36" value={draft.date_to} onChange={(e) => setDraft({ ...draft, date_to: e.target.value })} />
        </div>
        <Button variant="primary" onClick={search}>
          查询
        </Button>
        <Button variant="outline" onClick={reset}>
          重置
        </Button>
      </Toolbar>

      {/* 工具栏 */}
      <Toolbar>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 新增订单
        </Button>
        <Button variant="secondary" onClick={doImport}>
          <Upload className="h-4 w-4" /> Excel 导入
        </Button>
        <Button variant="secondary" onClick={doExport}>
          <Download className="h-4 w-4" /> Excel 导出
        </Button>
        <div className="ml-auto flex items-center gap-2">
          {selected.length > 0 && <span className="text-xs text-muted-foreground">已选 {selected.length} 项</span>}
          <Button variant="outline" onClick={batchCheck} disabled={selected.length === 0}>
            <ListChecks className="h-4 w-4" /> 批量核对
          </Button>
        </div>
      </Toolbar>

      <Card>
        {loading ? (
          <Spinner />
        ) : list.length === 0 ? (
          <EmptyState title="暂无订单" description="可点击「新增订单」创建，或通过 Excel 批量导入抖店订单" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-blue-600"
                    checked={allChecked}
                    onChange={(e) =>
                      e.target.checked
                        ? setSelected(Array.from(new Set([...selected, ...pageIds])))
                        : setSelected(selected.filter((id) => !pageIds.includes(id)))
                    }
                  />
                </Th>
                <Th>内部订单编号</Th>
                <Th>抖店订单号</Th>
                <Th>来源</Th>
                <Th>买家昵称</Th>
                <Th>手机尾号</Th>
                <Th>收件人</Th>
                <Th>收货电话</Th>
                <Th>商品信息</Th>
                <Th>成交金额</Th>
                <Th>付款状态</Th>
                <Th>核对状态</Th>
                <Th>订单状态</Th>
                <Th>创建时间</Th>
                <Th className="w-72">操作</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => {
                const isDraft = o.check_status === 'unchecked' && o.status === 'pending_check';
                return (
                  <tr key={o.id} className="hover:bg-muted/30">
                    <Td>
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-blue-600"
                        checked={selected.includes(o.id)}
                        onChange={(e) => setSelected(e.target.checked ? [...selected, o.id] : selected.filter((id) => id !== o.id))}
                      />
                    </Td>
                    <Td className="font-medium text-foreground">{o.order_no}</Td>
                    <Td className="text-xs">{o.platform_order_no || '-'}</Td>
                    <Td>
                      <Badge tone={SOURCE_TONE[o.source]}>{SOURCE_LABEL[o.source]}</Badge>
                    </Td>
                    <Td>{o.buyer_nickname || '-'}</Td>
                    <Td className="text-xs">{o.phone_tail || '-'}</Td>
                    <Td>{o.receiver}</Td>
                    <Td className="text-xs">{maskPhone(o.receiver_phone)}</Td>
                    <Td className="max-w-[220px] truncate text-xs" title={o.product_summary}>
                      {o.product_summary || '-'}
                    </Td>
                    <Td className="font-medium">{fmtMoney(o.total_amount)}</Td>
                    <Td>
                      <Badge tone={o.pay_status === 'paid' ? 'success' : o.pay_status === 'unpaid' ? 'warning' : 'muted'}>
                        {PAY_STATUS_LABEL[o.pay_status]}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge tone={o.check_status === 'checked' ? 'success' : 'warning'}>{o.check_status === 'checked' ? '已核对' : '待核对'}</Badge>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                    </Td>
                    <Td className="text-xs text-muted-foreground">{o.created_at}</Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openDetail(o)}>
                          <Eye className="h-3.5 w-3.5" /> 详情
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(o)}>
                          <Pencil className="h-3.5 w-3.5" /> 编辑
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => toggleCheck(o)}>
                          <ClipboardCheck className="h-3.5 w-3.5" /> {o.check_status === 'checked' ? '取消核对' : '核对'}
                        </Button>
                        <Select className="h-8 w-24 text-xs" value={o.status} onChange={(e) => changeStatus(o, e.target.value as OrderStatus)}>
                          {Object.entries(ORDER_STATUS_LABEL).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </Select>
                        {isDraft && (
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(o)}>
                            <Trash2 className="h-3.5 w-3.5" /> 删除
                          </Button>
                        )}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <div className="px-3">
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
        </div>
      </Card>

      {/* 详情弹窗 */}
      <Dialog open={detailOpen} title={`订单详情 ${detail?.order_no ?? ''}`} onClose={() => setDetailOpen(false)} width="max-w-4xl">
        {detailLoading || !detail ? (
          <Spinner />
        ) : (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">基本信息</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-border bg-muted/30 p-4 text-xs md:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">内部订单编号：</span>
                  <span className="font-medium text-foreground">{detail.order_no}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">抖店订单号：</span>
                  <span className="text-foreground">{detail.platform_order_no || '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">订单来源：</span>
                  <Badge tone={SOURCE_TONE[detail.source]}>{SOURCE_LABEL[detail.source]}</Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">买家昵称：</span>
                  <span className="text-foreground">{detail.buyer_nickname || '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">手机尾号：</span>
                  <span className="text-foreground">{detail.phone_tail || '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">成交金额：</span>
                  <span className="font-medium text-foreground">{fmtMoney(detail.total_amount)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">付款状态：</span>
                  <Badge tone={detail.pay_status === 'paid' ? 'success' : detail.pay_status === 'unpaid' ? 'warning' : 'muted'}>
                    {PAY_STATUS_LABEL[detail.pay_status]}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">核对状态：</span>
                  <Badge tone={detail.check_status === 'checked' ? 'success' : 'warning'}>
                    {detail.check_status === 'checked' ? '已核对' : '待核对'}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">订单状态：</span>
                  <Badge tone={STATUS_TONE[detail.status]}>{ORDER_STATUS_LABEL[detail.status]}</Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">创建时间：</span>
                  <span className="text-foreground">{detail.created_at}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">平台下单时间：</span>
                  <span className="text-foreground">{detail.platform_created_at || '-'}</span>
                </div>
                <div className="col-span-2 md:col-span-3">
                  <span className="text-muted-foreground">备注：</span>
                  <span className="text-foreground">{detail.remark || '-'}</span>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">完整收货信息</p>
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted/30 p-4 text-xs md:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">收件人：</span>
                  <span className="text-foreground">{detail.receiver}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">收货电话：</span>
                  <span className="font-medium text-foreground">{detail.receiver_phone || '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">收货地址：</span>
                  <span className="text-foreground">{detail.receiver_address || '-'}</span>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">商品明细</p>
              <Table>
                <thead>
                  <tr>
                    <Th>商品名称</Th>
                    <Th>商品编码</Th>
                    <Th>规格</Th>
                    <Th>单价</Th>
                    <Th>数量</Th>
                    <Th>金额</Th>
                    <Th>苗木编号</Th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((it) => (
                    <tr key={it.id}>
                      <Td>{it.product_name}</Td>
                      <Td className="text-xs">{it.product_code || '-'}</Td>
                      <Td className="text-xs">{it.spec || '-'}</Td>
                      <Td>{fmtMoney(it.unit_price)}</Td>
                      <Td>{it.quantity}</Td>
                      <Td className="font-medium">{fmtMoney(it.amount)}</Td>
                      <Td className="text-xs">{it.plant_code || '-'}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">匹配记录</p>
              {detail.matches.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">暂无匹配记录</p>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>成交编号</Th>
                      <Th>苗木编号</Th>
                      <Th>买家</Th>
                      <Th>成交价</Th>
                      <Th>匹配依据</Th>
                      <Th>状态</Th>
                      <Th>匹配人</Th>
                      <Th>创建时间</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.matches.map((m) => (
                      <tr key={m.id}>
                        <Td className="text-xs">{m.deal_no || '-'}</Td>
                        <Td className="text-xs">{m.plant_code || '-'}</Td>
                        <Td className="text-xs">{m.buyer_nickname || '-'}</Td>
                        <Td>{fmtMoney(m.price)}</Td>
                        <Td className="max-w-[220px] truncate text-xs" title={m.basis}>
                          {m.basis}
                        </Td>
                        <Td>
                          <Badge tone={m.status === 'confirmed' ? 'success' : m.status === 'pending' ? 'info' : 'danger'}>
                            {MATCH_STATUS_LABEL[m.status]}
                          </Badge>
                        </Td>
                        <Td className="text-xs">{m.matched_by_name ?? `#${m.matched_by}`}</Td>
                        <Td className="text-xs text-muted-foreground">{m.created_at}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">发货记录</p>
              {detail.shipments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">暂无发货记录</p>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>快递公司</Th>
                      <Th>运单号</Th>
                      <Th>发货时间</Th>
                      <Th>物流状态</Th>
                      <Th>最近轨迹</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.shipments.map((s) => (
                      <tr key={s.id}>
                        <Td>{s.courier}</Td>
                        <Td className="text-xs">{s.tracking_no}</Td>
                        <Td className="text-xs">{s.shipped_at}</Td>
                        <Td>
                          <Badge tone={s.ship_status === 'delivered' ? 'success' : s.ship_status === 'exception' ? 'danger' : 'info'}>
                            {SHIP_STATUS_LABEL[s.ship_status]}
                          </Badge>
                        </Td>
                        <Td className="max-w-[260px] truncate text-xs" title={s.last_event}>
                          {s.last_event || '-'}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* 新增 / 编辑弹窗 */}
      <Dialog
        open={formOpen}
        title={editing ? `编辑订单 ${editing.order_no}` : '新增订单'}
        onClose={() => setFormOpen(false)}
        width="max-w-3xl"
        footer={
          <>
            <Button onClick={() => setFormOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={save}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="订单来源" required>
              <Select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as OrderSource })}>
                {Object.entries(SOURCE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="抖店订单号" hint="不允许与已有订单重复">
              <Input value={form.platform_order_no} onChange={(e) => setForm({ ...form, platform_order_no: e.target.value })} placeholder="平台正式订单号" />
            </Field>
            <Field label="买家昵称">
              <Input value={form.buyer_nickname} onChange={(e) => setForm({ ...form, buyer_nickname: e.target.value })} />
            </Field>
            <Field label="手机尾号">
              <Input value={form.phone_tail} maxLength={4} onChange={(e) => setForm({ ...form, phone_tail: e.target.value })} placeholder="后 4 位" />
            </Field>
            <Field label="收件人" required>
              <Input value={form.receiver} onChange={(e) => setForm({ ...form, receiver: e.target.value })} />
            </Field>
            <Field label="收货电话">
              <Input value={form.receiver_phone} onChange={(e) => setForm({ ...form, receiver_phone: e.target.value })} />
            </Field>
            <Field label="收货地址" className="col-span-2">
              <Input value={form.receiver_address} onChange={(e) => setForm({ ...form, receiver_address: e.target.value })} />
            </Field>
            <Field label="付款状态" required>
              <Select value={form.pay_status} onChange={(e) => setForm({ ...form, pay_status: e.target.value as PayStatus })}>
                {Object.entries(PAY_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="成交金额（元）" required>
              <Input type="number" min="0" step="0.01" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} />
            </Field>
            <Field label="创建时间（平台下单时间）">
              <Input type="datetime-local" value={form.platform_created_at} onChange={(e) => setForm({ ...form, platform_created_at: e.target.value })} />
            </Field>
            <Field label="备注" className="col-span-2">
              <Textarea value={form.remark} onChange={(e) => setForm({ ...form, remark: e.target.value })} placeholder="选填" />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-foreground">
                商品明细 <span className="text-danger">*</span>
              </p>
              <Button size="sm" variant="outline" onClick={() => setForm({ ...form, items: [...form.items, emptyItem()] })}>
                <Plus className="h-3.5 w-3.5" /> 添加明细
              </Button>
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-2xs text-muted-foreground">
                <span className="col-span-4">商品名称 *</span>
                <span className="col-span-2">规格</span>
                <span className="col-span-2">单价 *</span>
                <span className="col-span-2">数量 *</span>
                <span className="col-span-2">苗木编号</span>
              </div>
              {form.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <Input className="col-span-4" value={it.product_name} placeholder="商品名称" onChange={(e) => updateItem(idx, { product_name: e.target.value })} />
                  <Input className="col-span-2" value={it.spec} placeholder="规格" onChange={(e) => updateItem(idx, { spec: e.target.value })} />
                  <Input className="col-span-2" type="number" min="0" step="0.01" value={it.unit_price} placeholder="单价" onChange={(e) => updateItem(idx, { unit_price: e.target.value })} />
                  <Input className="col-span-2" type="number" min="1" value={it.quantity} placeholder="数量" onChange={(e) => updateItem(idx, { quantity: e.target.value })} />
                  <div className="col-span-2 flex items-center gap-1">
                    <Input value={it.plant_code} placeholder="选填" onChange={(e) => updateItem(idx, { plant_code: e.target.value })} />
                    {form.items.length > 1 && (
                      <button
                        type="button"
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-danger"
                        onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Dialog>

      {/* 导入结果弹窗 */}
      <Dialog
        open={!!importResult}
        title="Excel 导入结果"
        onClose={() => setImportResult(null)}
        width="max-w-xl"
        footer={<Button variant="primary" onClick={() => setImportResult(null)}>知道了</Button>}
      >
        {importResult && (
          <div className="space-y-3">
            <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/30 p-4 text-sm">
              <span className="text-emerald-700">导入成功 {importResult.imported} 条</span>
              <span className="text-amber-700">跳过重复 {importResult.skipped} 条</span>
              <span className="text-red-700">失败 {importResult.errors.length} 条</span>
            </div>
            {importResult.duplicates.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">重复的抖店订单号（已跳过）</p>
                <div className="flex flex-wrap gap-1.5">
                  {importResult.duplicates.map((no) => (
                    <Badge key={no} tone="warning">
                      {no}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {importResult.errors.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">失败明细</p>
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-20">Excel 行号</Th>
                      <Th>失败原因</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {importResult.errors.map((e, i) => (
                      <tr key={i}>
                        <Td className="text-xs">{e.row}</Td>
                        <Td className="text-xs text-danger">{e.message}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
