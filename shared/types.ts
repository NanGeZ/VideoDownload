/** 苗木云 ERP - 主进程/渲染进程共享类型定义 */

// ---------- 通用 ----------
export interface Ok<T> {
  ok: true;
  data: T;
}
export interface Err {
  ok: false;
  error: string;
}
export type ApiResult<T> = Ok<T> | Err;

export interface Paged<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  [key: string]: unknown;
}

// ---------- 枚举 ----------
export type OrderSource = 'live' | 'shop_window';
export type OrderStatus =
  | 'pending_check' // 待核对
  | 'pending_ship' // 待发货
  | 'pending_pickup' // 待揽收
  | 'in_transit' // 运输中
  | 'delivered' // 已签收
  | 'cancelled' // 已取消
  | 'refunded' // 已退款
  | 'after_sale' // 售后处理中
  | 'abnormal'; // 异常
export type PayStatus = 'unpaid' | 'paid' | 'refunded' | 'partial_refund';
export type CheckStatus = 'unchecked' | 'checked';
export type PlantStatus =
  | 'in_stock' // 在库
  | 'locked' // 已锁定
  | 'to_ship' // 待发货
  | 'sold' // 已售出
  | 'shipped' // 已发货
  | 'return_check' // 退回待检
  | 'waste'; // 损耗
export type ProductStatus = 'on_sale' | 'off_shelf';
export type DealMatchStatus = 'unmatched' | 'matched' | 'confirmed' | 'pending_review';
export type MatchStatus = 'pending' | 'confirmed' | 'rejected';
export type PickingStatus = 'pending' | 'picked' | 'packed' | 'shipped';
export type ShipStatus = 'pending_pickup' | 'in_transit' | 'delivered' | 'exception' | 'returned';
export type ExceptionType =
  | 'not_picked_up' // 未揽收
  | 'no_update' // 揽收后无更新
  | 'stuck' // 中转滞留
  | 'misrouted' // 错分
  | 'delivery_exception' // 派送异常
  | 'long_unsigned' // 长时间未签收
  | 'damaged' // 破损
  | 'lost' // 丢件
  | 'returned'; // 退回
export type TicketStatus = 'open' | 'processing' | 'resolved' | 'closed';
export type AfterSaleType =
  | 'damaged' // 破损
  | 'lost' // 丢件
  | 'wrong_ship' // 错发
  | 'missing_ship' // 漏发
  | 'plant_abnormal' // 苗木状态异常
  | 'refund' // 退款
  | 'reship' // 补发
  | 'return'; // 退货
export type AfterSaleStatus = 'processing' | 'resolved' | 'closed';
export type InventoryLogType = 'in' | 'out' | 'adjust' | 'count' | 'lock' | 'unlock' | 'return' | 'waste';
export type UserStatus = 'active' | 'disabled';

// ---------- 字典 ----------
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_check: '待核对',
  pending_ship: '待发货',
  pending_pickup: '待揽收',
  in_transit: '运输中',
  delivered: '已签收',
  cancelled: '已取消',
  refunded: '已退款',
  after_sale: '售后处理中',
  abnormal: '异常',
};
export const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  unpaid: '未付款',
  paid: '已付款',
  refunded: '已退款',
  partial_refund: '部分退款',
};
export const PLANT_STATUS_LABEL: Record<PlantStatus, string> = {
  in_stock: '在库',
  locked: '已锁定',
  to_ship: '待发货',
  sold: '已售出',
  shipped: '已发货',
  return_check: '退回待检',
  waste: '损耗',
};
export const SOURCE_LABEL: Record<OrderSource, string> = {
  live: '直播一物一拍',
  shop_window: '店铺橱窗',
};
export const EXCEPTION_TYPE_LABEL: Record<ExceptionType, string> = {
  not_picked_up: '未揽收',
  no_update: '揽收后无更新',
  stuck: '中转滞留',
  misrouted: '错分',
  delivery_exception: '派送异常',
  long_unsigned: '长时间未签收',
  damaged: '破损',
  lost: '丢件',
  returned: '退回',
};
export const AFTER_SALE_TYPE_LABEL: Record<AfterSaleType, string> = {
  damaged: '破损',
  lost: '丢件',
  wrong_ship: '错发',
  missing_ship: '漏发',
  plant_abnormal: '苗木状态异常',
  refund: '退款',
  reship: '补发',
  return: '退货',
};
export const SHIP_STATUS_LABEL: Record<ShipStatus, string> = {
  pending_pickup: '待揽收',
  in_transit: '运输中',
  delivered: '已签收',
  exception: '异常',
  returned: '退回',
};
export const PICKING_STATUS_LABEL: Record<PickingStatus, string> = {
  pending: '待拣货',
  picked: '已拣货',
  packed: '已包装',
  shipped: '已发货',
};
export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  pending: '待确认',
  confirmed: '已确认',
  rejected: '已拒绝',
};

// ---------- 数据表行 ----------
export interface Role {
  id: number;
  code: string;
  name: string;
  description: string;
}
export interface User {
  id: number;
  username: string;
  display_name: string;
  role_id: number;
  role_code?: string;
  role_name?: string;
  phone: string;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}
export interface LoginUser extends User {
  permissions: string[];
}
export interface Category {
  id: number;
  name: string;
  sort: number;
}
export interface Product {
  id: number;
  code: string;
  name: string;
  category_id: number;
  category_name?: string;
  variety: string;
  images: string[];
  spec: string;
  price: number;
  status: ProductStatus;
  description: string;
  stock_count?: number;
  created_at: string;
  updated_at: string;
}
export interface Plant {
  id: number;
  code: string;
  product_id: number;
  product_name?: string;
  images: string[];
  height: number;
  crown_width: number;
  purchase_price: number;
  batch_no: string;
  location: string;
  status: PlantStatus;
  remark: string;
  created_at: string;
  updated_at: string;
}
export interface InventoryLog {
  id: number;
  plant_id: number;
  plant_code?: string;
  product_id: number;
  product_name?: string;
  type: InventoryLogType;
  before_status: PlantStatus | '';
  after_status: PlantStatus | '';
  operator_id: number;
  operator_name: string;
  ref_type: string;
  ref_id: number | null;
  note: string;
  created_at: string;
}
export interface LiveSession {
  id: number;
  session_no: string;
  live_date: string;
  host: string;
  controller: string;
  deal_count: number;
  deal_amount: number;
  note: string;
  status: 'open' | 'closed';
  created_by: number;
  created_at: string;
  updated_at: string;
}
export interface LiveDeal {
  id: number;
  deal_no: string;
  session_id: number;
  session_no?: string;
  plant_code: string;
  plant_id: number | null;
  images: string[];
  buyer_nickname: string;
  buyer_phone_tail: string;
  price: number;
  deal_time: string;
  pay_status: PayStatus;
  match_status: DealMatchStatus;
  matched_order_id: number | null;
  matched_order_no?: string;
  note: string;
  created_at: string;
}
export interface Order {
  id: number;
  order_no: string;
  platform_order_no: string;
  source: OrderSource;
  buyer_nickname: string;
  phone_tail: string;
  receiver: string;
  receiver_phone: string;
  receiver_address: string;
  product_summary: string;
  total_amount: number;
  pay_status: PayStatus;
  check_status: CheckStatus;
  status: OrderStatus;
  remark: string;
  created_by: number;
  platform_created_at: string;
  created_at: string;
  updated_at: string;
}
export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  product_code: string;
  spec: string;
  unit_price: number;
  quantity: number;
  amount: number;
  plant_id: number | null;
  plant_code: string;
}
export interface OrderDetail extends Order {
  items: OrderItem[];
  matches: OrderMatch[];
  shipments: Shipment[];
}
export interface OrderMatch {
  id: number;
  order_id: number;
  live_deal_id: number;
  deal_no?: string;
  order_no?: string;
  plant_code?: string;
  buyer_nickname?: string;
  price?: number;
  basis: string;
  status: MatchStatus;
  matched_by: number;
  matched_by_name?: string;
  created_at: string;
  confirmed_at: string | null;
}
export interface PickingTask {
  id: number;
  task_no: string;
  order_id: number;
  order_no: string;
  order_item_id: number;
  plant_id: number | null;
  plant_code: string;
  product_name: string;
  receiver: string;
  quantity: number;
  images: string[];
  status: PickingStatus;
  picked_by: number;
  picked_by_name: string;
  picked_at: string | null;
  packed_by: number;
  packed_by_name: string;
  packed_at: string | null;
  package_images: string[];
  note: string;
  created_at: string;
  updated_at: string;
}
export interface Shipment {
  id: number;
  order_id: number;
  order_no: string;
  receiver: string;
  courier: string;
  tracking_no: string;
  shipped_at: string;
  ship_status: ShipStatus;
  last_event: string;
  last_updated_at: string;
  created_by: number;
  created_at: string;
  updated_at: string;
}
export interface LogisticsEvent {
  id: number;
  shipment_id: number;
  event_time: string;
  status: string;
  description: string;
  location: string;
  recorded_by: number;
  recorded_by_name?: string;
  created_at: string;
}
export interface LogisticsTicket {
  id: number;
  ticket_no: string;
  order_id: number | null;
  order_no: string;
  shipment_id: number | null;
  tracking_no: string;
  exception_type: ExceptionType;
  branch: string;
  contact: string;
  contact_phone: string;
  communications: { time: string; content: string; by: string }[];
  solution: string;
  follow_up_time: string;
  status: TicketStatus;
  result: string;
  overdue: number;
  created_by: number;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}
export interface AfterSale {
  id: number;
  aftersale_no: string;
  order_id: number;
  order_no: string;
  type: AfterSaleType;
  description: string;
  images: string[];
  refund_amount: number;
  reship_records: { time: string; content: string; tracking_no: string; by: string }[];
  records: { time: string; content: string; by: string }[];
  status: AfterSaleStatus;
  created_by: number;
  created_at: string;
  updated_at: string;
}
export interface OperationLog {
  id: number;
  user_id: number;
  username: string;
  module: string;
  action: string;
  target: string;
  detail: string;
  created_at: string;
}

// ---------- 统计 ----------
export interface DashboardData {
  todayOrders: number;
  liveOrders: number;
  windowOrders: number;
  pendingCheck: number;
  pendingShip: number;
  shipped: number;
  logisticsExceptions: number;
  afterSales: number;
  stockTotal: number;
  trend7d: { date: string; total: number; live: number; window: number }[];
  sourcePie: { name: string; value: number }[];
  statusPie: { name: string; value: number }[];
  exceptionPie: { name: string; value: number }[];
  topProducts: { name: string; count: number; amount: number }[];
}
export interface StatsResult {
  daily: { date: string; orders: number; liveOrders: number; windowOrders: number; shipped: number; amount: number }[];
  summary: {
    totalOrders: number;
    liveOrders: number;
    windowOrders: number;
    shipped: number;
    exceptionRate: number;
    lostRate: number;
    damagedRate: number;
    afterSales: number;
    stockTotal: number;
  };
  topProducts: { name: string; count: number; amount: number }[];
}

// ---------- 备份 ----------
export interface BackupInfo {
  file: string;
  path: string;
  size: number;
  createdAt: string;
  kind: 'manual' | 'auto';
}

export interface AppInfo {
  appVersion: string;
  dataDir: string;
  dbPath: string;
  uploadDir: string;
  backupDir: string;
}
