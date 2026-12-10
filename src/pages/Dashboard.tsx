import { useEffect, useState } from 'react';
import {
  ShoppingCart, Radio, Store, ClipboardCheck, PackageCheck, Truck, AlertTriangle,
  LifeBuoy, Boxes, TrendingUp,
} from 'lucide-react';
import { invoke } from '@/lib/api';
import { Card, CardHeader, CardBody, StatCard, Chart, Spinner, Button, useToast } from '@/components/ui';
import type { DashboardData, LoginUser } from '@shared/types';

const PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316', '#84cc16'];

export default function Dashboard({ user }: { user: LoginUser }) {
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);

  const load = async () => {
    try {
      setData(await invoke<DashboardData>('erp:stats:dashboard'));
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) return <Spinner />;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">工作台</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            欢迎，{user.display_name || user.username} · 数据实时来源于本地数据库
          </p>
        </div>
        <Button onClick={load}>刷新数据</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="今日订单" value={data.todayOrders} icon={<ShoppingCart className="h-4 w-4" />} tone="primary" />
        <StatCard label="直播订单" value={data.liveOrders} icon={<Radio className="h-4 w-4" />} tone="primary" />
        <StatCard label="橱窗订单" value={data.windowOrders} icon={<Store className="h-4 w-4" />} />
        <StatCard label="待核对订单" value={data.pendingCheck} icon={<ClipboardCheck className="h-4 w-4" />} tone="warning" />
        <StatCard label="待发货订单" value={data.pendingShip} icon={<PackageCheck className="h-4 w-4" />} tone="warning" />
        <StatCard label="已发货订单" value={data.shipped} icon={<Truck className="h-4 w-4" />} tone="success" />
        <StatCard label="物流异常件" value={data.logisticsExceptions} icon={<AlertTriangle className="h-4 w-4" />} tone="danger" />
        <StatCard label="售后订单" value={data.afterSales} icon={<LifeBuoy className="h-4 w-4" />} tone="danger" />
        <StatCard label="商品库存总量" value={data.stockTotal} icon={<Boxes className="h-4 w-4" />} />
        <StatCard label="近7日订单" value={data.trend7d.reduce((s, d) => s + d.total, 0)} icon={<TrendingUp className="h-4 w-4" />} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="最近 7 天订单趋势" description="按订单来源统计每日新增订单" />
          <CardBody>
            <Chart
              height={300}
              option={{
                color: PALETTE,
                tooltip: { trigger: 'axis' },
                legend: { data: ['订单总量', '直播一物一拍', '店铺橱窗'], bottom: 0, textStyle: { color: '#64748b', fontSize: 11 } },
                grid: { left: 40, right: 16, top: 20, bottom: 44 },
                xAxis: {
                  type: 'category',
                  data: data.trend7d.map((d) => d.date.slice(5)),
                  axisLine: { lineStyle: { color: '#e2e8f0' } },
                  axisLabel: { color: '#64748b', fontSize: 11 },
                },
                yAxis: {
                  type: 'value',
                  splitLine: { lineStyle: { color: '#f1f5f9' } },
                  axisLabel: { color: '#64748b', fontSize: 11 },
                },
                series: [
                  { name: '订单总量', type: 'line', smooth: true, symbolSize: 6, areaStyle: { opacity: 0.08 }, data: data.trend7d.map((d) => d.total) },
                  { name: '直播一物一拍', type: 'line', smooth: true, symbolSize: 5, data: data.trend7d.map((d) => d.live) },
                  { name: '店铺橱窗', type: 'line', smooth: true, symbolSize: 5, data: data.trend7d.map((d) => d.window) },
                ],
              }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="订单来源占比" />
          <CardBody>
            <Chart
              height={300}
              option={{
                color: PALETTE,
                tooltip: { trigger: 'item' },
                legend: { bottom: 0, textStyle: { color: '#64748b', fontSize: 11 } },
                series: [
                  {
                    type: 'pie',
                    radius: ['42%', '66%'],
                    center: ['50%', '44%'],
                    label: { show: false },
                    data: data.sourcePie,
                  },
                ],
              }}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader title="订单状态统计" />
          <CardBody>
            <Chart
              height={280}
              option={{
                color: PALETTE,
                tooltip: { trigger: 'item' },
                legend: { bottom: 0, textStyle: { color: '#64748b', fontSize: 11 } },
                series: [{ type: 'pie', radius: ['38%', '62%'], center: ['50%', '42%'], label: { show: false }, data: data.statusPie }],
              }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="物流异常统计" />
          <CardBody>
            <Chart
              height={280}
              option={{
                color: PALETTE,
                tooltip: { trigger: 'item' },
                grid: { left: 90, right: 24, top: 12, bottom: 24 },
                xAxis: {
                  type: 'value',
                  splitLine: { lineStyle: { color: '#f1f5f9' } },
                  axisLabel: { color: '#64748b', fontSize: 11 },
                },
                yAxis: {
                  type: 'category',
                  data: data.exceptionPie.map((e) => e.name),
                  axisLine: { lineStyle: { color: '#e2e8f0' } },
                  axisLabel: { color: '#64748b', fontSize: 11 },
                },
                series: [{ type: 'bar', barWidth: 14, data: data.exceptionPie.map((e) => e.value), itemStyle: { borderRadius: [0, 4, 4, 0] } }],
              }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="商品销售排行" description="按成交数量排序" />
          <CardBody className="space-y-2.5">
            {data.topProducts.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">暂无销售数据</p>}
            {data.topProducts.slice(0, 8).map((p, i) => (
              <div key={p.name + i} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-2xs font-medium text-muted-foreground">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">{p.name}</p>
                  <div className="mt-1 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${Math.min(100, (p.count / Math.max(1, data.topProducts[0].count)) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-foreground">{p.count} 件</p>
                  <p className="text-2xs text-muted-foreground">¥{p.amount.toFixed(2)}</p>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
