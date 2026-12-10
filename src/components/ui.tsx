import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import * as echarts from 'echarts';
import { X, ChevronLeft, ChevronRight, Upload, Trash2, AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export function cn(...args: any[]) {
  return twMerge(clsx(args));
}

// ---------------- Button ----------------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  loading,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 whitespace-nowrap';
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-soft',
    secondary: 'bg-muted text-foreground hover:bg-muted/70 border border-border',
    outline: 'bg-background text-foreground border border-border hover:bg-muted',
    ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
    danger: 'bg-danger text-danger-foreground hover:bg-danger/90 shadow-soft',
  };
  const sizes = { sm: 'h-8 px-2.5 text-xs', md: 'h-9 px-3.5 text-sm', lg: 'h-10 px-5 text-sm' };
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

// ---------------- Card ----------------
export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-lg border border-border bg-background shadow-soft', className)} {...props}>
      {children}
    </div>
  );
}
export function CardHeader({ title, description, actions, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-border px-5 py-4', className)}>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
export function CardBody({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('px-5 py-4', className)} {...props}>
      {children}
    </div>
  );
}

// ---------------- Form ----------------
export function Field({ label, required, hint, children, className }: { label: string; required?: boolean; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-xs font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-2xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

const inputCls =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring/50 transition-colors disabled:bg-muted/50';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(inputCls, className)} {...props} />
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(inputCls, 'h-auto min-h-[72px] py-2 leading-relaxed', className)} {...props} />
  )
);
Textarea.displayName = 'Textarea';

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputCls, 'appearance-none bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2364748b\' stroke-width=\'2\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E")] bg-[right_0.6rem_center] bg-no-repeat pr-8', className)} {...props}>
      {children}
    </select>
  );
}

// ---------------- Badge ----------------
export function Badge({ tone = 'default', children, className }: { tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'muted'; children: React.ReactNode; className?: string }) {
  const tones: Record<string, string> = {
    default: 'bg-muted text-muted-foreground',
    muted: 'bg-muted text-muted-foreground',
    primary: 'bg-primary/10 text-primary',
    info: 'bg-sky-100 text-sky-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    danger: 'bg-red-100 text-red-700',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-medium', tones[tone], className)}>
      {children}
    </span>
  );
}

// ---------------- Table ----------------
export function Table({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)}>{children}</table>
    </div>
  );
}
export function Th({ className, children, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn('border-b border-border bg-muted/40 px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap', className)}
      {...props}
    >
      {children}
    </th>
  );
}
export function Td({ className, children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn('border-b border-border px-3 py-2.5 text-foreground align-middle', className)} {...props}>
      {children}
    </td>
  );
}

// ---------------- Dialog ----------------
export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-6 animate-fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cn('relative w-full rounded-lg bg-background shadow-modal animate-scale-in my-8', width)}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

// ---------------- Toast ----------------
type ToastItem = { id: number; message: string; type: 'success' | 'error' | 'info' };
const ToastCtx = createContext<{ show: (message: string, type?: ToastItem['type']) => void }>({ show: () => {} });
export function useToast() {
  return useContext(ToastCtx);
}
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const show = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = ++idRef.current;
    setItems((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed right-6 top-6 z-[100] flex flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto min-w-[220px] rounded-lg border px-4 py-2.5 text-sm shadow-modal animate-fade-in',
              t.type === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
              t.type === 'error' && 'border-red-200 bg-red-50 text-red-800',
              t.type === 'info' && 'border-border bg-background text-foreground'
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------- Confirm ----------------
type ConfirmOpts = { title: string; message: string; danger?: boolean; confirmText?: string };
const ConfirmCtx = createContext<(opts: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false));
export function useConfirm() {
  return useContext(ConfirmCtx);
}
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const confirm = useCallback((o: ConfirmOpts) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);
  const done = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setOpts(null);
  };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Dialog
        open={!!opts}
        title={
          <span className="inline-flex items-center gap-2">
            {opts?.danger && <AlertTriangle className="h-4 w-4 text-danger" />}
            {opts?.title}
          </span>
        }
        onClose={() => done(false)}
        width="max-w-md"
        footer={
          <>
            <Button onClick={() => done(false)}>取消</Button>
            <Button variant={opts?.danger ? 'danger' : 'primary'} onClick={() => done(true)}>
              {opts?.confirmText ?? '确认'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground leading-relaxed">{opts?.message}</p>
      </Dialog>
    </ConfirmCtx.Provider>
  );
}

// ---------------- Pagination ----------------
export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between px-1 py-3 text-xs text-muted-foreground">
      <span>
        共 {total} 条 · 第 {page}/{pages} 页
      </span>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="h-3.5 w-3.5" /> 上一页
        </Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          下一页 <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ---------------- Tabs ----------------
export function Tabs({ tabs, value, onChange }: { tabs: { value: string; label: string; count?: number }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            value === t.value ? 'bg-background text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1 text-2xs opacity-70">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------- States ----------------
export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center justify-center py-12 text-muted-foreground', className)}>
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  );
}
export function EmptyState({ title = '暂无数据', description, action }: { title?: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      <div className="rounded-full bg-muted p-3">
        <Inbox className="h-5 w-5 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}

// ---------------- StatCard ----------------
export function StatCard({ label, value, sub, icon, tone = 'default' }: { label: string; value: React.ReactNode; sub?: string; icon?: React.ReactNode; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' }) {
  const tones: Record<string, string> = {
    default: 'bg-muted text-muted-foreground',
    primary: 'bg-primary/10 text-primary',
    success: 'bg-emerald-100 text-emerald-600',
    warning: 'bg-amber-100 text-amber-600',
    danger: 'bg-red-100 text-red-600',
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          {sub && <p className="mt-1 text-2xs text-muted-foreground">{sub}</p>}
        </div>
        {icon && <div className={cn('rounded-lg p-2', tones[tone])}>{icon}</div>}
      </div>
    </Card>
  );
}

// ---------------- Chart ----------------
export function Chart({ option, height = 280 }: { option: echarts.EChartsOption; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: 'canvas' });
    chart.setOption(option);
    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [option]);
  return <div ref={ref} style={{ width: '100%', height }} />;
}

// ---------------- ImageUpload ----------------
export function ImageUpload({ value, onChange, max = 6, label = '上传图片' }: { value: string[]; onChange: (v: string[]) => void; max?: number; label?: string }) {
  const [images, setImages] = useState<{ key: string; url: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const loadedRef = useRef('');

  useEffect(() => {
    const token = value.join('|');
    if (token === loadedRef.current) return;
    loadedRef.current = token;
    let cancelled = false;
    (async () => {
      const result: { key: string; url: string }[] = [];
      for (const key of value) {
        if (!key) continue;
        try {
          const url = (await window.erp.invoke('erp:file:readImage', { key })) as string;
          result.push({ key, url });
        } catch {
          /* ignore */
        }
      }
      if (!cancelled) setImages(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [value]);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setLoading(true);
    try {
      const keys = [...value];
      for (const file of files) {
        if (keys.length >= max) break;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('读取图片失败'));
          reader.readAsDataURL(file);
        });
        const key = (await window.erp.invoke('erp:file:saveImage', { dataUrl, name: file.name })) as string;
        keys.push(key);
      }
      onChange(keys);
    } catch (err: any) {
      alert(err?.message ?? '上传失败');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const remove = (key: string) => {
    onChange(value.filter((k) => k !== key));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {images.map((img) => (
          <div key={img.key} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border">
            {img.url ? <img src={img.url} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-muted" />}
            <button
              type="button"
              onClick={() => remove(img.key)}
              className="absolute right-1 top-1 hidden rounded-md bg-black/60 p-1 text-white group-hover:block"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-2xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {label}
            <input type="file" accept="image/*" multiple className="hidden" onChange={pick} />
          </label>
        )}
      </div>
      <p className="mt-1 text-2xs text-muted-foreground">图片保存在本地数据目录，随备份一并备份</p>
    </div>
  );
}

// ---------------- Toolbar / Search ----------------
export function SearchInput({ value, onChange, onSearch, placeholder = '搜索…', className }: { value: string; onChange: (v: string) => void; onSearch?: () => void; placeholder?: string; className?: string }) {
  return (
    <Input
      value={value}
      placeholder={placeholder}
      className={cn('w-56', className)}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSearch?.();
      }}
    />
  );
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-2', className)}>{children}</div>;
}
