import { useEffect, useState } from 'react';
import { invoke, readImage } from '@/lib/api';
import type { Category, LoginUser, Paged, Plant, PlantStatus, Product, ProductStatus } from '@shared/types';
import { PLANT_STATUS_LABEL } from '@shared/types';
import {
  Badge,
  Button,
  Card,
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
  useConfirm,
  useToast,
} from '@/components/ui';
import { Download, FileSpreadsheet, Layers, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';

const PLANT_TONE: Record<PlantStatus, 'success' | 'warning' | 'info' | 'danger' | 'muted'> = {
  in_stock: 'success',
  locked: 'warning',
  to_ship: 'warning',
  sold: 'info',
  shipped: 'info',
  return_check: 'danger',
  waste: 'muted',
};

function Thumb({ imageKey, size = 'h-10 w-10' }: { imageKey?: string; size?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!imageKey) {
      setUrl('');
      return;
    }
    let cancelled = false;
    readImage(imageKey)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [imageKey]);
  if (!imageKey || !url) return <div className={`${size} rounded-md border border-border bg-muted`} />;
  return <img src={url} alt="" className={`${size} rounded-md border border-border object-cover`} />;
}

interface ProductForm {
  name: string;
  category_id: number;
  variety: string;
  images: string[];
  spec: string;
  price: number;
  status: ProductStatus;
  description: string;
}

interface PlantForm {
  product_id: number;
  images: string[];
  height: number;
  crown_width: number;
  purchase_price: number;
  batch_no: string;
  location: string;
  remark: string;
}

interface PlantImportResult {
  total: number;
  success: number;
  failed: number;
  errors: string[];
}

const emptyProductForm: ProductForm = {
  name: '',
  category_id: 0,
  variety: '',
  images: [],
  spec: '',
  price: 0,
  status: 'on_sale',
  description: '',
};

const emptyPlantForm: PlantForm = {
  product_id: 0,
  images: [],
  height: 0,
  crown_width: 0,
  purchase_price: 0,
  batch_no: '',
  location: '',
  remark: '',
};

export default function Products({ user }: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();
  const canEdit = user.permissions.includes('products.edit');

  const [tab, setTab] = useState<'products' | 'plants'>('products');
  const [categories, setCategories] = useState<Category[]>([]);
  const [productOptions, setProductOptions] = useState<Product[]>([]);

  // ---------- 商品管理 ----------
  const [prodQuery, setProdQuery] = useState({ page: 1, pageSize: 10, keyword: '', category_id: 0, status: '', sort: '' });
  const [prodKeyword, setProdKeyword] = useState('');
  const [prodData, setProdData] = useState<Paged<Product>>({ list: [], total: 0, page: 1, pageSize: 10 });
  const [prodLoading, setProdLoading] = useState(false);
  const [prodDialog, setProdDialog] = useState(false);
  const [prodSaving, setProdSaving] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState<ProductForm>(emptyProductForm);

  // ---------- 苗木档案 ----------
  const [plantQuery, setPlantQuery] = useState({ page: 1, pageSize: 10, keyword: '', status: '' });
  const [plantKeyword, setPlantKeyword] = useState('');
  const [plantData, setPlantData] = useState<Paged<Plant>>({ list: [], total: 0, page: 1, pageSize: 10 });
  const [plantLoading, setPlantLoading] = useState(false);
  const [plantDialog, setPlantDialog] = useState(false);
  const [plantSaving, setPlantSaving] = useState(false);
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [plantForm, setPlantForm] = useState<PlantForm>(emptyPlantForm);
  const [batchDialog, setBatchDialog] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchForm, setBatchForm] = useState({ product_id: 0, count: 10 });
  const [importResult, setImportResult] = useState<PlantImportResult | null>(null);

  const loadProducts = async (q = prodQuery) => {
    setProdLoading(true);
    try {
      const data = await invoke<Paged<Product>>('erp:products:list', {
        page: q.page,
        pageSize: q.pageSize,
        keyword: q.keyword || undefined,
        category_id: q.category_id || undefined,
        status: q.status || undefined,
        sort: q.sort || undefined,
      });
      setProdData(data);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setProdLoading(false);
    }
  };

  const loadPlants = async (q = plantQuery) => {
    setPlantLoading(true);
    try {
      const data = await invoke<Paged<Plant>>('erp:plants:list', {
        page: q.page,
        pageSize: q.pageSize,
        keyword: q.keyword || undefined,
        status: q.status || undefined,
      });
      setPlantData(data);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setPlantLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      setCategories(await invoke<Category[]>('erp:categories:list'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const loadProductOptions = async () => {
    try {
      const data = await invoke<Paged<Product>>('erp:products:list', { page: 1, pageSize: 1000 });
      setProductOptions(data.list);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  useEffect(() => {
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prodQuery]);
  useEffect(() => {
    loadPlants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantQuery]);

  // ---------- 商品操作 ----------
  const openCreateProduct = () => {
    setEditingProductId(null);
    setProdForm(emptyProductForm);
    setProdDialog(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdForm({
      name: p.name,
      category_id: p.category_id,
      variety: p.variety,
      images: p.images,
      spec: p.spec,
      price: p.price,
      status: p.status,
      description: p.description,
    });
    setProdDialog(true);
  };

  const saveProduct = async () => {
    if (!prodForm.name.trim()) {
      toast.show('请填写商品名称', 'error');
      return;
    }
    if (!prodForm.category_id) {
      toast.show('请选择商品分类', 'error');
      return;
    }
    setProdSaving(true);
    try {
      await invoke('erp:products:save', {
        id: editingProductId ?? undefined,
        name: prodForm.name,
        category_id: prodForm.category_id,
        variety: prodForm.variety,
        images: prodForm.images,
        spec: prodForm.spec,
        price: prodForm.price,
        status: prodForm.status,
        description: prodForm.description,
      });
      toast.show(editingProductId ? '商品已更新' : '商品已创建', 'success');
      setProdDialog(false);
      loadProducts();
      loadProductOptions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setProdSaving(false);
    }
  };

  const removeProduct = async (p: Product) => {
    const ok = await confirm({
      title: '删除商品',
      message: `确定删除商品「${p.name}」吗？删除后不可恢复。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:products:delete', { id: p.id });
      toast.show('商品已删除', 'success');
      loadProducts();
      loadProductOptions();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 苗木操作 ----------
  const openCreatePlant = () => {
    setEditingPlant(null);
    setPlantForm(emptyPlantForm);
    loadProductOptions();
    setPlantDialog(true);
  };

  const openEditPlant = (pl: Plant) => {
    setEditingPlant(pl);
    setPlantForm({
      product_id: pl.product_id,
      images: pl.images,
      height: pl.height,
      crown_width: pl.crown_width,
      purchase_price: pl.purchase_price,
      batch_no: pl.batch_no,
      location: pl.location,
      remark: pl.remark,
    });
    loadProductOptions();
    setPlantDialog(true);
  };

  const savePlant = async () => {
    if (!plantForm.product_id) {
      toast.show('请选择商品', 'error');
      return;
    }
    setPlantSaving(true);
    try {
      await invoke('erp:plants:save', {
        id: editingPlant?.id,
        product_id: plantForm.product_id,
        images: plantForm.images,
        height: plantForm.height,
        crown_width: plantForm.crown_width,
        purchase_price: plantForm.purchase_price,
        batch_no: plantForm.batch_no,
        location: plantForm.location,
        remark: plantForm.remark,
      });
      toast.show(editingPlant ? '苗木档案已更新' : '苗木档案已创建', 'success');
      setPlantDialog(false);
      loadPlants();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setPlantSaving(false);
    }
  };

  const removePlant = async (pl: Plant) => {
    const ok = await confirm({
      title: '删除苗木档案',
      message: `确定删除苗木「${pl.code}」吗？仅在库且未分配的苗木可删除，删除后其库存流水一并清除。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:plants:delete', { id: pl.id });
      toast.show('苗木档案已删除', 'success');
      loadPlants();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const openBatchDialog = () => {
    setBatchForm({ product_id: 0, count: 10 });
    loadProductOptions();
    setBatchDialog(true);
  };

  const submitBatch = async () => {
    if (!batchForm.product_id) {
      toast.show('请选择商品', 'error');
      return;
    }
    const count = Math.floor(Number(batchForm.count));
    if (!Number.isFinite(count) || count < 1 || count > 500) {
      toast.show('生成数量应在 1~500 之间', 'error');
      return;
    }
    setBatchSaving(true);
    try {
      const res = await invoke<{ codes: string[] }>('erp:plants:batchCreate', { product_id: batchForm.product_id, count });
      toast.show(`已生成 ${res.codes.length} 个苗木档案：${res.codes[0]} ~ ${res.codes[res.codes.length - 1]}`, 'success');
      setBatchDialog(false);
      loadPlants();
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setBatchSaving(false);
    }
  };

  const importPlants = async () => {
    try {
      const res = await invoke<{ canceled: boolean; rows: Record<string, any>[] }>('erp:file:importExcel', { useFirstRowAsHeader: true });
      if (res.canceled) return;
      if (!res.rows || res.rows.length === 0) {
        toast.show('Excel 中没有可导入的数据', 'error');
        return;
      }
      const result = await invoke<PlantImportResult>('erp:plants:import', { rows: res.rows });
      if (result.failed > 0) {
        setImportResult(result);
      }
      toast.show(`导入完成：成功 ${result.success} 条，失败 ${result.failed} 条`, result.failed > 0 ? 'info' : 'success');
      loadPlants();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const exportPlants = async () => {
    try {
      const rows = await invoke<Record<string, any>[]>('erp:plants:exportRows', {
        keyword: plantQuery.keyword || undefined,
        status: plantQuery.status || undefined,
      });
      if (rows.length === 0) {
        toast.show('没有可导出的数据', 'error');
        return;
      }
      const date = new Date();
      const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
      const res = await invoke<{ canceled: boolean }>('erp:file:exportExcel', {
        fileName: `苗木档案_${stamp}.xlsx`,
        rows,
        sheetName: '苗木档案',
      });
      if (!res.canceled) toast.show('导出成功', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const productName = (id: number) => productOptions.find((p) => p.id === id)?.name ?? `商品#${id}`;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">商品与苗木档案</h1>
          <p className="mt-1 text-xs text-muted-foreground">维护商品信息与单株苗木档案，支持批量建档、Excel 导入导出</p>
        </div>
        <Tabs
          tabs={[
            { value: 'products', label: '商品管理', count: prodData.total },
            { value: 'plants', label: '苗木档案', count: plantData.total },
          ]}
          value={tab}
          onChange={(v) => setTab(v as 'products' | 'plants')}
        />
      </div>

      {tab === 'products' ? (
        <Card>
          <CardHeader
            title="商品列表"
            description={`共 ${prodData.total} 个商品`}
            actions={
              canEdit ? (
                <Button variant="primary" onClick={openCreateProduct}>
                  <Plus className="h-4 w-4" /> 新增商品
                </Button>
              ) : undefined
            }
          />
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
            <SearchInput value={prodKeyword} onChange={setProdKeyword} onSearch={() => setProdQuery({ ...prodQuery, keyword: prodKeyword, page: 1 })} placeholder="搜索名称/编号/品种/规格" className="w-60" />
            <Button variant="outline" size="sm" onClick={() => setProdQuery({ ...prodQuery, keyword: prodKeyword, page: 1 })}>
              <Search className="h-3.5 w-3.5" /> 搜索
            </Button>
            <Select
              value={prodQuery.category_id}
              className="w-36"
              onChange={(e) => setProdQuery({ ...prodQuery, category_id: Number(e.target.value), page: 1 })}
            >
              <option value={0}>全部分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select value={prodQuery.status} className="w-28" onChange={(e) => setProdQuery({ ...prodQuery, status: e.target.value, page: 1 })}>
              <option value="">全部状态</option>
              <option value="on_sale">在售</option>
              <option value="off_shelf">下架</option>
            </Select>
            <Select value={prodQuery.sort} className="w-32" onChange={(e) => setProdQuery({ ...prodQuery, sort: e.target.value, page: 1 })}>
              <option value="">默认排序</option>
              <option value="created_desc">最新创建</option>
              <option value="price_asc">售价从低到高</option>
              <option value="price_desc">售价从高到低</option>
              <option value="name">按名称排序</option>
              <option value="stock_desc">在库数量最多</option>
            </Select>
          </div>
          {prodLoading && prodData.list.length === 0 ? (
            <Spinner />
          ) : prodData.list.length === 0 ? (
            <EmptyState title="暂无商品" description="点击右上角「新增商品」创建第一个商品" />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th className="w-14">图片</Th>
                    <Th>商品编号</Th>
                    <Th>商品名称</Th>
                    <Th>分类</Th>
                    <Th>品种</Th>
                    <Th>规格</Th>
                    <Th className="text-right">售价</Th>
                    <Th className="text-center">在库苗木</Th>
                    <Th>状态</Th>
                    <Th className="w-24">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {prodData.list.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <Td>
                        <Thumb imageKey={p.images[0]} />
                      </Td>
                      <Td className="font-mono text-xs">{p.code}</Td>
                      <Td>
                        <div className="font-medium">{p.name}</div>
                        {p.description && <div className="mt-0.5 max-w-[220px] truncate text-2xs text-muted-foreground">{p.description}</div>}
                      </Td>
                      <Td>{p.category_name || '-'}</Td>
                      <Td>{p.variety || '-'}</Td>
                      <Td className="max-w-[160px] truncate">{p.spec || '-'}</Td>
                      <Td className="text-right font-medium">¥ {p.price.toFixed(2)}</Td>
                      <Td className="text-center">
                        <Badge tone={p.stock_count && p.stock_count > 0 ? 'success' : 'muted'}>{p.stock_count ?? 0} 株</Badge>
                      </Td>
                      <Td>
                        <Badge tone={p.status === 'on_sale' ? 'success' : 'muted'}>{p.status === 'on_sale' ? '在售' : '下架'}</Badge>
                      </Td>
                      <Td>
                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEditProduct(p)} title="编辑">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="text-danger" onClick={() => removeProduct(p)} title="删除">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="px-5">
                <Pagination page={prodData.page} pageSize={prodData.pageSize} total={prodData.total} onChange={(page) => setProdQuery({ ...prodQuery, page })} />
              </div>
            </>
          )}
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="苗木档案列表"
            description={`共 ${plantData.total} 株苗木`}
            actions={
              canEdit ? (
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={openBatchDialog}>
                    <Layers className="h-4 w-4" /> 批量生成
                  </Button>
                  <Button variant="outline" onClick={importPlants}>
                    <Upload className="h-4 w-4" /> 导入 Excel
                  </Button>
                  <Button variant="outline" onClick={exportPlants}>
                    <Download className="h-4 w-4" /> 导出 Excel
                  </Button>
                  <Button variant="primary" onClick={openCreatePlant}>
                    <Plus className="h-4 w-4" /> 新增苗木
                  </Button>
                </div>
              ) : (
                <Button variant="outline" onClick={exportPlants}>
                  <Download className="h-4 w-4" /> 导出 Excel
                </Button>
              )
            }
          />
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
            <SearchInput value={plantKeyword} onChange={setPlantKeyword} onSearch={() => setPlantQuery({ ...plantQuery, keyword: plantKeyword, page: 1 })} placeholder="搜索苗木编号/商品/批次/位置" className="w-64" />
            <Button variant="outline" size="sm" onClick={() => setPlantQuery({ ...plantQuery, keyword: plantKeyword, page: 1 })}>
              <Search className="h-3.5 w-3.5" /> 搜索
            </Button>
            <Select value={plantQuery.status} className="w-32" onChange={(e) => setPlantQuery({ ...plantQuery, status: e.target.value, page: 1 })}>
              <option value="">全部状态</option>
              {(Object.keys(PLANT_STATUS_LABEL) as PlantStatus[]).map((s) => (
                <option key={s} value={s}>
                  {PLANT_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </div>
          {plantLoading && plantData.list.length === 0 ? (
            <Spinner />
          ) : plantData.list.length === 0 ? (
            <EmptyState title="暂无苗木档案" description="可「新增苗木」单个建档，或「批量生成」一次建立多株档案" />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th className="w-14">照片</Th>
                    <Th>苗木编号</Th>
                    <Th>商品</Th>
                    <Th className="text-right">高度(m)</Th>
                    <Th className="text-right">冠幅(m)</Th>
                    <Th className="text-right">进货价格</Th>
                    <Th>进货批次</Th>
                    <Th>库存位置</Th>
                    <Th>状态</Th>
                    <Th>备注</Th>
                    <Th className="w-24">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {plantData.list.map((pl) => (
                    <tr key={pl.id} className="hover:bg-muted/30">
                      <Td>
                        <Thumb imageKey={pl.images[0]} />
                      </Td>
                      <Td className="font-mono text-xs">{pl.code}</Td>
                      <Td className="font-medium">{pl.product_name}</Td>
                      <Td className="text-right">{pl.height || '-'}</Td>
                      <Td className="text-right">{pl.crown_width || '-'}</Td>
                      <Td className="text-right">¥ {pl.purchase_price.toFixed(2)}</Td>
                      <Td>{pl.batch_no || '-'}</Td>
                      <Td>{pl.location || '-'}</Td>
                      <Td>
                        <Badge tone={PLANT_TONE[pl.status]}>{PLANT_STATUS_LABEL[pl.status]}</Badge>
                      </Td>
                      <Td className="max-w-[160px] truncate">{pl.remark || '-'}</Td>
                      <Td>
                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEditPlant(pl)} title="编辑">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-danger"
                              onClick={() => removePlant(pl)}
                              title={pl.status === 'in_stock' ? '删除' : '仅在库苗木可删除'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="px-5">
                <Pagination page={plantData.page} pageSize={plantData.pageSize} total={plantData.total} onChange={(page) => setPlantQuery({ ...plantQuery, page })} />
              </div>
            </>
          )}
        </Card>
      )}

      {/* 商品新增/编辑 */}
      <Dialog
        open={prodDialog}
        title={editingProductId ? '编辑商品' : '新增商品'}
        onClose={() => setProdDialog(false)}
        footer={
          <>
            <Button onClick={() => setProdDialog(false)}>取消</Button>
            <Button variant="primary" loading={prodSaving} onClick={saveProduct}>
              保存
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="商品名称" required className="col-span-2">
            <Input value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="如：造型黑松" />
          </Field>
          <Field label="商品分类" required>
            <Select value={prodForm.category_id} onChange={(e) => setProdForm({ ...prodForm, category_id: Number(e.target.value) })}>
              <option value={0}>请选择分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="品种">
            <Input value={prodForm.variety} onChange={(e) => setProdForm({ ...prodForm, variety: e.target.value })} placeholder="如：黑松" />
          </Field>
          <Field label="规格">
            <Input value={prodForm.spec} onChange={(e) => setProdForm({ ...prodForm, spec: e.target.value })} placeholder="如：高度 2.5m / 冠幅 1.8m" />
          </Field>
          <Field label="售价（元）">
            <Input type="number" min={0} step={0.01} value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })} />
          </Field>
          <Field label="商品状态">
            <Select value={prodForm.status} onChange={(e) => setProdForm({ ...prodForm, status: e.target.value as ProductStatus })}>
              <option value="on_sale">在售</option>
              <option value="off_shelf">下架</option>
            </Select>
          </Field>
          <Field label="商品图片" className="col-span-2">
            <ImageUpload value={prodForm.images} onChange={(v) => setProdForm({ ...prodForm, images: v })} max={6} label="上传图片" />
          </Field>
          <Field label="商品描述" className="col-span-2">
            <Textarea value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} placeholder="商品卖点、养护说明等" />
          </Field>
        </div>
      </Dialog>

      {/* 苗木新增/编辑 */}
      <Dialog
        open={plantDialog}
        title={editingPlant ? `编辑苗木档案 ${editingPlant.code}` : '新增苗木档案'}
        onClose={() => setPlantDialog(false)}
        footer={
          <>
            <Button onClick={() => setPlantDialog(false)}>取消</Button>
            <Button variant="primary" loading={plantSaving} onClick={savePlant}>
              保存
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="商品" required className="col-span-2">
            <Select value={plantForm.product_id} onChange={(e) => setPlantForm({ ...plantForm, product_id: Number(e.target.value) })}>
              <option value={0}>请选择商品</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}（{p.code}）
                </option>
              ))}
            </Select>
            {!editingPlant && <span className="mt-1 block text-2xs text-muted-foreground">苗木编号自动生成（FM00001 格式），创建后状态为「在库」</span>}
          </Field>
          <Field label="苗木照片">
            <ImageUpload value={plantForm.images} onChange={(v) => setPlantForm({ ...plantForm, images: v })} max={6} label="上传照片" />
          </Field>
          <div className="space-y-4">
            <Field label="高度（m）">
              <Input type="number" min={0} step={0.01} value={plantForm.height} onChange={(e) => setPlantForm({ ...plantForm, height: Number(e.target.value) })} />
            </Field>
            <Field label="冠幅（m）">
              <Input type="number" min={0} step={0.01} value={plantForm.crown_width} onChange={(e) => setPlantForm({ ...plantForm, crown_width: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="进货价格（元）">
            <Input type="number" min={0} step={0.01} value={plantForm.purchase_price} onChange={(e) => setPlantForm({ ...plantForm, purchase_price: Number(e.target.value) })} />
          </Field>
          <Field label="进货批次">
            <Input value={plantForm.batch_no} onChange={(e) => setPlantForm({ ...plantForm, batch_no: e.target.value })} placeholder="如：2026-秋-01" />
          </Field>
          <Field label="库存位置">
            <Input value={plantForm.location} onChange={(e) => setPlantForm({ ...plantForm, location: e.target.value })} placeholder="如：3 号棚 A 区" />
          </Field>
          <Field label="备注" className="col-span-2">
            <Textarea value={plantForm.remark} onChange={(e) => setPlantForm({ ...plantForm, remark: e.target.value })} placeholder="苗木品相、特殊说明等" />
          </Field>
        </div>
      </Dialog>

      {/* 批量生成 */}
      <Dialog
        open={batchDialog}
        title="批量生成苗木档案"
        onClose={() => setBatchDialog(false)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setBatchDialog(false)}>取消</Button>
            <Button variant="primary" loading={batchSaving} onClick={submitBatch}>
              生成
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="商品" required>
            <Select value={batchForm.product_id} onChange={(e) => setBatchForm({ ...batchForm, product_id: Number(e.target.value) })}>
              <option value={0}>请选择商品</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}（{p.code}）
                </option>
              ))}
            </Select>
          </Field>
          <Field label="生成数量" required hint="一次最多生成 500 株，编号依次自动生成，状态为「在库」并记录入库流水">
            <Input type="number" min={1} max={500} value={batchForm.count} onChange={(e) => setBatchForm({ ...batchForm, count: Number(e.target.value) })} />
          </Field>
        </div>
      </Dialog>

      {/* 导入结果 */}
      <Dialog open={!!importResult} title="导入结果" onClose={() => setImportResult(null)} width="max-w-lg"
        footer={<Button variant="primary" onClick={() => setImportResult(null)}>知道了</Button>}>
        {importResult && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              共 {importResult.total} 行，成功 {importResult.success} 条，失败 {importResult.failed} 条
            </p>
            {importResult.errors.length > 0 && (
              <div className="max-h-64 overflow-y-auto rounded-md border border-red-200 bg-red-50 p-3">
                {importResult.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-700">
                    {e}
                  </p>
                ))}
              </div>
            )}
            <p className="text-2xs text-muted-foreground">
              <FileSpreadsheet className="mr-1 inline h-3 w-3" />
              导入模板列：商品名称、苗木编号（可留空自动生成）、高度、冠幅、进货价格、进货批次、库存位置、备注
            </p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
