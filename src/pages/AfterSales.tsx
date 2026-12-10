import { useEffect, useState } from 'react';
import { invoke, readImage } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
  ImageUpload,
  Input,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  Table,
  Tabs,
  Td,
  Textarea,
  Th,
  Toolbar,
  useToast,
  cn,
} from '@/components/ui';
import { Handshake, PackagePlus, Plus, Search, Trash2 } from 'lucide-react';
import type { AfterSale, AfterSaleStatus, AfterSaleType, LoginUser, Paged } from '@shared/types';
import { AFTER_SALE_TYPE_LABEL } from '@shared/types';

// ---------- 本地类型（与主进程 services/aftersales.ts 返回结构一致） ----------
interface AfterSaleRow extends AfterSale {
  buyer_nickname: string;
  receiver: string;
  receiver_phone: string;
  order_status: string;
}

interface CandidateOrder {
  id: number;
  order_no: string;
  platform_order_no: string;
  buyer_nickname: string;
  receiver: string;
  receiver_phone: string;
  status: string;
  total_amount: number;
  created_at: string;
}

const AFTER_SALE_STATUS_LABEL: Record<AfterSaleStatus, string> = {
  processing: '处理中',
  resolved: '已解决',
  closed: '已关闭',
};

const AFTER_SALE_STATUS_TONE: Record<AfterSaleStatus, 'info' | 'success' | 'muted'> = {
  processing: 'info',
  resolved: 'success',
  closed: 'muted',
};

/** 收货电话脱敏（详情弹窗显示完整号码） */
function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 4) return phone;
  if (phone.length <= 7) return `${phone.slice(0, 3)}****`;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

function Thumb({ imageKey }: { imageKey: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    readImage(imageKey)
      .then((d) => {
        if (!cancelled) setUrl(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [imageKey]);
  return url ? (
    <img src={url} alt="" className="h-16 w-16 rounded-md border border-border object-cover" />
  ) : (
    <div className="h-16 w-16 rounded-md border border-border bg-muted" />
  );
}

export default function AfterSales({ user }: { user: LoginUser }) {
  const toast = useToast();

  const [list, setList] = useState<Paged<AfterSaleRow> | null>(null);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<AfterSaleType | ''>('');
  const [statusFilter, setStatusFilter] = useState<AfterSaleStatus | ''>('');
  const [page, setPage] = useState(1);

  // 新建/编辑/处理弹窗
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AfterSaleRow | null>(null);
  const [order, setOrder] = useState<CandidateOrder | null>(null);
  const [form, setForm] = useState<{
    type: AfterSaleType;
    description: string;
    images: string[];
    refund_amount: number;
    status: AfterSaleStatus;
  }>({ type: 'damaged', description: '', images: [], refund_amount: 0, status: 'processing' });
  const [records, setRecords] = useState<AfterSale['records']>([]);
  const [reships, setReships] = useState<AfterSale['reship_records']>([]);
  const [recordInput, setRecordInput] = useState('');
  const [reshipForm, setReshipForm] = useState({ content: '', tracking_no: '' });

  // 订单选择弹窗
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerKeyword, setPickerKeyword] = useState('');
  const [pickerList, setPickerList] = useState<CandidateOrder[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  // 关闭弹窗
  const [closeTarget, setCloseTarget] = useState<AfterSaleRow | null>(null);
  const [restore, setRestore] = useState<'delivered' | 'refunded' | 'keep'>('delivered');

  const loadList = async () => {
    setLoading(true);
    try {
      setList(
        await invoke<Paged<AfterSaleRow>>('erp:aftersales:list', {
          page,
          pageSize: 10,
          keyword: query,
          type: typeFilter,
          status: statusFilter,
        })
      );
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, query, typeFilter, statusFilter]);

  // ---------- 订单候选 ----------
  const searchOrders = async () => {
    setPickerLoading(true);
    try {
      setPickerList(await invoke<CandidateOrder[]>('erp:aftersales:candidateOrders', { keyword: pickerKeyword }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setPickerLoading(false);
    }
  };

  useEffect(() => {
    if (pickerOpen) searchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerOpen]);

  // ---------- 新建 / 编辑 ----------
  const openCreate = () => {
    setEditing(null);
    setOrder(null);
    setForm({ type: 'damaged', description: '', images: [], refund_amount: 0, status: 'processing' });
    setRecords([]);
    setReships([]);
    setRecordInput('');
    setReshipForm({ content: '', tracking_no: '' });
    setDialogOpen(true);
  };

  const openEdit = (row: AfterSaleRow) => {
    setEditing(row);
    setOrder({
      id: row.order_id,
      order_no: row.order_no,
      platform_order_no: '',
      buyer_nickname: row.buyer_nickname,
      receiver: row.receiver,
      receiver_phone: row.receiver_phone,
      status: row.order_status,
      total_amount: 0,
      created_at: row.created_at,
    });
    setForm({
      type: row.type,
      description: row.description,
      images: row.images ?? [],
      refund_amount: row.refund_amount,
      status: row.status === 'closed' ? 'closed' : row.status,
    });
    setRecords(row.records ?? []);
    setReships(row.reship_records ?? []);
    setRecordInput('');
    setReshipForm({ content: '', tracking_no: '' });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!order) return toast.show('售后单必须关联原始订单才能保存', 'error');
    if (!form.description.trim()) return toast.show('请填写问题描述', 'error');
    try {
      await invoke('erp:aftersales:save', {
        id: editing?.id,
        order_id: order.id,
        type: form.type,
        description: form.description,
        images: form.images,
        refund_amount: Number(form.refund_amount) || 0,
        status: form.status === 'closed' ? 'resolved' : form.status,
      });
      toast.show(editing ? '售后单已保存' : '售后单已创建，关联订单已转入售后处理中', 'success');
      setDialogOpen(false);
      loadList();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 处理记录 / 补发记录 ----------
  const appendRecord = async (kind: 'record' | 'reship') => {
    if (!editing) return;
    const content = kind === 'reship' ? reshipForm.content : recordInput;
    if (!content.trim()) return toast.show('请填写记录内容', 'error');
    try {
      const res = await invoke<{ records: AfterSale['records']; reship_records: AfterSale['reship_records'] }>(
        'erp:aftersales:addRecord',
        {
          id: editing.id,
          kind,
          content: content.trim(),
          tracking_no: kind === 'reship' ? reshipForm.tracking_no.trim() : undefined,
        }
      );
      setRecords(res.records);
      setReships(res.reship_records);
      if (kind === 'reship') setReshipForm({ content: '', tracking_no: '' });
      else setRecordInput('');
      toast.show(kind === 'reship' ? '补发记录已登记' : '处理记录已添加', 'success');
      loadList();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 关闭 ----------
  const submitClose = async () => {
    if (!closeTarget) return;
    try {
      await invoke('erp:aftersales:close', {
        id: closeTarget.id,
        restore: closeTarget.order_status === 'after_sale' ? restore : 'keep',
      });
      toast.show('售后单已关闭', 'success');
      setCloseTarget(null);
      if (dialogOpen) setDialogOpen(false);
      loadList();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">售后管理</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">售后单关联原始订单，处理过程与补发记录全程留痕</p>
        </div>
        <Toolbar>
          <Button variant="outline" onClick={loadList}>
            刷新
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> 新建售后单
          </Button>
        </Toolbar>
      </div>

      <Card>
        <CardHeader
          title="售后单列表"
          description="售后单必须关联原始订单才能保存；创建后订单自动转入「售后处理中」"
          actions={
            <Toolbar>
              <SearchInput
                value={keyword}
                onChange={setKeyword}
                onSearch={() => {
                  setQuery(keyword);
                  setPage(1);
                }}
                placeholder="售后单号 / 订单号 / 买家 / 描述"
              />
              <Select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as AfterSaleType | '');
                  setPage(1);
                }}
                className="w-36"
              >
                <option value="">全部类型</option>
                {(Object.keys(AFTER_SALE_TYPE_LABEL) as AfterSaleType[]).map((t) => (
                  <option key={t} value={t}>
                    {AFTER_SALE_TYPE_LABEL[t]}
                  </option>
                ))}
              </Select>
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as AfterSaleStatus | '');
                  setPage(1);
                }}
                className="w-32"
              >
                <option value="">全部状态</option>
                {(Object.keys(AFTER_SALE_STATUS_LABEL) as AfterSaleStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {AFTER_SALE_STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            </Toolbar>
          }
        />
        <CardBody>
          {loading ? (
            <Spinner />
          ) : !list || list.list.length === 0 ? (
            <EmptyState title="暂无售后单" description="点击右上角「新建售后单」创建，需关联原始订单" />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>售后单号</Th>
                    <Th>关联订单</Th>
                    <Th>类型</Th>
                    <Th>问题描述</Th>
                    <Th>凭证</Th>
                    <Th>退款金额</Th>
                    <Th>补发</Th>
                    <Th>状态</Th>
                    <Th>创建时间</Th>
                    <Th>操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {list.list.map((a) => (
                    <tr key={a.id} className="hover:bg-muted/30">
                      <Td>
                        <span className="font-mono text-xs">{a.aftersale_no}</span>
                      </Td>
                      <Td>
                        <p>{a.order_no}</p>
                        <p className="text-2xs text-muted-foreground">
                          {a.receiver} · {maskPhone(a.receiver_phone)}
                        </p>
                      </Td>
                      <Td>
                        <Badge tone="warning">{AFTER_SALE_TYPE_LABEL[a.type]}</Badge>
                      </Td>
                      <Td>
                        <p className="max-w-[200px] truncate">{a.description}</p>
                      </Td>
                      <Td>
                        {(a.images ?? []).length > 0 ? (
                          <Badge tone="info">{a.images.length} 张</Badge>
                        ) : (
                          <span className="text-2xs text-muted-foreground">无</span>
                        )}
                      </Td>
                      <Td>¥{(a.refund_amount ?? 0).toFixed(2)}</Td>
                      <Td>
                        {(a.reship_records ?? []).length > 0 ? (
                          <Badge tone="primary">{a.reship_records.length} 次</Badge>
                        ) : (
                          <span className="text-2xs text-muted-foreground">无</span>
                        )}
                      </Td>
                      <Td>
                        <Badge tone={AFTER_SALE_STATUS_TONE[a.status]}>{AFTER_SALE_STATUS_LABEL[a.status]}</Badge>
                      </Td>
                      <Td>{a.created_at}</Td>
                      <Td>
                        <div className="flex items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => openEdit(a)}>
                            {a.status === 'closed' ? '查看' : '处理'}
                          </Button>
                          {a.status !== 'closed' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setCloseTarget(a);
                                setRestore(a.type === 'refund' || a.type === 'return' ? 'refunded' : 'delivered');
                              }}
                            >
                              关闭
                            </Button>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={list.page} pageSize={list.pageSize} total={list.total} onChange={setPage} />
            </>
          )}
        </CardBody>
      </Card>

      {/* 新建 / 编辑 / 处理售后单 */}
      <Dialog
        open={dialogOpen}
        title={editing ? `售后处理 · ${editing.aftersale_no}` : '新建售后单'}
        onClose={() => setDialogOpen(false)}
        width="max-w-2xl"
        footer={
          <>
            {editing && editing.status !== 'closed' && (
              <Button
                variant="danger"
                className="mr-auto"
                onClick={() => {
                  setCloseTarget(editing);
                  setRestore(editing.type === 'refund' || editing.type === 'return' ? 'refunded' : 'delivered');
                }}
              >
                关闭售后单
              </Button>
            )}
            <Button onClick={() => setDialogOpen(false)}>取消</Button>
            {(!editing || editing.status !== 'closed') && (
              <Button variant="primary" onClick={save}>
                保存
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-3">
          <Field label="关联原始订单" required hint="售后单必须关联原始订单才能保存">
            {order ? (
              <div className="flex items-start justify-between rounded-md border border-border bg-muted/30 p-3">
                <div className="text-xs">
                  <p className="font-medium text-foreground">{order.order_no}</p>
                  <p className="mt-1 text-muted-foreground">
                    买家 {order.buyer_nickname || '—'} · 收件人 {order.receiver}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    收货电话 <span className="font-mono">{order.receiver_phone || '—'}</span>
                  </p>
                  <p className="mt-0.5 text-muted-foreground">订单状态 {order.status || '—'}</p>
                </div>
                {(!editing || editing.status !== 'closed') && (
                  <Button size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
                    更换订单
                  </Button>
                )}
              </div>
            ) : (
              <Button variant="outline" onClick={() => setPickerOpen(true)}>
                <Handshake className="h-3.5 w-3.5" /> 选择订单（按订单号 / 买家搜索）
              </Button>
            )}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="售后类型" required>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AfterSaleType })}>
                {(Object.keys(AFTER_SALE_TYPE_LABEL) as AfterSaleType[]).map((t) => (
                  <option key={t} value={t}>
                    {AFTER_SALE_TYPE_LABEL[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="退款金额">
              <Input
                type="number"
                min={0}
                step={0.01}
                value={form.refund_amount}
                onChange={(e) => setForm({ ...form, refund_amount: Number(e.target.value) })}
                disabled={editing?.status === 'closed'}
              />
            </Field>
          </div>

          <Field label="问题描述" required>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="问题现象、客户诉求等"
              disabled={editing?.status === 'closed'}
            />
          </Field>

          <Field label="图片凭证">
            {editing?.status === 'closed' ? (
              <div className="flex flex-wrap gap-2">
                {(form.images ?? []).length === 0 ? (
                  <span className="text-2xs text-muted-foreground">暂无图片</span>
                ) : (
                  form.images.map((k) => <Thumb key={k} imageKey={k} />)
                )}
              </div>
            ) : (
              <ImageUpload value={form.images} onChange={(v) => setForm({ ...form, images: v })} max={8} label="上传凭证" />
            )}
          </Field>

          {editing && (
            <Field label="处理状态">
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as AfterSaleStatus })}
                disabled={editing.status === 'closed'}
              >
                <option value="processing">处理中</option>
                <option value="resolved">已解决</option>
                {editing.status === 'closed' && <option value="closed">已关闭</option>}
              </Select>
            </Field>
          )}

          {/* 处理记录 */}
          {editing && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-foreground">处理记录</p>
              {records.length === 0 ? (
                <p className="text-2xs text-muted-foreground">暂无处理记录</p>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-border p-2">
                  {records.map((r, i) => (
                    <div key={i} className="text-xs">
                      <p className="text-2xs text-muted-foreground">
                        {r.time} · {r.by}
                      </p>
                      <p className="text-foreground">{r.content}</p>
                    </div>
                  ))}
                </div>
              )}
              {editing.status !== 'closed' && (
                <div className="mt-2 flex items-center gap-2">
                  <Input
                    value={recordInput}
                    onChange={(e) => setRecordInput(e.target.value)}
                    placeholder="添加一条处理记录"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        appendRecord('record');
                      }
                    }}
                  />
                  <Button variant="outline" onClick={() => appendRecord('record')}>
                    添加
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* 补发记录 */}
          {editing && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                <PackagePlus className="h-3.5 w-3.5" /> 补发记录（含补发物流单号）
              </p>
              {reships.length === 0 ? (
                <p className="text-2xs text-muted-foreground">暂无补发记录</p>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-border p-2">
                  {reships.map((r, i) => (
                    <div key={i} className="text-xs">
                      <p className="text-2xs text-muted-foreground">
                        {r.time} · {r.by}
                        {r.tracking_no ? ` · 补发单号 ${r.tracking_no}` : ''}
                      </p>
                      <p className="text-foreground">{r.content}</p>
                    </div>
                  ))}
                </div>
              )}
              {editing.status !== 'closed' && (
                <div className="mt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={reshipForm.content}
                      onChange={(e) => setReshipForm({ ...reshipForm, content: e.target.value })}
                      placeholder="补发内容（商品/数量）"
                    />
                    <Input
                      value={reshipForm.tracking_no}
                      onChange={(e) => setReshipForm({ ...reshipForm, tracking_no: e.target.value })}
                      placeholder="补发物流单号"
                      className="font-mono"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button variant="outline" onClick={() => appendRecord('reship')}>
                      登记补发
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>

      {/* 订单选择 */}
      <Dialog open={pickerOpen} title="选择关联订单" onClose={() => setPickerOpen(false)} width="max-w-2xl">
        <Toolbar className="mb-3">
          <SearchInput value={pickerKeyword} onChange={setPickerKeyword} onSearch={searchOrders} placeholder="订单号 / 买家昵称" />
          <Button variant="outline" size="sm" onClick={searchOrders}>
            <Search className="h-3.5 w-3.5" /> 搜索
          </Button>
        </Toolbar>
        {pickerLoading ? (
          <Spinner />
        ) : pickerList.length === 0 ? (
          <EmptyState title="未找到订单" description="换个关键字再试试" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>订单编号</Th>
                <Th>买家</Th>
                <Th>收件人</Th>
                <Th>金额</Th>
                <Th>状态</Th>
                <Th>操作</Th>
              </tr>
            </thead>
            <tbody>
              {pickerList.map((o) => (
                <tr key={o.id} className="hover:bg-muted/30">
                  <Td>{o.order_no}</Td>
                  <Td>{o.buyer_nickname || '—'}</Td>
                  <Td>
                    {o.receiver} · {maskPhone(o.receiver_phone)}
                  </Td>
                  <Td>¥{o.total_amount.toFixed(2)}</Td>
                  <Td>{o.status}</Td>
                  <Td>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setOrder(o);
                        setPickerOpen(false);
                      }}
                    >
                      选择
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Dialog>

      {/* 关闭售后单 */}
      <Dialog
        open={!!closeTarget}
        title="关闭售后单"
        onClose={() => setCloseTarget(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setCloseTarget(null)}>取消</Button>
            <Button variant="primary" onClick={submitClose}>
              确认关闭
            </Button>
          </>
        }
      >
        {closeTarget && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              售后单 {closeTarget.aftersale_no}（{AFTER_SALE_TYPE_LABEL[closeTarget.type]}）将置为「已关闭」。
            </p>
            {closeTarget.order_status === 'after_sale' ? (
              <Field label="关联订单状态处理" required hint="关联订单当前处于「售后处理中」，关闭时请选择订单状态">
                <div className="space-y-2">
                  {(
                    [
                      { value: 'delivered', label: '恢复为已签收（问题已解决，订单完成）' },
                      { value: 'refunded', label: '置为已退款（退款类售后，订单退款完结）' },
                      { value: 'keep', label: '保持「售后处理中」不变' },
                    ] as const
                  ).map((opt) => (
                    <label key={opt.value} className="flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="radio"
                        name="restore"
                        checked={restore === opt.value}
                        onChange={() => setRestore(opt.value)}
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </Field>
            ) : (
              <p className="text-xs text-muted-foreground">关联订单当前状态不是「售后处理中」，关闭后订单状态保持不变。</p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
