import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Save, Copy, FolderOpen, RefreshCw, Search, RotateCcw, Download, AlertTriangle } from 'lucide-react';
import { invoke } from '@/lib/api';
import {
  Card, CardHeader, CardBody, Toolbar, Button, Field, Input, Select, Badge, Dialog, Tabs,
  Table, Th, Td, Pagination, Spinner, EmptyState, SearchInput, useToast, useConfirm,
} from '@/components/ui';
import type { AppInfo, BackupInfo, Category, LoginUser, OperationLog, Paged } from '@shared/types';

type TabKey = 'basic' | 'couriers' | 'categories' | 'codes' | 'backup' | 'about';

const TABS: { value: TabKey; label: string }[] = [
  { value: 'basic', label: '基本信息' },
  { value: 'couriers', label: '快递公司' },
  { value: 'categories', label: '商品分类' },
  { value: 'codes', label: '编号规则' },
  { value: 'backup', label: '数据备份' },
  { value: 'about', label: '关于与日志' },
];

/** 文本中的手机号脱敏 138****5678 */
function maskText(text: string): string {
  return (text ?? '').replace(/1\d{10}/g, (m) => `${m.slice(0, 3)}****${m.slice(-4)}`);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

/** 编号规则示例预览：{yyyyMMdd} → 当天日期，{:0Nd} → 补零流水号 */
function previewRule(rule: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  return (rule || '')
    .replace(/\{yyyyMMdd\}/g, dateStr)
    .replace(/\{:0(\d+)d\}/g, (_m, w) => String(1).padStart(Number(w), '0'));
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }
}

export default function Settings(_props: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<TabKey>('basic');
  const loadedRef = useRef<Record<string, boolean>>({});

  // 设置项
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // 快递公司
  const [couriers, setCouriers] = useState<string[]>([]);

  // 商品分类
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCat, setNewCat] = useState('');

  // 编号规则
  const [rules, setRules] = useState({ plant_code_rule: 'FM{:05d}', order_code_rule: 'MY{yyyyMMdd}{:04d}' });

  // 数据备份
  const [backupDir, setBackupDir] = useState('');
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<BackupInfo | null>(null);
  const [restoreText, setRestoreText] = useState('');

  // 关于与日志
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logPage, setLogPage] = useState(1);
  const [logKeyword, setLogKeyword] = useState('');
  const [logLoading, setLogLoading] = useState(false);
  const logPageSize = 10;

  const loadSettings = async () => {
    setLoading(true);
    try {
      const all = await invoke<Record<string, string>>('erp:settings:getAll');
      setSettings(all);
      let list: string[] = [];
      try {
        list = JSON.parse(all.couriers ?? '[]');
      } catch {
        list = [];
      }
      setCouriers(Array.isArray(list) ? list : []);
      setRules({
        plant_code_rule: all.plant_code_rule || 'FM{:05d}',
        order_code_rule: all.order_code_rule || 'MY{yyyyMMdd}{:04d}',
      });
      setBackupDir(all.backup_dir || '');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      setCategories(await invoke<Category[]>('erp:categories:list'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const loadBackups = async () => {
    setBackupLoading(true);
    try {
      setBackups(await invoke<BackupInfo[]>('erp:backup:list'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setBackupLoading(false);
    }
  };

  const loadAppInfo = async () => {
    try {
      setAppInfo(await invoke<AppInfo>('erp:app:info'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const loadLogs = async (kw = logKeyword, page = logPage) => {
    setLogLoading(true);
    try {
      const res = await invoke<Paged<OperationLog>>('erp:logs:list', { page, pageSize: logPageSize, keyword: kw });
      setLogs(res.list);
      setLogTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLogLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === 'categories' && !loadedRef.current.categories) {
      loadedRef.current.categories = true;
      loadCategories();
    }
    if (tab === 'backup' && !loadedRef.current.backup) {
      loadedRef.current.backup = true;
      loadBackups();
    }
    if (tab === 'about' && !loadedRef.current.about) {
      loadedRef.current.about = true;
      loadAppInfo();
      loadLogs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // ---------- 基本信息 ----------
  const saveBasic = async () => {
    setSaving(true);
    try {
      await invoke('erp:settings:save', {
        company_name: settings.company_name ?? '',
        software_name: settings.software_name ?? '',
      });
      toast.show('基本信息已保存', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- 快递公司 ----------
  const saveCouriers = async () => {
    const list = Array.from(new Set(couriers.map((c) => c.trim()).filter(Boolean)));
    if (list.length === 0) return toast.show('至少保留一家快递公司', 'error');
    setSaving(true);
    try {
      await invoke('erp:settings:save', { couriers: JSON.stringify(list) });
      setCouriers(list);
      toast.show('快递公司列表已保存', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- 商品分类 ----------
  const addCategory = async () => {
    if (!newCat.trim()) return toast.show('请输入分类名称', 'error');
    try {
      await invoke('erp:categories:save', { name: newCat.trim(), sort: categories.length });
      setNewCat('');
      toast.show('分类已添加', 'success');
      loadCategories();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const saveCategory = async (cat: Category) => {
    if (!cat.name.trim()) return toast.show('分类名称不能为空', 'error');
    try {
      await invoke('erp:categories:save', { id: cat.id, name: cat.name.trim(), sort: cat.sort });
      toast.show('分类已保存', 'success');
      loadCategories();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const deleteCategory = async (cat: Category) => {
    const ok = await confirm({
      title: '删除分类',
      message: `确定删除分类「${cat.name}」吗？分类下仍有商品时将无法删除。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:categories:delete', { id: cat.id });
      toast.show('分类已删除', 'success');
      loadCategories();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // ---------- 编号规则 ----------
  const saveRules = async () => {
    if (!rules.plant_code_rule.trim() || !rules.order_code_rule.trim()) return toast.show('编号规则不能为空', 'error');
    setSaving(true);
    try {
      await invoke('erp:settings:save', {
        plant_code_rule: rules.plant_code_rule.trim(),
        order_code_rule: rules.order_code_rule.trim(),
      });
      toast.show('编号规则已保存', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- 数据备份 ----------
  const chooseDir = async () => {
    try {
      const dir = await invoke<string>('erp:backup:chooseDir');
      if (dir) {
        setBackupDir(dir);
        toast.show('备份目录已更新', 'success');
      }
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const createBackup = async () => {
    try {
      const info = await invoke<BackupInfo>('erp:backup:create');
      toast.show(`备份完成：${info.file}`, 'success');
      loadBackups();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const askRestore = async (b: BackupInfo) => {
    const ok = await confirm({
      title: '恢复备份',
      message: '恢复会覆盖当前数据，恢复前会自动备份当前数据库。此操作不可撤销，确定要继续吗？',
      danger: true,
      confirmText: '继续',
    });
    if (!ok) return;
    setRestoreTarget(b);
    setRestoreText('');
  };

  const doRestore = async () => {
    if (!restoreTarget) return;
    if (restoreText.trim() !== '确认恢复') return toast.show('请输入「确认恢复」以继续', 'error');
    try {
      await invoke('erp:backup:restore', { path: restoreTarget.path });
      toast.show('备份已恢复，当前数据已替换为备份内容', 'success');
      setRestoreTarget(null);
      setRestoreText('');
      loadBackups();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const deleteBackup = async (b: BackupInfo) => {
    const ok = await confirm({
      title: '删除备份',
      message: `确定删除备份「${b.file}」吗？删除后不可恢复。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:backup:delete', { path: b.path });
      toast.show('备份已删除', 'success');
      loadBackups();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const saveAutoBackup = async () => {
    setSaving(true);
    try {
      await invoke('erp:settings:save', {
        auto_backup: settings.auto_backup ?? '1',
        auto_backup_interval_hours: settings.auto_backup_interval_hours ?? '6',
        keep_backups: settings.keep_backups ?? '20',
      });
      toast.show('自动备份设置已保存', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- 关于与日志 ----------
  const copyPath = async (text: string) => {
    if (!text) return;
    const ok = await copyText(text);
    toast.show(ok ? '路径已复制' : '复制失败', ok ? 'success' : 'error');
  };

  const searchLogs = () => {
    setLogPage(1);
    loadLogs(logKeyword, 1);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-5 p-6">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">系统设置</h1>
        <Spinner />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">系统设置</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">公司信息、分类与编号规则、数据备份与操作日志</p>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={(v) => setTab(v as TabKey)} />

      {/* 1. 基本信息 */}
      {tab === 'basic' && (
        <Card>
          <CardHeader title="基本信息" description="公司与软件名称会显示在界面上" actions={<Button variant="primary" loading={saving} onClick={saveBasic}><Save className="h-3.5 w-3.5" /> 保存</Button>} />
          <CardBody className="max-w-xl space-y-4">
            <Field label="公司名称" required>
              <Input
                value={settings.company_name ?? ''}
                onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                placeholder="请输入公司名称"
              />
            </Field>
            <Field label="软件名称" required>
              <Input
                value={settings.software_name ?? ''}
                onChange={(e) => setSettings({ ...settings, software_name: e.target.value })}
                placeholder="请输入软件名称"
              />
            </Field>
          </CardBody>
        </Card>
      )}

      {/* 2. 快递公司 */}
      {tab === 'couriers' && (
        <Card>
          <CardHeader
            title="快递公司列表"
            description="发货时可选择的快递公司，可增删行"
            actions={
              <>
                <Button onClick={() => setCouriers([...couriers, ''])}>
                  <Plus className="h-3.5 w-3.5" /> 添加一行
                </Button>
                <Button variant="primary" loading={saving} onClick={saveCouriers}>
                  <Save className="h-3.5 w-3.5" /> 保存
                </Button>
              </>
            }
          />
          <CardBody className="max-w-xl space-y-2">
            {couriers.length === 0 && <EmptyState title="暂无快递公司" description="点击右上角添加一行" />}
            {couriers.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-8 text-center text-xs text-muted-foreground">{i + 1}</span>
                <Input
                  value={c}
                  placeholder="快递公司名称"
                  onChange={(e) => setCouriers(couriers.map((x, j) => (j === i ? e.target.value : x)))}
                />
                <Button variant="ghost" className="text-danger hover:text-danger" onClick={() => setCouriers(couriers.filter((_, j) => j !== i))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* 3. 商品分类 */}
      {tab === 'categories' && (
        <Card>
          <CardHeader
            title="商品分类"
            description="删除被商品占用的分类会提示失败"
            actions={
              <Toolbar>
                <Input className="w-44" value={newCat} placeholder="新分类名称" onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCategory()} />
                <Button variant="primary" onClick={addCategory}>
                  <Plus className="h-3.5 w-3.5" /> 添加分类
                </Button>
              </Toolbar>
            }
          />
          <CardBody>
            {categories.length === 0 ? (
              <EmptyState title="暂无分类" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th className="w-16">排序</Th>
                    <Th>分类名称</Th>
                    <Th className="text-right">操作</Th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <Td>{cat.sort}</Td>
                      <Td>
                        <Input
                          value={cat.name}
                          onChange={(e) => setCategories(categories.map((x) => (x.id === cat.id ? { ...x, name: e.target.value } : x)))}
                        />
                      </Td>
                      <Td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => saveCategory(cat)}>
                            <Save className="h-3.5 w-3.5" /> 保存
                          </Button>
                          <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => deleteCategory(cat)}>
                            <Trash2 className="h-3.5 w-3.5" /> 删除
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      )}

      {/* 4. 编号规则 */}
      {tab === 'codes' && (
        <Card>
          <CardHeader
            title="编号规则"
            description="用于苗木编号与订单编号的自动生成"
            actions={
              <Button variant="primary" loading={saving} onClick={saveRules}>
                <Save className="h-3.5 w-3.5" /> 保存
              </Button>
            }
          />
          <CardBody className="max-w-xl space-y-4">
            <Field label="苗木编号规则" required hint={`示例预览：${previewRule(rules.plant_code_rule)}`}>
              <Input value={rules.plant_code_rule} onChange={(e) => setRules({ ...rules, plant_code_rule: e.target.value })} />
            </Field>
            <Field label="订单编号规则" required hint={`示例预览：${previewRule(rules.order_code_rule)}`}>
              <Input value={rules.order_code_rule} onChange={(e) => setRules({ ...rules, order_code_rule: e.target.value })} />
            </Field>
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">规则说明</p>
              <p className="mt-1.5">{'{yyyyMMdd}'}：替换为当天日期（如 20261210）。</p>
              <p>{'{:05d}'}：流水号从 1 开始自增，不足 5 位补 0（如 00001）；{'{:04d}'} 同理补 0 到 4 位（如 0001）。</p>
              <p>流水号按编号类型持久递增，重启软件不会归零。修改规则只影响之后生成的编号。</p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 5. 数据备份 */}
      {tab === 'backup' && (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="数据备份"
              description="备份包含数据库与图片附件，恢复前会自动备份当前数据"
              actions={
                <>
                  <Button onClick={chooseDir}>
                    <FolderOpen className="h-3.5 w-3.5" /> 选择备份目录
                  </Button>
                  <Button onClick={loadBackups}>
                    <RefreshCw className="h-3.5 w-3.5" /> 刷新
                  </Button>
                  <Button variant="primary" onClick={createBackup}>
                    <Download className="h-3.5 w-3.5" /> 立即备份
                  </Button>
                </>
              }
            />
            <CardBody className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="truncate">当前备份目录：{backupDir || '未设置（使用数据目录下的 backups）'}</span>
              </div>
              {backupLoading ? (
                <Spinner />
              ) : backups.length === 0 ? (
                <EmptyState title="暂无备份" description="点击右上角立即备份创建第一份备份" />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>备份时间</Th>
                      <Th>备份文件</Th>
                      <Th>大小</Th>
                      <Th>类型</Th>
                      <Th className="text-right">操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {backups.map((b) => (
                      <tr key={b.path}>
                        <Td className="text-xs">{b.createdAt || '-'}</Td>
                        <Td className="max-w-[240px] truncate text-xs text-muted-foreground">{b.file}</Td>
                        <Td>{formatBytes(b.size)}</Td>
                        <Td>
                          {b.kind === 'auto' ? <Badge tone="info">自动</Badge> : <Badge tone="primary">手动</Badge>}
                        </Td>
                        <Td className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => askRestore(b)}>
                              <RotateCcw className="h-3.5 w-3.5" /> 恢复
                            </Button>
                            <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => deleteBackup(b)}>
                              <Trash2 className="h-3.5 w-3.5" /> 删除
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="自动备份"
              description="开启后按间隔自动创建备份，并按保留数量自动清理"
              actions={
                <Button variant="primary" loading={saving} onClick={saveAutoBackup}>
                  <Save className="h-3.5 w-3.5" /> 保存
                </Button>
              }
            />
            <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="自动备份">
                <Select
                  value={settings.auto_backup ?? '1'}
                  onChange={(e) => setSettings({ ...settings, auto_backup: e.target.value })}
                >
                  <option value="1">开启</option>
                  <option value="0">关闭</option>
                </Select>
              </Field>
              <Field label="备份间隔（小时）">
                <Input
                  type="number"
                  min={1}
                  value={settings.auto_backup_interval_hours ?? '6'}
                  onChange={(e) => setSettings({ ...settings, auto_backup_interval_hours: e.target.value })}
                />
              </Field>
              <Field label="保留备份数量">
                <Input
                  type="number"
                  min={1}
                  value={settings.keep_backups ?? '20'}
                  onChange={(e) => setSettings({ ...settings, keep_backups: e.target.value })}
                />
              </Field>
            </CardBody>
          </Card>
        </div>
      )}

      {/* 6. 关于与日志 */}
      {tab === 'about' && (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="关于"
              description="软件版本与本地数据目录"
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const ok = await confirm({
                      title: '载入演示数据',
                      message: '将向当前数据库写入一批演示业务数据（仅在无业务数据时可用），用于试用和验收演示。确定继续吗？',
                      confirmText: '载入',
                    });
                    if (!ok) return;
                    try {
                      const msg = await invoke<string>('erp:settings:seedDemo');
                      toast.show(msg, 'success');
                    } catch (err: any) {
                      toast.show(err.message, 'error');
                    }
                  }}
                >
                  载入演示数据
                </Button>
              }
            />
            <CardBody className="space-y-2.5">
              {!appInfo ? (
                <Spinner />
              ) : (
                (
                  [
                    ['软件版本', appInfo.appVersion, ''],
                    ['数据目录', appInfo.dataDir, 'copy'],
                    ['数据库路径', appInfo.dbPath, 'copy'],
                    ['上传目录', appInfo.uploadDir, 'copy'],
                    ['备份目录', appInfo.backupDir, 'copy'],
                  ] as [string, string, string][]
                ).map(([label, value, action]) => (
                  <div key={label} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                    <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
                    <span className="flex-1 truncate font-mono text-xs text-foreground" title={value}>
                      {value || '-'}
                    </span>
                    {action === 'copy' && (
                      <Button size="sm" variant="ghost" onClick={() => copyPath(value)}>
                        <Copy className="h-3.5 w-3.5" /> 复制
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="操作日志" description="记录系统内的关键操作，手机号等敏感信息已脱敏" />
            <CardBody>
              <Toolbar className="mb-3">
                <SearchInput value={logKeyword} onChange={setLogKeyword} onSearch={searchLogs} placeholder="搜索操作人/模块/动作/对象" />
                <Button onClick={searchLogs}>
                  <Search className="h-3.5 w-3.5" /> 查询
                </Button>
              </Toolbar>
              {logLoading ? (
                <Spinner />
              ) : logs.length === 0 ? (
                <EmptyState title="暂无日志" />
              ) : (
                <>
                  <Table>
                    <thead>
                      <tr>
                        <Th>时间</Th>
                        <Th>操作人</Th>
                        <Th>模块</Th>
                        <Th>动作</Th>
                        <Th>对象</Th>
                        <Th>详情</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <Td className="text-xs text-muted-foreground">{log.created_at}</Td>
                          <Td>{maskText(log.username)}</Td>
                          <Td>
                            <Badge tone="info">{log.module || '-'}</Badge>
                          </Td>
                          <Td>{log.action}</Td>
                          <Td className="max-w-[160px] truncate">{maskText(log.target) || '-'}</Td>
                          <Td className="max-w-[240px] truncate text-xs text-muted-foreground" title={maskText(log.detail)}>
                            {maskText(log.detail) || '-'}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <Pagination
                    page={logPage}
                    pageSize={logPageSize}
                    total={logTotal}
                    onChange={(p) => {
                      setLogPage(p);
                      loadLogs(logKeyword, p);
                    }}
                  />
                </>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* 恢复备份：输入确认 */}
      <Dialog
        open={!!restoreTarget}
        title={
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-danger" /> 恢复备份
          </span>
        }
        onClose={() => setRestoreTarget(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setRestoreTarget(null)}>取消</Button>
            <Button variant="danger" disabled={restoreText.trim() !== '确认恢复'} onClick={doRestore}>
              确认恢复
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            即将恢复备份「<span className="font-medium text-foreground">{restoreTarget?.file}</span>」。
            <span className="font-medium text-danger">恢复会覆盖当前数据，恢复前会自动备份当前数据库。</span>
            请在下方输入「确认恢复」以继续。
          </p>
          <Field label="输入确认" required>
            <Input value={restoreText} onChange={(e) => setRestoreText(e.target.value)} placeholder="请输入：确认恢复" />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
