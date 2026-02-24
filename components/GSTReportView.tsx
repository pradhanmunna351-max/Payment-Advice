
import React, { useMemo, useState } from 'react';
import { 
  Receipt, Calendar, Filter, Download, Printer, 
  TrendingUp, ArrowUpRight, ArrowDownRight, 
  Search, ShieldCheck, ChevronRight, PieChart,
  ShoppingBag, Users, Truck, Info
} from 'lucide-react';
import { FileState } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend, 
  AreaChart, Area, Cell, PieChart as RePieChart, Pie
} from 'recharts';
import * as XLSX from 'xlsx';

interface GSTReportViewProps {
  files: FileState;
}

const GSTReportView: React.FC<GSTReportViewProps> = ({ files }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [monthFilter, setMonthFilter] = useState('All');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const gstData = useMemo(() => {
    const monthlyMap = new Map<string, any>();
    const partyMap = new Map<string, any>();
    
    let totalInputGst = 0;
    let totalOutputGst = 0;

    const getMonth = (dateStr: string) => {
      const date = new Date(dateStr);
      return !isNaN(date.getTime()) ? date.toLocaleString('default', { month: 'short', year: 'numeric' }) : 'Unknown';
    };

    const process = (data: any[], type: 'INPUT' | 'OUTPUT', nameKey: string, dateKey: string) => {
      data.forEach(item => {
        const dateStr = String(item[dateKey] || '');
        const month = getMonth(dateStr);
        const name = String(item[nameKey] || 'Unknown');
        
        const igst = parseNum(item.igst || item.igst_amount || 0);
        const cgst = parseNum(item.cgst || item.cgst_amount || 0);
        const sgst = parseNum(item.sgst || item.sgst_amount || 0);
        const totalTax = igst + cgst + sgst;

        if (type === 'INPUT') totalInputGst += totalTax;
        else totalOutputGst += totalTax;

        // Monthly Stats
        const m = monthlyMap.get(month) || { month, input: { igst: 0, cgst: 0, sgst: 0, total: 0 }, output: { igst: 0, cgst: 0, sgst: 0, total: 0 } };
        if (type === 'INPUT') {
          m.input.igst += igst; m.input.cgst += cgst; m.input.sgst += sgst; m.input.total += totalTax;
        } else {
          m.output.igst += igst; m.output.cgst += cgst; m.output.sgst += sgst; m.output.total += totalTax;
        }
        monthlyMap.set(month, m);

        // Party Stats
        const p = partyMap.get(name) || { name, igst: 0, cgst: 0, sgst: 0, total: 0, count: 0, type };
        p.igst += igst; p.cgst += cgst; p.sgst += sgst; p.total += totalTax; p.count += 1;
        partyMap.set(name, p);
      });
    };

    // Output GST: Invoices - Credit Notes
    process(files.zohoInvoices, 'OUTPUT', 'customer_name', 'date');
    // Credit notes reduce output tax
    files.zohoCreditNotes.forEach(item => {
      const month = getMonth(item.date);
      const name = String(item.customer_name || 'Unknown');
      const igst = parseNum(item.igst || 0);
      const cgst = parseNum(item.cgst || 0);
      const sgst = parseNum(item.sgst || 0);
      const totalTax = igst + cgst + sgst;
      
      totalOutputGst -= totalTax;
      const m = monthlyMap.get(month) || { month, input: { total: 0 }, output: { igst: 0, cgst: 0, sgst: 0, total: 0 } };
      m.output.igst -= igst; m.output.cgst -= cgst; m.output.sgst -= sgst; m.output.total -= totalTax;
      monthlyMap.set(month, m);

      const p = partyMap.get(name) || { name, igst: 0, cgst: 0, sgst: 0, total: 0, count: 0, type: 'OUTPUT' };
      p.igst -= igst; p.cgst -= cgst; p.sgst -= sgst; p.total -= totalTax;
      partyMap.set(name, p);
    });

    // Input GST: Bills - Vendor Credits
    process(files.zohoBills, 'INPUT', 'vendor_name', 'date');
    files.zohoVendorCredits.forEach(item => {
      const month = getMonth(item.date);
      const name = String(item.vendor_name || 'Unknown');
      const igst = parseNum(item.igst || 0);
      const cgst = parseNum(item.cgst || 0);
      const sgst = parseNum(item.sgst || 0);
      const totalTax = igst + cgst + sgst;

      totalInputGst -= totalTax;
      const m = monthlyMap.get(month) || { month, input: { igst: 0, cgst: 0, sgst: 0, total: 0 }, output: { total: 0 } };
      m.input.igst -= igst; m.input.cgst -= cgst; m.input.sgst -= sgst; m.input.total -= totalTax;
      monthlyMap.set(month, m);

      const p = partyMap.get(name) || { name, igst: 0, cgst: 0, sgst: 0, total: 0, count: 0, type: 'INPUT' };
      p.igst -= igst; p.cgst -= cgst; p.sgst -= sgst; p.total -= totalTax;
      partyMap.set(name, p);
    });

    return {
      totalInputGst,
      totalOutputGst,
      netPayable: totalOutputGst - totalInputGst,
      monthly: Array.from(monthlyMap.values()).sort((a,b) => new Date(a.month).getTime() - new Date(b.month).getTime()),
      parties: Array.from(partyMap.values()).sort((a,b) => b.total - a.total)
    };
  }, [files]);

  const availableMonths = useMemo(() => ['All', ...gstData.monthly.map(m => m.month)], [gstData]);
  
  const filteredParties = useMemo(() => {
    return gstData.parties.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [gstData.parties, searchTerm]);

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(gstData.monthly.map(m => ({
      Month: m.month,
      Input_IGST: m.input.igst,
      Input_CGST: m.input.cgst,
      Input_SGST: m.input.sgst,
      Total_Input: m.input.total,
      Output_IGST: m.output.igst,
      Output_CGST: m.output.cgst,
      Output_SGST: m.output.sgst,
      Total_Output: m.output.total,
      Net_GST: m.output.total - m.input.total
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Monthly_GST_Audit");
    XLSX.writeFile(wb, `GST_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const chartData = gstData.monthly.map(m => ({
    name: m.month,
    Input: m.input.total,
    Output: m.output.total,
    Net: m.output.total - m.input.total
  }));

  return (
    <div className="flex flex-col h-full bg-slate-50 min-h-screen animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-40 shadow-sm print:hidden">
        <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-900 text-white rounded-2xl shadow-xl">
              <Receipt size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 uppercase tracking-tighter">GST Intelligence & Audit</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest leading-none">Global Tax Reconciliation Master</span>
                <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 rounded text-[7px] font-black uppercase border border-emerald-100 flex items-center gap-1">
                  <ShieldCheck size={8} /> Audited from Ledger
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
             <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 shadow-inner">
                <Calendar size={14} className="text-slate-400" />
                <select className="bg-transparent text-[9px] font-black uppercase tracking-widest outline-none cursor-pointer" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
                   {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
             </div>
             <button onClick={handleExport} className="px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm flex items-center gap-2">
                <Download size={14} /> Excel
             </button>
             <button onClick={() => window.print()} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg flex items-center gap-2">
                <Printer size={14} /> Reports
             </button>
          </div>
        </div>
      </div>

      <div className="p-8 max-w-[1600px] mx-auto w-full space-y-8">
        {/* Global Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="bg-indigo-900 p-6 rounded-3xl text-white shadow-2xl relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 text-white/5 group-hover:scale-110 transition-transform duration-700">
                 <ShoppingBag size={120} />
              </div>
              <p className="text-[9px] font-black uppercase text-indigo-400 tracking-[0.2em] mb-4">Total Output Tax (Sales)</p>
              <h3 className="text-3xl font-black font-mono tracking-tighter mb-2">₹{gstData.totalOutputGst.toLocaleString()}</h3>
              <p className="text-[8px] font-bold text-indigo-500 uppercase">Derived from Invoices - Credit Notes</p>
           </div>

           <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 text-slate-50 group-hover:scale-110 transition-transform duration-700">
                 <Truck size={120} />
              </div>
              <p className="text-[9px] font-black uppercase text-slate-400 tracking-[0.2em] mb-4">Input Tax Credit (ITC)</p>
              <h3 className="text-3xl font-black font-mono tracking-tighter mb-2 text-slate-900">₹{gstData.totalInputGst.toLocaleString()}</h3>
              <p className="text-[8px] font-bold text-slate-400 uppercase">Input GST Claimable from Purchases</p>
           </div>

           <div className={`p-6 rounded-3xl shadow-2xl relative overflow-hidden group border-2 ${gstData.netPayable >= 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
              <p className={`text-[9px] font-black uppercase tracking-[0.2em] mb-4 ${gstData.netPayable >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {gstData.netPayable >= 0 ? 'Net Tax Payable (Liability)' : 'Net Tax Surplus (Refundable)'}
              </p>
              <h3 className={`text-3xl font-black font-mono tracking-tighter mb-2 ${gstData.netPayable >= 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                ₹{Math.abs(gstData.netPayable).toLocaleString()}
              </h3>
              <p className={`text-[8px] font-bold uppercase ${gstData.netPayable >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {gstData.netPayable >= 0 ? 'Payable to Government' : 'Carried Forward Credit'}
              </p>
           </div>
        </div>

        {/* Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
           {/* Chart */}
           <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                 <div>
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Tax Reconciliation Trends</h3>
                    <p className="text-[8px] text-slate-400 font-bold uppercase mt-1">Input vs Output comparison across months</p>
                 </div>
                 <PieChart size={18} className="text-indigo-600" />
              </div>
              <div className="h-[350px]">
                 <ResponsiveContainer width="100%" height="100%">
                   <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorInput" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorOutput" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 900, fill: '#64748b'}} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                      <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px rgba(0,0,0,0.1)' }} />
                      <Legend verticalAlign="top" height={36}/>
                      <Area type="monotone" dataKey="Input" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorInput)" />
                      <Area type="monotone" dataKey="Output" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorOutput)" />
                   </AreaChart>
                 </ResponsiveContainer>
              </div>
           </div>

           {/* Monthly Audit Table */}
           <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
                 <div>
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Monthly Tax Compliance Audit</h3>
                    <p className="text-[8px] text-slate-400 font-bold uppercase mt-1">Component-wise reconciliation summary</p>
                 </div>
              </div>
              <div className="flex-1 overflow-auto custom-scrollbar">
                 <table className="w-full text-left">
                    <thead>
                       <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 bg-white sticky top-0">
                          <th className="px-8 py-4">Audit Period</th>
                          <th className="px-4 py-4 text-right">ITC (Input)</th>
                          <th className="px-4 py-4 text-right">Output Tax</th>
                          <th className="px-8 py-4 text-right bg-slate-50 text-slate-900">Net Variance</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                       {gstData.monthly.map((m, i) => {
                         const net = m.output.total - m.input.total;
                         return (
                           <tr key={i} className="hover:bg-slate-50 transition-colors group">
                              <td className="px-8 py-4">
                                 <span className="text-[10px] font-black text-slate-900 uppercase">{m.month}</span>
                              </td>
                              <td className="px-4 py-4 text-right">
                                 <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-black text-slate-700 font-mono">₹{m.input.total.toLocaleString()}</span>
                                    <span className="text-[7px] text-slate-400 font-bold uppercase">IGST: ₹{m.input.igst.toLocaleString()}</span>
                                 </div>
                              </td>
                              <td className="px-4 py-4 text-right">
                                 <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-black text-slate-700 font-mono">₹{m.output.total.toLocaleString()}</span>
                                    <span className="text-[7px] text-slate-400 font-bold uppercase">IGST: ₹{m.output.igst.toLocaleString()}</span>
                                 </div>
                              </td>
                              <td className="px-8 py-4 text-right font-mono bg-slate-50/50">
                                 <span className={`text-[11px] font-black ${net > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {net > 0 ? '+' : '-'}₹{Math.abs(net).toLocaleString()}
                                 </span>
                              </td>
                           </tr>
                         );
                       })}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>

        {/* Party-wise Tax Breakdown */}
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
           <div className="px-8 py-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                 <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Party-wise Tax Contribution Ledger</h3>
                 <p className="text-[8px] text-slate-400 font-bold uppercase mt-1">Top entities by GST volume impact</p>
              </div>
              <div className="relative group">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                 <input 
                    type="text"
                    placeholder="Search Party / Entity..."
                    className="pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl text-[10px] font-black uppercase tracking-widest w-full md:w-80 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white transition-all outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                 />
              </div>
           </div>
           
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                 <thead>
                    <tr className="text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 bg-slate-50/30">
                       <th className="px-8 py-4">Entity Identity</th>
                       <th className="px-4 py-4">Flow Type</th>
                       <th className="px-4 py-4 text-right">IGST (Inter-state)</th>
                       <th className="px-4 py-4 text-right">CGST/SGST (Intra)</th>
                       <th className="px-8 py-4 text-right font-black text-slate-900">Aggregate GST</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    {filteredParties.slice(0, 50).map((p, i) => (
                       <tr key={i} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-8 py-4">
                             <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black border ${p.type === 'INPUT' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                                   {p.name.charAt(0)}
                                </div>
                                <span className="text-[10px] font-black text-slate-800 uppercase tracking-tight">{p.name}</span>
                             </div>
                          </td>
                          <td className="px-4 py-4">
                             <span className={`px-2 py-0.5 rounded text-[7px] font-black uppercase tracking-widest border ${p.type === 'INPUT' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                                {p.type === 'INPUT' ? 'ITC (Supplier)' : 'Output (Customer)'}
                             </span>
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-[10px] text-slate-500">₹{p.igst.toLocaleString()}</td>
                          <td className="px-4 py-4 text-right font-mono text-[10px] text-slate-500">₹{(p.cgst + p.sgst).toLocaleString()}</td>
                          <td className="px-8 py-4 text-right font-mono text-[11px] font-black text-slate-900 group-hover:text-indigo-600">
                             ₹{p.total.toLocaleString()}
                          </td>
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>

        {/* Audit Methodology Disclaimer */}
        <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white/90">
           <div className="flex items-center gap-3 mb-6">
              <Info size={20} className="text-indigo-400" />
              <h4 className="text-[11px] font-black uppercase tracking-[0.2em]">Audit Logic Methodology</h4>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-3">
                 <p className="text-[10px] font-black text-indigo-300 uppercase">Input Tax Reconciliation</p>
                 <p className="text-[8px] text-slate-400 leading-relaxed font-bold uppercase">ITC values are derived from Zoho Purchase Bills. Vendor Credit Notes are subtracted to maintain net input accuracy for GSTR-3B filings.</p>
              </div>
              <div className="space-y-3">
                 <p className="text-[10px] font-black text-emerald-300 uppercase">Output Tax Aggregation</p>
                 <p className="text-[8px] text-slate-400 leading-relaxed font-bold uppercase">Sales GST is aggregated from Zoho Invoices. Sales Returns (Credit Notes) are deducted to calculate final tax liability for the month.</p>
              </div>
              <div className="space-y-3">
                 <p className="text-[10px] font-black text-rose-300 uppercase">Entity Classification</p>
                 <p className="text-[8px] text-slate-500 leading-relaxed font-bold uppercase">Inter-state vs Intra-state classification is based on the presence of IGST vs CGST/SGST components in the source accounting records.</p>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default GSTReportView;
