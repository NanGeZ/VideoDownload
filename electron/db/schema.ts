/** 数据库表结构定义与初始化 */
import type { Database } from 'better-sqlite3';
import { randomBytes, scryptSync } from 'node:crypto';

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  module TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL,
  permission_id INTEGER NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  role_id INTEGER NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id INTEGER NOT NULL DEFAULT 0,
  variety TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  spec TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'on_sale',
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS plants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  product_id INTEGER NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  height REAL NOT NULL DEFAULT 0,
  crown_width REAL NOT NULL DEFAULT 0,
  purchase_price REAL NOT NULL DEFAULT 0,
  batch_no TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'in_stock',
  remark TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE INDEX IF NOT EXISTS idx_plants_product ON plants(product_id);
CREATE INDEX IF NOT EXISTS idx_plants_status ON plants(status);

CREATE TABLE IF NOT EXISTS inventory_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plant_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  before_status TEXT NOT NULL DEFAULT '',
  after_status TEXT NOT NULL DEFAULT '',
  operator_id INTEGER NOT NULL,
  operator_name TEXT NOT NULL DEFAULT '',
  ref_type TEXT NOT NULL DEFAULT '',
  ref_id INTEGER,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (plant_id) REFERENCES plants(id)
);

CREATE INDEX IF NOT EXISTS idx_inv_logs_plant ON inventory_logs(plant_id);
CREATE INDEX IF NOT EXISTS idx_inv_logs_created ON inventory_logs(created_at);

CREATE TABLE IF NOT EXISTS live_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_no TEXT NOT NULL UNIQUE,
  live_date TEXT NOT NULL,
  host TEXT NOT NULL DEFAULT '',
  controller TEXT NOT NULL DEFAULT '',
  deal_count INTEGER NOT NULL DEFAULT 0,
  deal_amount REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS live_deals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_no TEXT NOT NULL UNIQUE,
  session_id INTEGER NOT NULL,
  plant_code TEXT NOT NULL,
  plant_id INTEGER,
  images TEXT NOT NULL DEFAULT '[]',
  buyer_nickname TEXT NOT NULL DEFAULT '',
  buyer_phone_tail TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL DEFAULT 0,
  deal_time TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  pay_status TEXT NOT NULL DEFAULT 'paid',
  match_status TEXT NOT NULL DEFAULT 'unmatched',
  matched_order_id INTEGER,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (session_id) REFERENCES live_sessions(id),
  FOREIGN KEY (plant_id) REFERENCES plants(id)
);

CREATE INDEX IF NOT EXISTS idx_deals_session ON live_deals(session_id);
CREATE INDEX IF NOT EXISTS idx_deals_match ON live_deals(match_status);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  platform_order_no TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'shop_window',
  buyer_nickname TEXT NOT NULL DEFAULT '',
  phone_tail TEXT NOT NULL DEFAULT '',
  receiver TEXT NOT NULL DEFAULT '',
  receiver_phone TEXT NOT NULL DEFAULT '',
  receiver_address TEXT NOT NULL DEFAULT '',
  product_summary TEXT NOT NULL DEFAULT '',
  total_amount REAL NOT NULL DEFAULT 0,
  pay_status TEXT NOT NULL DEFAULT 'paid',
  check_status TEXT NOT NULL DEFAULT 'unchecked',
  status TEXT NOT NULL DEFAULT 'pending_check',
  remark TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL DEFAULT 0,
  platform_created_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- 抖店订单号为正式平台订单唯一标识（允许空，但非空时唯一）
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_platform_no ON orders(platform_order_no) WHERE platform_order_no != '';
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_source ON orders(source);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  product_name TEXT NOT NULL DEFAULT '',
  product_code TEXT NOT NULL DEFAULT '',
  spec TEXT NOT NULL DEFAULT '',
  unit_price REAL NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 1,
  amount REAL NOT NULL DEFAULT 0,
  plant_id INTEGER,
  plant_code TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (plant_id) REFERENCES plants(id)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
-- 同一棵苗只能分配给一个订单行（防止一苗多卖）
CREATE UNIQUE INDEX IF NOT EXISTS idx_order_items_plant_unique ON order_items(plant_id) WHERE plant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS order_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  live_deal_id INTEGER NOT NULL UNIQUE,
  basis TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  matched_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  confirmed_at TEXT,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (live_deal_id) REFERENCES live_deals(id)
);

CREATE INDEX IF NOT EXISTS idx_matches_order ON order_matches(order_id);

CREATE TABLE IF NOT EXISTS picking_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no TEXT NOT NULL UNIQUE,
  order_id INTEGER NOT NULL,
  order_item_id INTEGER NOT NULL,
  plant_id INTEGER,
  plant_code TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  receiver TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  images TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  picked_by INTEGER NOT NULL DEFAULT 0,
  picked_at TEXT,
  packed_by INTEGER NOT NULL DEFAULT 0,
  packed_at TEXT,
  package_images TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_picking_order ON picking_tasks(order_id);
CREATE INDEX IF NOT EXISTS idx_picking_status ON picking_tasks(status);

CREATE TABLE IF NOT EXISTS shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  courier TEXT NOT NULL DEFAULT '',
  tracking_no TEXT NOT NULL DEFAULT '',
  receiver TEXT NOT NULL DEFAULT '',
  shipped_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  ship_status TEXT NOT NULL DEFAULT 'pending_pickup',
  last_event TEXT NOT NULL DEFAULT '',
  last_updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  created_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shipments_tracking ON shipments(tracking_no) WHERE tracking_no != '';
CREATE INDEX IF NOT EXISTS idx_shipments_order ON shipments(order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(ship_status);

CREATE TABLE IF NOT EXISTS logistics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shipment_id INTEGER NOT NULL,
  event_time TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  status TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_events_shipment ON logistics_events(shipment_id);

CREATE TABLE IF NOT EXISTS logistics_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_no TEXT NOT NULL UNIQUE,
  order_id INTEGER,
  shipment_id INTEGER,
  tracking_no TEXT NOT NULL DEFAULT '',
  exception_type TEXT NOT NULL DEFAULT 'not_picked_up',
  branch TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  communications TEXT NOT NULL DEFAULT '[]',
  solution TEXT NOT NULL DEFAULT '',
  follow_up_time TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  result TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  closed_at TEXT,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (shipment_id) REFERENCES shipments(id)
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON logistics_tickets(status);

CREATE TABLE IF NOT EXISTS after_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aftersale_no TEXT NOT NULL UNIQUE,
  order_id INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'damaged',
  description TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  refund_amount REAL NOT NULL DEFAULT 0,
  reship_records TEXT NOT NULL DEFAULT '[]',
  records TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'processing',
  created_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE INDEX IF NOT EXISTS idx_after_sales_order ON after_sales(order_id);

CREATE TABLE IF NOT EXISTS operation_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  module TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT '',
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_op_logs_created ON operation_logs(created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sequences (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL DEFAULT 0
);
`;

export const ALL_PERMISSIONS: { code: string; name: string; module: string }[] = [
  { code: 'dashboard.view', name: '查看工作台', module: '工作台' },
  { code: 'orders.view', name: '查看订单', module: '订单管理' },
  { code: 'orders.edit', name: '新增/编辑订单', module: '订单管理' },
  { code: 'orders.delete', name: '删除订单草稿', module: '订单管理' },
  { code: 'orders.import', name: '订单导入导出', module: '订单管理' },
  { code: 'live.view', name: '查看直播场次', module: '直播一物一拍' },
  { code: 'live.edit', name: '管理直播/一物一拍', module: '直播一物一拍' },
  { code: 'match.confirm', name: '确认订单匹配', module: '订单匹配' },
  { code: 'products.view', name: '查看商品', module: '商品苗木' },
  { code: 'products.edit', name: '管理商品/苗木档案', module: '商品苗木' },
  { code: 'inventory.view', name: '查看库存', module: '库存' },
  { code: 'inventory.edit', name: '库存操作/盘点', module: '库存' },
  { code: 'warehouse.view', name: '查看拣货单', module: '仓库' },
  { code: 'warehouse.pick', name: '拣货/包装', module: '仓库' },
  { code: 'warehouse.ship', name: '发货确认', module: '仓库' },
  { code: 'logistics.view', name: '查看物流', module: '物流' },
  { code: 'logistics.edit', name: '物流单号/异常工单', module: '物流' },
  { code: 'aftersales.view', name: '查看售后', module: '售后' },
  { code: 'aftersales.edit', name: '处理售后', module: '售后' },
  { code: 'stats.view', name: '查看数据统计', module: '数据统计' },
  { code: 'users.manage', name: '员工与权限管理', module: '系统' },
  { code: 'settings.manage', name: '系统设置', module: '系统' },
  { code: 'backup.manage', name: '备份与恢复', module: '系统' },
  { code: 'logs.view', name: '查看操作日志', module: '系统' },
];

const ROLE_PERMS: Record<string, string[]> = {
  admin: ALL_PERMISSIONS.map((p) => p.code),
  boss: ALL_PERMISSIONS.map((p) => p.code),
  operator: [
    'dashboard.view', 'orders.view', 'orders.edit', 'orders.delete', 'orders.import',
    'live.view', 'live.edit', 'match.confirm', 'products.view', 'products.edit',
    'inventory.view', 'inventory.edit', 'aftersales.view', 'aftersales.edit', 'stats.view',
  ],
  warehouse: [
    'dashboard.view', 'products.view', 'inventory.view', 'inventory.edit',
    'warehouse.view', 'warehouse.pick', 'warehouse.ship', 'orders.view',
  ],
  logistics: [
    'dashboard.view', 'orders.view', 'warehouse.view', 'logistics.view', 'logistics.edit', 'stats.view',
  ],
  aftersales: [
    'dashboard.view', 'orders.view', 'logistics.view', 'aftersales.view', 'aftersales.edit',
  ],
};

const ROLES = [
  { code: 'admin', name: '管理员', description: '拥有全部权限' },
  { code: 'boss', name: '老板', description: '拥有全部权限' },
  { code: 'operator', name: '运营', description: '订单、直播、商品、库存与售后处理' },
  { code: 'warehouse', name: '仓库', description: '拣货、包装、发货与库存管理' },
  { code: 'logistics', name: '物流', description: '物流单号维护与异常工单处理' },
  { code: 'aftersales', name: '售后', description: '售后工单处理' },
];

export function hashPassword(password: string, salt?: string): string {
  const s = salt ?? randomBytes(16).toString('hex');
  const hash = scryptSync(password, s, 64).toString('hex');
  return `${s}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64).toString('hex');
  return candidate === hash;
}

export function initSchema(db: Database): void {
  db.exec(SCHEMA_SQL);

  const insertRole = db.prepare('INSERT OR IGNORE INTO roles (code, name, description) VALUES (?, ?, ?)');
  const insertPerm = db.prepare('INSERT OR IGNORE INTO permissions (code, name, module) VALUES (?, ?, ?)');
  const insertRolePerm = db.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)');

  const seed = db.transaction(() => {
    for (const p of ALL_PERMISSIONS) insertPerm.run(p.code, p.name, p.module);
    for (const r of ROLES) insertRole.run(r.code, r.name, r.description);
    const permStmt = db.prepare('SELECT id FROM permissions WHERE code = ?');
    for (const [roleCode, permCodes] of Object.entries(ROLE_PERMS)) {
      const role = db.prepare('SELECT id FROM roles WHERE code = ?').get(roleCode) as { id: number } | undefined;
      if (!role) continue;
      for (const code of permCodes) {
        const perm = permStmt.get(code) as { id: number } | undefined;
        if (perm) insertRolePerm.run(role.id, perm.id);
      }
    }
    // 默认管理员账号
    const adminRole = db.prepare('SELECT id FROM roles WHERE code = ?').get('admin') as { id: number };
    const hasUser = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
    if (hasUser.c === 0) {
      db.prepare(
        'INSERT INTO users (username, password_hash, display_name, role_id, phone) VALUES (?, ?, ?, ?, ?)'
      ).run('admin', hashPassword('admin123'), '系统管理员', adminRole.id, '');
    }
    // 默认设置
    const defaults: [string, string][] = [
      ['company_name', '苗木云科技有限公司'],
      ['software_name', '苗木云 ERP'],
      ['plant_code_rule', 'FM{:05d}'],
      ['order_code_rule', 'MY{yyyyMMdd}{:04d}'],
      ['couriers', JSON.stringify(['顺丰速运', '中通快递', '圆通速递', '韵达快递', '申通快递', '极兔速递', '德邦物流', '邮政 EMS'])],
      ['auto_backup', '1'],
      ['auto_backup_interval_hours', '6'],
      ['keep_backups', '20'],
    ];
    const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    for (const [k, v] of defaults) insertSetting.run(k, v);
    // 默认商品分类
    const hasCat = db.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number };
    if (hasCat.c === 0) {
      const insertCat = db.prepare('INSERT INTO categories (name, sort) VALUES (?, ?)');
      ['造型松柏', '精品盆景', '花灌木', '绿篱苗木', '行道树', '果树苗', '花卉盆栽'].forEach((n, i) =>
        insertCat.run(n, i)
      );
    }
    // 编号序列
    const insertSeq = db.prepare('INSERT OR IGNORE INTO sequences (name, value) VALUES (?, 0)');
    for (const name of ['order', 'plant', 'deal', 'session', 'picking', 'ticket', 'aftersale']) insertSeq.run(name);
  });
  seed();
}
