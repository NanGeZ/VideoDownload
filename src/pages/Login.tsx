import { useState } from 'react';
import { Sprout, Lock, User as UserIcon } from 'lucide-react';
import { invoke } from '@/lib/api';
import { Button, Input, Field, useToast } from '@/components/ui';
import type { LoginUser } from '@shared/types';

export default function Login({ onLogin }: { onLogin: (user: LoginUser) => void }) {
  const toast = useToast();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return toast.show('请输入账号和密码', 'error');
    setLoading(true);
    try {
      const user = await invoke<LoginUser>('erp:auth:login', { username, password });
      toast.show(`欢迎回来，${user.display_name || user.username}`, 'success');
      onLogin(user);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-[hsl(210_40%_97%)]">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-panel">
            <Sprout className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">苗木云 ERP</h1>
          <p className="mt-1 text-sm text-muted-foreground">苗木电商本地业务管理系统</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-background p-6 shadow-panel">
          <Field label="账号" required>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="请输入账号" className="pl-9" autoFocus />
            </div>
          </Field>
          <Field label="密码" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="pl-9"
              />
            </div>
          </Field>
          <Button type="submit" variant="primary" className="w-full" size="lg" loading={loading}>
            登录系统
          </Button>
          <p className="text-center text-2xs text-muted-foreground">
            初始账号 admin / admin123，登录后请在系统中修改密码
          </p>
        </form>

        <p className="mt-6 text-center text-2xs text-muted-foreground">
          数据保存在本机用户数据目录 · 不依赖网络与服务器
        </p>
      </div>
    </div>
  );
}
