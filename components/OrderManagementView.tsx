import React, { useState, useMemo } from 'react';
import { 
  Search, ShoppingBag, Filter, CheckCircle2, 
  AlertCircle, ArrowUpRight, Database, 
  Layers, Package, User, Calculator,
  TrendingUp, Download, Printer
} from 'lucide-react';
import { FileState, ReconciledOrder, MatchSource } from '../types';
import DataTable from './DataTable';

interface OrderManagementViewProps {
  files: FileState;
}

const OrderManagementView: React.FC<OrderManagementViewProps> = ({ files }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  // The Reconciliation Engine: Derives price data for the Seller Orders BASE
  const reconciledOrders = useMemo(() => {
    if (!files.sellerOrders || files.sellerOrders.length === 0) return [];

    return files.sellerOrders.map(order => {
      const lineId = String(order.order_line_id || '').trim();
      const orderId = String(order.seller_order_id || '').trim();

      // Priority 1: Sales Revenue Packed Report
      const sr = files.salesRevenue.find(s => 
        String(s.seller_order_id || '').trim() === orderId || 
        String(s.sale_order_code || '').trim() === orderId
      );

      if (sr) {
        const taxable = parseNum(sr.taxable_amount);
        const total = parseNum(sr.total_amount);
        return {
          ...order,
          Taxable_Amount: taxable,
          GST_Amount: total - taxable,
          Total_Amount: total,
          match_source: MatchSource.SALES_REVENUE,
          customer_name: (sr as any).customer_name || 'N/A'
        };
      }

      // Priority 2: Order Flow Report
      const of = files.orderFlow.find(o => 
        String(o.seller_order_id || '').trim() === orderId || 
        String(o.sale_order_code || '').trim() === orderId
      );

      if (of) {
        const total = parseNum(of.customer_paid_amt);
        const taxable = parseNum(of.taxable_amount);
        return {
          ...order,
          Taxable_Amount: taxable,
          GST_Amount: total - taxable,
          Total_Amount: total,
          match_source: MatchSource.ORDER_FLOW,
          customer_name: (of as any).customer_name || 'N/A'
        };
      }

      // Priority 3: GSTR RT (Tax Report)
      const tr = files.gstrRt.find(t => 
        String(t.order_id || t.invoice_number || '').trim().includes(orderId)
      );

      if (tr) {
        const total = parseNum(tr.order_invoice_amount || tr.total_amount);
        const taxable = parseNum(tr.taxable_value || tr.taxable_amount);
        return {
          ...order,
          Taxable_Amount: taxable,
          GST_Amount: total - taxable,
          Total_Amount: total,
          match_source: MatchSource.TAX_REPORT,
          customer_name: (tr as any).customer_name || (tr as any).gstin_uib_of_recipient || 'N/A'
        };
      }

      // Fallback: Not Found
      return {
        ...order,
        Taxable_Amount: 0,
        GST_Amount: 0,
        Total_Amount: 0,
        match_source: MatchSource.NOT_FOUND,
        customer_name: 'Unknown'
      } as ReconciledOrder & { customer_name: string };
    });
  }, [files]);

  // Derived Stats
  const stats = useMemo(() => {
    const total = reconciledOrders.length;
    const matched = reconciledOrders.filter(o => o.match_source !== MatchSource.NOT_FOUND).length;
    const totalValue = reconciledOrders.reduce((acc, curr) => acc + curr.Total_Amount, 0);
    return { total, matched, totalValue, coverage: total > 0 ? (matched / total) * 100 : 0 };
  }, [reconciledOrders]);

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 animate-in fade-in duration-500">
      {/* HEADER SECTION */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 text-white rounded-none shadow-xl transform -rotate-1">
              <ShoppingBag size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">Order Management</h1>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
                <Layers size={10} className="text-indigo-500" /> Financial Reconciliation Base
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-4 py-2 border border-slate-100 dark:border-slate-700">
              <Database size={14} className="text-indigo-500" />
              <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest">
                {stats.matched} / {stats.total} Reconciled
              </span>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 hidden md:block"></div>
            <div className="text-right">
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Gross Audited Value</p>
              <p className="text-lg font-black text-slate-900 dark:text-white font-mono leading-none mt-1">₹{stats.totalValue.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* SEARCH BAR SECTION */}
        <div className="mt-8 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={18} />
            <input 
              type="text"
              placeholder="Search by Order ID, Customer Name, or SKU Identity..."
              className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-none text-[11px] font-black uppercase tracking-widest outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-inner dark:text-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400 hover:text-rose-500 uppercase tracking-widest"
              >
                Clear
              </button>
            )}
          </div>
          
          <div className="flex gap-2">
            <button className="px-6 py-3.5 bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-black transition-all active:scale-95 shadow-lg">
              <Filter size={14} /> Filter
            </button>
          </div>
        </div>
      </div>

      {/* RECONCILIATION OVERVIEW CARDS */}
      <div className="px-8 pt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Audit Coverage', value: `${stats.coverage.toFixed(1)}%`, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50' },
          { label: 'Missing Nodes', value: stats.total - stats.matched, icon: AlertCircle, color: 'text-rose-500', bg: 'bg-rose-50' },
          { label: 'SKU Diversity', value: new Set(reconciledOrders.map(o => o.seller_sku_code)).size, icon: Package, color: 'text-blue-500', bg: 'bg-blue-50' },
          { label: 'Avg Order Val', value: `₹${(stats.totalValue / (stats.total || 1)).toFixed(0)}`, icon: Calculator, color: 'text-amber-500', bg: 'bg-amber-50' },
        ].map((card, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between group hover:border-indigo-500 transition-all">
            <div className="flex justify-between items-start">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{card.label}</span>
              <div className={`p-1.5 ${card.bg} dark:bg-slate-800 ${card.color} rounded-none`}><card.icon size={12} /></div>
            </div>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-3 font-mono">{card.value}</p>
          </div>
        ))}
      </div>

      {/* MAIN DATA TABLE */}
      <div className="flex-1 p-8 overflow-hidden">
        <div className="h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden flex flex-col">
          <DataTable 
            data={reconciledOrders} 
            searchTerm={searchTerm} 
            type="all" 
          />
        </div>
      </div>
    </div>
  );
};

export default OrderManagementView;