import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, KeyRound, Search, ShieldCheck, Save } from 'lucide-react';
import { invoke } from '@/lib/api';
import {
  Card, CardHeader, CardBody, Toolbar, Button, Field, Input, Select, Badge, Dialog,
  Table, Th, Td, Pagination, Spinner, EmptyState, SearchInput, useToast, useConfirm, cn,
} from '@/components/ui';
import type { LoginUser, Paged, Role, User, UserStatus } from '@shared/types';

interface PermissionItem {
  id: number;
  code: string;
  name: string;
  module: string;
}

interface UserForm {
  id?: number;
  username: string;
  display_name: string;
  role_id: number;
  phone: string;
  status: UserStatus;
  password: string;
}

const emptyForm: UserForm = { username: '', display_name: '', role_id: 0, phone: '', status: 'active', password: '' };

/** 手机号脱敏 138****5678 */
function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 4) return phone;
  if (phone.length <= 7) return `${phone.slice(0, 3)}****`;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

export default function Users({ user }: { user: LoginUser }) {
  const toast = useToast();
  const confirm = useConfirm();

  // 员工列表
  const [list, setList] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const pageSize = 10;

  // 弹窗
  const [form, setForm] = useState<UserForm>(emptyForm);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPwd, setResetPwd] = useState({ password: '', confirm: '' });

  // 角色与权限
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [roleId, setRoleId] = useState<number | null>(null);
  const [permIds, setPermIds] = useState<number[]>([]);
  const [permLoading, setPermLoading] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await invoke<Paged<User>>('erp:users:list', { page, pageSize, keyword });
      setList(res.list);
      setTotal(res.total);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadRolesAndPerms = async () => {
    try {
      const [roleList, permList] = await Promise.all([
        invoke<Role[]>('erp:roles:list'),
        invoke<PermissionItem[]>('erp:permissions:list'),
      ]);
      setRoles(roleList);
      setPermissions(permList);
      if (roleList.length > 0) {
        setRoleId(roleList[0].id);
        loadRolePerms(roleList[0].id);
      }
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const loadRolePerms = async (id: number) => {
    setPermLoading(true);
    try {
      setPermIds(await invoke<number[]>('erp:roles:permissions', { roleId: id }));
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setPermLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, refresh]);

  useEffect(() => {
    loadRolesAndPerms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = () => {
    setPage(1);
    setRefresh((r) => r + 1);
  };

  const openCreate = () => {
    setForm({ ...emptyForm, role_id: roles[0]?.id ?? 0 });
    setEditOpen(true);
  };

  const openEdit = (u: User) => {
    setForm({ id: u.id, username: u.username, display_name: u.display_name, role_id: u.role_id, phone: u.phone, status: u.status, password: '' });
    setEditOpen(true);
  };

  const saveUser = async () => {
    if (!form.username.trim()) return toast.show('请输入用户名', 'error');
    if (!form.role_id) return toast.show('请选择角色', 'error');
    if (!form.id && form.password.length < 6) return toast.show('初始密码长度不能少于 6 位', 'error');
    if (form.id && form.password && form.password.length < 6) return toast.show('密码长度不能少于 6 位', 'error');
    setSaving(true);
    try {
      const payload: Partial<User> & { password?: string } = {
        id: form.id,
        username: form.username.trim(),
        display_name: form.display_name.trim(),
        role_id: form.role_id,
        phone: form.phone.trim(),
        status: form.status,
      };
      if (!form.id || form.password) payload.password = form.password;
      await invoke('erp:users:save', payload);
      toast.show(form.id ? '员工信息已更新' : '员工已创建', 'success');
      setEditOpen(false);
      setRefresh((r) => r + 1);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteUser = async (u: User) => {
    if (u.id === user.id) return toast.show('不能删除当前登录账号', 'error');
    const ok = await confirm({
      title: '删除员工',
      message: `确定删除员工「${u.display_name || u.username}」吗？删除后不可恢复。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await invoke('erp:users:delete', { id: u.id });
      toast.show('员工已删除', 'success');
      setRefresh((r) => r + 1);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const resetPassword = async () => {
    if (!resetTarget) return;
    if (resetPwd.password.length < 6) return toast.show('新密码长度不能少于 6 位', 'error');
    if (resetPwd.password !== resetPwd.confirm) return toast.show('两次输入的新密码不一致', 'error');
    try {
      await invoke('erp:users:resetPassword', { id: resetTarget.id, newPassword: resetPwd.password });
      toast.show('密码已重置', 'success');
      setResetTarget(null);
      setResetPwd({ password: '', confirm: '' });
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // 权限矩阵
  const groups = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const p of permissions) {
      const arr = map.get(p.module) ?? [];
      arr.push(p);
      map.set(p.module, arr);
    }
    return Array.from(map.entries());
  }, [permissions]);

  const togglePerm = (id: number) =>
    setPermIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleModule = (items: PermissionItem[], checked: boolean) => {
    const ids = items.map((p) => p.id);
    setPermIds((prev) => {
      const rest = prev.filter((x) => !ids.includes(x));
      return checked ? [...rest, ...ids] : rest;
    });
  };

  const savePerms = async () => {
    if (roleId == null) return;
    setSavingPerms(true);
    try {
      await invoke('erp:roles:savePermissions', { roleId, permissionIds: permIds });
      toast.show('角色权限已保存', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setSavingPerms(false);
    }
  };

  const selectedRole = roles.find((r) => r.id === roleId);

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">员工与权限</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">管理员工账号，并按角色配置功能权限</p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* 员工列表 */}
        <Card className="xl:col-span-3">
          <CardHeader
            title="员工列表"
            description={`共 ${total} 名员工`}
            actions={
              <Button variant="primary" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> 新增员工
              </Button>
            }
          />
          <CardBody>
            <Toolbar className="mb-3">
              <SearchInput value={keyword} onChange={setKeyword} onSearch={search} placeholder="搜索用户名/姓名" />
              <Button onClick={search}>
                <Search className="h-3.5 w-3.5" /> 查询
              </Button>
            </Toolbar>
            {loading ? (
              <Spinner />
            ) : list.length === 0 ? (
              <EmptyState title="暂无员工" description="点击右上角新增员工" />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>用户名</Th>
                      <Th>姓名</Th>
                      <Th>角色</Th>
                      <Th>手机号</Th>
                      <Th>状态</Th>
                      <Th>创建时间</Th>
                      <Th className="text-right">操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id}>
                        <Td>
                          <span className="font-medium">{u.username}</span>
                          {u.id === user.id && <Badge tone="primary" className="ml-1.5">当前账号</Badge>}
                        </Td>
                        <Td>{u.display_name || '-'}</Td>
                        <Td>
                          <Badge tone="info">{u.role_name ?? '-'}</Badge>
                        </Td>
                        <Td>{u.phone ? maskPhone(u.phone) : '-'}</Td>
                        <Td>
                          {u.status === 'active' ? <Badge tone="success">启用</Badge> : <Badge tone="danger">停用</Badge>}
                        </Td>
                        <Td className="text-xs text-muted-foreground">{u.created_at}</Td>
                        <Td className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>
                              <Pencil className="h-3.5 w-3.5" /> 编辑
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => { setResetTarget(u); setResetPwd({ password: '', confirm: '' }); }}>
                              <KeyRound className="h-3.5 w-3.5" /> 重置密码
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-danger hover:text-danger"
                              disabled={u.id === user.id}
                              onClick={() => deleteUser(u)}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> 删除
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <Pagination page={page} pageSize={pageSize} total={total} onChange={setPage} />
              </>
            )}
          </CardBody>
        </Card>

        {/* 角色权限矩阵 */}
        <Card className="xl:col-span-2">
          <CardHeader
            title="角色权限"
            description={selectedRole ? `正在配置：${selectedRole.name}` : '选择角色后配置权限'}
            actions={
              <Button variant="primary" loading={savingPerms} disabled={roleId == null || permLoading} onClick={savePerms}>
                <Save className="h-3.5 w-3.5" /> 保存权限
              </Button>
            }
          />
          <CardBody className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    setRoleId(r.id);
                    loadRolePerms(r.id);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    roleId === r.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {r.name}
                </button>
              ))}
            </div>

            {permLoading ? (
              <Spinner />
            ) : roleId == null ? (
              <EmptyState title="暂无角色" />
            ) : (
              <div className="max-h-[520px] space-y-4 overflow-y-auto pr-1">
                {groups.map(([module, items]) => {
                  const allChecked = items.every((p) => permIds.includes(p.id));
                  return (
                    <div key={module} className="rounded-lg border border-border">
                      <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
                        <p className="text-xs font-semibold text-foreground">{module}</p>
                        <label className="flex cursor-pointer items-center gap-1.5 text-2xs text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={(e) => toggleModule(items, e.target.checked)}
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          全选
                        </label>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 p-3 sm:grid-cols-2">
                        {items.map((p) => (
                          <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs text-foreground hover:bg-muted/60">
                            <input
                              type="checkbox"
                              checked={permIds.includes(p.id)}
                              onChange={() => togglePerm(p.id)}
                              className="h-3.5 w-3.5 accent-primary"
                            />
                            <span className="truncate" title={p.code}>
                              {p.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* 新增/编辑员工 */}
      <Dialog
        open={editOpen}
        title={form.id ? '编辑员工' : '新增员工'}
        onClose={() => setEditOpen(false)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setEditOpen(false)}>取消</Button>
            <Button variant="primary" loading={saving} onClick={saveUser}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="用户名" required>
            <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="登录账号" />
          </Field>
          <Field label="姓名">
            <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="真实姓名/昵称" />
          </Field>
          <Field label="角色" required>
            <Select value={form.role_id || ''} onChange={(e) => setForm({ ...form, role_id: Number(e.target.value) })}>
              <option value="">请选择角色</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="手机号">
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="选填" />
          </Field>
          <Field label="状态">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as UserStatus })}>
              <option value="active">启用</option>
              <option value="disabled">停用</option>
            </Select>
          </Field>
          <Field
            label={form.id ? '重设密码' : '初始密码'}
            required={!form.id}
            hint={form.id ? '留空则不修改密码' : '至少 6 位'}
          >
            <Input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={form.id ? '留空不修改' : '至少 6 位'}
            />
          </Field>
        </div>
      </Dialog>

      {/* 重置密码 */}
      <Dialog
        open={!!resetTarget}
        title={`重置密码 - ${resetTarget?.display_name || resetTarget?.username || ''}`}
        onClose={() => setResetTarget(null)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setResetTarget(null)}>取消</Button>
            <Button variant="primary" onClick={resetPassword}>
              确认重置
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="新密码" required hint="至少 6 位">
            <Input type="password" value={resetPwd.password} onChange={(e) => setResetPwd({ ...resetPwd, password: e.target.value })} />
          </Field>
          <Field label="确认新密码" required>
            <Input type="password" value={resetPwd.confirm} onChange={(e) => setResetPwd({ ...resetPwd, confirm: e.target.value })} />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
