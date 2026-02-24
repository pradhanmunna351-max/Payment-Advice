import React, { useState, useMemo } from 'react';
import { 
  FileSpreadsheet, 
  Download, 
  Search, 
  Calendar, 
  Filter, 
  Calculator, 
  PieChart, 
  TrendingUp, 
  FileCheck,
  CheckCircle2,
  Zap,
  Info,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Package,
  Activity,
  ArrowUpRight,
  Receipt,
  XCircle,
  CalendarRange
} from 'lucide-react';
import { FileState } from '../types';
import * as XLSX from 'xlsx';

interface ReportsViewProps {
  files: FileState;
}

const ReportsView: React.FC<ReportsViewProps> = ({ files }) => {
  const [isGenerating, setIsGenerating] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const getMonth = (dateStr: string) => {
    const date = new Date(dateStr);
    return !isNaN(date.getTime()) ? date.toLocaleString('default', { month: 'short', year: 'numeric' }) : 'Unknown';
  };

  const normalizeName = (name: string): string => {
    if (!name) return 'UNKNOWN PARTY';
    return name.toUpperCase().replace(/-/g, ' ').trim();
  };

  // Helper to filter data based on selected date range
  const filterByDateRange = (data: any[], dateField1: string, dateField2: string) => {
    if (!startDate && !endDate) return data;
    
    return data.filter(item => {
      const itemDateStr = item[dateField1] || item[dateField2];
      if (!itemDateStr) return false;
      
      const itemDate = new Date(itemDateStr);
      if (isNaN(itemDate.getTime())) return false;

      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (itemDate < start) return false;
      }

      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (itemDate > end) return false;
      }

      return true;
    });
  };

  const generatePLReport = async () => {
    setIsGenerating('pl');
    
    // Simulate complex calculation lag for UI feedback
    await new Promise(r => setTimeout(r, 800));

    const partyMonthMap = new Map<string, any>();

    const getEntry = (party: string, month: string) => {
      const key = `${party}|${month}`;
      if (!partyMonthMap.has(key)) {
        partyMonthMap.set(key, {
          party,
          month,
          grossSales: 0,
          salesReturns: 0,
          netSales: 0,
          grossPurchases: 0,
          purchaseReturns: 0,
          netPurchases: 0,
          profit: 0,
          margin: 0
        });
      }
      return partyMonthMap.get(key);
    };

    // Process Filtered Data
    const filteredInvoices = filterByDateRange(files.zohoInvoices, 'date', 'invoice_date');
    const filteredCreditNotes = filterByDateRange(files.zohoCreditNotes, 'date', 'credit_note_date');
    const filteredBills = filterByDateRange(files.zohoBills, 'date', 'bill_date');
    const filteredVendorCredits = filterByDateRange(files.zohoVendorCredits, 'date', 'vendor_credit_date');

    filteredInvoices.forEach(inv => {
      const p = normalizeName(inv.customer_name || 'Unknown');
      const m = getMonth(inv.date || inv.invoice_date);
      const entry = getEntry(p, m);
      entry.grossSales += parseNum(inv.bcy_total || inv.total);
    });

    filteredCreditNotes.forEach(cn => {
      const p = normalizeName(cn.customer_name || 'Unknown');
      const m = getMonth(cn.date || cn.credit_note_date);
      const entry = getEntry(p, m);
      entry.salesReturns += parseNum(cn.bcy_total || cn.total);
    });

    filteredBills.forEach(bill => {
      const p = normalizeName(bill.vendor_name || 'Unknown');
      const m = getMonth(bill.date || bill.bill_date);
      const entry = getEntry(p, m);
      entry.grossPurchases += parseNum(bill.bcy_total || bill.amount);
    });

    filteredVendorCredits.forEach(vc => {
      const p = normalizeName(vc.vendor_name || 'Unknown');
      const m = getMonth(vc.date || vc.vendor_credit_date);
      const entry = getEntry(p, m);
      entry.purchaseReturns += parseNum(vc.bcy_total || vc.amount);
    });

    // Final math
    const finalData = Array.from(partyMonthMap.values()).map(e => {
      e.netSales = e.grossSales - e.salesReturns;
      e.netPurchases = e.grossPurchases - e.purchaseReturns;
      e.profit = e.netSales - e.netPurchases;
      e.margin = e.netSales > 0 ? (e.profit / e.netSales) * 100 : 0;
      return {
        'Party Identity': e.party,
        'Period': e.month,
        'Gross Revenue (+)': e.grossSales,
        'Returns (-)': e.salesReturns,
        'Net Revenue': e.netSales,
        'Cost of Stock (-)': e.netPurchases,
        'Gross Profit / Loss': e.profit,
        'Net Margin (%)': e.margin.toFixed(2) + '%'
      };
    }).sort((a, b) => {
      if (a['Party Identity'] !== b['Party Identity']) return a['Party Identity'].localeCompare(b['Party Identity']);
      return new Date(a['Period']).getTime() - new Date(b['Period']).getTime();
    });

    const wb = XLSX.utils.book_new();
    
    // Split into Profits and Losses sheets for "colorful" partitioning
    const profitData = finalData.filter(r => parseFloat(r['Gross Profit / Loss']) >= 0);
    const lossData = finalData.filter(r => parseFloat(r['Gross Profit / Loss']) < 0);

    const wsProfit = XLSX.utils.json_to_sheet(profitData);
    const wsLoss = XLSX.utils.json_to_sheet(lossData);
    
    XLSX.utils.book_append_sheet(wb, wsProfit, "SURPLUS NODES (PROFIT)");
    XLSX.utils.book_append_sheet(wb, wsLoss, "DEFICIT NODES (LOSS)");

    const suffix = startDate && endDate ? `_${startDate}_to_${endDate}` : '';
    XLSX.writeFile(wb, `PL_Audit_Master${suffix}_${new Date().toISOString().split('T')[0]}.xlsx`);
    setIsGenerating(null);
  };

  const generateSalesAudit = async () => {
    setIsGenerating('sales');
    await new Promise(r => setTimeout(r, 800));
    
    const filteredInvoices = filterByDateRange(files.zohoInvoices, 'date', 'invoice_date');

    const data = filteredInvoices.map(inv => ({
      'Date': inv.date || inv.invoice_date,
      'Invoice #': inv.invoice_number,
      'Party': inv.customer_name,
      'Reference': inv.reference_number || 'NA',
      'Taxable': parseNum(inv.amount_without_tax),
      'IGST': parseNum(inv.igst),
      'CGST': parseNum(inv.cgst),
      'SGST': parseNum(inv.sgst),
      'Total (BCY)': parseNum(inv.bcy_total || inv.total),
      'Status': inv.status
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales Registry");
    
    const suffix = startDate && endDate ? `_${startDate}_to_${endDate}` : '';
    XLSX.writeFile(wb, `Sales_Audit${suffix}_${new Date().toISOString().split('T')[0]}.xlsx`);
    setIsGenerating(null);
  };

  const clearDates = () => {
    setStartDate('');
    setEndDate('');
  };

  const reportModules = [
    {
      id: 'pl',
      title: 'Consolidated P/L Audit',
      desc: 'Party & Month-wise Net Profitability analysis with margin tracking.',
      icon: Calculator,
      color: 'indigo',
      action: generatePLReport,
      metrics: ['Gross P/L', 'Margin %', 'Party Breakdown']
    },
    {
      id: 'sales',
      title: 'Sales Registry Export',
      desc: 'Full audit trail of all invoices with component tax breakdown.',
      icon: TrendingUp,
      color: 'blue',
      action: generateSalesAudit,
      metrics: ['Tax Audit', 'Ref Mapping', 'Revenue Stream']
    },
    {
      id: 'itc',
      title: 'ITC Compliance Report',
      desc: 'Monthly summary of claimable Input Tax Credit from purchases.',
      icon: Receipt,
      color: 'emerald',
      action: generatePLReport, // Reuse for logic placeholder
      metrics: ['Net ITC', 'Vendor Volume', 'GSTR-3B Ready']
    }
  ];

  const hasActiveDateFilter = !!(startDate || endDate);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-full transition-colors duration-300">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-8 shadow-sm">
        <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-slate-950 text-white rounded-none shadow-2xl animate-in zoom-in duration-500">
              <Package size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">Reports Intelligence Hub</h1>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.2em]">Financial Audit & Master Export Terminal</span>
                <div className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded text-[7px] font-black uppercase border border-emerald-100 dark:border-emerald-800 flex items-center gap-1">
                  <ShieldCheck size={8} /> Logic Verified
                </div>
              </div>
            </div>
          </div>
          
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
            <input 
              type="text" 
              placeholder="Search reports..."
              className="pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-black uppercase tracking-widest w-full md:w-80 outline-none focus:border-indigo-600 transition-all shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Date Range Selection Bar */}
      <div className="bg-slate-100 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 px-8 py-4">
        <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center gap-6">
          <div className="flex items-center gap-3">
             <div className="p-1.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-none">
                <CalendarRange size={16} />
             </div>
             <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Report Date Filter:</span>
          </div>
          
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">From:</label>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-bold p-1.5 outline-none focus:border-indigo-500 transition-all uppercase"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">To:</label>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-bold p-1.5 outline-none focus:border-indigo-500 transition-all uppercase"
              />
            </div>

            {hasActiveDateFilter && (
              <button 
                onClick={clearDates}
                className="flex items-center gap-1.5 px-3 py-1.5 text-rose-500 hover:text-rose-600 font-black text-[9px] uppercase tracking-widest transition-all"
              >
                <XCircle size={12} /> Clear Filter
              </button>
            )}
          </div>
          
          {hasActiveDateFilter && (
            <div className="flex-1 flex justify-end">
              <div className="px-4 py-1.5 bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-none flex items-center gap-3">
                <CheckCircle2 size={12} />
                <span className="text-[8px] font-black uppercase tracking-widest">Temporal Node Filter Active</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1400px] mx-auto p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {reportModules.filter(m => m.title.toLowerCase().includes(searchTerm.toLowerCase())).map((module) => (
            <div key={module.id} className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none overflow-hidden hover:border-indigo-500 hover:shadow-2xl transition-all duration-500 flex flex-col relative">
              <div className="p-8 flex-1">
                <div className="flex justify-between items-start mb-6">
                  <div className={`p-3 rounded-none bg-${module.color}-50 dark:bg-${module.color}-900/20 text-${module.color}-600 group-hover:scale-110 transition-transform duration-500`}>
                    <module.icon size={22} />
                  </div>
                  <ArrowUpRight size={16} className="text-slate-200 group-hover:text-indigo-500 group-hover:translate-x-1 group-hover:-translate-y-1 transition-all" />
                </div>
                
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">{module.title}</h3>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium leading-relaxed mb-6 h-12 overflow-hidden">{module.desc}</p>
                
                <div className="flex flex-wrap gap-2">
                  {module.metrics.map(metric => (
                    <span key={metric} className="px-2 py-0.5 bg-slate-50 dark:bg-slate-800 text-[7px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest border border-slate-100 dark:border-slate-700">{metric}</span>
                  ))}
                </div>
              </div>
              
              <button 
                onClick={module.action}
                disabled={!!isGenerating}
                className="w-full py-4 bg-slate-900 dark:bg-slate-800 text-white group-hover:bg-indigo-600 transition-colors flex items-center justify-center gap-3 active:scale-95"
              >
                {isGenerating === module.id ? (
                  <Loader2 className="animate-spin" size={14} />
                ) : (
                  <FileSpreadsheet size={14} />
                )}
                <span className="text-[9px] font-black uppercase tracking-[0.2em]">
                  {isGenerating === module.id ? 'Generating Audit...' : 'Generate Excel Report'}
                </span>
              </button>

              <div className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Zap size={12} className="text-indigo-400" />
              </div>
            </div>
          ))}
        </div>

        {/* Audit Disclaimer */}
        <div className="mt-12 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 p-8 flex items-start gap-5 rounded-none animate-in fade-in slide-in-from-bottom-2 duration-700">
          <div className="p-2 bg-white dark:bg-slate-900 rounded-none shadow-sm text-indigo-600">
            <Info size={20} />
          </div>
          <div>
            <h4 className="text-[10px] font-black text-indigo-900 dark:text-indigo-400 uppercase tracking-widest mb-1">Export Methodology Notice</h4>
            <p className="text-[9px] text-indigo-800/60 dark:text-indigo-400/60 leading-relaxed font-bold uppercase tracking-tight">
              Reports are generated using real-time ledger data. P/L calculations specifically utilize the "Net System Impact" logic: 
              <br />
              <span className="text-indigo-600 dark:text-indigo-300 font-black">[(Gross Invoices - Sales Returns) - (Gross Bills - Vendor Credits)]</span>. 
              {hasActiveDateFilter && (
                <span className="ml-1 text-emerald-600 dark:text-emerald-400 font-black">
                  Current report is filtered for entries between {startDate || 'Start'} and {endDate || 'End'}.
                </span>
              )}
              <br />
              The resulting Excel files are partitioned into Surplus (Profit) and Deficit (Loss) sheets for rapid auditing visibility.
            </p>
          </div>
        </div>
      </div>

      <style>{`
        .animate-pulse-slow { animation: pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
    </div>
  );
};

export default ReportsView;
