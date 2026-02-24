
import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, Truck, CheckCircle2, Printer, 
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
  Filter, Calculator, Scale, AlertTriangle,
  Wallet, CheckSquare, Layers, FileDown
} from 'lucide-react';

interface VendorReconViewProps {
  zohoBills: any[];
  zohoVendorCredits: any[];
}

const VendorReconView: React.FC<VendorReconViewProps> = ({ zohoBills = [], zohoVendorCredits = [] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [docFilter, setDocFilter] = useState<'ALL' | 'BILL' | 'RETURN'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const getStatusConfig = (type: 'BILL' | 'CREDIT', status: string, balance: number, dueDate?: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (type === 'BILL') {
      const s = status?.toLowerCase();
      if (s === 'void') return { label: 'Void', color: 'bg-slate-100 text-slate-500 border-slate-200' };
      if (s === 'paid' || balance <= 0.01) return { label: 'Paid', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' };
      
      if (dueDate) {
        const dDate = new Date(dueDate);
        if (!isNaN(dDate.getTime()) && dDate < today) {
          return { label: 'Overdue', color: 'bg-rose-50 text-rose-700 border-rose-100' };
        }
      }
      return { label: 'Open', color: 'bg-amber-50 text-amber-700 border-amber-100' };
    } else {
      const s = status?.toLowerCase();
      if (s === 'closed' || balance <= 0.01) return { label: 'Closed', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' };
      return { label: 'Open', color: 'bg-amber-50 text-amber-600 border-amber-100' };
    }
  };

  const vendorLedger = useMemo(() => {
    const ledger: any[] = [];
    
    zohoBills.forEach(bill => {
      const bNum = (bill.bill_number || '').toString().trim();
      const amount = parseNum(bill.bcy_total || bill.bcy_total_ || bill.amount || bill.total || 0);
      const balance = parseNum(bill.balance || bill.bcy_balance || bill.outstanding_balance || 0);
      const statusCfg = getStatusConfig('BILL', bill.status, balance, bill.due_date);

      ledger.push({
        id: `bill-${bNum}-${bill.date}`,
        type: 'BILL',
        doc_number: bNum,
        vendor_name: bill.vendor_name || 'Unknown Vendor',
        reference_number: bill.reference_number || '',
        date: bill.date || '',
        amount: amount,
        balance: balance,
        status: statusCfg.label,
        raw_status: bill.status,
      });
    });

    zohoVendorCredits.forEach(credit => {
      const cNum = (credit.vendor_credit_number || credit.id || '').toString().trim();
      const amount = parseNum(credit.bcy_total || credit.bcy_total_ || credit.total || credit.amount || 0);
      const balance = parseNum(credit.balance || credit.bcy_balance || 0);
      const statusCfg = getStatusConfig('CREDIT', credit.status, balance);

      ledger.push({
        id: `credit-${cNum}-${credit.date}`,
        type: 'RETURN',
        doc_number: cNum,
        vendor_name: credit.vendor_name || 'Unknown Vendor',
        reference_number: credit.reference_number || '',
        date: credit.date || credit.vendor_credit_date || '',
        amount: amount,
        balance: balance,
        status: statusCfg.label,
        raw_status: credit.status,
      });
    });

    return ledger.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [zohoBills, zohoVendorCredits]);

  const filteredLedger = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    return vendorLedger.filter(row => {
      const matchesSearch = !s || 
        row.doc_number?.toLowerCase().includes(s) ||
        row.vendor_name?.toLowerCase().includes(s) ||
        row.reference_number?.toLowerCase().includes(s);

      const matchesDoc = docFilter === 'ALL' || (docFilter === row.type);
      const matchesStatus = statusFilter === 'ALL' || row.status.toUpperCase() === statusFilter.toUpperCase();

      return matchesSearch && matchesDoc && matchesStatus;
    });
  }, [vendorLedger, searchTerm, docFilter, statusFilter]);

  const summary = useMemo(() => {
    const allBills = filteredLedger.filter(r => r.type === 'BILL');
    const allCredits = filteredLedger.filter(r => r.type === 'RETURN');

    const totalPurchase = allBills.reduce((sum, r) => sum + r.amount, 0);
    const totalReturn = allCredits.reduce((sum, r) => sum + r.amount, 0);
    const netPurchase = totalPurchase - totalReturn;

    // Logic for Card 4: Purchase Paid - Closed Return = Net Pay
    const paidBillsSum = allBills.filter(r => r.status === 'Paid').reduce((sum, r) => sum + r.amount, 0);
    const closedCreditsSum = allCredits.filter(r => r.status === 'Closed').reduce((sum, r) => sum + r.amount, 0);
    const netPay = paidBillsSum - closedCreditsSum;

    // Logic for Card 5: Purchase Open - Open Vendor Credit = Outstanding
    const openBillsSum = allBills.filter(r => r.status === 'Open' || r.status === 'Overdue').reduce((sum, r) => sum + r.balance, 0);
    const openCreditsSum = allCredits.filter(r => r.status === 'Open').reduce((sum, r) => sum + r.balance, 0);
    const netOutstanding = openBillsSum - openCreditsSum;

    return { totalPurchase, totalReturn, netPurchase, paidBillsSum, closedCreditsSum, netPay, openBillsSum, openCreditsSum, netOutstanding };
  }, [filteredLedger]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, docFilter, statusFilter]);

  const handleExportCSV = () => {
    if (filteredLedger.length === 0) return;
    
    const headers = [
      'Document Type', 'Document Number', 'Vendor Identity', 'Reference', 
      'Date', 'Gross Amount (BCY)', 'Net Payable/Balance (BCY)', 'Audit Status', 'Internal Status'
    ];

    const csvContent = [
      headers.join(','),
      ...filteredLedger.map(row => [
        row.type,
        row.doc_number,
        row.vendor_name,
        row.reference_number,
        row.date,
        row.amount,
        row.balance,
        row.status,
        row.raw_status
      ].map(v => `"${v ?? ''}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `vendor_audit_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalPages = Math.ceil(filteredLedger.length / pageSize);
  const paginatedLedger = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLedger.slice(start, start + pageSize);
  }, [filteredLedger, currentPage, pageSize]);

  return (
    <div className="flex flex-col h-full bg-slate-50 min-h-[600px] print:p-0">
      <div className="bg-white border-b border-slate-200 px-6 py-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-slate-900 text-white rounded-none shadow-lg"><Truck size={20} /></div>
            <div>
              <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-widest leading-none">Vendor Audit Engine</h3>
              <p className="text-[7px] text-slate-400 font-black uppercase mt-1 tracking-widest flex items-center gap-1.5">Precision BCY Total Reconciliation Active</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-none border border-slate-200 shadow-inner">
               <button onClick={() => setDocFilter('ALL')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>Full Registry</button>
               <button onClick={() => setDocFilter('BILL')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'BILL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>Purchases</button>
               <button onClick={() => setDocFilter('RETURN')} className={`px-4 py-1.5 text-[8px] font-black uppercase tracking-widest transition-all ${docFilter === 'RETURN' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>Returns</button>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 border border-slate-200">
               <Filter size={12} className="text-slate-400" />
               <select 
                 value={statusFilter} 
                 onChange={(e) => setStatusFilter(e.target.value)}
                 className="bg-transparent text-[8px] font-black uppercase tracking-widest outline-none cursor-pointer"
               >
                 <option value="ALL">All Status</option>
                 <option value="OPEN">Open Nodes</option>
                 <option value="OVERDUE">Overdue Nodes</option>
                 <option value="PAID">Settled (Paid/Closed)</option>
                 <option value="VOID">Voided</option>
               </select>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
              <input 
                type="text"
                placeholder="Find Doc # or Vendor..."
                className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-none text-[9px] font-black uppercase w-40 lg:w-56 shadow-inner outline-none focus:border-slate-900 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={handleExportCSV} 
                className="p-2 bg-emerald-600 text-white rounded-none px-4 h-9 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:bg-emerald-700"
              >
                <FileDown size={16} />
                <span className="text-[10px] font-black uppercase">Export CSV</span>
              </button>
              <button 
                onClick={() => window.print()} 
                className="p-2 bg-slate-900 text-white rounded-none px-4 h-9 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:bg-black"
              >
                <Printer size={16} />
                <span className="text-[10px] font-black uppercase">Audit Report</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-slate-400 shadow-sm flex flex-col justify-between h-28">
            <span className="text-[8px] text-slate-400 font-black uppercase tracking-[0.2em]">1. Total Purchase (BCY)</span>
            <div>
               <p className="text-xl font-black text-slate-900 font-mono">₹{summary.totalPurchase.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
               <p className="text-[7px] font-bold uppercase text-slate-400 mt-1">Gross Inward Billing</p>
            </div>
          </div>
          
          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-rose-500 shadow-sm flex flex-col justify-between h-28">
            <span className="text-[8px] text-rose-500 font-black uppercase tracking-[0.2em]">2. Purchase Return (BCY)</span>
            <div>
               <p className="text-xl font-black text-rose-600 font-mono">-₹{summary.totalReturn.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
               <p className="text-[7px] font-bold uppercase text-rose-400 mt-1">Vendor Credit registry</p>
            </div>
          </div>

          <div className="bg-slate-900 p-5 shadow-xl text-white border-l-4 border-l-indigo-400 flex flex-col justify-between h-28">
            <div className="flex justify-between items-center">
                <span className="text-[8px] text-indigo-300 font-black uppercase tracking-[0.2em]">3. Net Purchase (BCY)</span>
                <Scale size={14} className="text-indigo-400" />
            </div>
            <div>
               <p className="text-2xl font-black font-mono tracking-tighter">₹{summary.netPurchase.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
               <p className="text-[7px] font-bold uppercase text-indigo-400 mt-1">Audited Liability Base</p>
            </div>
          </div>

          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm flex flex-col justify-between h-28">
            <span className="text-[8px] text-emerald-600 font-black uppercase tracking-[0.2em]">4. Purchase Paid (BCY)</span>
            <div>
               <p className="text-xl font-black text-slate-900 font-mono">₹{summary.netPay.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
               <p className="text-[7px] font-bold uppercase text-emerald-500 mt-1">Net Paid: (Paid - Closed Returns)</p>
               <div className="flex justify-between text-[6px] text-slate-400 mt-1 border-t border-slate-100 pt-1">
                  <span>Paid: ₹{summary.paidBillsSum.toLocaleString()}</span>
                  <span>Ret: ₹{summary.closedCreditsSum.toLocaleString()}</span>
               </div>
            </div>
          </div>

          <div className="bg-white p-5 border border-slate-200 border-l-4 border-l-sky-600 shadow-sm flex flex-col justify-between h-28">
            <span className="text-[8px] text-sky-600 font-black uppercase tracking-[0.2em]">5. Outstanding (BCY)</span>
            <div>
               <p className="text-xl font-black text-slate-900 font-mono">₹{summary.netOutstanding.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
               <p className="text-[7px] font-bold uppercase text-sky-500 mt-1">Net O/S: (Open Bills - Open Credits)</p>
               <div className="flex justify-between text-[6px] text-slate-400 mt-1 border-t border-slate-100 pt-1">
                  <span>Open: ₹{summary.openBillsSum.toLocaleString()}</span>
                  <span>Memo: ₹{summary.openCreditsSum.toLocaleString()}</span>
               </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-6 px-4 py-2.5 bg-slate-900 border border-slate-800">
           <div className="flex items-center gap-2 text-[8px] font-black uppercase tracking-[0.2em] text-indigo-400">
              <Calculator size={10} /> RECON LOGIC: Net (A-B) derived from Base Currency (BCY) totals for multi-source accuracy.
           </div>
           <div className="flex items-center gap-2 text-[8px] font-black uppercase tracking-[0.2em] text-emerald-400">
              <CheckCircle2 size={10} /> AUDIT READY: Values strictly aggregated based on 'Paid' and 'Closed' status flags.
           </div>
        </div>
      </div>

      <div className="overflow-x-auto custom-scrollbar flex-1 print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[1400px] print:min-w-full">
          <thead>
            <tr className="bg-white border-b border-slate-200 sticky top-0 z-10 print:static">
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Audit State</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Doc Number</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Vendor Identity</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Source Type</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 text-right">BCY Gross Total</th>
              <th className="px-6 py-4 text-[8px] font-black text-slate-950 uppercase tracking-widest bg-slate-100 text-right">BCY Outstanding</th>
              <th className="px-6 py-4 text-[8px] font-black text-indigo-700 uppercase tracking-widest bg-indigo-50/30 text-right">Ledger State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[9px]">
            {paginatedLedger.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-40 text-center text-slate-300 uppercase font-black tracking-widest">No matching audit records in stream</td></tr>
            ) : (
              paginatedLedger.map((row) => (
                <tr key={row.id} className={`hover:bg-slate-50 transition-colors align-top group print:break-inside-avoid ${row.status === 'Void' ? 'opacity-30' : ''}`}>
                  <td className="px-6 py-6 print:py-3">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-[8px] font-black uppercase border shadow-sm ${
                        row.status === 'Paid' || row.status === 'Closed' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                        row.status === 'Overdue' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                        row.status === 'Void' ? 'bg-slate-100 text-slate-400 border-slate-200' :
                        'bg-amber-50 text-amber-700 border-amber-100'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-6 py-6 print:py-3">
                    <span className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{row.doc_number}</span>
                    <p className="text-[7px] text-slate-400 font-bold uppercase mt-1 tracking-widest">Ref: {row.reference_number || '---'}</p>
                  </td>
                  <td className="px-6 py-6 print:py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-800 text-[9px] font-black truncate max-w-[350px]">{row.vendor_name}</span>
                      <span className="text-[8px] text-slate-400 font-bold uppercase">{row.date}</span>
                    </div>
                  </td>
                  <td className="px-6 py-6 print:py-3">
                    <span className={`px-2 py-0.5 text-[8px] font-black uppercase border rounded-none ${row.type === 'BILL' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                      {row.type === 'BILL' ? 'Purchase Bill' : 'Vendor Credit'}
                    </span>
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-slate-500 print:py-3">₹{row.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className={`px-6 py-6 text-right font-mono font-black print:bg-white print:py-3 ${row.balance > 0 ? 'text-slate-900 bg-slate-100/50' : 'text-slate-300'}`}>
                    ₹{row.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-6 text-right font-mono font-bold text-slate-400 print:py-3 italic uppercase">
                    {row.raw_status}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden shrink-0">
        <div className="flex items-center gap-3">
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="text-[10px] font-black border border-slate-200 rounded-none px-2 py-1 bg-white outline-none uppercase tracking-tighter shadow-inner">
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
            <option value={500}>500 rows</option>
          </select>
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{filteredLedger.length.toLocaleString()} Base Records Audited</span>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-slate-900 hover:text-white transition-all"><ChevronsLeft size={14} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-slate-900 hover:text-white transition-all"><ChevronLeft size={14} /></button>
            <span className="px-4 text-[9px] font-black uppercase tracking-widest text-slate-600">{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-slate-900 hover:text-white transition-all"><ChevronRight size={14} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 bg-white border border-slate-200 disabled:opacity-20 hover:bg-slate-900 hover:text-white transition-all"><ChevronsRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorReconView;
