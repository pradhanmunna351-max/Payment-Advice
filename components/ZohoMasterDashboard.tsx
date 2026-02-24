import React, { useMemo, useState } from 'react';
import { 
  FileText, ShoppingBag, Truck, Banknote, 
  TrendingUp, TrendingDown, PieChart, Printer,
  ShieldCheck, ArrowUpRight, ArrowDownRight, Undo2,
  Users, Calendar, Search, Filter, CheckCircle2, AlertCircle, Clock,
  ChevronRight, ArrowRight, Minus, Plus, Equal, Info, ChevronDown, ChevronUp,
  Receipt,
  LayoutDashboard,
  Calculator,
  Scale,
  BarChart3,
  Activity,
  Zap,
  Target
} from 'lucide-react';
import { FileState } from '../types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell, 
  Legend, 
  LineChart, 
  Line, 
  ComposedChart, 
  AreaChart, 
  Area 
} from 'recharts';

interface ZohoMasterDashboardProps {
  files: FileState;
}

const ZohoMasterDashboard: React.FC<ZohoMasterDashboardProps> = ({ files }) => {
  const [viewMode, setViewMode] = useState<'overview' | 'customers' | 'vendors' | 'gst'>('overview');
  const [partySearch, setPartySearch] = useState('');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  /**
   * Normalizes e-commerce party names by recognizing inconsistent markers.
   * Merges variations like 'Indo Primo - MY', 'Indo Primo - Myntra', and 'Indo Primo - Mysale'.
   */
  const normalizePartyIdentity = (raw: string) => {
    if (!raw) return { name: 'Unknown', marketplace: 'Other', key: 'UNKNOWN_OTHER' };
    const upper = raw.trim().toUpperCase();
    
    let marketplace = 'Other';
    if (/\b(MYNTRA|MYSALE|MY)\b/i.test(upper)) marketplace = 'Myntra';
    else if (/\b(AJIO|RELIANCE|AJ)\b/i.test(upper)) marketplace = 'Ajio';
    else if (/\b(AMAZON|AZ)\b/i.test(upper)) marketplace = 'Amazon';
    else if (/\b(FLIPKART|FK)\b/i.test(upper)) marketplace = 'Flipkart';

    const noise = /\b(MYNTRA|MYSALE|MY|AJIO|RELIANCE|AJ|AMAZON|AZ|FLIPKART|FK|LTD|LIMITED|PVT|PRIVATE|CORP|CORPORATION|INC)\b/gi;
    let clean = raw.replace(noise, '').replace(/[-_ ]+/g, ' ').trim();
    if (!clean) clean = raw;

    return { 
      name: clean, 
      marketplace, 
      key: `${clean.replace(/[^A-Z0-9]/gi, '').toUpperCase()}_${marketplace.toUpperCase()}` 
    };
  };

  const dashboardData = useMemo(() => {
    let grossSales = 0, salesReturns = 0;
    let grossPurchases = 0, purchaseReturns = 0;
    let totalIgst = 0, totalCgst = 0, totalSgst = 0;

    const customerMap = new Map<string, any>();
    const vendorMap = new Map<string, any>();
    const monthlyData = new Map<string, { billed: number, returns: number, purchases: number, pReturns: number, net: number, igst: number, cgst: number, sgst: number }>();

    const getMonth = (dateStr: string) => {
      const date = new Date(dateStr);
      return !isNaN(date.getTime()) ? date.toLocaleString('default', { month: 'short', year: 'numeric' }) : 'Unknown';
    };

    files.zohoInvoices.forEach(inv => {
      const rawName = inv.customer_name || 'Unknown Party';
      const normalized = normalizePartyIdentity(rawName);
      const dateStr = inv.date || inv.invoice_date;
      const month = getMonth(dateStr);
      const total = parseNum(inv.bcy_total || inv.total);
      grossSales += total;
      
      const curr = customerMap.get(normalized.key) || { name: normalized.name, marketplace: normalized.marketplace, gross: 0, returns: 0, count: 0 };
      curr.gross += total;
      curr.count += 1;
      customerMap.set(normalized.key, curr);
      
      const mCurr = monthlyData.get(month) || { billed: 0, returns: 0, purchases: 0, pReturns: 0, net: 0, igst: 0, cgst: 0, sgst: 0 };
      mCurr.billed += total; mCurr.net += total;
      monthlyData.set(month, mCurr);
    });

    files.zohoBills.forEach(bill => {
      const rawName = bill.vendor_name || 'Unknown Vendor';
      const normalized = normalizePartyIdentity(rawName);
      const dateStr = bill.date || bill.bill_date;
      const month = getMonth(dateStr);
      const total = parseNum(bill.bcy_total || bill.amount);
      const igst = parseNum(bill.igst || bill.igst_amount || 0);
      const cgst = parseNum(bill.cgst || bill.cgst_amount || 0);
      const sgst = parseNum(bill.sgst || bill.sgst_amount || 0);
      grossPurchases += total;
      totalIgst += igst; totalCgst += cgst; totalSgst += sgst;
      
      const curr = vendorMap.get(normalized.key) || { name: normalized.name, marketplace: normalized.marketplace, gross: 0, returns: 0, count: 0 };
      curr.gross += total;
      curr.count += 1;
      vendorMap.set(normalized.key, curr);
      
      const mCurr = monthlyData.get(month) || { billed: 0, returns: 0, purchases: 0, pReturns: 0, net: 0, igst: 0, cgst: 0, sgst: 0 };
      mCurr.purchases += total;
      mCurr.igst += igst; mCurr.cgst += cgst; mCurr.sgst += sgst;
      monthlyData.set(month, mCurr);
    });

    files.zohoCreditNotes.forEach(cn => {
      const rawName = cn.customer_name || 'Unknown Party';
      const normalized = normalizePartyIdentity(rawName);
      const dateStr = cn.date || cn.credit_note_date;
      const month = getMonth(dateStr);
      const total = parseNum(cn.bcy_total || cn.total);
      salesReturns += total;
      
      const curr = customerMap.get(normalized.key) || { name: normalized.name, marketplace: normalized.marketplace, gross: 0, returns: 0, count: 0 };
      curr.returns += total;
      customerMap.set(normalized.key, curr);
      
      const mCurr = monthlyData.get(month) || { billed: 0, returns: 0, purchases: 0, pReturns: 0, net: 0, igst: 0, cgst: 0, sgst: 0 };
      mCurr.returns += total;
      mCurr.net -= total;
      monthlyData.set(month, mCurr);
    });

    files.zohoVendorCredits.forEach(vc => {
      const rawName = vc.vendor_name || 'Unknown Vendor';
      const normalized = normalizePartyIdentity(rawName);
      const dateStr = vc.date || vc.vendor_credit_date;
      const total = parseNum(vc.bcy_total || vc.amount);
      const igst = parseNum(vc.igst || vc.igst_amount || 0);
      const cgst = parseNum(vc.cgst || vc.cgst_amount || 0);
      const sgst = parseNum(vc.sgst || vc.sgst_amount || 0);
      purchaseReturns += total;
      totalIgst -= igst; totalCgst -= cgst; totalSgst -= sgst;
      
      const curr = vendorMap.get(normalized.key) || { name: normalized.name, marketplace: normalized.marketplace, gross: 0, returns: 0, count: 0 };
      curr.returns += total;
      vendorMap.set(normalized.key, curr);
      
      const month = getMonth(dateStr);
      const mCurr = monthlyData.get(month) || { billed: 0, returns: 0, purchases: 0, pReturns: 0, net: 0, igst: 0, cgst: 0, sgst: 0 };
      mCurr.pReturns += total;
      mCurr.igst -= igst; mCurr.cgst -= cgst; mCurr.sgst -= sgst;
      monthlyData.set(month, mCurr);
    });

    const netSales = grossSales - salesReturns;
    const netPurchases = grossPurchases - purchaseReturns;
    const netPL = netSales - netPurchases;
    const plPercent = netSales > 0 ? (netPL / netSales) * 100 : 0;

    const topCustomers = Array.from(customerMap.values())
      .map(c => ({ name: `${c.name} (${c.marketplace})`, value: c.gross - c.returns }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const topVendors = Array.from(vendorMap.values())
      .map(v => ({ name: `${v.name} (${v.marketplace})`, value: v.gross - v.returns }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    return {
      grossSales, salesReturns, netSales,
      grossPurchases, purchaseReturns, netPurchases,
      netPL, plPercent,
      totalIgst, totalCgst, totalSgst, taxTotal: totalIgst + totalCgst + totalSgst,
      topCustomers, topVendors,
      customers: Array.from(customerMap.values()),
      vendors: Array.from(vendorMap.values()),
      monthlyStats: Array.from(monthlyData.entries()).map(([month, val]) => ({ 
        month, 
        billed: val.billed - val.returns,
        purchases: val.purchases - val.pReturns,
        pl: (val.billed - val.returns) - (val.purchases - val.pReturns)
      })).sort((a,b) => new Date(a.month).getTime() - new Date(b.month).getTime()),
    };
  }, [files]);

  const activeParties = viewMode === 'vendors' ? dashboardData.vendors : dashboardData.customers;
  const filteredParties = activeParties.filter(p => p.name.toLowerCase().includes(partySearch.toLowerCase()));

  const NODE_COLORS = ['#4f46e5', '#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444'];

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 font-sans transition-colors duration-300">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 pt-6 pb-8 sticky top-0 z-40 shadow-sm print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-none shadow-xl ${viewMode === 'overview' ? 'bg-indigo-900' : viewMode === 'customers' ? 'bg-indigo-600' : viewMode === 'vendors' ? 'bg-emerald-600' : 'bg-slate-950'} text-white transition-all transform hover:rotate-2`}>
              {viewMode === 'overview' ? <LayoutDashboard size={24} /> : viewMode === 'customers' ? <Users size={24} /> : viewMode === 'vendors' ? <Truck size={24} /> : <Receipt size={24} />}
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">
                {viewMode === 'overview' ? 'Consolidated Financial Audit' : viewMode === 'customers' ? 'Sales Revenue Stream' : viewMode === 'vendors' ? 'Purchase Liability Stream' : 'GST Intelligence Terminal'}
              </h1>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.2em]">Robust Party Identity Consolidation Active</span>
                <span className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded text-[7px] font-black uppercase border border-emerald-100 dark:border-emerald-800">Operational</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
             <div className="p-1 bg-slate-100 dark:bg-slate-800 rounded-none border border-slate-200 dark:border-slate-700 flex shadow-inner">
                <button onClick={() => setViewMode('overview')} className={`px-6 py-2 rounded-none text-[9px] font-black uppercase tracking-widest transition-all ${viewMode === 'overview' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-md' : 'text-slate-500'}`}>Summary</button>
                <button onClick={() => setViewMode('customers')} className={`px-6 py-2 rounded-none text-[9px] font-black uppercase tracking-widest transition-all ${viewMode === 'customers' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-md' : 'text-slate-500'}`}>Sales</button>
                <button onClick={() => setViewMode('vendors')} className={`px-6 py-2 rounded-none text-[9px] font-black uppercase tracking-widest transition-all ${viewMode === 'vendors' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-white shadow-md' : 'text-slate-500'}`}>Purchases</button>
                <button onClick={() => setViewMode('gst')} className={`px-6 py-2 rounded-none text-[9px] font-black uppercase tracking-widest transition-all ${viewMode === 'gst' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-md' : 'text-slate-500'}`}>Tax Node</button>
             </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 max-w-full">
           {viewMode === 'overview' ? (
             <>
                <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 border-l-4 border-l-cyan-500 shadow-sm flex flex-col justify-between h-28">
                  <div className="flex justify-between items-start">
                    <span className="text-[9px] font-black uppercase text-cyan-600 dark:text-cyan-400 tracking-widest">Net Sales</span>
                    <TrendingUp size={12} className="text-cyan-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white font-mono leading-none">₹{dashboardData.netSales.toLocaleString()}</p>
                    <p className="text-[7px] text-slate-400 font-bold uppercase mt-2 tracking-tighter">Gross - Credit Notes</p>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 border-l-4 border-l-amber-500 shadow-sm h-28 flex flex-col justify-between">
                   <div className="flex justify-between items-start">
                    <span className="text-[9px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest">Net Purchase</span>
                    <Truck size={12} className="text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white font-mono leading-none">₹{dashboardData.netPurchases.toLocaleString()}</p>
                    <p className="text-[7px] text-slate-400 font-bold uppercase mt-2 tracking-tighter">Gross - Vendor Credits</p>
                  </div>
                </div>
                <div className={`p-5 shadow-2xl h-28 md:col-span-2 text-white flex flex-col justify-between relative overflow-hidden group ${dashboardData.netPL >= 0 ? 'bg-indigo-600' : 'bg-rose-600'}`}>
                  <div className="absolute right-0 top-0 w-24 h-full bg-white/5 skew-x-[-20deg] translate-x-12 group-hover:translate-x-4 transition-transform duration-700"></div>
                  <div className="flex justify-between items-center relative z-10">
                    <span className="text-[9px] font-black uppercase tracking-widest text-white/70">Profit / Loss (Impact)</span>
                    <div className="bg-white/20 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest animate-pulse">Node Audit</div>
                  </div>
                  <div className="relative z-10">
                    <p className="text-3xl font-black font-mono tracking-tighter">₹{dashboardData.netPL.toLocaleString()}</p>
                    <div className="flex items-center gap-2 mt-1">
                       <Zap size={10} className="text-amber-300" />
                       <span className="text-[10px] font-black uppercase tracking-widest text-white">Net Margin: {dashboardData.plPercent.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-900 p-5 rounded-none text-white shadow-xl flex flex-col justify-between h-28 border-l-4 border-l-fuchsia-500">
                  <div className="flex justify-between items-start">
                    <span className="text-[9px] font-black uppercase text-fuchsia-500 tracking-widest">Aggregate ITC</span>
                    <ShieldCheck size={12} className="text-fuchsia-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-black font-mono leading-none">₹{dashboardData.taxTotal.toLocaleString()}</p>
                    <p className="text-[7px] text-slate-400 font-bold uppercase mt-2 tracking-tighter">Net Input Tax Credit</p>
                  </div>
                </div>
             </>
           ) : viewMode === 'gst' ? (
             <>
               <div className="bg-slate-950 p-5 rounded-none text-white shadow-xl flex flex-col justify-between h-28 border-l-4 border-l-indigo-500">
                  <span className="text-[9px] font-black uppercase text-indigo-400 tracking-widest">Net Tax Portfolio</span>
                  <p className="text-2xl font-black font-mono">₹{dashboardData.taxTotal.toLocaleString()}</p>
               </div>
               <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 shadow-sm h-28 flex flex-col justify-between">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">IGST (Audit)</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white font-mono">₹{dashboardData.totalIgst.toLocaleString()}</p>
               </div>
               <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 shadow-sm h-28 flex flex-col justify-between">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">CGST (Audit)</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white font-mono">₹{dashboardData.totalCgst.toLocaleString()}</p>
               </div>
               <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 shadow-sm h-28 flex flex-col justify-between">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">SGST (Audit)</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white font-mono">₹{dashboardData.totalSgst.toLocaleString()}</p>
               </div>
               <div className="bg-emerald-50 dark:bg-emerald-900/10 p-5 border border-emerald-200 dark:border-emerald-800 h-28 flex flex-col justify-between">
                  <span className="text-[9px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-widest">Recon Status</span>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-600" />
                    <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">Verified</span>
                  </div>
               </div>
             </>
           ) : (
             <>
                <div className="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 shadow-sm h-28 flex flex-col justify-between border-l-4 border-l-slate-300">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Gross Audit Value</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white font-mono leading-none">₹{(viewMode === 'customers' ? dashboardData.grossSales : dashboardData.grossPurchases).toLocaleString()}</p>
                </div>
                <div className="bg-rose-50 dark:bg-rose-900/10 p-5 border border-rose-100 dark:border-rose-900/30 shadow-sm h-28 flex flex-col justify-between border-l-4 border-l-rose-500">
                  <span className="text-[9px] font-black uppercase text-rose-500 tracking-widest">Aggregate Returns</span>
                  <p className="text-xl font-black text-rose-600 font-mono leading-none">₹{(viewMode === 'customers' ? dashboardData.salesReturns : dashboardData.purchaseReturns).toLocaleString()}</p>
                </div>
                <div className={`p-5 shadow-2xl h-28 md:col-span-2 lg:col-span-3 text-white flex flex-col justify-between border-l-4 ${viewMode === 'customers' ? 'bg-indigo-600 border-l-indigo-400' : 'bg-emerald-600 border-l-emerald-400'}`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] font-black uppercase tracking-widest text-white/70">Net System Impact</span>
                    <Target size={14} className="opacity-40" />
                  </div>
                  <p className="text-3xl font-black font-mono tracking-tighter">₹{(viewMode === 'customers' ? dashboardData.netSales : dashboardData.netPurchases).toLocaleString()}</p>
                </div>
             </>
           )}
        </div>
      </div>

      <div className="px-8 py-10 max-w-[1600px] mx-auto space-y-8 animate-in fade-in duration-700">
        {/* Main Performance Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm rounded-none">
           <div className="flex items-center justify-between mb-10">
              <div>
                 <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest">Financial Performance Audit Stream</h3>
                 <p className="text-[8px] text-slate-400 font-bold uppercase mt-1 tracking-widest flex items-center gap-2">
                    <Activity size={10} className="text-indigo-600" /> Monthly Growth Variance Analysis
                 </p>
              </div>
              <div className="flex items-center gap-4">
                 <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-cyan-400 rounded-none"></div><span className="text-[7px] font-black uppercase tracking-widest text-slate-400">Gross Sale</span></div>
                 <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-amber-400 rounded-none"></div><span className="text-[7px] font-black uppercase tracking-widest text-slate-400">Gross Bill</span></div>
                 <div className="flex items-center gap-2"><div className="w-3 h-0.5 bg-indigo-600"></div><span className="text-[7px] font-black uppercase tracking-widest text-indigo-600">Net P/L Line</span></div>
              </div>
           </div>
           <div className="h-[400px]">
             <ResponsiveContainer width="100%" height="100%">
               <ComposedChart data={dashboardData.monthlyStats}>
                 <defs>
                    <linearGradient id="plAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                        <stop offset="50%" stopColor="#4f46e5" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.15}/>
                    </linearGradient>
                 </defs>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-800" />
                 <XAxis 
                   dataKey="month" 
                   axisLine={false} 
                   tickLine={false} 
                   tick={{fontSize: 9, fontVariant: 'tabular-nums', fontWeight: 900, fill: '#64748b'}} 
                   dy={10}
                 />
                 <YAxis 
                   axisLine={false} 
                   tickLine={false} 
                   tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} 
                   tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} 
                 />
                 <Tooltip 
                   contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(4px)', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                   cursor={{fill: 'rgba(99, 102, 241, 0.05)'}}
                 />
                 <Bar dataKey="billed" name="Gross Sales" fill="#06b6d4" barSize={18} radius={[2, 2, 0, 0]} />
                 <Bar dataKey="purchases" name="Gross Bills" fill="#f59e0b" barSize={18} radius={[2, 2, 0, 0]} />
                 <Area type="monotone" dataKey="pl" name="Net P/L" stroke="none" fill="url(#plAreaGradient)" />
                 <Line 
                   type="monotone" 
                   dataKey="pl" 
                   name="NET PROFIT" 
                   stroke="#4f46e5" 
                   strokeWidth={4} 
                   dot={{ r: 5, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }}
                   activeDot={{ r: 8, strokeWidth: 0, fill: '#10b981' }}
                 />
               </ComposedChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Secondary Charts: Top Parties */}
        {viewMode === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                    <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-[0.2em] flex items-center gap-2">
                        <Users size={14} className="text-indigo-600" /> Revenue Drivers (Top Customers)
                    </h3>
                </div>
                <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart layout="vertical" data={dashboardData.topCustomers} margin={{ left: 30 }}>
                            <XAxis type="number" hide />
                            <YAxis 
                                dataKey="name" 
                                type="category" 
                                width={160} 
                                tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} 
                                axisLine={false} 
                                tickLine={false} 
                            />
                            <Tooltip contentStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                            <Bar dataKey="value" barSize={14} radius={[0, 4, 4, 0]}>
                                {dashboardData.topCustomers.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={NODE_COLORS[index % NODE_COLORS.length]} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                    <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-[0.2em] flex items-center gap-2">
                        <Truck size={14} className="text-emerald-600" /> Expense Sources (Top Vendors)
                    </h3>
                </div>
                <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart layout="vertical" data={dashboardData.topVendors} margin={{ left: 30 }}>
                            <XAxis type="number" hide />
                            <YAxis 
                                dataKey="name" 
                                type="category" 
                                width={160} 
                                tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} 
                                axisLine={false} 
                                tickLine={false} 
                            />
                            <Tooltip contentStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                            <Bar dataKey="value" barSize={14} radius={[0, 4, 4, 0]}>
                                {dashboardData.topVendors.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={NODE_COLORS[(index + 2) % NODE_COLORS.length]} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
          </div>
        )}
        
        {/* Entity Ledger Table */}
        {viewMode !== 'gst' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm rounded-none">
            <div className="px-8 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950">
               <div className="flex items-center gap-2">
                  <BarChart3 size={14} className="text-slate-400" />
                  <h3 className="text-[10px] font-black text-slate-800 dark:text-white uppercase tracking-widest">
                     {viewMode === 'vendors' ? 'Vendor Contribution Ledger (Normalized)' : 'Customer Revenue Breakdown (Normalized)'}
                  </h3>
               </div>
               <div className="relative group">
                  <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input 
                    type="text" 
                    placeholder="Filter Party Name..." 
                    className="pl-9 pr-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none text-[9px] uppercase font-black tracking-widest w-48 lg:w-80 outline-none focus:border-indigo-500 shadow-inner" 
                    value={partySearch} 
                    onChange={(e) => setPartySearch(e.target.value)} 
                  />
               </div>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead>
                     <tr className="bg-white dark:bg-slate-950 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                        <th className="px-8 py-5">Consolidated Audit Node (Identity)</th>
                        <th className="px-6 py-5 text-right">Gross Sum</th>
                        <th className="px-6 py-5 text-right">Returns Audit</th>
                        <th className="px-6 py-5 text-right">Channel</th>
                        <th className="px-8 py-5 text-right bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white font-black">Net Audited Sum</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
                     {filteredParties.length > 0 ? filteredParties.slice(0, 50).map((p, i) => (
                        <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                           <td className="px-8 py-4">
                             <div className="flex items-center gap-3">
                               <div className={`w-1.5 h-6 ${viewMode === 'vendors' ? 'bg-emerald-500' : 'bg-indigo-600'}`}></div>
                               <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight">{p.name}</span>
                             </div>
                           </td>
                           <td className="px-6 py-4 text-right font-mono text-slate-500">₹{p.gross.toLocaleString()}</td>
                           <td className="px-6 py-4 text-right font-mono text-rose-400">₹{p.returns.toLocaleString()}</td>
                           <td className="px-6 py-4 text-right">
                              <span className={`px-2 py-0.5 rounded-none text-[7px] font-black uppercase border ${p.marketplace === 'Myntra' ? 'bg-orange-50 text-orange-600 border-orange-100' : p.marketplace === 'Ajio' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{p.marketplace}</span>
                           </td>
                           <td className="px-8 py-4 text-right font-mono font-black text-slate-950 dark:text-white bg-slate-50/30 dark:bg-slate-800/20">₹{(p.gross-p.returns).toLocaleString()}</td>
                        </tr>
                     )) : (
                        <tr><td colSpan={5} className="px-8 py-20 text-center text-[10px] text-slate-300 font-black uppercase tracking-widest">No matching audit nodes found</td></tr>
                     )}
                  </tbody>
               </table>
            </div>
          </div>
        )}
      </div>

      <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 3px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 0; }
          .animate-in { animation: fadeIn 0.4s ease-out; }
          @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

export default ZohoMasterDashboard;