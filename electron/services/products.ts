/** 商品与苗木档案业务逻辑 */
import type { Database } from 'better-sqlite3';
import { nextNo, nextPlantCode, parseJson, logOperation } from '../db';
import type { Paged, Plant, PlantStatus, Product, ProductStatus } from '../../shared/types';
import { PLANT_STATUS_LABEL } from '../../shared/types';
import { insertInventoryLog } from './inventory';

export interface ProductQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  category_id?: number;
  status?: string;
  sort?: string;
}

export interface ProductInput {
  id?: number;
  name: string;
  category_id: number;
  variety?: string;
  images?: string[];
  spec?: string;
  price?: number;
  status?: ProductStatus;
  description?: string;
}

export interface PlantQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  product_id?: number;
}

export interface PlantInput {
  id?: number;
  product_id: number;
  images?: string[];
  height?: number;
  crown_width?: number;
  purchase_price?: number;
  batch_no?: string;
  location?: string;
  remark?: string;
}

export interface BatchCreateInput {
  product_id: number;
  count: number;
}

export interface PlantImportResult {
  total: number;
  success: number;
  failed: number;
  errors: string[];
}

function mapProduct(row: any): Product {
  return { ...row, images: parseJson<string[]>(row.images, []), stock_count: Number(row.stock_count ?? 0) };
}

function mapPlant(row: any): Plant {
  return { ...row, images: parseJson<string[]>(row.images, []) };
}

function numOrError(value: unknown, label: string): number {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label}不是有效数字`);
  return n;
}

const PRODUCT_SORT_SQL: Record<string, string> = {
  created_desc: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id DESC',
  price_desc: 'p.price DESC, p.id DESC',
  name: 'p.name ASC, p.id DESC',
  stock_desc: 'stock_count DESC, p.id DESC',
};

const PRODUCT_SELECT = `SELECT p.*, c.name AS category_name,
  (SELECT COUNT(*) FROM plants pl WHERE pl.product_id = p.id AND pl.status = 'in_stock') AS stock_count
  FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

function buildProductWhere(q: ProductQuery): { whereSql: string; params: any[] } {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword) {
    where.push('(p.name LIKE ? OR p.code LIKE ? OR p.variety LIKE ? OR p.spec LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw, kw);
  }
  if (q.category_id) {
    where.push('p.category_id = ?');
    params.push(q.category_id);
  }
  if (q.status) {
    where.push('p.status = ?');
    params.push(q.status);
  }
  return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

/** 商品列表（含分类名、在库苗木数量） */
export function listProducts(db: Database, q: ProductQuery): Paged<Product> {
  const { whereSql, params } = buildProductWhere(q);
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM products p ${whereSql}`).get(...params) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const orderBy = PRODUCT_SORT_SQL[q.sort ?? ''] ?? 'p.id DESC';
  const list = db
    .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize)
    .map(mapProduct);
  return { list, total, page: q.page ?? 1, pageSize };
}

/** 新增/编辑商品（编号自动生成） */
export function saveProduct(db: Database, input: ProductInput, user: { id: number; username: string }): number {
  const name = (input.name ?? '').trim();
  if (!name) throw new Error('请填写商品名称');
  if (!input.category_id) throw new Error('请选择商品分类');
  const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(input.category_id);
  if (!category) throw new Error('商品分类不存在');
  const price = Number(input.price ?? 0);
  if (!Number.isFinite(price) || price < 0) throw new Error('售价不正确');
  const status: ProductStatus = input.status === 'off_shelf' ? 'off_shelf' : 'on_sale';
  const images = JSON.stringify(input.images ?? []);

  const run = db.transaction((): number => {
    if (input.id) {
      const row = db.prepare('SELECT id, code, name FROM products WHERE id = ?').get(input.id) as
        | { id: number; code: string; name: string }
        | undefined;
      if (!row) throw new Error('商品不存在');
      db.prepare(
        `UPDATE products SET name = ?, category_id = ?, variety = ?, images = ?, spec = ?, price = ?, status = ?, description = ?, updated_at = datetime('now','localtime')
         WHERE id = ?`
      ).run(name, input.category_id, input.variety ?? '', images, input.spec ?? '', price, status, input.description ?? '', input.id);
      logOperation(user.id, user.username, '商品苗木', '编辑商品', row.name, `商品编号 ${row.code}`);
      return input.id;
    }
    const code = nextNo('product', 'SP{:05d}');
    const info = db
      .prepare(
        'INSERT INTO products (code, name, category_id, variety, images, spec, price, status, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(code, name, input.category_id, input.variety ?? '', images, input.spec ?? '', price, status, input.description ?? '');
    const id = Number(info.lastInsertRowid);
    logOperation(user.id, user.username, '商品苗木', '新增商品', name, `商品编号 ${code}`);
    return id;
  });
  return run();
}

/** 删除商品（已有苗木档案或已产生订单时禁止删除） */
export function deleteProduct(db: Database, id: number, user: { id: number; username: string }): void {
  const row = db.prepare('SELECT id, code, name FROM products WHERE id = ?').get(id) as
    | { id: number; code: string; name: string }
    | undefined;
  if (!row) throw new Error('商品不存在');
  const plants = db.prepare('SELECT COUNT(*) AS c FROM plants WHERE product_id = ?').get(id) as { c: number };
  if (plants.c > 0) throw new Error('该商品下已有苗木档案，不能删除');
  const items = db.prepare('SELECT COUNT(*) AS c FROM order_items WHERE product_id = ?').get(id) as { c: number };
  if (items.c > 0) throw new Error('该商品已产生订单，不能删除');
  const run = db.transaction(() => {
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    logOperation(user.id, user.username, '商品苗木', '删除商品', row.name, `商品编号 ${row.code}`);
  });
  run();
}

const PLANT_SELECT = `SELECT pl.*, p.name AS product_name
  FROM plants pl JOIN products p ON p.id = pl.product_id`;

function buildPlantWhere(q: PlantQuery): { whereSql: string; params: any[] } {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword) {
    where.push('(pl.code LIKE ? OR p.name LIKE ? OR pl.batch_no LIKE ? OR pl.location LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw, kw);
  }
  if (q.status) {
    where.push('pl.status = ?');
    params.push(q.status);
  }
  if (q.product_id) {
    where.push('pl.product_id = ?');
    params.push(q.product_id);
  }
  return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

/** 苗木档案列表 */
export function listPlants(db: Database, q: PlantQuery): Paged<Plant> {
  const { whereSql, params } = buildPlantWhere(q);
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM plants pl JOIN products p ON p.id = pl.product_id ${whereSql}`).get(...params) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(`${PLANT_SELECT} ${whereSql} ORDER BY pl.id DESC LIMIT ? OFFSET ?`)
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize)
    .map(mapPlant);
  return { list, total, page: q.page ?? 1, pageSize };
}

/** 新增/编辑苗木档案（编号自动生成，不允许手填） */
export function savePlant(db: Database, input: PlantInput, user: { id: number; username: string }): number {
  const product = db.prepare('SELECT id, name FROM products WHERE id = ?').get(input.product_id) as
    | { id: number; name: string }
    | undefined;
  if (!product) throw new Error('请选择商品');
  const height = numOrError(input.height, '高度');
  const crownWidth = numOrError(input.crown_width, '冠幅');
  const purchasePrice = numOrError(input.purchase_price, '进货价格');
  const images = JSON.stringify(input.images ?? []);

  const run = db.transaction((): number => {
    if (input.id) {
      const row = db.prepare('SELECT id, code, product_id FROM plants WHERE id = ?').get(input.id) as
        | { id: number; code: string; product_id: number }
        | undefined;
      if (!row) throw new Error('苗木不存在');
      db.prepare(
        `UPDATE plants SET product_id = ?, images = ?, height = ?, crown_width = ?, purchase_price = ?, batch_no = ?, location = ?, remark = ?, updated_at = datetime('now','localtime')
         WHERE id = ?`
      ).run(
        input.product_id,
        images,
        height,
        crownWidth,
        purchasePrice,
        input.batch_no ?? '',
        input.location ?? '',
        input.remark ?? '',
        input.id
      );
      logOperation(user.id, user.username, '商品苗木', '编辑苗木档案', row.code, product.name);
      return input.id;
    }
    const code = nextPlantCode();
    const info = db
      .prepare(
        'INSERT INTO plants (code, product_id, images, height, crown_width, purchase_price, batch_no, location, status, remark) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(code, input.product_id, images, height, crownWidth, purchasePrice, input.batch_no ?? '', input.location ?? '', 'in_stock', input.remark ?? '');
    const id = Number(info.lastInsertRowid);
    insertInventoryLog(db, {
      plant_id: id,
      product_id: input.product_id,
      type: 'in',
      before_status: '',
      after_status: 'in_stock',
      operator_id: user.id,
      operator_name: user.username,
      ref_type: 'create',
      note: '建档入库',
    });
    logOperation(user.id, user.username, '商品苗木', '新增苗木档案', code, product.name);
    return id;
  });
  return run();
}

/** 删除苗木档案（仅在库且未分配订单/未关联成交记录的苗木，连带清理其库存流水） */
export function deletePlant(db: Database, id: number, user: { id: number; username: string }): void {
  const row = db.prepare('SELECT id, code, status FROM plants WHERE id = ?').get(id) as
    | { id: number; code: string; status: PlantStatus }
    | undefined;
  if (!row) throw new Error('苗木不存在');
  if (row.status !== 'in_stock') throw new Error('只有在库且未分配的苗木才能删除');
  const items = db.prepare('SELECT COUNT(*) AS c FROM order_items WHERE plant_id = ?').get(id) as { c: number };
  if (items.c > 0) throw new Error('该苗木已分配给订单，不能删除');
  const deals = db.prepare('SELECT COUNT(*) AS c FROM live_deals WHERE plant_id = ?').get(id) as { c: number };
  if (deals.c > 0) throw new Error('该苗木已关联直播成交记录，不能删除');
  const run = db.transaction(() => {
    db.prepare('DELETE FROM inventory_logs WHERE plant_id = ?').run(id);
    db.prepare('DELETE FROM plants WHERE id = ?').run(id);
    logOperation(user.id, user.username, '商品苗木', '删除苗木档案', row.code, '');
  });
  run();
}

/** 批量生成苗木档案：一次生成 N 株，编号按 nextPlantCode() 依次生成并建档入库留痕 */
export function batchCreatePlants(
  db: Database,
  input: BatchCreateInput,
  user: { id: number; username: string }
): { codes: string[] } {
  const product = db.prepare('SELECT id, name FROM products WHERE id = ?').get(input.product_id) as
    | { id: number; name: string }
    | undefined;
  if (!product) throw new Error('请选择商品');
  const count = Math.floor(Number(input.count));
  if (!Number.isFinite(count) || count < 1 || count > 500) throw new Error('生成数量应在 1~500 之间');

  const run = db.transaction((): { codes: string[] } => {
    const codes: string[] = [];
    const insertPlant = db.prepare(
      "INSERT INTO plants (code, product_id, images, height, crown_width, purchase_price, batch_no, location, status, remark, created_at, updated_at) VALUES (?, ?, '[]', 0, 0, 0, '', '', 'in_stock', '', datetime('now','localtime'), datetime('now','localtime'))"
    );
    for (let i = 0; i < count; i++) {
      const code = nextPlantCode();
      const info = insertPlant.run(code, input.product_id);
      const plantId = Number(info.lastInsertRowid);
      insertInventoryLog(db, {
        plant_id: plantId,
        product_id: input.product_id,
        type: 'in',
        before_status: '',
        after_status: 'in_stock',
        operator_id: user.id,
        operator_name: user.username,
        ref_type: 'batch_create',
        note: '批量建档入库',
      });
      codes.push(code);
    }
    logOperation(
      user.id,
      user.username,
      '商品苗木',
      '批量生成苗木档案',
      product.name,
      `${count} 株：${codes[0]} ~ ${codes[codes.length - 1]}`
    );
    return { codes };
  });
  return run();
}

/** Excel 导入苗木档案：按行校验，失败行记录原因并跳过 */
export function importPlants(db: Database, rows: Record<string, any>[], user: { id: number; username: string }): PlantImportResult {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Excel 中没有可导入的数据');
  if (rows.length > 2000) throw new Error('单次最多导入 2000 行');
  const errors: string[] = [];
  let success = 0;

  const run = db.transaction(() => {
    rows.forEach((row, index) => {
      try {
        const productName = String(row['商品名称'] ?? row['商品'] ?? '').trim();
        if (!productName) throw new Error('缺少商品名称');
        const product = db.prepare('SELECT id FROM products WHERE name = ?').get(productName) as { id: number } | undefined;
        if (!product) throw new Error(`商品「${productName}」不存在，请先创建商品`);
        let code = String(row['苗木编号'] ?? '').trim();
        if (code) {
          const dup = db.prepare('SELECT id FROM plants WHERE code = ?').get(code) as { id: number } | undefined;
          if (dup) throw new Error(`苗木编号「${code}」已存在`);
        } else {
          code = nextPlantCode();
        }
        const height = numOrError(row['高度'], '高度');
        const crownWidth = numOrError(row['冠幅'], '冠幅');
        const purchasePrice = numOrError(row['进货价格'], '进货价格');
        const info = db
          .prepare(
            'INSERT INTO plants (code, product_id, images, height, crown_width, purchase_price, batch_no, location, status, remark) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            code,
            product.id,
            '[]',
            height,
            crownWidth,
            purchasePrice,
            String(row['进货批次'] ?? row['批次'] ?? '').trim(),
            String(row['库存位置'] ?? row['位置'] ?? '').trim(),
            'in_stock',
            String(row['备注'] ?? '').trim()
          );
        const plantId = Number(info.lastInsertRowid);
        insertInventoryLog(db, {
          plant_id: plantId,
          product_id: product.id,
          type: 'in',
          before_status: '',
          after_status: 'in_stock',
          operator_id: user.id,
          operator_name: user.username,
          ref_type: 'import',
          note: '导入建档入库',
        });
        success++;
      } catch (err: any) {
        errors.push(`第 ${index + 2} 行：${err?.message ?? String(err)}`);
      }
    });
    logOperation(user.id, user.username, '商品苗木', '导入苗木档案', '', `共 ${rows.length} 行，成功 ${success}，失败 ${errors.length}`);
  });
  run();
  return { total: rows.length, success, failed: errors.length, errors };
}

/** 苗木档案导出行（中文表头，配合 erp:file:exportExcel） */
export function plantExportRows(db: Database, q: PlantQuery): Record<string, any>[] {
  const { whereSql, params } = buildPlantWhere(q);
  const rows = db.prepare(`${PLANT_SELECT} ${whereSql} ORDER BY pl.id DESC`).all(...params) as (Plant & { product_name: string })[];
  return rows.map((r) => ({
    苗木编号: r.code,
    商品名称: r.product_name,
    高度: r.height,
    冠幅: r.crown_width,
    进货价格: r.purchase_price,
    进货批次: r.batch_no,
    库存位置: r.location,
    状态: PLANT_STATUS_LABEL[r.status] ?? r.status,
    备注: r.remark,
    创建时间: r.created_at,
  }));
}
