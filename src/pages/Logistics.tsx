import { useEffect, useState } from 'react';
import { invoke } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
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
import {
  AlertTriangle,
  ClipboardList,
  FileUp,
  MapPin,
  MessageSquarePlus,
  Plus,
  Route,
  Search,
} from 'lucide-react';
import type {
  ExceptionType,
  LogisticsEvent,
  LogisticsTicket,
  LoginUser,
  Paged,
  ShipStatus,
  Shipment,
  TicketStatus,
} from '@shared/types';
import { EXCEPTION_TYPE_LABEL, SHIP_STATUS_LABEL } from '@shared/types';

// ---------- 本地类型（与主进程 services/logistics.ts 返回结构一致） ----------
interface ShipmentRow extends Shipment {
  receiver_phone: string;
}

interface ShipmentImportResult {
  imported: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

interface OrderRow {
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

interface TicketForm {
  exception_type: ExceptionType;
  branch: string;
  contact: string;
  contact_phone: string;
  solution: string;
  follow_up_time: string;
  status: TicketStatus;
  result: string;
}

const EMPTY_TICKET_FORM: TicketForm = {
  exception_type: 'not_picked_up',
  branch: '',
  contact: '',
  contact_phone: '',
  solution: '',
  follow_up_time: '',
  status: 'open',
  result: '',
};

const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: '待处理',
  processing: '处理中',
  resolved: '已解决',
  closed: '已关闭',
};

const TICKET_STATUS_TONE: Record<TicketStatus, 'warning' | 'info' | 'success' | 'muted'> = {
  open: 'warning',
  processing: 'info',
  resolved: 'success',
  closed: 'muted',
};

const SHIP_TONE: Record<ShipStatus, 'warning' | 'info' | 'success' | 'danger' | 'muted'> = {
  pending_pickup: 'warning',
  in_transit: 'info',
  delivered: 'success',
  exception: 'danger',
  returned: 'muted',
};

/** 收货电话脱敏（详情弹窗显示完整号码） */
function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 4) return phone;
  if (phone.length <= 7) return `${phone.slice(0, 3)}****`;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

function nowLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** datetime-local 输入值 <-> 存储值 */
function toLocalInput(v: string | null | undefined): string {
  return v ? String(v).replace(' ', 'T').slice(0, 16) : '';
}
function fromLocalInput(v: string): string {
  return v ? v.replace('T', ' ') : '';
}

// ---------- 订单选择弹窗 ----------
function OrderPickerDialog({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (o: OrderRow) => void;
}) {
  const toast = useToast();
  const [keyword, setKeyword] = useState('');
  const [list, setList] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    setLoading(true);
    try {
      const res = await invoke<Paged<OrderRow>>('erp:orders:list', { keyword, page: 1, pageSize: 10 });
      setList(res.list);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} title="选择订单" onClose={onClose} width="max-w-2xl">
      <Toolbar className="mb-3">
        <SearchInput value={keyword} onChange={setKeyword} onSearch={search} placeholder="订单号 / 买家 / 平台单号" />
        <Button variant="outline" size="sm" onClick={search}>
          <Search className="h-3.5 w-3.5" /> 搜索
        </Button>
      </Toolbar>
      {loading ? (
        <Spinner />
      ) : list.length === 0 ? (
        <EmptyState title="未找到订单" description="换个关键字再试试" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>订单编号</Th>
              <Th>买家</Th>
              <Th>收件人</Th>
              <Th>金额</Th>
              <Th>创建时间</Th>
              <Th>操作</Th>
            </tr>
          </thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id} className="hover:bg-muted/30">
                <Td>{o.order_no}</Td>
                <Td>{o.buyer_nickname || '—'}</Td>
                <Td>
                  {o.receiver} · {maskPhone(o.receiver_phone)}
                </Td>
                <Td>¥{o.total_amount.toFixed(2)}</Td>
                <Td>{o.created_at}</Td>
                <Td>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onSelect(o);
                      onClose();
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
  );
}

export default function Logistics({ user }: { user: LoginUser }) {
  const toast = useToast();
  const [mainTab, setMainTab] = useState<'shipments' | 'tickets'>('shipments');

  // ---------- 物流列表 ----------
  const [shipments, setShipments] = useState<Paged<ShipmentRow> | null>(null);
  const [shipLoading, setShipLoading] = useState(false);
  const [shipKeyword, setShipKeyword] = useState('');
  const [shipQuery, setShipQuery] = useState('');
  const [courierFilter, setCourierFilter] = useState('');
  const [shipStatusFilter, setShipStatusFilter] = useState<ShipStatus | ''>('');
  const [shipPage, setShipPage] = useState(1);
  const [couriers, setCouriers] = useState<string[]>([]);

  // ---------- 异常工单 ----------
  const [tickets, setTickets] = useState<Paged<LogisticsTicket> | null>(null);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketKeyword, setTicketKeyword] = useState('');
  const [ticketQuery, setTicketQuery] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<TicketStatus | ''>('');
  const [ticketPage, setTicketPage] = useState(1);

  // ---------- 弹窗 ----------
  const [pickerOpen, setPickerOpen] = useState(false);
  const [shipmentDialog, setShipmentDialog] = useState<{ id?: number; order: OrderRow } | null>(null);
  const [shipmentForm, setShipmentForm] = useState<{ courier: string; tracking_no: string }>({ courier: '', tracking_no: '' });

  const [eventShipment, setEventShipment] = useState<ShipmentRow | null>(null);
  const [events, setEvents] = useState<LogisticsEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventForm, setEventForm] = useState<{ event_time: string; status: string; description: string; location: string }>({
    event_time: '',
    status: 'in_transit',
    description: '',
    location: '',
  });

  const [ticketDialog, setTicketDialog] = useState<{
    id?: number;
    shipment_id: number | null;
    order_id: number | null;
    order_no: string;
    tracking_no: string;
  } | null>(null);
  const [ticketForm, setTicketForm] = useState<TicketForm>(EMPTY_TICKET_FORM);
  const [existingComms, setExistingComms] = useState<{ time: string; content: string; by: string }[]>([]);
  const [newComms, setNewComms] = useState<{ time: string; content: string; by: string }[]>([]);
  const [commInput, setCommInput] = useState('');
  const [shipOptions, setShipOptions] = useState<ShipmentRow[]>([]);

  const [closeTicket, setCloseTicket] = useState<LogisticsTicket | null>(null);
  const [closeResult, setCloseResult] = useState('');
  const [importResult, setImportResult] = useState<ShipmentImportResult | null>(null);

  // ---------- 数据加载 ----------
  const loadShipments = async () => {
    setShipLoading(true);
    try {
      setShipments(
        await invoke<Paged<ShipmentRow>>('erp:logistics:shipments', {
          page: shipPage,
          pageSize: 10,
          keyword: shipQuery,
          courier: courierFilter,
          ship_status: shipStatusFilter,
        })
      );
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setShipLoading(false);
    }
  };

  const loadTickets = async () => {
    setTicketLoading(true);
    try {
      setTickets(
        await invoke<Paged<LogisticsTicket>>('erp:logistics:tickets', {
          page: ticketPage,
          pageSize: 10,
          keyword: ticketQuery,
          status: ticketStatusFilter,
        })
      );
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setTicketLoading(false);
    }
  };

  useEffect(() => {
    invoke<string[]>('erp:settings:couriers')
      .then(setCouriers)
      .catch(() => setCouriers([]));
  }, []);

  useEffect(() => {
    loadShipments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipPage, shipQuery, courierFilter, shipStatusFilter]);

  useEffect(() => {
    loadTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketPage, ticketQuery, ticketStatusFilter]);

  // ---------- 物流单操作 ----------
  const openEditShipment = (s: ShipmentRow) => {
    setShipmentDialog({
      id: s.id,
      order: {
        id: s.order_id,
        order_no: s.order_no,
        platform_order_no: '',
        buyer_nickname: '',
        receiver: s.receiver,
        receiver_phone: s.receiver_phone,
        status: '',
        total_amount: 0,
        created_at: s.shipped_at,
      },
    });
    setShipmentForm({ courier: s.courier, tracking_no: s.tracking_no });
  };

  const saveShipment = async () => {
    if (!shipmentDialog) return;
    try {
      await invoke('erp:logistics:saveShipment', {
        id: shipmentDialog.id,
        order_id: shipmentDialog.order.id,
        courier: shipmentForm.courier,
        tracking_no: shipmentForm.tracking_no.trim(),
      });
      toast.show(shipmentDialog.id ? '物流单已更新' : '物流单已录入', 'success');
      setShipmentDialog(null);
      loadShipments();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const changeStatus = async (s: ShipmentRow, status: ShipStatus) => {
    try {
      await invoke('erp:logistics:setStatus', { id: s.id, status });
      toast.show(`物流状态已更新为「${SHIP_STATUS_LABEL[status]}」`, 'success');
      loadShipments();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const importTracking = async () => {
    try {
      const picked = await invoke<{ canceled: boolean; rows: Record<string, any>[] }>('erp:file:importExcel', {
        useFirstRowAsHeader: true,
      });
      if (picked.canceled) return;
      if (picked.rows.length === 0) return toast.show('Excel 中没有可导入的数据', 'error');
      const res = await invoke<ShipmentImportResult>('erp:logistics:batchImport', { rows: picked.rows });
      setImportResult(res);
      loadShipments();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 轨迹 ----------
  const openEvents = async (s: ShipmentRow) => {
    setEventShipment(s);
    setEventForm({ event_time: '', status: 'in_transit', description: '', location: '' });
    setEventsLoading(true);
    try {
      setEvents(await invoke<LogisticsEvent[]>('erp:logistics:events', { shipmentId: s.id }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setEventsLoading(false);
    }
  };

  const addEvent = async () => {
    if (!eventShipment) return;
    try {
      await invoke('erp:logistics:addEvent', {
        shipment_id: eventShipment.id,
        event_time: fromLocalInput(eventForm.event_time),
        status: eventForm.status,
        description: eventForm.description,
        location: eventForm.location,
      });
      toast.show('物流轨迹已录入', 'success');
      setEventForm({ ...eventForm, description: '', location: '' });
      openEvents(eventShipment);
      loadShipments();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 工单 ----------
  const openTicketFromShipment = (s: ShipmentRow) => {
    setTicketDialog({
      shipment_id: s.id,
      order_id: s.order_id,
      order_no: s.order_no,
      tracking_no: s.tracking_no,
    });
    setTicketForm(EMPTY_TICKET_FORM);
    setExistingComms([]);
    setNewComms([]);
    setCommInput('');
  };

  const openTicketNew = async () => {
    setTicketDialog({ shipment_id: null, order_id: null, order_no: '', tracking_no: '' });
    setTicketForm(EMPTY_TICKET_FORM);
    setExistingComms([]);
    setNewComms([]);
    setCommInput('');
    try {
      const res = await invoke<Paged<ShipmentRow>>('erp:logistics:shipments', { page: 1, pageSize: 100 });
      setShipOptions(res.list);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const openTicketEdit = (t: LogisticsTicket) => {
    setTicketDialog({
      id: t.id,
      shipment_id: t.shipment_id,
      order_id: t.order_id,
      order_no: t.order_no,
      tracking_no: t.tracking_no,
    });
    setTicketForm({
      exception_type: t.exception_type,
      branch: t.branch,
      contact: t.contact,
      contact_phone: t.contact_phone,
      solution: t.solution,
      follow_up_time: toLocalInput(t.follow_up_time),
      status: t.status,
      result: t.result,
    });
    setExistingComms(t.communications ?? []);
    setNewComms([]);
    setCommInput('');
  };

  const addComm = () => {
    if (!commInput.trim()) return;
    setNewComms([...newComms, { time: nowLocal(), content: commInput.trim(), by: user.display_name || user.username }]);
    setCommInput('');
  };

  const saveTicket = async () => {
    if (!ticketDialog) return;
    if (!ticketDialog.shipment_id && !ticketDialog.order_id) return toast.show('请选择关联的物流记录', 'error');
    try {
      await invoke('erp:logistics:saveTicket', {
        id: ticketDialog.id,
        shipment_id: ticketDialog.shipment_id,
        order_id: ticketDialog.order_id,
        tracking_no: ticketDialog.tracking_no,
        exception_type: ticketForm.exception_type,
        branch: ticketForm.branch,
        contact: ticketForm.contact,
        contact_phone: ticketForm.contact_phone,
        solution: ticketForm.solution,
        follow_up_time: fromLocalInput(ticketForm.follow_up_time),
        status: ticketForm.status,
        result: ticketForm.result,
        communications: newComms.map((c) => ({ time: c.time, content: c.content })),
      });
      toast.show(ticketDialog.id ? '工单已更新' : '异常工单已创建', 'success');
      setTicketDialog(null);
      loadTickets();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const submitCloseTicket = async () => {
    if (!closeTicket) return;
    try {
      await invoke('erp:logistics:closeTicket', { id: closeTicket.id, result: closeResult });
      toast.show('工单已关闭', 'success');
      setCloseTicket(null);
      setCloseResult('');
      loadTickets();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">物流管理</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">运单维护、人工物流轨迹与物流异常工单处理</p>
        </div>
        <Toolbar>
          <Button variant="outline" onClick={() => (mainTab === 'shipments' ? loadShipments() : loadTickets())}>
            刷新
          </Button>
        </Toolbar>
      </div>

      {/* 人工维护模式提示 */}
      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          <span className="font-medium">人工更新模式：</span>
          未接入物流查询 API，物流信息由人工录入维护。所有物流轨迹均为人工录入记录，本系统不提供也不伪造任何实时物流查询结果。
        </p>
      </div>

      <Card>
        <CardBody>
          <Tabs
            value={mainTab}
            onChange={(v) => setMainTab(v as 'shipments' | 'tickets')}
            tabs={[
              { value: 'shipments', label: '物流记录' },
              { value: 'tickets', label: '异常工单' },
            ]}
          />
        </CardBody>
      </Card>

      {mainTab === 'shipments' ? (
        <Card>
          <CardHeader
            title="物流记录"
            description="运单号全局唯一；重复录入将报错。物流状态为人工维护，更新为运输中/已签收时同步订单状态"
            actions={
              <Toolbar>
                <SearchInput
                  value={shipKeyword}
                  onChange={setShipKeyword}
                  onSearch={() => {
                    setShipQuery(shipKeyword);
                    setShipPage(1);
                  }}
                  placeholder="订单号 / 收件人 / 运单号"
                />
                <Select
                  value={courierFilter}
                  onChange={(e) => {
                    setCourierFilter(e.target.value);
                    setShipPage(1);
                  }}
                  className="w-36"
                >
                  <option value="">全部快递公司</option>
                  {couriers.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Select
                  value={shipStatusFilter}
                  onChange={(e) => {
                    setShipStatusFilter(e.target.value as ShipStatus | '');
                    setShipPage(1);
                  }}
                  className="w-32"
                >
                  <option value="">全部状态</option>
                  {(Object.keys(SHIP_STATUS_LABEL) as ShipStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {SHIP_STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
                <Button variant="outline" onClick={importTracking}>
                  <FileUp className="h-3.5 w-3.5" /> 导入物流单号
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    setShipmentDialog(null);
                    setShipmentForm({ courier: '', tracking_no: '' });
                    setPickerOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> 录入物流单
                </Button>
              </Toolbar>
            }
          />
          <CardBody>
            {shipLoading ? (
              <Spinner />
            ) : !shipments || shipments.list.length === 0 ? (
              <EmptyState title="暂无物流记录" description="可在仓库拣货模块发货后自动生成，或手动录入物流单" />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>订单编号</Th>
                      <Th>收件人</Th>
                      <Th>快递公司</Th>
                      <Th>运单号</Th>
                      <Th>发货时间</Th>
                      <Th>物流状态</Th>
                      <Th>最后更新</Th>
                      <Th>异常</Th>
                      <Th>操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipments.list.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/30">
                        <Td>{s.order_no}</Td>
                        <Td>
                          <p>{s.receiver}</p>
                          <p className="text-2xs text-muted-foreground">{maskPhone(s.receiver_phone)}</p>
                        </Td>
                        <Td>{s.courier || '—'}</Td>
                        <Td>
                          <span className="font-mono text-xs">{s.tracking_no || '待补录'}</span>
                        </Td>
                        <Td>{s.shipped_at}</Td>
                        <Td>
                          <Select
                            value={s.ship_status}
                            onChange={(e) => changeStatus(s, e.target.value as ShipStatus)}
                            className="h-8 w-28 text-xs"
                          >
                            {(Object.keys(SHIP_STATUS_LABEL) as ShipStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {SHIP_STATUS_LABEL[st]}
                              </option>
                            ))}
                          </Select>
                        </Td>
                        <Td>
                          <p className="text-2xs text-muted-foreground">{s.last_updated_at}</p>
                          <p className="mt-0.5 max-w-[180px] truncate text-2xs text-muted-foreground">{s.last_event || '暂无轨迹'}</p>
                        </Td>
                        <Td>
                          {s.ship_status === 'exception' ? (
                            <Badge tone="danger">
                              <AlertTriangle className="h-3 w-3" /> 物流异常
                            </Badge>
                          ) : s.ship_status === 'returned' ? (
                            <Badge tone="warning">退回</Badge>
                          ) : (
                            <span className="text-2xs text-muted-foreground">正常</span>
                          )}
                        </Td>
                        <Td>
                          <div className="flex items-center gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => openEvents(s)}>
                              <Route className="h-3.5 w-3.5" /> 轨迹
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => openEditShipment(s)}>
                              编辑
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openTicketFromShipment(s)}>
                              <ClipboardList className="h-3.5 w-3.5" /> 创建工单
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <Pagination page={shipments.page} pageSize={shipments.pageSize} total={shipments.total} onChange={setShipPage} />
              </>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="异常工单"
            description="跟进时间已过且未关闭的工单会标红提示；沟通记录与处理过程留痕可追溯"
            actions={
              <Toolbar>
                <SearchInput
                  value={ticketKeyword}
                  onChange={setTicketKeyword}
                  onSearch={() => {
                    setTicketQuery(ticketKeyword);
                    setTicketPage(1);
                  }}
                  placeholder="工单号 / 订单号 / 运单号 / 联系人"
                />
                <Select
                  value={ticketStatusFilter}
                  onChange={(e) => {
                    setTicketStatusFilter(e.target.value as TicketStatus | '');
                    setTicketPage(1);
                  }}
                  className="w-32"
                >
                  <option value="">全部状态</option>
                  {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {TICKET_STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
                <Button variant="primary" onClick={openTicketNew}>
                  <Plus className="h-3.5 w-3.5" /> 新建工单
                </Button>
              </Toolbar>
            }
          />
          <CardBody>
            {ticketLoading ? (
              <Spinner />
            ) : !tickets || tickets.list.length === 0 ? (
              <EmptyState title="暂无异常工单" description="可在物流记录中对异常运单一键创建工单" />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>工单号</Th>
                      <Th>订单 / 运单</Th>
                      <Th>异常类型</Th>
                      <Th>责任网点</Th>
                      <Th>联系人</Th>
                      <Th>跟进时间</Th>
                      <Th>处理状态</Th>
                      <Th>超时</Th>
                      <Th>操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.list.map((t) => {
                      const overdue = t.overdue === 1;
                      const cellCls = cn(overdue && 'bg-red-50/70');
                      return (
                        <tr key={t.id} className={cn('hover:bg-muted/30', overdue && 'bg-red-50/70')}>
                          <Td className={cellCls}>
                            <span className="font-mono text-xs">{t.ticket_no}</span>
                          </Td>
                          <Td className={cellCls}>
                            <p>{t.order_no || '—'}</p>
                            <p className="font-mono text-2xs text-muted-foreground">{t.tracking_no || '无运单号'}</p>
                          </Td>
                          <Td className={cellCls}>{EXCEPTION_TYPE_LABEL[t.exception_type]}</Td>
                          <Td className={cellCls}>{t.branch || '—'}</Td>
                          <Td className={cellCls}>
                            <p>{t.contact || '—'}</p>
                            <p className="text-2xs text-muted-foreground">{maskPhone(t.contact_phone)}</p>
                          </Td>
                          <Td className={cellCls}>{t.follow_up_time || '—'}</Td>
                          <Td className={cellCls}>
                            <Badge tone={TICKET_STATUS_TONE[t.status]}>{TICKET_STATUS_LABEL[t.status]}</Badge>
                          </Td>
                          <Td className={cellCls}>
                            {overdue ? (
                              <Badge tone="danger">
                                <AlertTriangle className="h-3 w-3" /> 已超时
                              </Badge>
                            ) : (
                              <span className="text-2xs text-muted-foreground">—</span>
                            )}
                          </Td>
                          <Td className={cellCls}>
                            <div className="flex items-center gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => openTicketEdit(t)}>
                                查看 / 处理
                              </Button>
                              {t.status !== 'closed' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setCloseTicket(t);
                                    setCloseResult(t.result ?? '');
                                  }}
                                >
                                  关闭
                                </Button>
                              )}
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
                <Pagination page={tickets.page} pageSize={tickets.pageSize} total={tickets.total} onChange={setTicketPage} />
              </>
            )}
          </CardBody>
        </Card>
      )}

      {/* 订单选择 */}
      <OrderPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(o) => {
          setShipmentDialog({ order: o });
          setShipmentForm({ courier: '', tracking_no: '' });
        }}
      />

      {/* 录入 / 修改物流单 */}
      <Dialog
        open={!!shipmentDialog}
        title={shipmentDialog?.id ? '修改物流单' : '录入物流单'}
        onClose={() => setShipmentDialog(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setShipmentDialog(null)}>取消</Button>
            <Button variant="primary" onClick={saveShipment}>
              保存
            </Button>
          </>
        }
      >
        {shipmentDialog && (
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">订单 {shipmentDialog.order.order_no}</p>
              <p className="mt-1">
                收件人 {shipmentDialog.order.receiver} · {maskPhone(shipmentDialog.order.receiver_phone)}
              </p>
            </div>
            <Field label="快递公司" required>
              <Select
                value={shipmentForm.courier}
                onChange={(e) => setShipmentForm({ ...shipmentForm, courier: e.target.value })}
              >
                <option value="">请选择快递公司</option>
                {couriers.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="运单号" hint="运单号全局唯一，重复录入将报错；可留空后补">
              <Input
                value={shipmentForm.tracking_no}
                onChange={(e) => setShipmentForm({ ...shipmentForm, tracking_no: e.target.value })}
                placeholder="运单号"
                className="font-mono"
              />
            </Field>
          </div>
        )}
      </Dialog>

      {/* 物流轨迹（人工录入） */}
      <Dialog
        open={!!eventShipment}
        title="物流轨迹（人工录入）"
        onClose={() => setEventShipment(null)}
        width="max-w-2xl"
      >
        {eventShipment && (
          <div className="space-y-4">
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-2xs text-amber-800">
              人工更新模式：未接入物流查询 API，以下轨迹全部为人工录入维护，不代表快递公司实时状态。
            </div>
            <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                {eventShipment.order_no} · {eventShipment.courier || '未选快递'} ·{' '}
                <span className="font-mono">{eventShipment.tracking_no || '待补录运单号'}</span>
              </p>
              <p className="mt-1">
                收件人 {eventShipment.receiver} ·{' '}
                <span className="font-mono">{eventShipment.receiver_phone || '无电话'}</span>
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-foreground">轨迹记录</p>
              {eventsLoading ? (
                <Spinner />
              ) : events.length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无轨迹记录，请在下方人工录入</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                  {events.map((e) => (
                    <div key={e.id} className="flex gap-3 text-xs">
                      <span className="w-32 shrink-0 font-mono text-muted-foreground">{e.event_time}</span>
                      <div>
                        <p className="text-foreground">
                          <Badge tone="default">{SHIP_STATUS_LABEL[e.status as ShipStatus] ?? (e.status || '一般轨迹')}</Badge>
                          <span className="ml-2">{e.description}</span>
                        </p>
                        <p className="mt-0.5 text-2xs text-muted-foreground">
                          {e.location || '未知地点'} · 录入人 {e.recorded_by_name || '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-md border border-border p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <MapPin className="h-3.5 w-3.5" /> 人工录入新轨迹
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="时间">
                  <Input
                    type="datetime-local"
                    value={eventForm.event_time}
                    onChange={(e) => setEventForm({ ...eventForm, event_time: e.target.value })}
                  />
                </Field>
                <Field label="状态">
                  <Select value={eventForm.status} onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}>
                    {(Object.keys(SHIP_STATUS_LABEL) as ShipStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {SHIP_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="描述" required>
                <Input
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  placeholder="如：快件已到达 XX 转运中心"
                />
              </Field>
              <Field label="地点">
                <Input
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  placeholder="如：杭州转运中心"
                />
              </Field>
              <div className="flex justify-end">
                <Button variant="primary" onClick={addEvent}>
                  录入轨迹
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* 异常工单编辑 */}
      <Dialog
        open={!!ticketDialog}
        title={ticketDialog?.id ? `异常工单处理 · ${ticketDialog.tracking_no || ticketDialog.order_no}` : '新建异常工单'}
        onClose={() => setTicketDialog(null)}
        width="max-w-2xl"
        footer={
          <>
            <Button onClick={() => setTicketDialog(null)}>取消</Button>
            <Button variant="primary" onClick={saveTicket}>
              保存工单
            </Button>
          </>
        }
      >
        {ticketDialog && (
          <div className="space-y-3">
            {!ticketDialog.id && !ticketDialog.shipment_id && (
              <Field label="关联物流记录" required>
                <Select
                  value=""
                  onChange={(e) => {
                    const s = shipOptions.find((x) => x.id === Number(e.target.value));
                    if (s) {
                      setTicketDialog({
                        ...ticketDialog,
                        shipment_id: s.id,
                        order_id: s.order_id,
                        order_no: s.order_no,
                        tracking_no: s.tracking_no,
                      });
                    }
                  }}
                >
                  <option value="">请选择物流记录</option>
                  {shipOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.order_no} / {s.tracking_no || '无运单号'} / {s.courier || '未选快递'}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              订单 {ticketDialog.order_no || '未关联'} · 运单{' '}
              <span className="font-mono">{ticketDialog.tracking_no || '无'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="异常类型" required>
                <Select
                  value={ticketForm.exception_type}
                  onChange={(e) => setTicketForm({ ...ticketForm, exception_type: e.target.value as ExceptionType })}
                >
                  {(Object.keys(EXCEPTION_TYPE_LABEL) as ExceptionType[]).map((t) => (
                    <option key={t} value={t}>
                      {EXCEPTION_TYPE_LABEL[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="处理状态">
                <Select
                  value={ticketForm.status}
                  onChange={(e) => setTicketForm({ ...ticketForm, status: e.target.value as TicketStatus })}
                >
                  {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {TICKET_STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="责任网点">
                <Input
                  value={ticketForm.branch}
                  onChange={(e) => setTicketForm({ ...ticketForm, branch: e.target.value })}
                  placeholder="如：中通杭州 XX 网点"
                />
              </Field>
              <Field label="跟进时间">
                <Input
                  type="datetime-local"
                  value={ticketForm.follow_up_time}
                  onChange={(e) => setTicketForm({ ...ticketForm, follow_up_time: e.target.value })}
                />
              </Field>
              <Field label="联系人">
                <Input
                  value={ticketForm.contact}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact: e.target.value })}
                  placeholder="网点联系人"
                />
              </Field>
              <Field label="联系电话">
                <Input
                  value={ticketForm.contact_phone}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact_phone: e.target.value })}
                  placeholder="联系电话"
                />
              </Field>
            </div>
            <Field label="处理方案">
              <Textarea
                value={ticketForm.solution}
                onChange={(e) => setTicketForm({ ...ticketForm, solution: e.target.value })}
                placeholder="与网点沟通后的处理方案"
              />
            </Field>
            <Field label="最终结果">
              <Textarea
                value={ticketForm.result}
                onChange={(e) => setTicketForm({ ...ticketForm, result: e.target.value })}
                placeholder="工单处理的最终结果"
              />
            </Field>

            {/* 沟通记录（历史 + 追加） */}
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                <MessageSquarePlus className="h-3.5 w-3.5" /> 沟通记录（历史）
              </p>
              {existingComms.length + newComms.length === 0 ? (
                <p className="text-2xs text-muted-foreground">暂无沟通记录</p>
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-md border border-border p-2">
                  {[...existingComms, ...newComms].map((c, i) => (
                    <div key={i} className="text-xs">
                      <p className="text-2xs text-muted-foreground">
                        {c.time} · {c.by}
                      </p>
                      <p className="text-foreground">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 flex items-center gap-2">
                <Input
                  value={commInput}
                  onChange={(e) => setCommInput(e.target.value)}
                  placeholder="新增一条沟通记录，回车追加"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addComm();
                    }
                  }}
                />
                <Button variant="outline" onClick={addComm}>
                  追加
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* 关闭工单 */}
      <Dialog
        open={!!closeTicket}
        title="关闭异常工单"
        onClose={() => setCloseTicket(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setCloseTicket(null)}>取消</Button>
            <Button variant="primary" onClick={submitCloseTicket}>
              确认关闭
            </Button>
          </>
        }
      >
        {closeTicket && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              工单 {closeTicket.ticket_no}（{EXCEPTION_TYPE_LABEL[closeTicket.exception_type]}）关闭后将记录关闭时间，历史沟通记录保留可追溯。
            </p>
            <Field label="最终结果" hint="关闭时记录最终处理结果">
              <Textarea value={closeResult} onChange={(e) => setCloseResult(e.target.value)} placeholder="如：网点已赔付并完成补发" />
            </Field>
          </div>
        )}
      </Dialog>

      {/* 批量导入结果 */}
      <Dialog open={!!importResult} title="物流单号导入结果" onClose={() => setImportResult(null)} width="max-w-lg">
        {importResult && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">
              新增 {importResult.imported} 条，更新 {importResult.updated} 条，跳过重复 {importResult.skipped} 条，失败{' '}
              {importResult.errors.length} 条
            </p>
            {importResult.errors.length > 0 && (
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-red-200 bg-red-50 p-3">
                {importResult.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-700">
                    第 {e.row} 行：{e.message}
                  </p>
                ))}
              </div>
            )}
            <p className="text-2xs text-muted-foreground">导入格式：Excel 首行为表头，列包含「内部订单编号 / 快递公司 / 运单号」，按内部订单编号匹配订单。</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
