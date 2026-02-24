
import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, Undo2, ArrowRightLeft, Database, AlertCircle, 
  CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, 
  ChevronsRight, FileSpreadsheet, Printer, HelpCircle 
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface MarketReturnsVsZohoViewProps {
  returnsData: any[];
  zohoCreditNotes: any[];
}

const MarketReturnsVsZohoView: React.FC<MarketReturnsVsZohoViewProps> = ({ returnsData, zohoCreditNotes }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const reconciledReport = useMemo(() => {
    // 1. Group Myntra Returns by Order Line ID
    const myntraReturnsMap = new Map<string, {
      order_line_id: string;
      return_type: string;
      return_status: string;
      count: number;
    }>();

    returnsData.forEach(item => {
      const key = item.order_line_id?.toString().trim();
      if (!key) return;

      const current = myntraReturnsMap.get(key) || {
        order_line_id: key,
        return_type: item.type || item.return_type || 'N/A',
        return_status: item.status || item.return_status || 'N/A',
        count: 0
      };

      current.count += 1;
      myntraReturnsMap.set(key, current);
    });

    // 2. Map Zoho Credit Notes by Reference Number (Common field with Order Line ID)
    const zohoMap = new Map<string, any>();
    zohoCreditNotes.forEach(note => {
      const ref = note.reference_number?.toString().trim();
      if (ref) zohoMap.set(ref, note);
    });

    // 3. Compare and Generate Report
    const results: any[] = [];
    myntraReturnsMap.forEach((mValue, key) => {
      const zohoMatch = zohoMap.get(key);
      const parseZ = (val: any) => parseFloat(val?.toString().replace(/[^\d.-]/g, '') || '0');

      results.push({
        myntra: mValue,
        zoho: zohoMatch ? {
          credit_note_number: zohoMatch.credit_note_number,
          date: zohoMatch.date || zohoMatch.credit_note_date,
          total: parseZ(zohoMatch.bcy_total || zohoMatch.total),
          customer_name: zohoMatch.customer_name
        } : null,
        status: !zohoMatch ? 'PENDING_ACCOUNTING' : 'MATCHED'
      });
    });

    return results;
  }, [returnsData, zohoCreditNotes]);

  const filteredResults = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    if (!s) return reconciledReport;
    return reconciledReport.filter(res => 
      res.myntra.order_line_id.toLowerCase().includes(s) ||
      (res.zoho?.credit_note_number?.toLowerCase().includes(s)) ||
      (res.zoho?.customer_name?.toLowerCase().includes(s))
    );
  }, [reconciledReport, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredResults.length / pageSize);
  const paginatedResults = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredResults.slice(start, start + pageSize);
  }, [filteredResults, currentPage, pageSize]);

  const stats = useMemo(() => {
    const matched = filteredResults.filter(r => r.status === 'MATCHED').length;
    const totalValue = filteredResults.reduce((sum, r) => sum + (r.zoho?.total || 0), 0);
    return {
      total: filteredResults.length,
      matched,
      missing: filteredResults.length - matched,
      totalValue
    };
  }, [filteredResults]);

  const handleExportExcel = () => {
    if (filteredResults.length === 0) return;
    const exportData = filteredResults.map(row => ({
      'Marketplace Order Line ID': row.myntra.order_line_id,
      'Return Type': row.myntra.return_type,
      'Return Status': row.myntra.return_status,
      'Zoho Credit Note #': row.zoho?.credit_note_number || 'N/A',
      'Zoho Date': row.zoho?.date || 'N/A',
      'Zoho Credit Total': row.zoho?.total || 0,
      'Audit Status': row.status.replace(/_/g, ' ')
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Returns_Audit_Ledger");
    XLSX.writeFile(workbook, `Returns_Recon_Audit_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handlePrintPDF = () => {
    setTimeout(() => {
      window.print();
    }, 200);
  };

  return (
    <div className="flex flex-col h-full bg-white print:p-0">
      {/* Print-Only Header */}
      <div className="hidden print:block p-8 border-b-4 border-orange-500 mb-8">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-900">Returns Reconciliation Statement</h1>
            <p className="text-xs font-bold text-slate-500 uppercase mt-2 italic tracking-widest">Marketplace Returns vs. Accounting Credit Notes • {new Date().toLocaleDateString()}</p>
          </div>
          <div className="text-right">
            <div className="bg-orange-600 text-white p-5 rounded-2xl shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-orange-100 mb-1">Total Matched Returns Value</p>
              <p className="text-3xl font-black font-mono">₹{stats.totalValue.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-8 mt-8">
            <div className="border-l-2 border-slate-200 pl-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Myntra Returns</p>
                <p className="text-lg font-black text-slate-700">{stats.total.toLocaleString()}</p>
            </div>
            <div className="border-l-2 border-slate-200 pl-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Matched Credits</p>
                <p className="text-lg font-black text-emerald-600">{stats.matched.toLocaleString()}</p>
            </div>
            <div className="border-l-2 border-slate-200 pl-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Missing from Zoho</p>
                <p className="text-lg font-black text-rose-600">{stats.missing.toLocaleString()}</p>
            </div>
        </div>
      </div>

      <div className="bg-white border-b border-slate-200 px-6 py-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3 shrink-0">
            <div className="p-2.5 bg-orange-600 text-white rounded-xl shadow-lg shadow-orange-100">
              <Undo2 size={20} />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none">Marketplace Returns vs Zoho</h3>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest">Mapping: order_line_id == reference_number</span>
                <HelpCircle size={10} className="text-slate-300" />
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
              <input 
                type="text"
                placeholder="Search Return ID or Note #..."
                className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[10px] font-black uppercase w-full sm:w-56 shadow-sm focus:ring-2 focus:ring-orange-500/20 outline-none transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleExportExcel} 
                className="flex-1 sm:flex-none p-2 bg-white text-emerald-600 border border-emerald-100 rounded-xl flex items-center justify-center gap-2 px-4 h-9 shadow-sm hover:bg-emerald-50 transition-all active:scale-95"
              >
                <FileSpreadsheet size={16} />
                <span className="text-[10px] font-black uppercase whitespace-nowrap">Excel</span>
              </button>
              <button 
                onClick={handlePrintPDF} 
                className="flex-1 sm:flex-none p-2 bg-slate-900 text-white rounded-xl flex items-center justify-center gap-2 px-4 h-9 shadow-md hover:bg-black transition-all active:scale-95"
              >
                <Printer size={16} />
                <span className="text-[10px] font-black uppercase whitespace-nowrap">Audit PDF</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-200">
            <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">Return Count</p>
            <p className="text-xl font-black text-slate-900 leading-none">{stats.total.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-500">
            <p className="text-[9px] text-emerald-600 font-black uppercase tracking-widest mb-1">Matched Credits</p>
            <p className="text-xl font-black text-slate-900 leading-none">{stats.matched.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-rose-500">
            <p className="text-[9px] text-rose-600 font-black uppercase tracking-widest mb-1">Pending Zoho</p>
            <p className="text-xl font-black text-rose-700 leading-none">{stats.missing.toLocaleString()}</p>
          </div>
          <div className="bg-orange-600 p-4 rounded-2xl shadow-xl shadow-orange-100 flex flex-col justify-center">
            <p className="text-[9px] text-orange-100 font-black uppercase tracking-widest mb-1">Audited Return Value</p>
            <p className="text-xl font-black text-white font-mono">₹{stats.totalValue.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto custom-scrollbar flex-1 print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[1400px] print:min-w-full">
          <thead>
            <tr className="bg-white border-b border-slate-200 sticky top-0 z-10 print:static print:bg-slate-50">
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 print:text-slate-900 print:bg-slate-100">Audit Status</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 print:text-slate-900 print:bg-slate-100">Marketplace ID</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 print:text-slate-900 print:bg-slate-100">Return Details</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-orange-50/30 print:text-slate-900 print:bg-orange-50">Zoho Credit Note</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-orange-50/30 print:text-slate-900 print:bg-orange-50">Credit Date</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-900 text-white text-right print:bg-slate-900 print:text-white">Refund Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[10px] print:text-[10px]">
            {paginatedResults.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-40 text-center text-slate-300 uppercase font-black tracking-widest">Awaiting Return & Credit Note Reports...</td></tr>
            ) : (
              paginatedResults.map((row, idx) => (
                <tr key={idx} className="hover:bg-orange-50/20 transition-colors align-top print:break-inside-avoid print:bg-white">
                  <td className="px-6 py-6 print:py-3">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-black uppercase border ${
                      row.status === 'MATCHED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'
                    }`}>
                      {row.status === 'MATCHED' ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                      {row.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-6 print:py-3">
                    <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{row.myntra.order_line_id}</span>
                        <span className="text-[8px] text-slate-400 font-bold uppercase">Myntra Reference</span>
                    </div>
                  </td>
                  <td className="px-6 py-6 print:py-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-black text-slate-700 uppercase">{row.myntra.return_type}</span>
                      <span className="text-[8px] text-slate-400 font-bold uppercase italic">{row.myntra.return_status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-6 bg-orange-50/5 print:bg-white print:py-3">
                    {row.zoho ? (
                        <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-black text-orange-700 uppercase">{row.zoho.credit_note_number}</span>
                            <span className="text-[8px] text-slate-400 font-bold uppercase">{row.zoho.customer_name}</span>
                        </div>
                    ) : (
                        <span className="text-[9px] text-slate-300 italic uppercase font-black">Missing Credit Note</span>
                    )}
                  </td>
                  <td className="px-6 py-6 bg-orange-50/5 print:bg-white print:py-3 text-slate-500 font-bold">
                    {row.zoho?.date || '-'}
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-black text-slate-900 bg-slate-50/30 print:bg-white print:py-3">
                    {row.zoho ? `₹${row.zoho.total.toLocaleString(undefined, {minimumFractionDigits: 2})}` : '₹0.00'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {filteredResults.length > 0 && (
            <tfoot className="bg-slate-50 border-t-2 border-slate-200 sticky bottom-0 z-10 print:static print:bg-slate-100 print:text-slate-900">
              <tr className="font-black">
                <td colSpan={5} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-900">Total Validated Return Refund Value</td>
                <td className="px-6 py-4 text-right font-mono text-slate-900 bg-slate-100">₹{stats.totalValue.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <select 
            value={pageSize} 
            onChange={(e) => setPageSize(Number(e.target.value))} 
            className="text-[10px] font-black border border-slate-200 rounded-md px-2 py-1 bg-white uppercase outline-none"
          >
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
          </select>
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{filteredResults.length.toLocaleString()} Marketplace Return Items</span>
        </div>
        
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20 hover:bg-orange-50 transition-all"><ChevronsLeft size={14} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20 hover:bg-orange-50 transition-all"><ChevronLeft size={14} /></button>
            <span className="px-4 text-[9px] font-black uppercase tracking-widest text-slate-600">{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20 hover:bg-orange-50 transition-all"><ChevronRight size={14} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20 hover:bg-orange-50 transition-all"><ChevronsRight size={14} /></button>
          </div>
        )}
      </div>

      <style>{`
        @media print {
          @page { size: landscape; margin: 0.5cm; }
          body { background: white !important; color: black !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; overflow: visible !important; }
          .print\:hidden { display: none !important; }
          .print\:overflow-visible { overflow: visible !important; }
          table { width: 100% !important; border-collapse: collapse !important; border: 1px solid #e2e8f0 !important; }
          th { background-color: #fff7ed !important; border-bottom: 2px solid #fed7aa !important; color: #7c2d12 !important; -webkit-print-color-adjust: exact; }
          td { border-bottom: 1px solid #fff7ed !important; -webkit-print-color-adjust: exact; }
          .bg-orange-600 { background-color: #ea580c !important; -webkit-print-color-adjust: exact; }
          .text-white { color: white !important; -webkit-print-color-adjust: exact; }
          .font-black { font-weight: 900 !important; }
        }
      `}</style>
    </div>
  );
};

export default MarketReturnsVsZohoView;
