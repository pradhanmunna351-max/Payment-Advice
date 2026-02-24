import React, { useState, useMemo, useEffect } from 'react';
import { 
  Download, 
  Calendar, 
  FileText,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
  FileBox,
  CreditCard,
  ShoppingBag,
  Zap,
  Filter,
  CheckSquare,
  Square,
  RefreshCw,
  ChevronDown,
  Layers,
  FileCheck,
  Briefcase,
  AlertCircle,
  Archive,
  Search,
  History,
  TrendingUp,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  ExternalLink,
  PieChart,
  FileArchive,
  BarChart3,
  UserCheck,
  Truck
} from 'lucide-react';

interface ReportType {
    id: string;
    name: string;
    icon: any;
    desc: string;
    metrics: string[];
    color: string;
    sources: string[];
}

const REPORT_TYPES: ReportType[] = [
  { 
    id: 'sales', 
    name: 'Sales & Revenue', 
    icon: ShoppingBag, 
    desc: 'Order lifecycle, channel performance, and gross margins.',
    metrics: ['Gross Sales', 'Net Sales', 'Returns %', 'RTO %', 'Tax Collected', 'Margin / Commission', 'Units Sold'],
    color: 'blue',
    sources: ['Seller Orders', 'Sales Revenue']
  },
  { 
    id: 'party_analysis', 
    name: 'Party Analysis', 
    icon: UserCheck, 
    desc: 'Vendor ledger reconciliation from Zoho Bills & Vendor Credits.',
    metrics: ['Gross Purchase', 'Vendor Credits', 'Net Payable', 'Tax Component (ITC)', 'Payment Status', 'Bill Count', 'Credit History'],
    color: 'emerald',
    sources: ['Zoho Bills', 'Zoho Vendor Credits']
  },
  { 
    id: 'inventory', 
    name: 'Inventory Ledger', 
    icon: FileBox, 
    desc: 'Stock in-hand, bin locations, and inventory valuation.',
    metrics: ['Opening Stock', 'Closing Stock', 'Inward Qty', 'Outward Qty', 'Bad Inventory', 'Bin Utilization'],
    color: 'amber',
    sources: ['Inventory Report']
  },
  { 
    id: 'returns', 
    name: 'Returns & RTO', 
    icon: RefreshCw, 
    desc: 'Return tracking, QC status, and marketplace SPF claims.',
    metrics: ['Reverse Log', 'Courier Claims', 'Damaged Qty', 'Restock Rate', 'RTO Penalty'],
    color: 'rose',
    sources: ['Seller Returns', 'Returns Report']
  }
];

const Reports = () => {
  const [selectedReportId, setSelectedReportId] = useState('sales');
  const [exportFormat, setExportFormat] = useState<'csv' | 'excel' | 'pdf'>('excel');
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedMetrics, setSelectedMetrics] = useState<Set<string>>(new Set());

  const activeReport = useMemo(() => 
    REPORT_TYPES.find(r => r.id === selectedReportId) || REPORT_TYPES[0]
  , [selectedReportId]);

  useEffect(() => {
    if (activeReport) {
      setSelectedMetrics(new Set(activeReport.metrics));
    }
  }, [selectedReportId, activeReport]);

  const toggleMetric = (metric: string) => {
    const newMetrics = new Set(selectedMetrics);
    if (newMetrics.has(metric)) newMetrics.delete(metric);
    else newMetrics.add(metric);
    setSelectedMetrics(newMetrics);
  };

  const handleBuildReport = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      alert(`${activeReport.name} generated successfully in ${exportFormat.toUpperCase()} format.`);
    }, 2000);
  };

  return (
    <div className="p-3 h-[calc(100vh-64px)] overflow-hidden flex flex-col bg-[#F3F6F9] dark:bg-[#051F20] font-sans">
      
      {/* TOP HEADER REMOVED PER REQUEST */}

      <div className="flex-1 flex gap-3 overflow-hidden">
        
        {/* COLUMN 1: REPORT LIBRARY */}
        <div className="w-56 shrink-0 flex flex-col gap-3 overflow-y-auto no-scrollbar">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none p-3 shadow-sm">
                <h3 className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Report Library</h3>
                <div className="space-y-0.5">
                    {REPORT_TYPES.map(report => (
                        <button 
                            key={report.id}
                            onClick={() => setSelectedReportId(report.id)}
                            className={`w-full flex items-center justify-between p-2 rounded-none transition-all ${selectedReportId === report.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 dark:text-gray-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                        >
                            <div className="flex items-center gap-2">
                                <report.icon size={12} className={selectedReportId === report.id ? 'text-white' : 'text-blue-500'} />
                                <span className="text-[9px] font-black uppercase tracking-tight">{report.name}</span>
                            </div>
                            <ChevronDown size={10} className={`transition-transform duration-300 ${selectedReportId === report.id ? 'rotate-0' : '-rotate-90 opacity-40'}`} />
                        </button>
                    ))}
                    <button className="w-full flex items-center gap-2 p-2 rounded-none text-slate-400 hover:bg-slate-50 transition-all border-t border-slate-50 mt-1">
                        <FileText size={12} />
                        <span className="text-[9px] font-black uppercase tracking-tight">Custom Report</span>
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none p-3 shadow-sm">
                <h3 className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Quick Filters</h3>
                <div className="space-y-2">
                    {['All Platforms', 'Myntra Only', 'Zoho Books Only'].map((bundle, i) => (
                        <div key={bundle} className="flex items-center justify-between group cursor-pointer px-1">
                            <div className="flex items-center gap-2">
                                <div className={`w-1 h-1 ${i === 0 ? 'bg-blue-500' : 'bg-slate-300'}`}></div>
                                <span className={`text-[8px] font-black uppercase tracking-tight ${i === 0 ? 'text-blue-600' : 'text-slate-400'}`}>{bundle}</span>
                            </div>
                            <div className={`w-2.5 h-2.5 border ${i === 0 ? 'border-blue-600 bg-blue-600' : 'border-slate-200'}`}></div>
                        </div>
                    ))}
                </div>
            </div>
        </div>

        {/* COLUMN 2: CONFIGURATION MAIN CARD */}
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-between items-center shrink-0">
                <div className="flex gap-3 items-center">
                    <div className="p-3 bg-slate-950 text-white rounded-none shadow-md">
                        <activeReport.icon size={20} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-sm font-black text-slate-900 dark:text-white tracking-tighter uppercase">{activeReport.name} Engine</h2>
                            <span className="bg-slate-50 text-slate-400 text-[7px] font-black uppercase px-1 py-0.5 rounded-none border border-slate-200">ACTIVE</span>
                        </div>
                        <p className="text-[9px] text-slate-400 font-medium uppercase tracking-tighter">{activeReport.desc}</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    {activeReport.sources.map(source => (
                        <span key={source} className="px-2 py-0.5 bg-blue-50 border border-blue-100 text-blue-600 text-[7px] font-black uppercase tracking-widest">Source: {source}</span>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* LEFT CONFIG */}
                    <div className="space-y-6">
                        <section className="space-y-3">
                            <div className="flex items-center gap-1.5 text-blue-600">
                                <Calendar size={12} />
                                <h4 className="text-[8px] font-black uppercase tracking-widest">Timeline Parameters</h4>
                            </div>
                            <div className="relative">
                                <select 
                                    value={dateRange}
                                    onChange={(e) => setDateRange(e.target.value)}
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none font-bold text-[10px] outline-none appearance-none cursor-pointer"
                                >
                                    <option>Last 30 Days</option>
                                    <option>Current Fiscal Month</option>
                                    <option>Previous Quarter</option>
                                    <option>Full Ledger Year</option>
                                </select>
                                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                            </div>
                        </section>

                        <section className="space-y-3">
                            <div className="flex items-center gap-1.5 text-blue-600">
                                <Filter size={12} />
                                <h4 className="text-[8px] font-black uppercase tracking-widest">Global Filters</h4>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {['Marketplace', 'Party Name', 'Document #', 'Region'].map((f) => (
                                    <div key={f} className="relative">
                                        <select className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none text-[8px] font-black uppercase tracking-widest outline-none appearance-none cursor-pointer">
                                            <option>{f}</option>
                                            <option>All Entries</option>
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" size={10} />
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="space-y-3">
                            <div className="flex items-center gap-1.5 text-emerald-600">
                                <CheckSquare size={12} />
                                <h4 className="text-[8px] font-black uppercase tracking-widest">Export Destination</h4>
                            </div>
                            <div className="flex gap-2">
                                {[
                                    { id: 'csv', icon: FileText, label: 'CSV' },
                                    { id: 'excel', icon: FileSpreadsheet, label: 'EXCEL' },
                                    { id: 'pdf', icon: FileArchive, label: 'AUDIT PDF' }
                                ].map((f) => (
                                    <button 
                                        key={f.id}
                                        onClick={() => setExportFormat(f.id as any)}
                                        className={`flex-1 py-2.5 px-3 rounded-none border flex items-center justify-center gap-2 transition-all ${exportFormat === f.id ? 'border-slate-900 bg-slate-950 text-white' : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'}`}
                                    >
                                        <f.icon size={10} />
                                        <span className="text-[8px] font-black uppercase tracking-widest">{f.label}</span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    </div>

                    {/* RIGHT CONFIG - METRIC CHECKBOXES */}
                    <div className="flex flex-col">
                        <div className="flex-1 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-none p-4">
                            <div className="flex justify-between items-center mb-4">
                                <div className="flex items-center gap-1.5 text-blue-600">
                                    <BarChart3 size={12} />
                                    <h4 className="text-[8px] font-black uppercase tracking-widest">Field Matrix</h4>
                                </div>
                                <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest cursor-pointer hover:text-blue-600 transition-colors">Select All</span>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-4">
                                {activeReport.metrics.map(metric => (
                                    <button 
                                        key={metric}
                                        onClick={() => toggleMetric(metric)}
                                        className="flex items-center gap-2.5 group text-left"
                                    >
                                        <div className={`transition-all ${selectedMetrics.has(metric) ? 'text-blue-600' : 'text-slate-200'}`}>
                                            {selectedMetrics.has(metric) ? <CheckSquare size={16} fill="currentColor" stroke="white" /> : <Square size={16} />}
                                        </div>
                                        <span className={`text-[9px] font-black uppercase tracking-tight transition-colors ${selectedMetrics.has(metric) ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>{metric}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/30 p-3 rounded-none">
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 bg-white dark:bg-slate-800 rounded-none flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-100"><CheckCircle2 size={14} /></div>
                                <div>
                                    <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest leading-none">Logic Ready</p>
                                    <p className="text-[7px] text-emerald-400 font-bold uppercase mt-0.5 tracking-tighter">Precision Node Active</p>
                                </div>
                            </div>
                            <button 
                                onClick={handleBuildReport}
                                disabled={isGenerating || selectedMetrics.size === 0}
                                className="px-5 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-none font-black text-[9px] uppercase tracking-[0.2em] shadow-md flex items-center gap-2 active:scale-95 transition-all hover:bg-black disabled:opacity-50"
                            >
                                {isGenerating ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />}
                                Build Report
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        {/* COLUMN 3: AUDIT HISTORY & INSIGHTS */}
        <div className="w-64 shrink-0 flex flex-col gap-3 overflow-y-auto no-scrollbar">
            {/* AUDIT HISTORY */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm flex flex-col h-[55%] overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50">
                    <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-tighter text-[10px]">Audit Registry</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                    {[
                        { name: 'PARTY_LEDGER_MAY.XLSX', time: '1h ago', size: '4.2 MB' },
                        { name: 'SALES_Q1_FINAL.ZIP', time: '5h ago', size: '142 MB' },
                        { name: 'INV_MASTER_DB.CSV', time: 'Yesterday', size: '890 KB' }
                    ].map((item, idx) => (
                        <div key={idx} className="p-2.5 bg-slate-50/50 dark:bg-slate-950/50 rounded-none border border-slate-100 dark:border-slate-800 group transition-all hover:border-blue-200">
                            <div className="flex items-start gap-2.5 mb-2.5">
                                <div className="p-1.5 bg-white dark:bg-slate-800 rounded-none text-slate-400 group-hover:text-blue-500 transition-all border border-slate-100 dark:border-slate-700 shadow-sm"><FileText size={12} /></div>
                                <div className="min-w-0">
                                    <h4 className="text-[9px] font-black text-slate-900 dark:text-white truncate uppercase tracking-tight leading-none">{item.name}</h4>
                                    <p className="text-[7px] text-slate-400 font-bold uppercase mt-1">{item.time}</p>
                                </div>
                            </div>
                            <button className="w-full py-1.5 bg-white dark:bg-slate-800 text-slate-500 hover:text-blue-600 rounded-none font-black text-[8px] uppercase flex items-center justify-center gap-1 shadow-sm transition-all active:scale-95 border border-slate-100 dark:border-slate-700">
                                <Download size={10} /> Get File
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* REPORT INSIGHTS */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm flex-1 p-4 flex flex-col gap-3">
                <h3 className="font-black text-slate-400 uppercase tracking-widest text-[8px] mb-1">Intelligence Node</h3>
                
                <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-none border border-emerald-100 dark:border-emerald-900/30 flex flex-col gap-2.5">
                    <div className="flex justify-between items-start">
                         <div className="flex items-center gap-1.5">
                            <TrendingUp size={10} className="text-emerald-600" />
                            <span className="text-[8px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-tight">GROWTH SIGNAL</span>
                         </div>
                         <ArrowUpRight size={10} className="text-emerald-500" />
                    </div>
                    <p className="text-[8px] text-emerald-800/70 dark:text-emerald-500/70 font-bold leading-relaxed uppercase tracking-widest">
                        Revenue +12.4% last month. High variance in Myntra node detected.
                    </p>
                    <div className="flex gap-1">
                        <span className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded-none text-[6px] font-black text-emerald-600 border border-emerald-100 uppercase">AMAZON</span>
                        <span className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded-none text-[6px] font-black text-emerald-600 border border-emerald-100 uppercase">PEAK</span>
                    </div>
                </div>

                <div className="mt-auto">
                    <button className="w-full py-2.5 border border-slate-100 dark:border-slate-800 rounded-none text-[8px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5">
                        Audit Depth <ChevronRight size={10} />
                    </button>
                </div>
            </div>
        </div>

      </div>

      <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 2px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #6366f122; border-radius: 0; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #6366f144; }
          .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
};

export default Reports;