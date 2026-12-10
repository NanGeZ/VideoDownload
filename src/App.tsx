import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, ShoppingCart, Radio, Link2, Package, Boxes, Warehouse, Truck,
  LifeBuoy, BarChart3, Users as UsersIcon, Settings as SettingsIcon, LogOut, KeyRound, Sprout, ShieldCheck,
} from 'lucide-react';
import { invoke } from './lib/api';
import { ToastProvider, ConfirmProvider, Button, Dialog, Field, Input, useToast, cn } from './components/ui';
import type { LoginUser } from '@shared/types';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import LiveSessions from './pages/LiveSessions';
import Matching from './pages/Matching';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import WarehousePage from './pages/Warehouse';
import Logistics from './pages/Logistics';
import AfterSales from './pages/AfterSales';
import Stats from './pages/Stats';
import Users from './pages/Users';
import SettingsPage from './pages/Settings';

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  perm: string;
  group: string;
}

const NAV: NavItem[] = [
  { key: 'dashboard', label: '工作台', icon: <LayoutDashboard className="h-4 w-4" />, perm: 'dashboard.view', group: '业务' },
  { key: 'orders', label: '订单管理', icon: <ShoppingCart className="h-4 w-4" />, perm: 'orders.view', group: '业务' },
  { key: 'live', label: '直播一物一拍', icon: <Radio className="h-4 w-4" />, perm: 'live.view', group: '业务' },
  { key: 'matching', label: '订单匹配', icon: <Link2 className="h-4 w-4" />, perm: 'match.confirm', group: '业务' },
  { key: 'products', label: '商品与苗木', icon: <Sprout className="h-4 w-4" />, perm: 'products.view', group: '库存' },
  { key: 'inventory', label: '库存管理', icon: <Boxes className="h-4 w-4" />, perm: 'inventory.view', group: '库存' },
  { key: 'warehouse', label: '仓库拣货', icon: <Warehouse className="h-4 w-4" />, perm: 'warehouse.view', group: '库存' },
  { key: 'logistics', label: '物流管理', icon: <Truck className="h-4 w-4" />, perm: 'logistics.view', group: '履约' },
  { key: 'aftersales', label: '售后管理', icon: <LifeBuoy className="h-4 w-4" />, perm: 'aftersales.view', group: '履约' },
  { key: 'stats', label: '数据统计', icon: <BarChart3 className="h-4 w-4" />, perm: 'stats.view', group: '分析' },
  { key: 'users', label: '员工与权限', icon: <UsersIcon className="h-4 w-4" />, perm: 'users.manage', group: '系统' },
  { key: 'settings', label: '系统设置', icon: <SettingsIcon className="h-4 w-4" />, perm: 'settings.manage', group: '系统' },
];

const PAGES: Record<string, (props: { user: LoginUser }) => JSX.Element> = {
  dashboard: Dashboard,
  orders: Orders,
  live: LiveSessions,
  matching: Matching,
  products: Products,
  inventory: Inventory,
  warehouse: WarehousePage,
  logistics: Logistics,
  aftersales: AfterSales,
  stats: Stats,
  users: Users,
  settings: SettingsPage,
};

function Shell({ user, onLogout }: { user: LoginUser; onLogout: () => void }) {
  const toast = useToast();
  const [active, setActive] = useState('dashboard');
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwd, setPwd] = useState({ oldPassword: '', newPassword: '', confirm: '' });

  const groups = useMemo(() => {
    const items = NAV.filter((n) => user.permissions.includes(n.perm) || user.role_code === 'admin' || user.role_code === 'boss');
    const map: Record<string, NavItem[]> = {};
    for (const item of items) (map[item.group] ??= []).push(item);
    return map;
  }, [user]);

  const Page = PAGES[active] ?? Dashboard;

  const changePassword = async () => {
    if (pwd.newPassword !== pwd.confirm) return toast.show('两次输入的新密码不一致', 'error');
    try {
      await invoke('erp:auth:changePassword', { oldPassword: pwd.oldPassword, newPassword: pwd.newPassword });
      toast.show('密码修改成功', 'success');
      setPwdOpen(false);
      setPwd({ oldPassword: '', newPassword: '', confirm: '' });
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* 侧边导航 */}
      <aside className="flex w-56 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/90 text-white">
            <Sprout className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">苗木云 ERP</p>
            <p className="text-2xs text-sidebar-foreground/60">本地版 v1.0.0</p>
          </div>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {Object.entries(groups).map(([group, items]) => (
            <div key={group}>
              <p className="px-2.5 pb-1.5 text-2xs font-medium uppercase tracking-wider text-sidebar-foreground/40">{group}</p>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setActive(item.key)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                      active === item.key
                        ? 'bg-sidebar-active text-white shadow-soft'
                        : 'text-sidebar-foreground/80 hover:bg-sidebar-hover hover:text-white'
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white">
                {(user.display_name || user.username).slice(0, 1)}
              </div>
              <div className="overflow-hidden">
                <p className="truncate text-xs font-medium text-white">{user.display_name || user.username}</p>
                <p className="flex items-center gap-1 text-2xs text-sidebar-foreground/60">
                  <ShieldCheck className="h-3 w-3" /> {user.role_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-0.5">
              <button onClick={() => setPwdOpen(true)} title="修改密码" className="rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-hover hover:text-white">
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button onClick={onLogout} title="退出登录" className="rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-hover hover:text-white">
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 主内容 */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto bg-[hsl(210_40%_97%)]">
          <Page user={user} />
        </div>
      </main>

      <Dialog
        open={pwdOpen}
        title="修改登录密码"
        onClose={() => setPwdOpen(false)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => setPwdOpen(false)}>取消</Button>
            <Button variant="primary" onClick={changePassword}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="原密码" required>
            <Input type="password" value={pwd.oldPassword} onChange={(e) => setPwd({ ...pwd, oldPassword: e.target.value })} />
          </Field>
          <Field label="新密码" required hint="至少 6 位">
            <Input type="password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} />
          </Field>
          <Field label="确认新密码" required>
            <Input type="password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}

function Gate() {
  const [user, setUser] = useState<LoginUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    invoke<LoginUser>('erp:auth:me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    try {
      await invoke('erp:auth:logout');
    } catch {
      /* ignore */
    }
    setUser(null);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">正在加载…</div>
    );
  }
  return (
    <ToastProvider>
      <ConfirmProvider>
        {user ? <Shell user={user} onLogout={logout} /> : <Login onLogin={setUser} />}
      </ConfirmProvider>
    </ToastProvider>
  );
}

export default function App() {
  return <Gate />;
}
