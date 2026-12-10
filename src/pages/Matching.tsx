import { useEffect, useState } from 'react';
import { Link2, ShieldAlert, Sparkles, CheckCircle2, XCircle, Search } from 'lucide-react';
import { invoke } from '@/lib/api';
import {
  Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Pagination, SearchInput, Select,
  Spinner, Table, Td, Textarea, Th, Toolbar, useConfirm, useToast,
} from '@/components/ui';
import type { LiveDeal, LoginUser, Order, OrderMatch } from '@shared/types';
import { MATCH_STATUS_LABEL, ORDER_STATUS_LABEL, PAY_STATUS_LABEL, SOURCE_LABEL } from '@shared/types';

const PAGE_SIZE = 20;

const fmtMoney = (v: number | null | undefined) => `¥${Number(v ?? 0).toFixed(2)}`;

interface MatchSuggestion {
  deal: LiveDeal;
  order: Order;
  basis: string;
  level: 'strong' | 'medium' | 'weak';
}

type MatchRow = OrderMatch & { deal_no: string; order_no: string; plant_code: string; buyer_nickname: string; price: number };
type PendingMatch = OrderMatch & { deal_no: string; order_no: string };

interface PendingReview {
  deals: LiveDeal[];
  matches: PendingMatch[];
}

const LEVEL_META: Record<MatchSuggestion['level'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  strong: { label: '强匹配', tone: 'success' },
  medium: { label: '中匹配', tone: 'warning' },
  weak: { label: '弱匹配', tone: 'danger' },
};

const MATCH_TONE: Record<OrderMatch['status'], 'warning' | 'success' | 'danger'> = {
  pending: 'warning',
  confirmed: 'success',
  rejected: 'danger',
};

type TabKey = 'workbench' | 'suggestions' | 'pending' | 'records';

export default function Matching({ user: _user }: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<TabKey>('workbench');

  // 工作台
  const [dealsLoading, setDealsLoading] = useState(false);
  const [deals, setDeals] = useState<LiveDeal[]>([]);
  const [dealsTotal, setDealsTotal] = useState(0);
  const [dealsPage, setDealsPage] = useState(1);
  const [dealKeywordDraft, setDealKeywordDraft] = useState('');
  const [dealKeyword, setDealKeyword] = useState('');
  const [orderKeyword, setOrderKeyword] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedDealId, setSelectedDealId] = useState<number | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  // 建议 / 待核实 / 记录
  const [suggestions, setSuggestions] = useState<MatchSuggestion[]>([]);
  const [sugLoading, setSugLoading] = useState(false);
  const [pending, setPending] = useState<PendingReview | null>(null);
  const [records, setRecords] = useState<MatchRow[]>([]);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [recordsPage, setRecordsPage] = useState(1);
  const [recordKeywordDraft, setRecordKeywordDraft] = useState('');
  const [recordFilter, setRecordFilter] = useState({ status: '', keyword: '' });
  const [recordsLoading, setRecordsLoading] = useState(false);

  // 匹配弹窗
  const [matchDlg, setMatchDlg] = useState<{ open: boolean; dealId: number | null; orderId: number | null; basis: string }>({
    open: false,
    dealId: null,
    orderId: null,
    basis: '',
  });
  const [dealOptions, setDealOptions] = useState<LiveDeal[]>([]);
  const [orderOptions, setOrderOptions] = useState<Order[]>([]);
  const [matching, setMatching] = useState(false);

  // ---------- 加载 ----------
  const loadDeals = async () => {
    setDealsLoading(true);
    try {
      const res = await invoke<{ list: LiveDeal[]; total: number }>('erp:live:deals', {
        page: dealsPage,
        pageSize: PAGE_SIZE,
        match_status: 'unmatched',
        keyword: dealKeyword.trim() || undefined,
      });
      setDeals(res.list);
      setDealsTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setDealsLoading(false);
    }
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      setOrders(await invoke<Order[]>('erp:match:candidateOrders', { keyword: orderKeyword.trim() || undefined }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadSuggestions = async () => {
    setSugLoading(true);
    try {
      setSuggestions(await invoke<MatchSuggestion[]>('erp:match:suggestions'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSugLoading(false);
    }
  };

  const loadPending = async () => {
    try {
      setPending(await invoke<PendingReview>('erp:match:pendingReview'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const loadRecords = async () => {
    setRecordsLoading(true);
    try {
      const res = await invoke<{ list: MatchRow[]; total: number }>('erp:match:list', {
        page: recordsPage,
        pageSize: PAGE_SIZE,
        status: recordFilter.status || undefined,
        keyword: recordFilter.keyword.trim() || undefined,
      });
      setRecords(res.list);
      setRecordsTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setRecordsLoading(false);
    }
  };

  const refreshAll = () => {
    loadDeals();
    loadOrders();
    loadSuggestions();
    loadPending();
    loadRecords();
    setSelectedDealId(null);
    setSelectedOrderId(null);
  };

  useEffect(() => {
    loadDeals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealsPage, dealKeyword]);

  useEffect(() => {
    loadSuggestions();
    loadPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordsPage, recordFilter]);

  // ---------- 匹配弹窗 ----------
  const openMatchDialog = async (dealId: number | null, orderId: number | null, basis = '') => {
    setMatchDlg({ open: true, dealId, orderId, basis });
    try {
      const [dRes, oRes] = await Promise.all([
        invoke<{ list: LiveDeal[] }>('erp:live:deals', { match_status: 'unmatched', page: 1, pageSize: 100 }),
        invoke<Order[]>('erp:match:candidateOrders', { keyword: '' }),
      ]);
      setDealOptions(dRes.list);
      setOrderOptions(oRes);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const dealSelected = dealOptions.find((d) => d.id === matchDlg.dealId) ?? deals.find((d) => d.id === matchDlg.dealId) ?? null;
  const orderSelected = orderOptions.find((o) => o.id === matchDlg.orderId) ?? orders.find((o) => o.id === matchDlg.orderId) ?? null;
  const pairSuggestion =
    matchDlg.dealId && matchDlg.orderId
      ? suggestions.find((s) => s.deal.id === matchDlg.dealId && s.order.id === matchDlg.orderId)
      : undefined;

  const submitMatch = async (confirmNow: boolean) => {
    const { dealId, orderId, basis } = matchDlg;
    if (!dealId || !orderId) return toast.show('请选择成交记录和订单', 'error');
    if (!basis.trim()) return toast.show('请填写匹配依据', 'error');
    setMatching(true);
    try {
      await invoke('erp:match:match', { deal_id: dealId, order_id: orderId, basis: basis.trim(), confirm: confirmNow });
      toast.show(confirmNow ? '匹配已确认' : '已提交待确认匹配', 'success');
      setMatchDlg({ open: false, dealId: null, orderId: null, basis: '' });
      refreshAll();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setMatching(false);
    }
  };

  const confirmOne = async (id: number) => {
    try {
      await invoke('erp:match:confirm', { id });
      toast.show('匹配已确认', 'success');
      refreshAll();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const unmatchOne = async (row: PendingMatch | MatchRow) => {
    const ok = await confirm({
      title: '解除匹配',
      message: `确定解除 成交 ${row.deal_no} 与订单 ${row.order_no} 的匹配吗？解除后成交记录回到未匹配状态，苗木占用将被释放；已发货订单不能解除匹配。`,
      danger: true,
      confirmText: '解除匹配',
    });
    if (!ok) return;
    try {
      await invoke('erp:match:unmatch', { id: row.id });
      toast.show('已解除匹配', 'success');
      refreshAll();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const tabs = [
    { value: 'workbench', label: '匹配工作台' },
    { value: 'suggestions', label: '智能匹配建议', count: suggestions.length },
    { value: 'pending', label: '待核实列表', count: pending ? pending.deals.length + pending.matches.length : undefined },
    { value: 'records', label: '匹配记录' },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">订单匹配</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">直播成交记录 ↔ 抖店正式订单 人工匹配与核实</p>
        </div>
      </div>

      {/* 常驻防错提示 */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-xs leading-relaxed text-amber-800">
          匹配必须人工确认：手机尾号仅辅助识别，禁止仅凭尾号自动确认买家身份；同一棵苗只允许分配给一个订单。
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1.5">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value as TabKey)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === t.value ? 'bg-primary text-primary-foreground shadow-soft' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {t.label}
              {t.count !== undefined && <span className="ml-1 text-2xs opacity-70">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* ============ 匹配工作台 ============ */}
      {tab === 'workbench' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* 左：未匹配成交 */}
            <Card>
              <CardHeader title="直播成交记录（未匹配）" description="选择一条待匹配的直播成交" />
              <div className="border-b border-border px-5 py-3">
                <Toolbar>
                  <SearchInput
                    value={dealKeywordDraft}
                    onChange={setDealKeywordDraft}
                    onSearch={() => {
                      setDealKeyword(dealKeywordDraft);
                      setDealsPage(1);
                    }}
                    placeholder="成交编号 / 苗木 / 买家 / 尾号"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDealKeyword(dealKeywordDraft);
                      setDealsPage(1);
                    }}
                  >
                    <Search className="h-3.5 w-3.5" /> 查询
                  </Button>
                </Toolbar>
              </div>
              {dealsLoading ? (
                <Spinner />
              ) : deals.length === 0 ? (
                <EmptyState title="暂无未匹配的成交记录" description="所有直播成交均已完成匹配" />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-10" />
                      <Th>成交编号</Th>
                      <Th>苗木编号</Th>
                      <Th>买家</Th>
                      <Th>尾号</Th>
                      <Th>成交价</Th>
                      <Th>成交时间</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {deals.map((d) => (
                      <tr
                        key={d.id}
                        className={`cursor-pointer hover:bg-muted/30 ${selectedDealId === d.id ? 'bg-primary/5' : ''}`}
                        onClick={() => setSelectedDealId(d.id === selectedDealId ? null : d.id)}
                      >
                        <Td>
                          <input type="radio" className="h-3.5 w-3.5 accent-blue-600" checked={selectedDealId === d.id} onChange={() => setSelectedDealId(d.id)} />
                        </Td>
                        <Td className="font-medium text-foreground">{d.deal_no}</Td>
                        <Td className="text-xs">{d.plant_code}</Td>
                        <Td>{d.buyer_nickname || '-'}</Td>
                        <Td className="text-xs">{d.buyer_phone_tail || '-'}</Td>
                        <Td className="font-medium">{fmtMoney(d.price)}</Td>
                        <Td className="text-xs text-muted-foreground">{d.deal_time}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              <div className="px-3">
                <Pagination page={dealsPage} pageSize={PAGE_SIZE} total={dealsTotal} onChange={setDealsPage} />
              </div>
            </Card>

            {/* 右：订单候选 */}
            <Card>
              <CardHeader title="抖店正式订单候选" description="仅显示待核对 / 待发货状态的订单" />
              <div className="border-b border-border px-5 py-3">
                <Toolbar>
                  <SearchInput value={orderKeyword} onChange={setOrderKeyword} onSearch={loadOrders} placeholder="订单号 / 抖店单号 / 买家" />
                  <Button size="sm" variant="outline" onClick={loadOrders}>
                    <Search className="h-3.5 w-3.5" /> 查询
                  </Button>
                </Toolbar>
              </div>
              {ordersLoading ? (
                <Spinner />
              ) : orders.length === 0 ? (
                <EmptyState title="暂无候选订单" description="没有处于待核对 / 待发货状态的订单" />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-10" />
                      <Th>订单号</Th>
                      <Th>抖店订单号</Th>
                      <Th>买家</Th>
                      <Th>尾号</Th>
                      <Th>金额</Th>
                      <Th>状态</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr
                        key={o.id}
                        className={`cursor-pointer hover:bg-muted/30 ${selectedOrderId === o.id ? 'bg-primary/5' : ''}`}
                        onClick={() => setSelectedOrderId(o.id === selectedOrderId ? null : o.id)}
                      >
                        <Td>
                          <input type="radio" className="h-3.5 w-3.5 accent-blue-600" checked={selectedOrderId === o.id} onChange={() => setSelectedOrderId(o.id)} />
                        </Td>
                        <Td className="font-medium text-foreground">{o.order_no}</Td>
                        <Td className="text-xs">{o.platform_order_no || '-'}</Td>
                        <Td>{o.buyer_nickname || '-'}</Td>
                        <Td className="text-xs">{o.phone_tail || '-'}</Td>
                        <Td className="font-medium">{fmtMoney(o.total_amount)}</Td>
                        <Td>
                          <Badge tone={o.status === 'pending_ship' ? 'primary' : 'warning'}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              <div className="px-4 py-2 text-2xs text-muted-foreground">最多显示 50 条候选，可用关键字缩小范围</div>
            </Card>
          </div>

          {/* 选择汇总 */}
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-muted-foreground">
                已选成交：
                {dealSelected ? (
                  <span className="ml-1 font-medium text-foreground">
                    {dealSelected.deal_no} · {dealSelected.plant_code} · {dealSelected.buyer_nickname || '未知买家'} · {fmtMoney(dealSelected.price)}
                  </span>
                ) : (
                  <span className="ml-1 text-muted-foreground/70">未选择</span>
                )}
              </span>
              <span className="text-muted-foreground">
                已选订单：
                {orderSelected ? (
                  <span className="ml-1 font-medium text-foreground">
                    {orderSelected.order_no} · {orderSelected.buyer_nickname || '未知买家'} · {fmtMoney(orderSelected.total_amount)}
                  </span>
                ) : (
                  <span className="ml-1 text-muted-foreground/70">未选择</span>
                )}
              </span>
            </div>
            <Button variant="primary" disabled={!selectedDealId || !selectedOrderId} onClick={() => openMatchDialog(selectedDealId, selectedOrderId)}>
              <Link2 className="h-4 w-4" /> 发起匹配
            </Button>
          </Card>
        </div>
      )}

      {/* ============ 智能匹配建议 ============ */}
      {tab === 'suggestions' && (
        <Card>
          <CardHeader
            title="智能匹配建议"
            description="依据买家昵称 / 手机尾号 / 金额自动生成，仅供人工参考，不会自动确认"
            actions={
              <Button size="sm" variant="outline" onClick={loadSuggestions}>
                刷新建议
              </Button>
            }
          />
          {sugLoading ? (
            <Spinner />
          ) : suggestions.length === 0 ? (
            <EmptyState title="暂无匹配建议" description="当存在未匹配的已付款成交与待发货订单时，系统会给出参考建议" />
          ) : (
            <div className="divide-y divide-border">
              {suggestions.map((s, i) => (
                <div key={i} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <Badge tone={LEVEL_META[s.level].tone}>{LEVEL_META[s.level].label}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span className="text-muted-foreground">
                        成交编号 <span className="font-medium text-foreground">{s.deal.deal_no}</span>
                      </span>
                      <span className="text-muted-foreground">
                        订单号 <span className="font-medium text-foreground">{s.order.order_no}</span>
                      </span>
                      <span className="text-muted-foreground">
                        苗木 <span className="text-foreground">{s.deal.plant_code}</span>
                      </span>
                      <span className="text-muted-foreground">
                        买家 <span className="text-foreground">{s.deal.buyer_nickname || '-'}（尾号 {s.deal.buyer_phone_tail || '-'}）</span>
                      </span>
                      <span className="text-muted-foreground">
                        金额 <span className="font-medium text-foreground">{fmtMoney(s.deal.price)}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-2xs text-muted-foreground">依据：{s.basis}</p>
                    {s.level === 'weak' && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-2xs font-medium text-red-700">
                        <ShieldAlert className="h-3 w-3" /> 手机尾号仅作辅助，不允许仅凭尾号确认买家身份
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => openMatchDialog(s.deal.id, s.order.id, s.basis)}
                  >
                    采纳并匹配
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ============ 待核实列表 ============ */}
      {tab === 'pending' && (
        <div className="space-y-4">
          <Card>
            <CardHeader title={`未匹配成交（${pending?.deals.length ?? 0}）`} description="尚未关联正式订单的直播成交，需人工核实后匹配" />
            {!pending ? (
              <Spinner />
            ) : pending.deals.length === 0 ? (
              <EmptyState title="暂无未匹配成交" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>成交编号</Th>
                    <Th>场次</Th>
                    <Th>苗木编号</Th>
                    <Th>买家</Th>
                    <Th>尾号</Th>
                    <Th>成交价</Th>
                    <Th>成交时间</Th>
                    <Th>付款状态</Th>
                    <Th className="w-24">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {pending.deals.map((d) => (
                    <tr key={d.id} className="hover:bg-muted/30">
                      <Td className="font-medium text-foreground">{d.deal_no}</Td>
                      <Td className="text-xs">{(d as LiveDeal & { session_no?: string }).session_no ?? `场次#${d.session_id}`}</Td>
                      <Td className="text-xs">{d.plant_code}</Td>
                      <Td>{d.buyer_nickname || '-'}</Td>
                      <Td className="text-xs">{d.buyer_phone_tail || '-'}</Td>
                      <Td className="font-medium">{fmtMoney(d.price)}</Td>
                      <Td className="text-xs text-muted-foreground">{d.deal_time}</Td>
                      <Td>
                        <Badge tone={d.pay_status === 'paid' ? 'success' : d.pay_status === 'unpaid' ? 'warning' : 'muted'}>
                          {PAY_STATUS_LABEL[d.pay_status]}
                        </Badge>
                      </Td>
                      <Td>
                        <Button size="sm" variant="outline" onClick={() => openMatchDialog(d.id, null)}>
                          去匹配
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader title={`待确认匹配（${pending?.matches.length ?? 0}）`} description="已提交但尚未确认的匹配，确认前请核实买家身份与金额" />
            {!pending ? (
              <Spinner />
            ) : pending.matches.length === 0 ? (
              <EmptyState title="暂无待确认匹配" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>匹配ID</Th>
                    <Th>成交编号</Th>
                    <Th>订单号</Th>
                    <Th>匹配依据</Th>
                    <Th>提交时间</Th>
                    <Th className="w-40">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {pending.matches.map((m) => (
                    <tr key={m.id} className="hover:bg-muted/30">
                      <Td>#{m.id}</Td>
                      <Td className="font-medium text-foreground">{m.deal_no}</Td>
                      <Td className="font-medium text-foreground">{m.order_no}</Td>
                      <Td className="max-w-[280px] truncate text-xs" title={m.basis}>
                        {m.basis}
                      </Td>
                      <Td className="text-xs text-muted-foreground">{m.created_at}</Td>
                      <Td>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="primary" onClick={() => confirmOne(m.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> 确认
                          </Button>
                          <Button size="sm" variant="outline" className="text-danger" onClick={() => unmatchOne(m)}>
                            <XCircle className="h-3.5 w-3.5" /> 解除
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* ============ 匹配记录 ============ */}
      {tab === 'records' && (
        <Card>
          <CardHeader title="匹配记录" description="全部匹配关系及其确认状态" />
          <div className="border-b border-border px-5 py-3">
            <Toolbar>
              <Select
                className="w-32"
                value={recordFilter.status}
                onChange={(e) => {
                  setRecordFilter({ ...recordFilter, status: e.target.value });
                  setRecordsPage(1);
                }}
              >
                <option value="">全部状态</option>
                {Object.entries(MATCH_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
              <SearchInput
                value={recordKeywordDraft}
                onChange={setRecordKeywordDraft}
                onSearch={() => {
                  setRecordFilter({ ...recordFilter, keyword: recordKeywordDraft });
                  setRecordsPage(1);
                }}
                placeholder="成交编号 / 订单号 / 苗木 / 买家"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setRecordFilter({ ...recordFilter, keyword: recordKeywordDraft });
                  setRecordsPage(1);
                }}
              >
                <Search className="h-3.5 w-3.5" /> 查询
              </Button>
            </Toolbar>
          </div>
          {recordsLoading ? (
            <Spinner />
          ) : records.length === 0 ? (
            <EmptyState title="暂无匹配记录" description="在「匹配工作台」或「智能匹配建议」中建立匹配后会出现在这里" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>匹配ID</Th>
                  <Th>成交编号</Th>
                  <Th>订单号</Th>
                  <Th>苗木编号</Th>
                  <Th>买家昵称</Th>
                  <Th>成交金额</Th>
                  <Th>匹配依据</Th>
                  <Th>状态</Th>
                  <Th>匹配人</Th>
                  <Th>创建时间</Th>
                  <Th>确认时间</Th>
                  <Th className="w-40">操作</Th>
                </tr>
              </thead>
              <tbody>
                {records.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/30">
                    <Td>#{m.id}</Td>
                    <Td className="font-medium text-foreground">{m.deal_no}</Td>
                    <Td className="font-medium text-foreground">{m.order_no}</Td>
                    <Td className="text-xs">{m.plant_code || '-'}</Td>
                    <Td>{m.buyer_nickname || '-'}</Td>
                    <Td className="font-medium">{fmtMoney(m.price)}</Td>
                    <Td className="max-w-[240px] truncate text-xs" title={m.basis}>
                      {m.basis}
                    </Td>
                    <Td>
                      <Badge tone={MATCH_TONE[m.status]}>{MATCH_STATUS_LABEL[m.status]}</Badge>
                    </Td>
                    <Td className="text-xs">{m.matched_by_name ?? `#${m.matched_by}`}</Td>
                    <Td className="text-xs text-muted-foreground">{m.created_at}</Td>
                    <Td className="text-xs text-muted-foreground">{m.confirmed_at || '-'}</Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        {m.status === 'pending' && (
                          <Button size="sm" variant="primary" onClick={() => confirmOne(m.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> 确认
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="text-danger" onClick={() => unmatchOne(m)}>
                          <XCircle className="h-3.5 w-3.5" /> 解除
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <div className="px-3">
            <Pagination page={recordsPage} pageSize={PAGE_SIZE} total={recordsTotal} onChange={setRecordsPage} />
          </div>
        </Card>
      )}

      {/* 匹配弹窗 */}
      <Dialog
        open={matchDlg.open}
        title="建立匹配"
        onClose={() => setMatchDlg({ open: false, dealId: null, orderId: null, basis: '' })}
        width="max-w-2xl"
        footer={
          <>
            <Button onClick={() => setMatchDlg({ open: false, dealId: null, orderId: null, basis: '' })}>取消</Button>
            <Button variant="outline" loading={matching} onClick={() => submitMatch(false)}>
              提交待确认
            </Button>
            <Button variant="primary" loading={matching} onClick={() => submitMatch(true)}>
              确认匹配
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <p className="text-2xs leading-relaxed text-amber-800">
              手机尾号仅作辅助识别，禁止仅凭尾号确认买家身份；同一棵苗只允许分配给一个订单。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {matchDlg.dealId && dealSelected ? (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <span className="text-muted-foreground">直播成交：</span>
                <span className="font-medium text-foreground">
                  {dealSelected.deal_no} · {dealSelected.plant_code} · {dealSelected.buyer_nickname || '未知买家'}（尾号 {dealSelected.buyer_phone_tail || '-'}）·{' '}
                  {fmtMoney(dealSelected.price)}
                </span>
              </div>
            ) : (
              <Field label="直播成交记录" required>
                <Select value={matchDlg.dealId ? String(matchDlg.dealId) : ''} onChange={(e) => setMatchDlg({ ...matchDlg, dealId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">请选择未匹配的成交记录</option>
                  {dealOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.deal_no} · {d.plant_code} · {d.buyer_nickname || '未知买家'} · {fmtMoney(d.price)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {matchDlg.orderId && orderSelected ? (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <span className="text-muted-foreground">抖店订单：</span>
                <span className="font-medium text-foreground">
                  {orderSelected.order_no} · {orderSelected.platform_order_no || '无抖店单号'} · {orderSelected.buyer_nickname || '未知买家'}（尾号{' '}
                  {orderSelected.phone_tail || '-'}）· {SOURCE_LABEL[orderSelected.source]} · {fmtMoney(orderSelected.total_amount)}
                </span>
              </div>
            ) : (
              <Field label="抖店正式订单" required>
                <Select value={matchDlg.orderId ? String(matchDlg.orderId) : ''} onChange={(e) => setMatchDlg({ ...matchDlg, orderId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">请选择待核对 / 待发货的订单</option>
                  {orderOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_no} · {o.buyer_nickname || '未知买家'} · {fmtMoney(o.total_amount)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="匹配依据" required hint="必填。如：昵称+尾号+金额已人工核实">
              <Textarea
                value={matchDlg.basis}
                onChange={(e) => setMatchDlg({ ...matchDlg, basis: e.target.value })}
                placeholder="如：昵称+尾号+金额已人工核实"
              />
            </Field>

            {pairSuggestion && (
              <button
                type="button"
                className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-left text-2xs transition-colors hover:border-primary/40"
                onClick={() => setMatchDlg({ ...matchDlg, basis: pairSuggestion.basis })}
              >
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="text-muted-foreground">
                  <Badge tone={LEVEL_META[pairSuggestion.level].tone} className="mr-1.5">
                    {LEVEL_META[pairSuggestion.level].label}
                  </Badge>
                  建议依据：{pairSuggestion.basis}（点击填入）
                </span>
              </button>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
