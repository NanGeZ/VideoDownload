import { Fragment, useEffect, useMemo, useState } from 'react';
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
import { ClipboardList, Download, PackageCheck, RefreshCw, ScanLine, Truck } from 'lucide-react';
import type { LoginUser, Paged, PickingStatus, PickingTask } from '@shared/types';
import { PICKING_STATUS_LABEL } from '@shared/types';

// ---------- 本地类型（与主进程 services/warehouse.ts 返回结构一致） ----------
interface PendingItem {
  order_id: number;
  order_no: string;
  order_item_id: number;
  product_name: string;
  plant_code: string;
  plant_id: number | null;
  quantity: number;
  receiver: string;
  receiver_phone: string;
  created_at: string;
  images: string[];
}

interface PickingTaskRow extends PickingTask {
  receiver_phone: string;
}

interface TaskListResult extends Paged<PickingTaskRow> {
  counts: Record<string, number>;
}

/** 收货电话脱敏：138****5678（详情弹窗显示完整号码） */
function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 4) return phone;
  if (phone.length <= 7) return `${phone.slice(0, 3)}****`;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

const STATUS_TONE: Record<PickingStatus, 'warning' | 'info' | 'primary' | 'success'> = {
  pending: 'warning',
  picked: 'info',
  packed: 'primary',
  shipped: 'success',
};

function Thumb({ imageKey, className }: { imageKey?: string; className?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (!imageKey) {
      setUrl('');
      return;
    }
    readImage(imageKey)
      .then((d) => {
        if (!cancelled) setUrl(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [imageKey]);
  if (!imageKey) return <span className="text-2xs text-muted-foreground">—</span>;
  return url ? (
    <img src={url} alt="" className={cn('h-10 w-10 rounded-md border border-border object-cover', className)} />
  ) : (
    <div className={cn('h-10 w-10 rounded-md border border-border bg-muted', className)} />
  );
}

export default function Warehouse({ user }: { user: LoginUser }) {
  const toast = useToast();

  // 待拣货订单明细
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [pendingKeyword, setPendingKeyword] = useState('');
  const [pendingLoading, setPendingLoading] = useState(false);
  const [selectedOrders, setSelectedOrders] = useState<Set<number>>(new Set());

  // 拣货任务
  const [tab, setTab] = useState<PickingStatus>('pending');
  const [taskKeyword, setTaskKeyword] = useState('');
  const [taskQuery, setTaskQuery] = useState('');
  const [page, setPage] = useState(1);
  const [tasks, setTasks] = useState<TaskListResult | null>(null);
  const [taskLoading, setTaskLoading] = useState(false);

  // 弹窗
  const [pickTask, setPickTask] = useState<PickingTaskRow | null>(null);
  const [scanned, setScanned] = useState('');
  const [packTask, setPackTask] = useState<PickingTaskRow | null>(null);
  const [packForm, setPackForm] = useState<{ package_images: string[]; note: string }>({ package_images: [], note: '' });
  const [shipInfo, setShipInfo] = useState<{ orderIds: number[]; orderNos: string[] } | null>(null);
  const [shipForm, setShipForm] = useState<{ courier: string; tracking_no: string }>({ courier: '', tracking_no: '' });
  const [detailTask, setDetailTask] = useState<PickingTaskRow | null>(null);
  const [couriers, setCouriers] = useState<string[]>([]);
  const [packedSelected, setPackedSelected] = useState<Set<number>>(new Set());

  const loadPending = async () => {
    setPendingLoading(true);
    try {
      setPending(await invoke<PendingItem[]>('erp:warehouse:pendingItems', { keyword: pendingKeyword }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setPendingLoading(false);
    }
  };

  const loadTasks = async () => {
    setTaskLoading(true);
    try {
      setTasks(await invoke<TaskListResult>('erp:warehouse:tasks', { page, pageSize: 10, keyword: taskQuery, status: tab }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setTaskLoading(false);
    }
  };

  useEffect(() => {
    invoke<string[]>('erp:settings:couriers')
      .then(setCouriers)
      .catch(() => setCouriers([]));
    loadPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page, taskQuery]);

  // 按订单分组
  const groups = useMemo(() => {
    const map = new Map<number, PendingItem[]>();
    for (const item of pending) {
      const list = map.get(item.order_id) ?? [];
      list.push(item);
      map.set(item.order_id, list);
    }
    return [...map.entries()].map(([order_id, items]) => ({
      order_id,
      order_no: items[0].order_no,
      items,
    }));
  }, [pending]);

  const toggleOrder = (orderId: number) => {
    const next = new Set(selectedOrders);
    if (next.has(orderId)) next.delete(orderId);
    else next.add(orderId);
    setSelectedOrders(next);
  };

  const toggleAllPending = () => {
    if (selectedOrders.size === groups.length) {
      setSelectedOrders(new Set());
    } else {
      setSelectedOrders(new Set(groups.map((g) => g.order_id)));
    }
  };

  const generateTasks = async () => {
    if (selectedOrders.size === 0) return toast.show('请先勾选需要生成拣货任务的订单', 'error');
    const orderItemIds = pending.filter((i) => selectedOrders.has(i.order_id)).map((i) => i.order_item_id);
    try {
      const n = await invoke<number>('erp:warehouse:generateTasks', { orderItemIds });
      toast.show(`已生成 ${n} 条拣货任务`, 'success');
      setSelectedOrders(new Set());
      loadPending();
      loadTasks();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const openPick = (t: PickingTaskRow) => {
    setPickTask(t);
    setScanned('');
  };

  const submitPick = async () => {
    if (!pickTask) return;
    try {
      await invoke('erp:warehouse:confirmPick', { taskId: pickTask.id, scannedCode: scanned.trim() });
      toast.show(`拣货确认成功：${pickTask.task_no}`, 'success');
      setPickTask(null);
      setScanned('');
      loadTasks();
      loadPending();
    } catch (err: any) {
      // 核验失败保留弹窗便于重试，拦截日志由主进程记录
      toast.show(err.message, 'error');
    }
  };

  const openPack = (t: PickingTaskRow) => {
    setPackTask(t);
    setPackForm({ package_images: t.package_images ?? [], note: t.note ?? '' });
  };

  const submitPack = async () => {
    if (!packTask) return;
    try {
      await invoke('erp:warehouse:pack', {
        taskId: packTask.id,
        packageImages: packForm.package_images,
        note: packForm.note,
      });
      toast.show(`包装登记成功：${packTask.task_no}`, 'success');
      setPackTask(null);
      loadTasks();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const openShip = (rows: PickingTaskRow[]) => {
    const orderIds = [...new Set(rows.map((r) => r.order_id))];
    const orderNos = [...new Set(rows.map((r) => r.order_no))];
    setShipInfo({ orderIds, orderNos });
    setShipForm({ courier: '', tracking_no: '' });
  };

  const submitShip = async () => {
    if (!shipInfo) return;
    try {
      const res = await invoke<{ orders: string[] }>('erp:warehouse:ship', {
        orderIds: shipInfo.orderIds,
        courier: shipForm.courier,
        trackingNo: shipForm.tracking_no.trim(),
      });
      toast.show(`发货成功：${res.orders.join('、')}`, 'success');
      setShipInfo(null);
      setPackedSelected(new Set());
      loadTasks();
      loadPending();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const exportTasks = async () => {
    try {
      const rows = await invoke<Record<string, any>[]>('erp:warehouse:exportRows', {
        keyword: taskQuery,
        status: tab,
      });
      if (rows.length === 0) return toast.show('没有可导出的数据', 'error');
      const res = await invoke<{ canceled: boolean; path: string }>('erp:file:exportExcel', {
        fileName: `拣货任务_${new Date().toISOString().slice(0, 10)}.xlsx`,
        rows,
        sheetName: '拣货任务',
      });
      if (!res.canceled) toast.show('导出成功', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const packedRows = (tasks?.list ?? []).filter((t) => t.status === 'packed');
  const togglePacked = (id: number) => {
    const next = new Set(packedSelected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPackedSelected(next);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">仓库拣货</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">待发货订单拣货核验、包装登记与订单级发货确认</p>
        </div>
        <Toolbar>
          <Button
            variant="outline"
            onClick={() => {
              loadPending();
              loadTasks();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> 刷新
          </Button>
          <Button variant="outline" onClick={exportTasks}>
            <Download className="h-3.5 w-3.5" /> 导出 Excel
          </Button>
        </Toolbar>
      </div>

      {/* 待拣货订单明细 */}
      <Card>
        <CardHeader
          title="待拣货订单明细"
          description="来源：待发货订单明细；勾选订单后批量生成拣货任务（每个订单明细一条独立任务）"
          actions={
            <Toolbar>
              <SearchInput
                value={pendingKeyword}
                onChange={setPendingKeyword}
                onSearch={loadPending}
                placeholder="订单号 / 收件人 / 苗木编号"
              />
              <Button variant="outline" size="sm" onClick={loadPending}>
                查询
              </Button>
              <Button variant="primary" onClick={generateTasks}>
                <ClipboardList className="h-3.5 w-3.5" /> 生成拣货任务（{selectedOrders.size}）
              </Button>
            </Toolbar>
          }
        />
        <CardBody>
          {pendingLoading ? (
            <Spinner />
          ) : groups.length === 0 ? (
            <EmptyState title="暂无待拣货订单" description="没有处于待发货状态且未生成拣货任务的订单明细" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th className="w-10">
                    <input
                      type="checkbox"
                      checked={groups.length > 0 && selectedOrders.size === groups.length}
                      onChange={toggleAllPending}
                    />
                  </Th>
                  <Th>订单编号 / 收件人</Th>
                  <Th>商品名称</Th>
                  <Th>苗木编号</Th>
                  <Th>数量</Th>
                  <Th>图片</Th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.order_id}>
                    {g.items.map((item, idx) => (
                      <tr key={item.order_item_id} className="hover:bg-muted/30">
                        {idx === 0 && (
                          <Td rowSpan={g.items.length} className="align-top">
                            <input type="checkbox" checked={selectedOrders.has(g.order_id)} onChange={() => toggleOrder(g.order_id)} />
                          </Td>
                        )}
                        {idx === 0 && (
                          <Td rowSpan={g.items.length} className="align-top">
                            <p className="font-medium text-foreground">{g.order_no}</p>
                            <p className="mt-1 text-2xs text-muted-foreground">
                              {item.receiver} · {maskPhone(item.receiver_phone)}
                            </p>
                            <p className="mt-0.5 text-2xs text-muted-foreground">{item.created_at}</p>
                          </Td>
                        )}
                        <Td>{item.product_name}</Td>
                        <Td>
                          <span className="font-mono text-xs">{item.plant_code || '未分配'}</span>
                        </Td>
                        <Td>{item.quantity}</Td>
                        <Td>
                          <Thumb imageKey={item.images[0] ?? ''} />
                        </Td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      {/* 拣货任务 */}
      <Card>
        <CardHeader
          title="拣货任务"
          description="拣货确认需扫描/输入苗木编号核验；包装登记后按订单发货"
          actions={
            <Toolbar>
              <SearchInput
                value={taskKeyword}
                onChange={setTaskKeyword}
                onSearch={() => {
                  setTaskQuery(taskKeyword);
                  setPage(1);
                }}
                placeholder="任务号 / 订单号 / 苗木编号"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTaskQuery(taskKeyword);
                  setPage(1);
                }}
              >
                查询
              </Button>
              {tab === 'packed' && (
                <Button
                  variant="primary"
                  onClick={() => {
                    const rows = packedRows.filter((t) => packedSelected.has(t.id));
                    if (rows.length === 0) return toast.show('请先勾选要发货的任务', 'error');
                    openShip(rows);
                  }}
                >
                  <Truck className="h-3.5 w-3.5" /> 批量发货（{packedSelected.size}）
                </Button>
              )}
            </Toolbar>
          }
        />
        <CardBody>
          <Tabs
            value={tab}
            onChange={(v) => {
              setTab(v as PickingStatus);
              setPage(1);
              setPackedSelected(new Set());
            }}
            tabs={(['pending', 'picked', 'packed', 'shipped'] as PickingStatus[]).map((s) => ({
              value: s,
              label: PICKING_STATUS_LABEL[s],
              count: tasks?.counts?.[s] ?? 0,
            }))}
          />
          <div className="mt-4">
            {taskLoading ? (
              <Spinner />
            ) : !tasks || tasks.list.length === 0 ? (
              <EmptyState title="暂无拣货任务" description="可先在上方勾选待拣货订单生成拣货任务" />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      {tab === 'packed' && <Th className="w-10">选择</Th>}
                      <Th>任务编号</Th>
                      <Th>订单编号</Th>
                      <Th>苗木编号</Th>
                      <Th>商品名称</Th>
                      <Th>数量</Th>
                      <Th>收件人 / 电话</Th>
                      <Th>图片</Th>
                      <Th>状态</Th>
                      <Th>处理信息</Th>
                      <Th>操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.list.map((t) => (
                      <tr key={t.id} className="hover:bg-muted/30">
                        {tab === 'packed' && (
                          <Td>
                            <input type="checkbox" checked={packedSelected.has(t.id)} onChange={() => togglePacked(t.id)} />
                          </Td>
                        )}
                        <Td>
                          <span className="font-mono text-xs">{t.task_no}</span>
                        </Td>
                        <Td>{t.order_no}</Td>
                        <Td>
                          <span className="font-mono text-xs">{t.plant_code || '—'}</span>
                        </Td>
                        <Td>{t.product_name}</Td>
                        <Td>{t.quantity}</Td>
                        <Td>
                          <p>{t.receiver}</p>
                          <p className="text-2xs text-muted-foreground">{maskPhone(t.receiver_phone)}</p>
                        </Td>
                        <Td>
                          <Thumb imageKey={t.images?.[0] ?? ''} />
                        </Td>
                        <Td>
                          <Badge tone={STATUS_TONE[t.status]}>{PICKING_STATUS_LABEL[t.status]}</Badge>
                        </Td>
                        <Td>
                          <p className="text-2xs text-muted-foreground">
                            {t.picked_at ? `拣货 ${t.picked_by_name} ${t.picked_at}` : '未拣货'}
                          </p>
                          <p className="mt-0.5 text-2xs text-muted-foreground">
                            {t.packed_at ? `包装 ${t.packed_by_name} ${t.packed_at}` : '未包装'}
                          </p>
                        </Td>
                        <Td>
                          <div className="flex items-center gap-1.5">
                            {t.status === 'pending' && (
                              <Button size="sm" variant="primary" onClick={() => openPick(t)}>
                                <ScanLine className="h-3.5 w-3.5" /> 拣货确认
                              </Button>
                            )}
                            {(t.status === 'picked' || t.status === 'packed') && (
                              <Button size="sm" variant="secondary" onClick={() => openPack(t)}>
                                <PackageCheck className="h-3.5 w-3.5" /> {t.status === 'packed' ? '修改包装' : '包装登记'}
                              </Button>
                            )}
                            {t.status === 'packed' && (
                              <Button size="sm" variant="primary" onClick={() => openShip([t])}>
                                <Truck className="h-3.5 w-3.5" /> 发货
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => setDetailTask(t)}>
                              详情
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <Pagination page={tasks.page} pageSize={tasks.pageSize} total={tasks.total} onChange={setPage} />
              </>
            )}
          </div>
        </CardBody>
      </Card>

      {/* 拣货确认弹窗（核心交互：苗木编号核验） */}
      <Dialog
        open={!!pickTask}
        title="拣货确认 · 苗木编号核验"
        onClose={() => setPickTask(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setPickTask(null)}>取消</Button>
            <Button variant="primary" onClick={submitPick}>
              <ScanLine className="h-3.5 w-3.5" /> 确认拣货
            </Button>
          </>
        }
      >
        {pickTask && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-md border border-border bg-muted/30 p-3">
              <Thumb imageKey={pickTask.images?.[0] ?? ''} className="h-14 w-14" />
              <div>
                <p className="text-sm font-medium text-foreground">{pickTask.product_name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {pickTask.task_no} · {pickTask.order_no} · 数量 {pickTask.quantity}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  收件人 {pickTask.receiver} · {maskPhone(pickTask.receiver_phone)}
                </p>
              </div>
            </div>
            <Field label="扫描/输入苗木编号" required hint="请核对苗木实物上的编号后扫描或输入，按回车确认；编号与任务不一致将被拦截并记录">
              <Input
                autoFocus
                value={scanned}
                onChange={(e) => setScanned(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitPick();
                  }
                }}
                placeholder="苗木编号"
                className="font-mono"
              />
            </Field>
          </div>
        )}
      </Dialog>

      {/* 包装登记弹窗 */}
      <Dialog
        open={!!packTask}
        title="包装登记"
        onClose={() => setPackTask(null)}
        width="max-w-xl"
        footer={
          <>
            <Button onClick={() => setPackTask(null)}>取消</Button>
            <Button variant="primary" onClick={submitPack}>
              保存包装登记
            </Button>
          </>
        }
      >
        {packTask && (
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              {packTask.task_no} · {packTask.order_no} · {packTask.product_name}
              {packTask.plant_code ? ` · 苗木 ${packTask.plant_code}` : ''}
            </div>
            <Field label="包装照片" hint="上传包装完成后的照片，便于出库核对与售后追溯">
              <ImageUpload
                value={packForm.package_images}
                onChange={(v) => setPackForm({ ...packForm, package_images: v })}
                max={6}
                label="上传包装照片"
              />
            </Field>
            <Field label="打包人员">
              <Input value={user.display_name || user.username} disabled />
            </Field>
            <Field label="备注">
              <Textarea
                value={packForm.note}
                onChange={(e) => setPackForm({ ...packForm, note: e.target.value })}
                placeholder="包装注意事项、耗材使用等"
              />
            </Field>
          </div>
        )}
      </Dialog>

      {/* 发货确认弹窗 */}
      <Dialog
        open={!!shipInfo}
        title="发货确认"
        onClose={() => setShipInfo(null)}
        width="max-w-lg"
        footer={
          <>
            <Button onClick={() => setShipInfo(null)}>取消</Button>
            <Button variant="primary" onClick={submitShip}>
              <Truck className="h-3.5 w-3.5" /> 确认发货
            </Button>
          </>
        }
      >
        {shipInfo && (
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                订单：{shipInfo.orderNos.join('、')}（共 {shipInfo.orderIds.length} 个订单）
              </p>
              <p className="mt-1">
                订单级发货：同一订单的全部拣货任务将一并置为「已发货」，每个订单保留独立发货记录；订单状态转为待揽收，苗木状态转为已发货并记录出库。
              </p>
            </div>
            <Field label="快递公司" required>
              <Select value={shipForm.courier} onChange={(e) => setShipForm({ ...shipForm, courier: e.target.value })}>
                <option value="">请选择快递公司</option>
                {couriers.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="运单号"
              hint={
                shipInfo.orderIds.length > 1
                  ? '多个订单不能共用同一运单号，批量发货请先留空，之后在物流管理中逐单补录'
                  : '可后补录；运单号全局唯一，重复录入将报错'
              }
            >
              <Input
                value={shipForm.tracking_no}
                onChange={(e) => setShipForm({ ...shipForm, tracking_no: e.target.value })}
                disabled={shipInfo.orderIds.length > 1}
                placeholder="运单号（可后补）"
                className="font-mono"
              />
            </Field>
          </div>
        )}
      </Dialog>

      {/* 任务详情（完整收货电话） */}
      <Dialog open={!!detailTask} title="拣货任务详情" onClose={() => setDetailTask(null)} width="max-w-xl">
        {detailTask && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <p>
                <span className="text-muted-foreground">任务编号：</span>
                <span className="font-mono">{detailTask.task_no}</span>
              </p>
              <p>
                <span className="text-muted-foreground">订单编号：</span>
                {detailTask.order_no}
              </p>
              <p>
                <span className="text-muted-foreground">苗木编号：</span>
                <span className="font-mono">{detailTask.plant_code || '未分配'}</span>
              </p>
              <p>
                <span className="text-muted-foreground">商品名称：</span>
                {detailTask.product_name}
              </p>
              <p>
                <span className="text-muted-foreground">数量：</span>
                {detailTask.quantity}
              </p>
              <p>
                <span className="text-muted-foreground">状态：</span>
                <Badge tone={STATUS_TONE[detailTask.status]}>{PICKING_STATUS_LABEL[detailTask.status]}</Badge>
              </p>
              <p>
                <span className="text-muted-foreground">收件人：</span>
                {detailTask.receiver}
              </p>
              <p>
                <span className="text-muted-foreground">收货电话：</span>
                <span className="font-mono">{detailTask.receiver_phone || '—'}</span>
              </p>
              <p>
                <span className="text-muted-foreground">拣货：</span>
                {detailTask.picked_at ? `${detailTask.picked_by_name} · ${detailTask.picked_at}` : '未拣货'}
              </p>
              <p>
                <span className="text-muted-foreground">包装：</span>
                {detailTask.packed_at ? `${detailTask.packed_by_name} · ${detailTask.packed_at}` : '未包装'}
              </p>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-foreground">苗木图片</p>
              <div className="flex flex-wrap gap-2">
                {(detailTask.images ?? []).length === 0 ? (
                  <span className="text-2xs text-muted-foreground">暂无图片</span>
                ) : (
                  detailTask.images.map((k) => <Thumb key={k} imageKey={k} className="h-16 w-16" />)
                )}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-foreground">包装照片</p>
              <div className="flex flex-wrap gap-2">
                {(detailTask.package_images ?? []).length === 0 ? (
                  <span className="text-2xs text-muted-foreground">暂无图片</span>
                ) : (
                  detailTask.package_images.map((k) => <Thumb key={k} imageKey={k} className="h-16 w-16" />)
                )}
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-foreground">备注</p>
              <p className="text-xs text-muted-foreground">{detailTask.note || '无'}</p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
