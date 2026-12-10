import { useEffect, useState } from 'react';
import { Search, Download, TrendingUp, Radio, Store, Truck, AlertTriangle, LifeBuoy, Boxes, PackageX, AlertCircle } from 'lucide-react';
import { invoke } from '@/lib/api';
import {
  Card, CardHeader, CardBody, Toolbar, Button, Input, StatCard, Chart, Spinner, EmptyState,
  Table, Th, Td, Pagination, useToast,
} from '@/components/ui';
import type { StatsResult, LoginUser } from '@shared/types';

const PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316', '#84cc16'];

function fmtDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

export default function Stats({ user }: { user: LoginUser }) {
  const toast = useToast();
  const today = new Date();
  const [dateFrom, setDateFrom] = useState(() => fmtDate(new Date(today.getTime() - 29 * 86400000)));
  const [dateTo, setDateTo] = useState(() => fmtDate(today));
  const [data, setData] = useState<StatsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const load = async (from = dateFrom, to = dateTo) => {
    if (!from || !to) return toast.show('请选择日期范围', 'error');
    if (from > to) return toast.show('开始日期不能晚于结束日期', 'error');
    setLoading(true);
    try {
      setData(await invoke<StatsResult>('erp:stats:report', { date_from: from, date_to: to }));
      setPage(1);
    } catch (err: any) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportExcel = async () => {
    if (!data) return;
    try {
      const rows = data.daily.map((d) => ({
        日期: d.date,
        订单量: d.orders,
        直播订单: d.liveOrders,
        橱窗订单: d.windowOrders,
        发货量: d.shipped,
        销售额: Number(d.amount.toFixed(2)),
      }));
      const res = await invoke<{ canceled: boolean; path: string }>('erp:file:exportExcel', {
        fileName: `数据统计_${dateFrom}_${dateTo}.xlsx`,
        rows,
        sheetName: '每日数据',
      });
      if (!res.canceled) toast.show('导出成功', 'success');
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  const summary = data?.summary;
  const daily = data?.daily ?? [];
  const pageRows = daily.slice((page - 1) * pageSize, page * pageSize);
  // 售后与异常对比（异常/丢件/破损数量由比率 × 发货量还原）
  const compareBars = summary
    ? [
        { name: '售后数量', value: summary.afterSales },
        { name: '物流异常', value: Math.round(summary.exceptionRate * summary.shipped) },
        { name: '丢件', value: Math.round(summary.lostRate * summary.shipped) },
        { name: '破损', value: Math.round(summary.damagedRate * summary.shipped) },
      ]
    : [];

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">数据统计</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {user.display_name || user.username} · 统计数据实时来源于本地数据库
          </p>
        </div>
        <Toolbar>
          <Input type="date" className="w-40" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <span className="text-xs text-muted-foreground">至</span>
          <Input type="date" className="w-40" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Button variant="primary" onClick={() => load()} disabled={loading}>
            <Search className="h-3.5 w-3.5" /> 查询
          </Button>
          <Button onClick={exportExcel} disabled={!data}>
            <Download className="h-3.5 w-3.5" /> 导出 Excel
          </Button>
        </Toolbar>
      </div>

      {!data && loading && <Spinner />}
      {!data && !loading && <EmptyState title="暂无统计数据" description="选择日期范围后点击查询" />}

      {data && summary && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <StatCard label="每日订单量" value={summary.totalOrders} sub={`${dateFrom} ~ ${dateTo}`} icon={<TrendingUp className="h-4 w-4" />} tone="primary" />
            <StatCard label="直播订单量" value={summary.liveOrders} icon={<Radio className="h-4 w-4" />} tone="primary" />
            <StatCard label="橱窗订单量" value={summary.windowOrders} icon={<Store className="h-4 w-4" />} />
            <StatCard label="发货量" value={summary.shipped} icon={<Truck className="h-4 w-4" />} tone="success" />
            <StatCard label="物流异常率" value={pct(summary.exceptionRate)} icon={<AlertTriangle className="h-4 w-4" />} tone="danger" />
            <StatCard label="丢件率" value={pct(summary.lostRate)} icon={<PackageX className="h-4 w-4" />} tone="danger" />
            <StatCard label="破损率" value={pct(summary.damagedRate)} icon={<AlertCircle className="h-4 w-4" />} tone="warning" />
            <StatCard label="售后数量" value={summary.afterSales} icon={<LifeBuoy className="h-4 w-4" />} tone="warning" />
            <StatCard label="库存数量" value={summary.stockTotal} icon={<Boxes className="h-4 w-4" />} />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title="每日订单/发货趋势" description="按订单创建日期统计" />
              <CardBody>
                <Chart
                  height={300}
                  option={{
                    color: PALETTE,
                    tooltip: { trigger: 'axis' },
                    legend: { data: ['订单量', '发货量'], bottom: 0, textStyle: { color: '#64748b', fontSize: 11 } },
                    grid: { left: 40, right: 16, top: 20, bottom: 44 },
                    xAxis: {
                      type: 'category',
                      data: daily.map((d) => d.date.slice(5)),
                      axisLine: { lineStyle: { color: '#e2e8f0' } },
                      axisLabel: { color: '#64748b', fontSize: 11 },
                    },
                    yAxis: {
                      type: 'value',
                      splitLine: { lineStyle: { color: '#f1f5f9' } },
                      axisLabel: { color: '#64748b', fontSize: 11 },
                    },
                    series: [
                      { name: '订单量', type: 'line', smooth: true, symbolSize: 6, areaStyle: { opacity: 0.08 }, data: daily.map((d) => d.orders) },
                      { name: '发货量', type: 'line', smooth: true, symbolSize: 5, data: daily.map((d) => d.shipped) },
                    ],
                  }}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="订单来源占比" description="所选区间内订单来源分布" />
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
                        label: { show: true, fontSize: 11 },
                        data: [
                          { name: '直播一物一拍', value: summary.liveOrders },
                          { name: '店铺橱窗', value: summary.windowOrders },
                        ],
                      },
                    ],
                  }}
                />
              </CardBody>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="售后与异常对比" description="售后数量与物流异常/丢件/破损数量对比" />
              <CardBody>
                <Chart
                  height={280}
                  option={{
                    color: PALETTE,
                    tooltip: { trigger: 'axis' },
                    grid: { left: 44, right: 16, top: 20, bottom: 30 },
                    xAxis: {
                      type: 'category',
                      data: compareBars.map((b) => b.name),
                      axisLine: { lineStyle: { color: '#e2e8f0' } },
                      axisLabel: { color: '#64748b', fontSize: 11 },
                    },
                    yAxis: {
                      type: 'value',
                      splitLine: { lineStyle: { color: '#f1f5f9' } },
                      axisLabel: { color: '#64748b', fontSize: 11 },
                    },
                    series: [
                      {
                        name: '数量',
                        type: 'bar',
                        barWidth: 36,
                        data: compareBars.map((b) => b.value),
                        itemStyle: { borderRadius: [4, 4, 0, 0] },
                      },
                    ],
                  }}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="商品销售排行" description="按成交数量降序（前 10）" />
              <CardBody className="max-h-[300px] overflow-y-auto">
                {data.topProducts.length === 0 ? (
                  <EmptyState title="暂无销售数据" />
                ) : (
                  <Table>
                    <thead>
                      <tr>
                        <Th className="w-12">排名</Th>
                        <Th>商品名称</Th>
                        <Th className="text-right">数量</Th>
                        <Th className="text-right">金额</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topProducts.map((p, i) => (
                        <tr key={p.name + i}>
                          <Td>
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-muted text-2xs font-medium text-muted-foreground">
                              {i + 1}
                            </span>
                          </Td>
                          <Td className="max-w-[220px] truncate">{p.name}</Td>
                          <Td className="text-right">{p.count}</Td>
                          <Td className="text-right">¥{p.amount.toFixed(2)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="每日数据明细" description="按天统计订单、发货与销售额" />
            <CardBody>
              {daily.length === 0 ? (
                <EmptyState title="所选区间暂无数据" />
              ) : (
                <>
                  <Table>
                    <thead>
                      <tr>
                        <Th>日期</Th>
                        <Th className="text-right">订单量</Th>
                        <Th className="text-right">直播订单</Th>
                        <Th className="text-right">橱窗订单</Th>
                        <Th className="text-right">发货量</Th>
                        <Th className="text-right">销售额</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((d) => (
                        <tr key={d.date}>
                          <Td>{d.date}</Td>
                          <Td className="text-right">{d.orders}</Td>
                          <Td className="text-right">{d.liveOrders}</Td>
                          <Td className="text-right">{d.windowOrders}</Td>
                          <Td className="text-right">{d.shipped}</Td>
                          <Td className="text-right">¥{d.amount.toFixed(2)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <Pagination page={page} pageSize={pageSize} total={daily.length} onChange={setPage} />
                </>
              )}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
