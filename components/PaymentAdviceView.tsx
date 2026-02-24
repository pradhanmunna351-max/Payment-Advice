
import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, Wallet, FileText, ShoppingBag, ArrowDownRight, 
  ArrowUpRight, Calculator, CheckCircle2, AlertCircle, 
  Download, FileSpreadsheet, Printer, Tag, Calendar,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface PaymentAdviceViewProps {
  zohoBills: any[];
  zohoVendorCredits: any[];
}

const PaymentAdviceView: React.FC<PaymentAdviceViewProps> = ({ zohoBills = [], zohoVendorCredits = [] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    return parseFloat(val.toString().replace(/[^\d.-]/g, '') || '0');
  };

  const paymentLedger = useMemo(() => {
    const creditsMap = new Map<string, any[]>();
    
    if (Array.isArray(zohoVendorCredits)) {
      zohoVendorCredits.forEach(credit => {
        if (!credit) return;
        const linkedBillStr = (
          credit.cf_system_credit_note_numbers || 
          credit.system_credit_note_numbers || 
          credit['cf_system_credit_note_-_numbers'] ||
          credit['system_credit_note_-_numbers'] ||
          ''
        ).toString().trim();
        
        if (!linkedBillStr) return;
        const linkedBills = linkedBillStr.split(',').map((s: string) => s.trim());
        
        linkedBills.forEach((billNum: string) => {
          if (!billNum) return;
          const current = creditsMap.get(billNum) || [];
          creditsMap.set(billNum, [...current, {
            date: credit.date || credit.vendor_credit_date || '',
            vendor_credit_number: credit.vendor_credit_number || 'N/A',
            reference_number: credit.reference_number || credit.vendor_credit_reference_number || 'N/A',
            bcy_total: parseNum(credit.bcy_total || credit.amount || 0)
          }]);
        });
      });
    }

    if (!Array.isArray(zohoBills)) return [];

    return zohoBills.map(bill => {
      if (!bill) return null;
      const bNum = (bill.bill_number || '').toString().trim();
      const linkedCredits = creditsMap.get(bNum) || [];
      const totalCredits = linkedCredits.reduce((sum, c) => sum + c.bcy_total, 0);
      const billAmount = parseNum(bill.bcy_total || bill.amount || 0);
      
      return {
        bill_number: bNum,
        reference_number: bill.reference_number || '',
        date: bill.date || '',
        bill_amount: billAmount,
        credits: linkedCredits,
        total_credits: totalCredits,
        net_payable: Math.max(0, billAmount - totalCredits)
      };
    }).filter((r): r is any => r !== null);
  }, [zohoBills, zohoVendorCredits]);

  const filteredLedger = useMemo(() => {
    const s = searchTerm.toLowerCase();
    return paymentLedger.filter(row => 
      row.bill_number?.toLowerCase().includes(s) ||
      row.reference_number?.toLowerCase().includes(s)
    );
  }, [paymentLedger, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredLedger.length / pageSize);
  const paginatedLedger = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLedger.slice(start, start + pageSize);
  }, [filteredLedger, currentPage, pageSize]);

  const stats = useMemo(() => {
    const totalPurchase = filteredLedger.reduce((sum, r) => sum + r.bill_amount, 0);
    const totalReturns = filteredLedger.reduce((sum, r) => sum + r.total_credits, 0);
    return {
      totalPurchase,
      totalReturns,
      netPayable: totalPurchase - totalReturns
    };
  }, [filteredLedger]);

  const handleExportExcel = () => {
    if (filteredLedger.length === 0) return;
    const exportData = filteredLedger.flatMap(row => {
      const mainRow = {
        'Type': 'BILL', 'Document #': row.bill_number, 'Reference #': row.reference_number,
        'Date': row.date, 'Purchase Amt': row.bill_amount, 'Return Amt': 0,
        'Net Payable': row.net_payable, 'Status': row.net_payable <= 0 ? 'Settled' : 'Pending'
      };
      const returnRows = row.credits.map((c: any) => ({
        'Type': 'CREDIT', 'Document #': c.vendor_credit_number, 'Reference #': c.reference_number,
        'Date': c.date, 'Purchase Amt': 0, 'Return Amt': c.bcy_total,
        'Net Payable': 0, 'Status': `Against ${row.bill_number}`
      }));
      return [mainRow, ...returnRows, {}];
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Payment_Advice_Ledger");
    XLSX.writeFile(workbook, `Payment_Advice_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportPDF = () => {
    window.print();
  };

  return (
    <div className="flex flex-col h-full bg-white min-h-[600px] print:p-0">
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-lg"><Wallet size={20} /></div>
            <div>
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Payment Advice Ledger</h3>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
              <input 
                type="text"
                placeholder="Filter by Bill # or Ref..."
                className="pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-tight w-56 shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button onClick={handleExportExcel} className="p-2 bg-emerald-600 text-white rounded-xl flex items-center gap-2 px-4 h-9 shadow-sm"><FileSpreadsheet size={16} /><span className="text-[10px] font-black uppercase hidden lg:inline">Excel</span></button>
            <button onClick={handleExportPDF} className="p-2 bg-slate-900 text-white rounded-xl flex items-center gap-2 px-4 h-9 shadow-sm"><Printer size={16} /><span className="text-[10px] font-black uppercase hidden lg:inline">PDF</span></button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm"><p className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">Purchases</p><p className="text-xl font-black text-slate-900 font-mono">₹{stats.totalPurchase.toLocaleString()}</p></div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm"><p className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">Credits</p><p className="text-xl font-black text-rose-600 font-mono">₹{stats.totalReturns.toLocaleString()}</p></div>
          <div className="bg-indigo-600 p-4 rounded-2xl shadow-xl"><p className="text-[9px] text-indigo-100 font-black uppercase tracking-widest mb-1">Net Payable</p><p className="text-xl font-black text-white font-mono">₹{stats.netPayable.toLocaleString()}</p></div>
        </div>
      </div>

      <div className="hidden print:block p-8 border-b-2 border-slate-900 mb-8">
        <h1 className="text-2xl font-black uppercase">Payment Advice Statement</h1>
        <p className="text-xs font-bold text-slate-500 uppercase">{new Date().toLocaleDateString()} • Net: ₹{stats.netPayable.toLocaleString()}</p>
      </div>

      <div className="overflow-x-auto custom-scrollbar flex-1 print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[1400px] print:min-w-full">
          <thead>
            <tr className="bg-white border-b border-slate-200 sticky top-0 z-10 print:static">
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Status</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Bill Details</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 text-right">Purchase Amount</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30">Linked Credits</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30 text-right">Return Sum</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-900 text-white text-right">Net Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedLedger.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-32 text-center text-slate-300"><span className="text-xs font-black uppercase">No records found</span></td></tr>
            ) : (
              paginatedLedger.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors align-top print:break-inside-avoid">
                  <td className="px-6 py-6 print:py-2"><span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border ${row.net_payable <= 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{row.net_payable <= 0 ? 'Settled' : 'Payable'}</span></td>
                  <td className="px-6 py-6 print:py-2"><div className="flex flex-col gap-1"><span className="text-[10px] font-black">{row.bill_number}</span><span className="text-[9px] text-slate-400">Ref: {row.reference_number || 'NA'} • {row.date || 'NA'}</span></div></td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-slate-700">₹{row.bill_amount.toLocaleString()}</td>
                  <td className="px-6 py-6 bg-indigo-50/5 print:bg-white">
                    {row.credits.length > 0 ? (
                      <div className="space-y-2">
                        {row.credits.map((c: any, ci: number) => (
                          <div key={ci} className="bg-white p-2 rounded-lg border border-slate-100 shadow-sm flex flex-col gap-1 print:p-0 print:border-none">
                            <div className="flex justify-between items-start"><span className="text-[9px] font-black text-indigo-700">{c.vendor_credit_number}</span><span className="font-mono text-[10px] font-black text-rose-600">-₹{c.bcy_total.toLocaleString()}</span></div>
                            <div className="flex justify-between text-[8px] text-slate-400"><span>Ref: {c.reference_number}</span><span>{c.date}</span></div>
                          </div>
                        ))}
                      </div>
                    ) : <span className="text-[9px] text-slate-300 italic">No credits</span>}
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-rose-600">₹{row.total_credits.toLocaleString()}</td>
                  <td className="px-6 py-6 text-right font-mono font-black text-slate-900 bg-slate-50/30">₹{row.net_payable.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="text-[10px] font-black border border-slate-200 rounded-md px-2 py-1 bg-white">
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
          </select>
          <span className="text-[9px] font-black text-slate-400 uppercase">{filteredLedger.length} Bills</span>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20"><ChevronsLeft size={14} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20"><ChevronLeft size={14} /></button>
            <span className="px-4 text-[9px] font-black">{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20"><ChevronRight size={14} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-20"><ChevronsRight size={14} /></button>
          </div>
        )}
      </div>

      <style>{`
        @media print {
          @page { size: landscape; margin: 1cm; }
          body { background: white !important; color: black !important; }
          .print:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default PaymentAdviceView;
