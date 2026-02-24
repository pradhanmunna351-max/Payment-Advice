import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, UserCheck, FileSpreadsheet, Printer, 
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
  HelpCircle, Undo2, ArrowDownCircle, Filter, List, RotateCcw,
  FileText
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface CustomerReconViewProps {
  zohoInvoices: any[];
  zohoCreditNotes: any[];
}

const CustomerReconView: React.FC<CustomerReconViewProps> = ({ zohoInvoices = [], zohoCreditNotes = [] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [docFilter, setDocFilter] = useState<'ALL' | 'INVOICE' | 'RETURN'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const customerLedger = useMemo(() => {
    const creditsMap = new Map<string, any[]>();
    
    if (Array.isArray(zohoCreditNotes)) {
      zohoCreditNotes.forEach(credit => {
        if (!credit) return;
        const linkKey = 
          credit.creditnote_cf_system_debit_note_numbers || 
          credit.cf_system_debit_note_numbers ||
          credit.creditnote_system_debit_note_numbers ||
          credit['cf_system_debit_note_-_numbers'] ||
          credit.reference_number || '';
        
        const linkedInvString = linkKey.toString().trim();
        if (!linkedInvString) return;
        const linkedInvoices = linkedInvString.split(',').map((s: string) => s.trim());
        
        linkedInvoices.forEach((invNum: string) => {
          if (!invNum) return;
          const current = creditsMap.get(invNum) || [];
          creditsMap.set(invNum, [...current, {
            credit_note_number: credit.credit_note_number || 'N/A',
            reference_number: credit.reference_number || 'N/A',
            total: parseNum(credit.bcy_total || credit.total || 0),
            date: credit.date || credit.credit_note_date || 'N/A',
            status: credit.status || 'Open'
          }]);
        });
      });
    }

    if (!Array.isArray(zohoInvoices)) return [];

    return zohoInvoices
      .filter(inv => inv && (inv.invoice_number || inv.invoice_no))
      .map(inv => {
        const invNum = (inv.invoice_number || inv.invoice_no || '').toString().trim();
        const linkedCredits = creditsMap.get(invNum) || [];
        const totalReturnsValue = linkedCredits.reduce((sum, c) => sum + c.total, 0);
        const invoiceGross = parseNum(inv.bcy_total || inv.total || 0);
        const isFullyReturned = invoiceGross > 0 && Math.abs(invoiceGross - totalReturnsValue) < 0.01;
        
        return {
          invoice_number: invNum,
          customer_name: inv.customer_name || 'Unknown',
          reference_number: inv.reference_number || '',
          date: inv.date || inv.invoice_date || '',
          due_date: inv.due_date || '',
          invoice_amount: invoiceGross,
          returns: linkedCredits,
          total_returns: totalReturnsValue,
          net_balance: Math.max(0, invoiceGross - totalReturnsValue),
          status: isFullyReturned ? 'Fully Returned' : (inv.status || 'Open')
        };
      });
  }, [zohoInvoices, zohoCreditNotes]);

  const filteredLedger = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    return customerLedger.filter(row => {
      const matchesSearch = !s || 
        row.invoice_number?.toLowerCase().includes(s) ||
        row.customer_name?.toLowerCase().includes(s) ||
        row.reference_number?.toLowerCase().includes(s);
      
      const matchesDoc = docFilter === 'ALL' || 
        (docFilter === 'INVOICE' && row.total_returns === 0) || 
        (docFilter === 'RETURN' && row.total_returns > 0);

      const matchesStatus = statusFilter === 'ALL' || row.status.toUpperCase() === statusFilter.toUpperCase();

      return matchesSearch && matchesDoc && matchesStatus;
    });
  }, [customerLedger, searchTerm, docFilter, statusFilter]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, docFilter, statusFilter]);

  const totalPages = Math.ceil(filteredLedger.length / pageSize);
  const paginatedLedger = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLedger.slice(start, start + pageSize);
  }, [filteredLedger, currentPage, pageSize]);

  const stats = useMemo(() => {
    const totalSales = filteredLedger.reduce((sum, r) => sum + r.invoice_amount, 0);
    const totalReturns = filteredLedger.reduce((sum, r) => sum + r.total_returns, 0);
    const settled = filteredLedger.filter(r => r.net_balance <= 0.01).length;
    return { totalSales, totalReturns, net: totalSales - totalReturns, settled };
  }, [filteredLedger]);

  return (
    <div className="flex flex-col h-full bg-white print:p-0">
      <div className="bg-white border-b border-slate-200 px-6 py-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-none shadow-lg"><UserCheck size={20} /></div>
            <div>
              <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-widest leading-none">Customer Ledger Audit</h3>
              <p className="text-[7px] text-slate-400 font-black uppercase mt-1 tracking-widest flex items-center gap-1.5">
                <Undo2 size={10} className="text-indigo-500" /> Multi-Source Reconciliation Node
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-none border border-slate-200 shadow-inner">
               <button onClick={() => setDocFilter('ALL')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'ALL' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}><List size={10} className="inline mr-1"/> All</button>
               <button onClick={() => setDocFilter('INVOICE')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'INVOICE' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}><FileText size={10} className="inline mr-1"/> Sales</button>
               <button onClick={() => setDocFilter('RETURN')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'RETURN' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}><RotateCcw size={10} className="inline mr-1"/> Returns</button>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 border border-slate-200">
               <Filter size={12} className="text-slate-400" />
               <select 
                 value={statusFilter} 
                 onChange={(e) => setStatusFilter(e.target.value)}
                 className="bg-transparent text-[8px] font-black uppercase tracking-widest outline-none cursor-pointer"
               >
                 <option value="ALL">Status: All</option>
                 <option value="OPEN">Open</option>
                 <option value="OVERDUE">Overdue</option>
                 <option value="PAID">Paid</option>
                 <option value="FULLY RETURNED">Fully Returned</option>
                 <option value="VOID">Void</option>
               </select>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
              <input 
                type="text"
                placeholder="Find Party or Doc #..."
                className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-none text-[9px] font-black uppercase w-48 lg:w-64 outline-none transition-all focus:border-indigo-500 shadow-inner"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button onClick={() => window.print()} className="p-2 bg-slate-900 text-white rounded-none px-4 h-9 flex items-center gap-2 transition-all active:scale-95 shadow-md"><Printer size={16} /><span className="text-[10px] font-black uppercase">Report</span></button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-indigo-600 shadow-sm">
            <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest mb-1">Gross Sales Flow</p>
            <p className="text-xl font-black text-slate-900 font-mono">₹{stats.totalSales.toLocaleString()}</p>
          </div>
          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-rose-500 shadow-sm">
            <p className="text-[8px] text-rose-500 font-black uppercase tracking-widest mb-1">Total Returns Audit</p>
            <p className="text-xl font-black text-rose-600 font-mono">₹{stats.totalReturns.toLocaleString()}</p>
          </div>
          <div className="bg-indigo-900 p-5 shadow-xl text-white">
            <p className="text-[8px] text-indigo-300 font-black uppercase tracking-widest mb-1">Net Flow Exposure</p>
            <p className="text-xl font-black font-mono">₹{stats.net.toLocaleString()}</p>
          </div>
          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-emerald-500 shadow-sm">
            <p className="text-[8px] text-emerald-600 font-black uppercase tracking-widest mb-1">Nodes Settled</p>
            <p className="text-xl font-black text-slate-900">{stats.settled} <span className="text-[10px] text-slate-400">/ {filteredLedger.length} Records</span></p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto custom-scrollbar flex-1 print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[1400px] print:min-w-full">
          <thead>
            <tr className="bg-white border-b border-slate-200 sticky top-0 z-10 print:static">
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Node Details</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 text-right">Invoice Sum</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30">Credit Memos (Linked)</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30 text-right">Return Val</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-950 text-white text-right">Net Flow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[9px]">
            {paginatedLedger.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-40 text-center text-slate-300 uppercase font-black tracking-[0.3em]">No Audit Data Ingested For This View</td></tr>
            ) : (
              paginatedLedger.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors align-top print:break-inside-avoid">
                  <td className="px-6 py-6 print:py-3">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{row.invoice_number}</span>
                        <span className={`px-2 py-0.5 text-[7px] font-black uppercase border leading-none ${row.net_balance <= 0.01 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>{row.status}</span>
                      </div>
                      <div className="flex flex-col text-[8px] text-slate-400 font-bold uppercase tracking-tight">
                        <span className="text-slate-800 text-[9px] font-black">{row.customer_name}</span>
                        <span>Ref: {row.reference_number || 'NA'} • Date: {row.date}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-slate-700 print:py-3">₹{row.invoice_amount.toLocaleString()}</td>
                  <td className="px-6 py-6 bg-indigo-50/5 print:bg-white print:py-3">
                    {row.returns.length > 0 ? (
                      <div className="space-y-2">
                        {row.returns.map((ret: any, ri: number) => (
                          <div key={ri} className="bg-white p-2 border border-slate-100 shadow-sm flex flex-col gap-1">
                             <div className="flex justify-between items-start">
                                <span className="text-[8px] font-black text-indigo-700 uppercase leading-none">{ret.credit_note_number}</span>
                                <span className="font-mono text-[9px] font-black text-rose-600">-₹{ret.total.toLocaleString()}</span>
                             </div>
                             <div className="flex justify-between text-[7px] text-slate-400 font-bold uppercase">
                                <span>Ref: {ret.reference_number}</span>
                                <span>{ret.date}</span>
                             </div>
                          </div>
                        ))}
                      </div>
                    ) : <span className="text-[8px] text-slate-300 italic uppercase font-black">No credits linked</span>}
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-rose-600 bg-indigo-50/5 print:bg-white print:py-3">₹{row.total_returns.toLocaleString()}</td>
                  <td className="px-6 py-6 text-right font-mono font-black text-slate-900 bg-slate-50/30 print:bg-white print:py-3">₹{row.net_balance.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden shrink-0">
        <div className="flex items-center gap-3">
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="text-[10px] font-black border border-slate-200 rounded-none px-2 py-1 bg-white outline-none uppercase tracking-tighter">
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
            <option value={500}>500 rows</option>
          </select>
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{filteredLedger.length.toLocaleString()} AUDIT NODES</span>
        </div>
        
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-indigo-50 transition-all"><ChevronsLeft size={14} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-indigo-50 transition-all"><ChevronLeft size={14} /></button>
            <span className="px-4 text-[9px] font-black uppercase tracking-widest text-slate-600">{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-indigo-50 transition-all"><ChevronRight size={14} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-indigo-50 transition-all"><ChevronsRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerReconView;