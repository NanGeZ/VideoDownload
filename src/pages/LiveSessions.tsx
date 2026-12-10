import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Radio, ListChecks } from 'lucide-react';
import { invoke, readImage } from '@/lib/api';
import {
  Badge, Button, Card, Dialog, EmptyState, Field, ImageUpload, Input, Pagination, SearchInput,
  Select, Spinner, Table, Td, Textarea, Th, Toolbar, useConfirm, useToast,
} from '@/components/ui';
import type { LiveDeal, LiveSession, LoginUser, PayStatus } from '@shared/types';
import { PAY_STATUS_LABEL } from '@shared/types';

const PAGE_SIZE = 20;

const fmtMoney = (v: number | null | undefined) => `¥${Number(v ?? 0).toFixed(2)}`;

/** datetime-local 值 <-> 存储值 */
const toLocalInput = (s?: string) => (s ?? '').slice(0, 16).replace(' ', 'T');
const fromLocalInput = (s: string) => (s ? `${s.replace('T', ' ')}${s.length === 16 ? ':00' : ''}` : '');

/** images 列在不同链路下可能是 JSON 字符串或数组，统一解析 */
function parseImages(v: unknown): string[] {
  if (Array.isArray(v)) return v as string[];
  if (typeof v === 'string' && v.trim()) {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

type DealMatchStatus = LiveDeal['match_status'];
const DEAL_MATCH_META: Record<DealMatchStatus, { label: string; tone: 'warning' | 'info' | 'success' }> = {
  unmatched: { label: '未匹配', tone: 'warning' },
  matched: { label: '已匹配待确认', tone: 'info' },
  pending_review: { label: '待核实', tone: 'warning' },
  confirmed: { label: '已确认', tone: 'success' },
};

// 图片缩略图（带缓存）
const imgCache = new Map<string, string>();
function Thumb({ images }: { images: string[] }) {
  const key = images[0];
  const [url, setUrl] = useState<string>(() => (key ? imgCache.get(key) ?? '' : ''));
  useEffect(() => {
    if (!key) return;
    const cached = imgCache.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    let cancelled = false;
    readImage(key)
      .then((u) => {
        imgCache.set(key, u);
        if (!cancelled) setUrl(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key]);
  if (!key) return <span className="text-xs text-muted-foreground">-</span>;
  return url ? (
    <img src={url} alt="" className="h-10 w-10 rounded-md border border-border object-cover" />
  ) : (
    <div className="h-10 w-10 rounded-md border border-border bg-muted" />
  );
}

interface SessionForm {
  live_date: string;
  host: string;
  controller: string;
  note: string;
}
const emptySessionForm = (): SessionForm => ({ live_date: '', host: '', controller: '', note: '' });

interface DealForm {
  session_id: string;
  plant_code: string;
  buyer_nickname: string;
  buyer_phone_tail: string;
  price: string;
  deal_time: string;
  pay_status: PayStatus;
  note: string;
  images: string[];
}
const emptyDealForm = (): DealForm => ({
  session_id: '',
  plant_code: '',
  buyer_nickname: '',
  buyer_phone_tail: '',
  price: '',
  deal_time: '',
  pay_status: 'paid',
  note: '',
  images: [],
});

export default function LiveSessions({ user: _user }: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<'sessions' | 'deals'>('sessions');

  // 场次
  const [loading, setLoading] = useState(false);
  const [list, setList] = useState<LiveSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [keyword, setKeyword] = useState('');
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<LiveSession | null>(null);
  const [sessionForm, setSessionForm] = useState<SessionForm>(emptySessionForm);
  const [saving, setSaving] = useState(false);

  // 场次下拉选项（供成交筛选/表单使用）
  const [sessionOptions, setSessionOptions] = useState<LiveSession[]>([]);

  // 成交记录
  const [dealsLoading, setDealsLoading] = useState(false);
  const [deals, setDeals] = useState<LiveDeal[]>([]);
  const [dealsTotal, setDealsTotal] = useState(0);
  const [dealsPage, setDealsPage] = useState(1);
  const [dealKeywordDraft, setDealKeywordDraft] = useState('');
  const [dealFilter, setDealFilter] = useState({ keyword: '', session_id: '', match_status: '' });
  const [dealFormOpen, setDealFormOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<LiveDeal | null>(null);
  const [dealForm, setDealForm] = useState<DealForm>(emptyDealForm);

  // ---------- 场次 ----------
  const loadSessions = async () => {
    setLoading(true);
    try {
      const res = await invoke<{ list: LiveSession[]; total: number }>('erp:live:sessions', {
        page,
        pageSize: PAGE_SIZE,
        keyword: keyword.trim() || undefined,
      });
      setList(res.list);
      setTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadSessionOptions = async () => {
    try {
      const res = await invoke<{ list: LiveSession[] }>('erp:live:sessions', { page: 1, pageSize: 500 });
      setSessionOptions(res.list);
    } catch {
      /* 下拉选项加载失败不阻塞页面 */
    }
  };

  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, keyword]);

  useEffect(() => {
    loadSessionOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSessionCreate = () => {
    setEditingSession(null);
    setSessionForm(emptySessionForm());
    setSessionFormOpen(true);
  };

  const openSessionEdit = (s: LiveSession) => {
    setEditingSession(s);
    setSessionForm({ live_date: s.live_date, host: s.host, controller: s.controller, note: s.note ?? '' });
    setSessionFormOpen(true);
  };

  const saveSession = async () => {
    if (!sessionForm.live_date) return toast.show('请选择直播日期', 'error');
    if (!sessionForm.host.trim()) return toast.show('请填写主播', 'error');
    setSaving(true);
    try {
      await invoke('erp:live:saveSession', {
        id: editingSession?.id,
        live_date: sessionForm.live_date,
        host: sessionForm.host.trim(),
        controller: sessionForm.controller.trim(),
        note: sessionForm.note,
        status: editingSession?.status ?? 'open',
      });
      toast.show(editingSession ? '场次更新成功' : '场次创建成功', 'success');
      setSessionFormOpen(false);
      loadSessions();
      loadSessionOptions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeSession = async (s: LiveSession) => {
    const ok = await confirm({
      title: '删除直播场次',
      message: `确定删除场次 ${s.session_no} 吗？已有一物一拍记录的场次不允许删除。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:live:deleteSession', { id: s.id });
      toast.show('删除成功', 'success');
      loadSessions();
      loadSessionOptions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 成交记录 ----------
  const loadDeals = async () => {
    setDealsLoading(true);
    try {
      const res = await invoke<{ list: LiveDeal[]; total: number }>('erp:live:deals', {
        page: dealsPage,
        pageSize: PAGE_SIZE,
        keyword: dealFilter.keyword.trim() || undefined,
        session_id: dealFilter.session_id ? Number(dealFilter.session_id) : undefined,
        match_status: dealFilter.match_status || undefined,
      });
      setDeals(res.list);
      setDealsTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setDealsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'deals') loadDeals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, dealsPage, dealFilter]);

  const openDealCreate = () => {
    if (sessionOptions.length === 0) {
      toast.show('请先创建直播场次', 'error');
      return;
    }
    setEditingDeal(null);
    setDealForm({ ...emptyDealForm(), session_id: String(dealFilter.session_id || sessionOptions[0].id) });
    setDealFormOpen(true);
  };

  const openDealEdit = (d: LiveDeal) => {
    if (d.match_status === 'confirmed') {
      toast.show('已确认匹配的成交记录不允许修改，请先解除匹配', 'error');
      return;
    }
    setEditingDeal(d);
    setDealForm({
      session_id: String(d.session_id),
      plant_code: d.plant_code,
      buyer_nickname: d.buyer_nickname,
      buyer_phone_tail: d.buyer_phone_tail,
      price: String(d.price ?? ''),
      deal_time: toLocalInput(d.deal_time),
      pay_status: d.pay_status,
      note: d.note ?? '',
      images: parseImages(d.images),
    });
    setDealFormOpen(true);
  };

  const saveDeal = async () => {
    if (!dealForm.session_id) return toast.show('请选择直播场次', 'error');
    if (!dealForm.plant_code.trim()) return toast.show('请填写苗木编号', 'error');
    if (dealForm.price.trim() === '' || !(Number(dealForm.price) >= 0)) return toast.show('成交价格不正确', 'error');
    setSaving(true);
    try {
      await invoke('erp:live:saveDeal', {
        id: editingDeal?.id,
        session_id: Number(dealForm.session_id),
        plant_code: dealForm.plant_code.trim(),
        buyer_nickname: dealForm.buyer_nickname.trim(),
        buyer_phone_tail: dealForm.buyer_phone_tail.trim(),
        price: Number(dealForm.price),
        deal_time: fromLocalInput(dealForm.deal_time),
        pay_status: dealForm.pay_status,
        note: dealForm.note,
        images: dealForm.images,
      });
      toast.show(editingDeal ? '成交记录更新成功' : '成交记录录入成功', 'success');
      setDealFormOpen(false);
      loadDeals();
      loadSessions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeDeal = async (d: LiveDeal) => {
    if (d.match_status === 'confirmed') {
      toast.show('已确认匹配的成交记录不允许删除，请先解除匹配', 'error');
      return;
    }
    const ok = await confirm({
      title: '删除一物一拍记录',
      message: `确定删除成交记录 ${d.deal_no}（苗木 ${d.plant_code}）吗？删除后不可恢复。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:live:deleteDeal', { id: d.id });
      toast.show('删除成功', 'success');
      loadDeals();
      loadSessions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">直播一物一拍</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">按场次记录每棵苗的成交信息，同一棵苗不允许重复成交</p>
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1.5">
        <button
          onClick={() => setTab('sessions')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === 'sessions' ? 'bg-primary text-primary-foreground shadow-soft' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Radio className="h-3.5 w-3.5" /> 直播场次
        </button>
        <button
          onClick={() => setTab('deals')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === 'deals' ? 'bg-primary text-primary-foreground shadow-soft' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" /> 一物一拍记录
        </button>
      </div>

      {tab === 'sessions' ? (
        <>
          <Toolbar>
            <SearchInput
              value={keywordDraft}
              onChange={setKeywordDraft}
              onSearch={() => {
                setKeyword(keywordDraft);
                setPage(1);
              }}
              placeholder="场次编号 / 主播 / 场控"
            />
            <Button
              variant="outline"
              onClick={() => {
                setKeyword(keywordDraft);
                setPage(1);
              }}
            >
              查询
            </Button>
            <div className="ml-auto">
              <Button variant="primary" onClick={openSessionCreate}>
                <Plus className="h-4 w-4" /> 创建场次
              </Button>
            </div>
          </Toolbar>

          <Card>
            {loading ? (
              <Spinner />
            ) : list.length === 0 ? (
              <EmptyState title="暂无直播场次" description="点击「创建场次」记录每场直播的基本信息" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>场次编号</Th>
                    <Th>直播日期</Th>
                    <Th>主播</Th>
                    <Th>场控</Th>
                    <Th>成交总量</Th>
                    <Th>成交金额</Th>
                    <Th>备注</Th>
                    <Th>状态</Th>
                    <Th className="w-36">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <Td className="font-medium text-foreground">{s.session_no}</Td>
                      <Td>{s.live_date}</Td>
                      <Td>{s.host}</Td>
                      <Td>{s.controller || '-'}</Td>
                      <Td>{s.deal_count} 棵</Td>
                      <Td className="font-medium">{fmtMoney(s.deal_amount)}</Td>
                      <Td className="max-w-[200px] truncate text-xs" title={s.note}>
                        {s.note || '-'}
                      </Td>
                      <Td>
                        <Badge tone={s.status === 'open' ? 'success' : 'muted'}>{s.status === 'open' ? '进行中' : '已结束'}</Badge>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openSessionEdit(s)}>
                            <Pencil className="h-3.5 w-3.5" /> 编辑
                          </Button>
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => removeSession(s)}>
                            <Trash2 className="h-3.5 w-3.5" /> 删除
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <div className="px-3">
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
            </div>
          </Card>
        </>
      ) : (
        <>
          <Toolbar>
            <SearchInput
              value={dealKeywordDraft}
              onChange={setDealKeywordDraft}
              onSearch={() => {
                setDealFilter({ ...dealFilter, keyword: dealKeywordDraft });
                setDealsPage(1);
              }}
              placeholder="成交编号 / 苗木编号 / 买家 / 尾号"
              className="w-56"
            />
            <Button
              variant="outline"
              onClick={() => {
                setDealFilter({ ...dealFilter, keyword: dealKeywordDraft });
                setDealsPage(1);
              }}
            >
              查询
            </Button>
            <Select
              className="w-44"
              value={dealFilter.session_id}
              onChange={(e) => {
                setDealFilter({ ...dealFilter, session_id: e.target.value });
                setDealsPage(1);
              }}
            >
              <option value="">全部场次</option>
              {sessionOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_no}（{s.live_date}）
                </option>
              ))}
            </Select>
            <Select
              className="w-36"
              value={dealFilter.match_status}
              onChange={(e) => {
                setDealFilter({ ...dealFilter, match_status: e.target.value });
                setDealsPage(1);
              }}
            >
              <option value="">全部匹配状态</option>
              {Object.entries(DEAL_MATCH_META).map(([v, m]) => (
                <option key={v} value={v}>
                  {m.label}
                </option>
              ))}
            </Select>
            <div className="ml-auto">
              <Button variant="primary" onClick={openDealCreate}>
                <Plus className="h-4 w-4" /> 录入成交
              </Button>
            </div>
          </Toolbar>

          <Card>
            {dealsLoading ? (
              <Spinner />
            ) : deals.length === 0 ? (
              <EmptyState title="暂无成交记录" description="直播成交后点击「录入成交」登记苗木编号、买家与成交价" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>成交编号</Th>
                    <Th>关联场次</Th>
                    <Th>苗木编号</Th>
                    <Th>苗木图片</Th>
                    <Th>买家昵称</Th>
                    <Th>手机尾号</Th>
                    <Th>成交价格</Th>
                    <Th>成交时间</Th>
                    <Th>付款状态</Th>
                    <Th>匹配状态</Th>
                    <Th>关联订单号</Th>
                    <Th className="w-36">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {deals.map((d) => (
                    <tr key={d.id} className="hover:bg-muted/30">
                      <Td className="font-medium text-foreground">{d.deal_no}</Td>
                      <Td className="text-xs">{d.session_no ?? `场次#${d.session_id}`}</Td>
                      <Td className="text-xs">{d.plant_code}</Td>
                      <Td>
                        <Thumb images={parseImages(d.images)} />
                      </Td>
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
                        <Badge tone={DEAL_MATCH_META[d.match_status].tone}>{DEAL_MATCH_META[d.match_status].label}</Badge>
                      </Td>
                      <Td className="text-xs">{d.matched_order_no ?? '-'}</Td>
                      <Td>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openDealEdit(d)}>
                            <Pencil className="h-3.5 w-3.5" /> 编辑
                          </Button>
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => removeDeal(d)}>
                            <Trash2 className="h-3.5 w-3.5" /> 删除
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <div className="px-3">
              <Pagination page={dealsPage} pageSize={PAGE_SIZE} total={dealsTotal} onChange={setDealsPage} />
            </div>
          </Card>
        </>
      )}

      {/* 场次弹窗 */}
      <Dialog
        open={sessionFormOpen}
        title={editingSession ? `编辑场次 ${editingSession.session_no}` : '创建直播场次'}
        onClose={() => setSessionFormOpen(false)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setSessionFormOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={saveSession}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="直播日期" required>
            <Input type="date" value={sessionForm.live_date} onChange={(e) => setSessionForm({ ...sessionForm, live_date: e.target.value })} />
          </Field>
          <Field label="主播" required>
            <Input value={sessionForm.host} onChange={(e) => setSessionForm({ ...sessionForm, host: e.target.value })} />
          </Field>
          <Field label="场控">
            <Input value={sessionForm.controller} onChange={(e) => setSessionForm({ ...sessionForm, controller: e.target.value })} />
          </Field>
          <Field label="备注">
            <Textarea value={sessionForm.note} onChange={(e) => setSessionForm({ ...sessionForm, note: e.target.value })} placeholder="选填" />
          </Field>
        </div>
      </Dialog>

      {/* 成交弹窗 */}
      <Dialog
        open={dealFormOpen}
        title={editingDeal ? `编辑成交 ${editingDeal.deal_no}` : '录入一物一拍'}
        onClose={() => setDealFormOpen(false)}
        width="max-w-2xl"
        footer={
          <>
            <Button onClick={() => setDealFormOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={saveDeal}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="直播场次" required>
              <Select value={dealForm.session_id} onChange={(e) => setDealForm({ ...dealForm, session_id: e.target.value })}>
                {sessionOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.session_no}（{s.live_date}）
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="苗木编号" required hint="同一棵苗不允许重复成交">
              <Input value={dealForm.plant_code} onChange={(e) => setDealForm({ ...dealForm, plant_code: e.target.value })} />
            </Field>
            <Field label="买家昵称">
              <Input value={dealForm.buyer_nickname} onChange={(e) => setDealForm({ ...dealForm, buyer_nickname: e.target.value })} />
            </Field>
            <Field label="手机尾号">
              <Input
                value={dealForm.buyer_phone_tail}
                maxLength={4}
                onChange={(e) => setDealForm({ ...dealForm, buyer_phone_tail: e.target.value })}
                placeholder="后 4 位，仅作辅助"
              />
            </Field>
            <Field label="成交价格（元）" required>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={dealForm.price}
                onChange={(e) => setDealForm({ ...dealForm, price: e.target.value })}
              />
            </Field>
            <Field label="成交时间">
              <Input type="datetime-local" value={dealForm.deal_time} onChange={(e) => setDealForm({ ...dealForm, deal_time: e.target.value })} />
            </Field>
            <Field label="付款状态" required>
              <Select value={dealForm.pay_status} onChange={(e) => setDealForm({ ...dealForm, pay_status: e.target.value as PayStatus })}>
                {Object.entries(PAY_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="备注" className="col-span-2">
              <Textarea value={dealForm.note} onChange={(e) => setDealForm({ ...dealForm, note: e.target.value })} placeholder="选填" />
            </Field>
          </div>
          <Field label="苗木照片">
            <ImageUpload value={dealForm.images} onChange={(v) => setDealForm({ ...dealForm, images: v })} max={6} label="上传照片" />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
