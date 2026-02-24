
import React, { useState, useMemo, useEffect } from 'react';
import { FileState } from '../types';
import { 
  FileText, CreditCard, ShoppingBag, Truck, Search, 
  Database, ChevronLeft, ChevronRight, ChevronsLeft, 
  ChevronsRight, PieChart, FileSpreadsheet, Table as TableIcon,
  Calendar, CheckCircle2, Receipt, Columns, ListFilter, AlertCircle,
  Activity, LayoutGrid, BarChart3, ArrowRight, Zap, Target
} from 'lucide-react';

interface ZohoReportViewProps {
  files: FileState;
  isAjioMode?: boolean;
  labels?: {
    invoices?: string;
    creditNotes?: string;
    bills?: string;
    vendorCredits?: string;
    statement?: string;
  };
}

const PRIORITY_HEADERS = [
  'DT', 'REFERENCE', 'VENDORCODE', 'DOCDATE', 'DOCNO', 'PONO', 'PHOBJID', 
  'FISCALYEAR', 'AMOUNT', 'CURRENCY', 'DUEDATE', 'DD', 'CLEARINGDOC', 
  'CLEARINGDOCUMENTDATE', 'UTRNO', 'TEXT', 'PAYMENTBLOCK', 'TYPE', 'CITY', 'CLIENT'
];

const ZohoReportView: React.FC<ZohoReportViewProps> = ({ files, labels, isAjioMode }) => {
  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'creditNotes' | 'bills' | 'vendorCredits' | 'statement'>('statement');
  const [viewMode, setViewMode] = useState<'detail' | 'summary'>('detail');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const currentData = useMemo(() => {
    const data = {
      invoices: files.zohoInvoices || [],
      creditNotes: files.zohoCreditNotes || [],
      bills: files.zohoBills || [],
      vendorCredits: files.zohoVendorCredits || [],
      statement: files.zohoStatement || []
    }[activeSubTab];
    return Array.isArray(data) ? data : [];
  }, [activeSubTab, files]);

  // TYPE INTELLIGENCE SUMMARY ENGINE
  const typeSummary = useMemo(() => {
    if (currentData.length === 0) return [];
    
    const summaryMap = new Map<string, { count: number, amount: number }>();
    
    currentData.forEach(row => {
      // Find the "Type" column dynamically
      const typeKey = Object.keys(row).find(k => 
        k.toUpperCase() === 'TYPE' || 
        k.toUpperCase() === 'DOC. TYPE' || 
        k.toUpperCase() === 'BL. ART' || 
        k.toUpperCase() === 'BL.ART' ||
        k.toUpperCase() === 'DOCUMENT TYPE'
      );
      
      const typeValue = typeKey ? String(row[typeKey] || 'OTHER').toUpperCase() : 'UNDEFINED';
      const amount = parseNum(row.AMOUNT || row.Amount || row.Total || row['Amount in local currency'] || 0);
      
      const curr = summaryMap.get(typeValue) || { count: 0, amount: 0 };
      curr.count += 1;
      curr.amount += amount;
      summaryMap.set(typeValue, curr);
    });

    return Array.from(summaryMap.entries())
      .map(([type, stats]) => ({
        type,
        count: stats.count,
        amount: stats.amount,
        percent: (stats.count / currentData.length) * 100
      }))
      .sort((a, b) => b.count - a.count);
  }, [currentData]);

  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return currentData;
    const s = searchTerm.toLowerCase().trim();
    return currentData.filter(item => 
      Object.values(item).some(val => String(val).toLowerCase().includes(s))
    );
  }, [currentData, searchTerm]);

  const detailHeaders = useMemo(() => {
    if (currentData.length === 0) return [];
    const headerSet = new Set<string>();
    
    // FULL DATASET DISCOVERY
    for (let i = 0; i < currentData.length; i++) {
      const keys = Object.keys(currentData[i]);
      for (let k = 0; k < keys.length; k++) {
        if (!keys[k].startsWith('_')) {
          headerSet.add(keys[k]);
        }
      }
    }

    const foundHeaders = Array.from(headerSet);

    return foundHeaders.sort((a, b) => {
      const aIdx = PRIORITY_HEADERS.findIndex(h => a.toUpperCase() === h);
      const bIdx = PRIORITY_HEADERS.findIndex(h => b.toUpperCase() === h);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [currentData]);

  useEffect(() => { 
    setCurrentPage(1); 
  }, [searchTerm, activeSubTab, viewMode]);

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const subTabs = [
    { id: 'statement', label: labels?.statement || 'Statement', icon: FileSpreadsheet, count: (files.zohoStatement || []).length },
    { id: 'invoices', label: labels?.invoices || 'Invoices', icon: FileText, count: (files.zohoInvoices || []).length },
    { id: 'creditNotes', label: labels?.creditNotes || 'Credit Notes', icon: CreditCard, count: (files.zohoCreditNotes || []).length },
    { id: 'bills', label: labels?.bills || 'Bills / SOA', icon: ShoppingBag, count: (files.zohoBills || []).length },
    ...(!isAjioMode ? [{ id: 'vendorCredits', label: labels?.vendorCredits || 'Vendor Credits', icon: Truck, count: (files.zohoVendorCredits || []).length }] : [])
  ];

  const handleTypeSelect = (type: string) => {
    setSearchTerm(type);
    setViewMode('detail');
  };

  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden dark:bg-slate-950 transition-colors duration-300">
      {/* Tab Navigation */}
      <div className="bg-[#F8FAFC] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-0 flex items-center justify-between shadow-sm shrink-0">
        <div className="flex overflow-x-auto no-scrollbar">
          {subTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveSubTab(tab.id as any); setSearchTerm(''); setViewMode('detail'); }}
              className={`px-6 py-4 flex items-center gap-2 border-b-2 transition-all shrink-0 ${activeSubTab === tab.id ? 'border-indigo-600 text-indigo-700 bg-white dark:bg-slate-800 dark:text-white' : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}
            >
              <tab.icon size={12} />
              <span className="text-[10px] font-black tracking-widest uppercase">{tab.label}</span>
              <div className="ml-2 px-1.5 py-0.5 rounded-none text-[8px] font-black bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">{tab.count.toLocaleString()}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 pr-6 py-2 shrink-0">
          {/* Detail vs Summary Toggle */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-none border border-slate-200 dark:border-slate-700 shadow-inner">
            <button 
              onClick={() => setViewMode('detail')}
              className={`px-4 py-1.5 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest transition-all ${viewMode === 'detail' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}
            >
              <LayoutGrid size={10} /> Detail
            </button>
            <button 
              onClick={() => setViewMode('summary')}
              className={`px-4 py-1.5 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest transition-all ${viewMode === 'summary' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm' : 'text-slate-400'}`}
            >
              <BarChart3 size={10} /> Type Summary
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
            <input 
              type="text" 
              placeholder="Search Large Matrix..." 
              className="pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-black uppercase focus:border-indigo-500 w-48 lg:w-64 dark:text-white shadow-sm" 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col relative">
        <div className="flex-1 overflow-hidden flex flex-col bg-white dark:bg-slate-950">
          {/* Information Bar */}
          <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex justify-between items-center shrink-0">
             <div className="flex items-center gap-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-900 dark:text-white">Audit Matrix Terminal</span>
                <div className="flex gap-2">
                   <span className="text-[9px] font-black text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:text-indigo-400 px-2 py-1 uppercase border border-indigo-100 dark:border-indigo-800">{detailHeaders.length} Full Columns</span>
                   <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 dark:text-emerald-400 px-2 py-1 uppercase border border-emerald-100 dark:border-emerald-800 flex items-center gap-1"><Activity size={10} /> {currentData.length.toLocaleString()} Records Active</span>
                </div>
             </div>
             <div className="flex items-center gap-2 text-[8px] font-black text-slate-400 uppercase tracking-widest">
                <ListFilter size={10} /> 
                {viewMode === 'detail' 
                  ? `Showing ${paginatedData.length.toLocaleString()} of ${filteredData.length.toLocaleString()} records`
                  : `Aggregated ${typeSummary.length} Unique Document Types`
                }
             </div>
          </div>
          
          <div className="flex-1 overflow-auto custom-scrollbar-matrix relative shadow-inner p-6">
            {viewMode === 'detail' ? (
              /* DETAIL TABLE VIEW */
              paginatedData.length > 0 ? (
                <table className="w-full text-left border-collapse table-auto min-w-full">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-[-24px] z-20 shadow-md">
                      <th className="px-4 py-4 text-[9px] font-black text-slate-400 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-16 text-center sticky left-0 z-30 shadow-[5px_0_10px_-5px_rgba(0,0,0,0.1)]">ROW</th>
                      {detailHeaders.map(header => {
                        const upper = header.toUpperCase();
                        const isSticky = upper === 'CLEARINGDOC' || upper === 'PHOBJID' || upper === 'UTRNO';
                        return (
                          <th 
                            key={header} 
                            className={`px-5 py-4 text-[9px] font-black text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap uppercase tracking-widest min-w-[220px] ${isSticky ? 'sticky left-16 z-30 shadow-[5px_0_10px_-5px_rgba(0,0,0,0.1)]' : ''}`}
                          >
                            {header}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
                    {paginatedData.map((row, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/40 dark:hover:bg-indigo-900/20 transition-colors group">
                        <td className="px-4 py-3 text-[9px] font-black text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-slate-800 text-center sticky left-0 bg-white dark:bg-slate-950 group-hover:bg-indigo-50 transition-colors z-20 shadow-[5px_0_10px_-5px_rgba(0,0,0,0.1)]">
                          {((currentPage - 1) * pageSize) + idx + 1}
                        </td>
                        {detailHeaders.map(header => {
                          const upper = header.toUpperCase();
                          const isSticky = upper === 'CLEARINGDOC' || upper === 'PHOBJID' || upper === 'UTRNO';
                          return (
                            <td 
                              key={header} 
                              className={`px-5 py-3 border-r border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap uppercase tracking-tight font-mono ${isSticky ? 'sticky left-16 bg-white dark:bg-slate-950 group-hover:bg-indigo-50 z-20 shadow-[5px_0_10px_-5px_rgba(0,0,0,0.1)]' : ''}`}
                            >
                              {row[header] !== undefined && row[header] !== null && row[header] !== "" ? String(row[header]) : "---"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-200 dark:text-slate-800 gap-4">
                  <FileSpreadsheet size={80} strokeWidth={0.5} className="opacity-20" />
                  <p className="text-[12px] font-black tracking-widest uppercase opacity-20 text-center">Empty Matrix Registry</p>
                </div>
              )
            ) : (
              /* TYPE SUMMARY VIEW */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-500">
                {typeSummary.map((item, idx) => (
                  <div 
                    key={item.type} 
                    onClick={() => handleTypeSelect(item.type)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-none shadow-sm hover:border-indigo-500 hover:shadow-xl transition-all cursor-pointer group flex flex-col justify-between h-48 relative overflow-hidden"
                  >
                    <div className="absolute right-[-10px] top-[-10px] opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
                      <Zap size={100} />
                    </div>
                    
                    <div className="flex justify-between items-start">
                       <div className="flex flex-col gap-1">
                          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Document Type Node</span>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">{item.type}</h3>
                       </div>
                       <div className="p-1.5 bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                          <Target size={14} />
                       </div>
                    </div>

                    <div className="space-y-4">
                       <div className="flex justify-between items-end">
                          <div>
                             <p className="text-[10px] font-black text-slate-900 dark:text-white font-mono">{item.count.toLocaleString()} Records</p>
                             <div className="h-1 w-24 bg-slate-100 dark:bg-slate-800 mt-1">
                                <div className="h-full bg-indigo-600" style={{ width: `${item.percent}%` }}></div>
                             </div>
                          </div>
                          <div className="text-right">
                             <p className="text-[7px] font-black text-slate-400 uppercase tracking-widest">Impact Factor</p>
                             <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400">{item.percent.toFixed(2)}%</p>
                          </div>
                       </div>
                       
                       <div className="pt-3 border-t border-slate-50 dark:border-slate-800 flex justify-between items-center">
                          <p className="text-base font-black font-mono text-slate-900 dark:text-white">₹{item.amount.toLocaleString()}</p>
                          <ArrowRight size={14} className="text-slate-200 group-hover:text-indigo-600 transform group-hover:translate-x-1 transition-all" />
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {filteredData.length > 0 && viewMode === 'detail' && (
        <div className="px-8 py-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center gap-4 shrink-0 shadow-2xl z-40">
          <div className="flex items-center gap-3">
            <span className="text-[9px] font-black text-slate-400 uppercase">Page Size:</span>
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="text-[10px] font-black border border-slate-200 dark:border-slate-700 rounded-none px-3 py-1.5 bg-slate-50 dark:bg-slate-800 dark:text-white cursor-pointer outline-none">
              <option value={100}>100 Rows</option>
              <option value={500}>500 Rows</option>
              <option value={1000}>1000 Rows</option>
              <option value={5000}>5000 Rows</option>
              <option value={10000}>10,000 Rows</option>
            </select>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-3"></div>
            <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">{filteredData.length.toLocaleString()} Massive Dataset Stream Active</span>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-20 hover:bg-indigo-600 hover:text-white transition-all"><ChevronsLeft size={14}/></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-20 hover:bg-indigo-600 hover:text-white transition-all"><ChevronLeft size={14}/></button>
            <div className="px-6 py-2 bg-slate-900 text-white dark:bg-slate-800 text-[10px] font-black uppercase tracking-widest border border-slate-900 dark:border-slate-700 min-w-[160px] text-center shadow-lg">PAGE {currentPage} OF {totalPages}</div>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-20 hover:bg-indigo-600 hover:text-white transition-all"><ChevronRight size={14}/></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-20 hover:bg-indigo-600 hover:text-white transition-all"><ChevronsRight size={14}/></button>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar-matrix::-webkit-scrollbar { width: 10px; height: 10px; }
        .custom-scrollbar-matrix::-webkit-scrollbar-track { background: #F1F5F9; }
        .custom-scrollbar-matrix::-webkit-scrollbar-thumb { background: #6366f1; border-radius: 0; border: 2px solid white; }
        .dark .custom-scrollbar-matrix::-webkit-scrollbar-thumb { border: 2px solid #0f172a; }
        .dark .custom-scrollbar-matrix::-webkit-scrollbar-track { background: #0f172a; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
};

export default ZohoReportView;
