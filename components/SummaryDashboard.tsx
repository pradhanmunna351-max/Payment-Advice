import React, { useMemo } from 'react';
import { ReconciledOrder, MatchSource } from '../types';
import { 
  TrendingUp, 
  CreditCard, 
  PieChart, 
  ShoppingCart, 
  Activity, 
  Target,
  ArrowUpRight,
  ShieldCheck,
  Receipt
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  LineChart,
  Line,
  Legend
} from 'recharts';

interface SummaryDashboardProps {
  data: ReconciledOrder[];
}

const SummaryDashboard: React.FC<SummaryDashboardProps> = ({ data }) => {
  const stats = useMemo(() => {
    if (data.length === 0) return null;

    const totalRevenue = data.reduce((acc, curr) => acc + curr.Total_Amount, 0);
    const totalTax = data.reduce((acc, curr) => acc + curr.GST_Amount, 0);
    const orderCount = data.length;
    const aov = totalRevenue / orderCount;

    const monthlyMap = new Map<string, { revenue: number; tax: number; count: number }>();
    data.forEach(order => {
      const date = new Date(order.created_on);
      const month = isNaN(date.getTime()) 
        ? 'Unknown' 
        : date.toLocaleString('default', { month: 'short', year: 'numeric' });
      
      const current = monthlyMap.get(month) || { revenue: 0, tax: 0, count: 0 };
      current.revenue += order.Total_Amount;
      current.tax += order.GST_Amount;
      current.count += 1;
      monthlyMap.set(month, current);
    });

    const chartData = Array.from(monthlyMap.entries())
      .map(([name, vals]) => ({ name, ...vals }))
      .sort((a, b) => new Date(a.name).getTime() - new Date(b.name).getTime());

    return { totalRevenue, totalTax, orderCount, aov, chartData };
  }, [data]);

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-300 py-40">
        <Activity size={48} strokeWidth={1} />
        <p className="text-[10px] font-black uppercase tracking-[0.2em]">Awaiting Reconciled Audit Stream</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      {/* KPI GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Audited GMV', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Derived Tax Collected', value: `₹${stats.totalTax.toLocaleString()}`, icon: Receipt, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Order Throughput', value: stats.orderCount.toLocaleString(), icon: ShoppingCart, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Average Order Value', value: `₹${stats.aov.toLocaleString(undefined, {maximumFractionDigits: 0})}`, icon: Target, color: 'text-sky-600', bg: 'bg-sky-50' },
        ].map((kpi, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-none shadow-sm flex flex-col justify-between group hover:border-indigo-500 transition-all">
            <div className="flex justify-between items-start">
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{kpi.label}</span>
              <div className={`p-1.5 ${kpi.bg} ${kpi.color} rounded-none shadow-sm`}><kpi.icon size={14} /></div>
            </div>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-4 font-mono">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-none shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-widest">Revenue Audit Stream</h3>
              <p className="text-[7px] text-slate-400 font-bold uppercase mt-1">Monthly total amount analysis</p>
            </div>
            <Activity size={14} className="text-indigo-600" />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip 
                  cursor={{fill: 'rgba(99, 102, 241, 0.05)'}}
                  contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', fontSize: '10px', fontWeight: 'bold' }}
                />
                <Bar dataKey="revenue" radius={[0, 0, 0, 0]}>
                  {stats.chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#4f46e5' : '#818cf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-none shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-widest">Tax Component Velocity</h3>
              <p className="text-[7px] text-slate-400 font-bold uppercase mt-1">GST collected audit trail</p>
            </div>
            <ShieldCheck size={14} className="text-emerald-600" />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', fontSize: '10px', fontWeight: 'bold' }} />
                <Line type="stepAfter" dataKey="tax" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981', strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* MONTHLY TABLE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <h3 className="text-[9px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Monthly Performance Matrix</h3>
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="bg-white dark:bg-slate-900 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
              <th className="px-6 py-4">Audit Period</th>
              <th className="px-6 py-4 text-center">Throughput</th>
              <th className="px-6 py-4 text-right">Taxable Gross</th>
              <th className="px-6 py-4 text-right">Tax Component</th>
              <th className="px-6 py-4 text-right bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white">Net Audited Sum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
            {stats.chartData.map((row, i) => (
              <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                <td className="px-6 py-4 font-black text-slate-900 dark:text-white uppercase tracking-tight">{row.name}</td>
                <td className="px-6 py-4 text-center text-slate-500 font-bold">{row.count} Orders</td>
                <td className="px-6 py-4 text-right font-mono text-slate-500">₹{(row.revenue - row.tax).toLocaleString()}</td>
                <td className="px-6 py-4 text-right font-mono text-emerald-600">₹{row.tax.toLocaleString()}</td>
                <td className="px-6 py-4 text-right font-mono font-black text-slate-950 dark:text-white bg-slate-50/30 dark:bg-slate-950/30">₹{row.revenue.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SummaryDashboard;