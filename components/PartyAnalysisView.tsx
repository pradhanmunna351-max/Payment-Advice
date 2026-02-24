import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, User, ArrowLeft, Calendar, 
  ChevronRight, Printer, 
  Activity, Truck, 
  ShieldCheck, ArrowUpRight,
  ChevronLeft,
  Eye, FileSearch, Database,
  TrendingUp, 
  ShoppingCart,
  CheckCircle2,
  Clock,
  Ban,
  Info,
  Wallet,
  AlertTriangle,
  Minus,
  CheckSquare,
  AlertSquare,
  RotateCcw,
  List,
  BarChart3,
  TrendingDown,
  Calculator,
  Undo2,
  FileText,
  Receipt,
  Link2,
  Plus,
  Equal,
  ArrowDown,
  Layers,
  ShoppingBag,
  Zap,
  FileDown,
  LayoutGrid,
  Globe
} from 'lucide-react';
import { FileState } from '../types';

interface PartyAnalysisViewProps {
  files: FileState;
}

interface BifurcatedName {
  original: string;
  partyDisplayName: string; // The "Pretty" name (e.g., 101-BHARVITA)
  mergeKey: string;         // The "Internal" key for merging (e.g., 101BHARVITA)
  marketplace: string;      // The specific platform (e.g., Ajio)
  group: 'MYNTRA' | 'AJIO' | 'OTHER';
}

interface Transaction {
  id: string;
  date: string;
  category: 'SALE' | 'PURCHASE' | 'SALE_RETURN' | 'PURCHASE_RETURN';
  docNumber: string;
  amount: number;      // Net (Total)
  taxableAmount: number; // Gross
  taxAmount: number;    // GST Component
  balance: number;
  taxTotal: number;
  partyName: string;
  bifurcated: BifurcatedName;
  month: string;
  reference?: string;
  linkedDoc?: string;
  status: string;
  dueDate?: string;
  raw: any; 
  derivedStatus: string;
}

const getCategoryBadge = (category: Transaction['category']) => {
  switch (category) {
    case 'SALE':
      return <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-none text-[8px] font-black uppercase tracking-tight">Sale</span>;
    case 'PURCHASE':
      return <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-none text-[8px] font-black uppercase tracking-tight">Purchase</span>;
    case 'SALE_RETURN':
      return <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-100 rounded-none text-[8px] font-black uppercase tracking-tight">Sale Return</span>;
    case 'PURCHASE_RETURN':
      return <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded-none text-[8px] font-black uppercase tracking-tight">Purch Return</span>;
    default:
      return null;
  }
};

const getStatusBadge = (t: Transaction) => {
  const status = t.derivedStatus;
  switch (status) {
    case 'Paid':
    case 'Closed':
      return <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-none text-[7px] font-black uppercase tracking-tight">Settled</span>;
    case 'Overdue':
      return <span className="px-1.5 py-0.5 bg-rose-50 text-rose-600 border border-rose-100 rounded-none text-[7px] font-black uppercase tracking-tight">Overdue</span>;
    case 'Void':
      return <span className="px-1.5 py-0.5 bg-slate-100 text-slate-400 border border-slate-200 rounded-none text-[7px] font-black uppercase tracking-tight">Void</span>;
    case 'Open':
    default:
      return <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 rounded-none text-[7px] font-black uppercase tracking-tight">Open</span>;
  }
};

const PartyAnalysisView: React.FC<PartyAnalysisViewProps> = ({ files }) => {
  const [selectedPartyMergeKey, setSelectedPartyMergeKey] = useState<string | null>(null);
  const [partySearch, setPartySearch] = useState('');
  const [activeCycle, setActiveCycle] = useState<'SALES' | 'PURCHASE' | 'PL'>('PL');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  
  const [partyPage, setPartyPage] = useState(1);
  const PARTIES_PER_PAGE = 24;

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const bifurcateName = (raw: string): BifurcatedName => {
    if (!raw) return { original: 'N/A', partyDisplayName: 'N/A', mergeKey: 'NA', marketplace: 'N/A', group: 'OTHER' };
    const original = raw.trim();
    const upper = original.toUpperCase();
    
    let marketplace = 'Other';
    let group: 'MYNTRA' | 'AJIO' | 'OTHER' = 'OTHER';

    if (/\b(AJIOSALE|AJIO|RELIANCE)\b/i.test(upper)) { 
      marketplace = 'Ajio'; 
      group = 'AJIO'; 
    }
    else if (/\b(MYSALE|MYNTRA)\b/i.test(upper)) { 
      marketplace = 'Myntra'; 
      group = 'MYNTRA'; 
    }

    const splitRegex = /\b(AJIOSALE|AJIO|MYSALE|MYNTRA|RELIANCE|PURCHASE|SALE)\b/i;
    const splitMatch = original.match(splitRegex);
    
    let cleanName = original;
    if (splitMatch && splitMatch.index !== undefined) {
      cleanName = original.substring(0, splitMatch.index).trim();
    }

    cleanName = cleanName.replace(/[-_ ]+$/, '').trim();
    if (!cleanName) cleanName = original;

    const mergeKey = cleanName.replace(/[^A-Z0-9]/gi, '').toUpperCase();

    return { 
      original, 
      partyDisplayName: cleanName, 
      mergeKey, 
      marketplace, 
      group 
    };
  };

  const getDerivedStatus = (category: string, status: string, balance: number, dueDate?: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (category === 'PURCHASE' || category === 'SALE') {
      if (status?.toLowerCase() === 'void') return 'Void';
      if (balance <= 0.01) return 'Paid';
      if (dueDate) {
        const dDate = new Date(dueDate);
        if (!isNaN(dDate.getTime()) && dDate < today) return 'Overdue';
      }
      return 'Open';
    } 
    if (category === 'PURCHASE_RETURN' || category === 'SALE_RETURN') {
      if (balance <= 0.01) return 'Closed';
      return 'Open';
    }
    return status;
  };

  const { mergeKeys, partyMetadata, partyTransactions } = useMemo(() => {
    const transactions: Transaction[] = [];
    const metaMap = new Map<string, any>();

    const process = (data: any[], category: Transaction['category']) => {
      if (!Array.isArray(data)) return;
      data.forEach((item, i) => {
        const rawName = String(item.vendor_name || item.customer_name || item.vendor || item.bill_detail || item.invoice_detail || 'Unknown Party');
        const bifurcated = bifurcateName(rawName);
        const mKey = bifurcated.mergeKey;
        
        const dateStr = String(item.date || item.bill_date || item.vendor_credit_date || item.invoice_date || '');
        const dateObj = new Date(dateStr);
        const month = !isNaN(dateObj.getTime()) ? dateObj.toLocaleString('default', { month: 'short', year: 'numeric' }) : 'Unknown';
        
        const total = parseNum(item.bcy_total || item.total || item.amount || 0);
        const taxable = parseNum(item.amount_without_tax || item.taxable_amount || item.taxable_value || 0);
        
        // Calculate tax components if not directly available
        const igst = parseNum(item.igst || item.igst_amount || 0);
        const cgst = parseNum(item.cgst || item.cgst_amount || 0);
        const sgst = parseNum(item.sgst || item.sgst_amount || 0);
        const taxVal = igst + cgst + sgst || (total - taxable);

        const bal = parseNum(item.balance || item.bcy_balance || 0);
        const status = (item.status || 'Open').toString().trim();
        const num = String(item.bill_number || item.invoice_number || item.vendor_credit_number || item.credit_note_number || 'N/A');
        const dueDate = item.due_date || '';
        const derivedStatus = getDerivedStatus(category, status, bal, dueDate);

        transactions.push({ 
          id: `${category}-${i}-${mKey}-${num}`, 
          date: dateStr, 
          category, 
          docNumber: num, 
          amount: total, 
          taxableAmount: taxable || (total - taxVal),
          taxAmount: taxVal,
          balance: bal, 
          taxTotal: taxVal, 
          partyName: rawName, 
          bifurcated, 
          month, 
          status, 
          dueDate, 
          raw: item, 
          derivedStatus 
        });

        const currMeta = metaMap.get(mKey) || { 
          displayName: bifurcated.partyDisplayName, totalDocs: 0, marketplaces: new Set<string>(), originalNames: new Set<string>(), hasSales: false, hasPurchases: false,
          stats: { sales: 0, saleReturns: 0, purchases: 0, purchaseReturns: 0, netSales: 0, netPurchases: 0, grossPL: 0, margin: 0, paidSales: 0, overdueSales: 0, openSales: 0, paidPurchases: 0, overduePurchases: 0, openPurchases: 0 }
        };
        currMeta.totalDocs += 1;
        currMeta.marketplaces.add(bifurcated.marketplace);
        currMeta.originalNames.add(rawName);

        if (category === 'SALE') {
          currMeta.hasSales = true; currMeta.stats.sales += total;
          if (derivedStatus === 'Paid') currMeta.stats.paidSales += total;
          else if (derivedStatus === 'Overdue') currMeta.stats.overdueSales += bal;
          else if (derivedStatus === 'Open') currMeta.stats.openSales += bal;
        } else if (category === 'SALE_RETURN') {
          currMeta.hasSales = true; currMeta.stats.saleReturns += total;
        } else if (category === 'PURCHASE') {
          currMeta.hasPurchases = true; currMeta.stats.purchases += total;
          if (derivedStatus === 'Paid') currMeta.stats.paidPurchases += total;
          else if (derivedStatus === 'Overdue') currMeta.stats.overduePurchases += bal;
          else if (derivedStatus === 'Open') currMeta.stats.openPurchases += bal;
        } else if (category === 'PURCHASE_RETURN') {
          currMeta.hasPurchases = true; currMeta.stats.purchaseReturns += total;
        }

        currMeta.stats.netSales = currMeta.stats.sales - currMeta.stats.saleReturns;
        currMeta.stats.netPurchases = currMeta.stats.purchases - currMeta.stats.purchaseReturns;
        currMeta.stats.grossPL = currMeta.stats.netSales - currMeta.stats.netPurchases;
        currMeta.stats.margin = currMeta.stats.netSales > 0 ? (currMeta.stats.grossPL / currMeta.stats.netSales) * 100 : 0;
        metaMap.set(mKey, currMeta);
      });
    };

    process(files.zohoInvoices, 'SALE'); 
    process(files.zohoBills, 'PURCHASE');
    process(files.zohoCreditNotes, 'SALE_RETURN'); 
    process(files.zohoVendorCredits, 'PURCHASE_RETURN');

    const groupedByMergeKey = new Map<string, Transaction[]>();
    transactions.forEach(t => {
      const mKey = t.bifurcated.mergeKey;
      const list = groupedByMergeKey.get(mKey) || [];
      list.push(t); groupedByMergeKey.set(mKey, list);
    });
    return { mergeKeys: Array.from(metaMap.keys()).sort(), partyMetadata: metaMap, partyTransactions: groupedByMergeKey };
  }, [files]);

  const filteredMergeKeys = useMemo(() => {
    const query = partySearch.toLowerCase().trim();
    return mergeKeys.filter(k => {
      const meta = partyMetadata.get(k);
      const matchesQuery = !query || meta.displayName.toLowerCase().includes(query) || 
                          Array.from(meta.originalNames).some((name: any) => String(name).toLowerCase().includes(query));
      const matchesCycle = (activeCycle === 'SALES' && meta.hasSales) || (activeCycle === 'PURCHASE' && meta.hasPurchases) || (activeCycle === 'PL');
      return matchesQuery && matchesCycle;
    });
  }, [mergeKeys, partySearch, partyMetadata, activeCycle]);

  const paginatedMergeKeys = useMemo(() => {
    const start = (partyPage - 1) * PARTIES_PER_PAGE;
    return filteredMergeKeys.slice(start, start + PARTIES_PER_PAGE);
  }, [filteredMergeKeys, partyPage]);

  const currentTransactions = useMemo(() => {
    if (!selectedPartyMergeKey) return [];
    let list = partyTransactions.get(selectedPartyMergeKey) || [];
    if (monthFilter !== 'All') {
      list = list.filter(t => t.month === monthFilter);
    }
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [selectedPartyMergeKey, partyTransactions, monthFilter]);

  const partyDetails = selectedPartyMergeKey ? partyMetadata.get(selectedPartyMergeKey) : null;

  useEffect(() => { setPartyPage(1); }, [partySearch, activeCycle]);

  const handlePDFExport = () => {
    window.print();
  };

  const renderSettlementGrid = (paid: number, overdue: number, open: number) => (
    <div className="bg-slate-50 dark:bg-slate-800/40 p-3 flex gap-4 mt-1 border-x border-b border-slate-100 dark:border-slate-800">
       <div className="flex-1 space-y-1">
          <div className="flex items-center gap-1 text-[7px] font-black text-emerald-600 uppercase">
             <CheckCircle2 size={10} /> SETTLED (PAID)
          </div>
          <div className="flex items-center justify-between">
             <span className="text-[8px] font-bold text-emerald-600/70">PAID:</span>
             <span className="text-[9px] font-black text-emerald-600 font-mono">₹{paid.toLocaleString()}</span>
          </div>
       </div>
       <div className="w-px bg-slate-200 dark:bg-slate-700 h-8 self-center"></div>
       <div className="flex-1 space-y-1">
          <div className="flex items-center gap-1 text-[7px] font-black text-amber-600 uppercase">
             <Clock size={10} /> OUTSTANDING
          </div>
          <div className="space-y-0.5">
             <div className="flex items-center justify-between">
                <span className="text-[7px] font-bold text-rose-500">OVERDUE:</span>
                <span className="text-[8px] font-black text-rose-500 font-mono">₹{overdue.toLocaleString()}</span>
             </div>
             <div className="flex items-center justify-between">
                <span className="text-[7px] font-bold text-amber-500">OPEN:</span>
                <span className="text-[8px] font-black text-amber-500 font-mono">₹{open.toLocaleString()}</span>
             </div>
          </div>
       </div>
    </div>
  );

  const renderPartyCard = (mKey: string) => {
    const meta = partyMetadata.get(mKey);
    if (!meta) return null;

    return (
      <div key={mKey} className="bg-white dark:bg-slate-900 p-6 rounded-none border border-slate-200 dark:border-slate-800 shadow-sm transition-all text-left flex flex-col gap-4 relative group hover:border-indigo-500 hover:shadow-xl cursor-pointer" onClick={() => setSelectedPartyMergeKey(mKey)}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
             <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-none text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all"><User size={14} /></div>
             <div className="flex flex-wrap gap-1">
                {Array.from(meta.marketplaces).map((m: any) => (
                   <span key={m} className={`px-1.5 py-0.5 rounded-none text-[6px] font-black uppercase tracking-widest ${m === 'Myntra' ? 'bg-orange-50 text-orange-600' : 'bg-emerald-50 text-emerald-600'}`}>{m}</span>
                ))}
             </div>
          </div>
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{meta.totalDocs} RECORDS</span>
        </div>

        <h3 className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight h-8 line-clamp-2">{meta.displayName}</h3>
        
        <div className="space-y-4">
           {meta.hasSales && (activeCycle === 'SALES' || activeCycle === 'PL') && (
              <div>
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-100 dark:border-slate-800">
                  <p className="text-[7px] font-black text-indigo-600 uppercase tracking-[0.2em] mb-2">Sales Audit Calculation</p>
                  <div className="bg-indigo-600 text-white p-2 rounded-none flex items-center justify-between shadow-sm mb-2">
                    <div className="flex flex-col"><span className="text-[5px] font-black uppercase opacity-60">Net Sale Formula</span><span className="text-[7px] font-black uppercase">SALE - RETURN = NET</span></div>
                    <span className="text-[10px] font-black font-mono">₹{meta.stats.netSales.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-[7px] font-black uppercase text-slate-500">
                    <div className="flex flex-col"><span>Gross (+)</span><span className="text-slate-900 dark:text-white">₹{meta.stats.sales.toLocaleString()}</span></div>
                    <div className="flex flex-col text-right"><span>Return (-)</span><span className="text-rose-500">₹{meta.stats.saleReturns.toLocaleString()}</span></div>
                  </div>
                </div>
                {renderSettlementGrid(meta.stats.paidSales, meta.stats.overdueSales, meta.stats.openSales)}
              </div>
           )}

           {meta.hasPurchases && (activeCycle === 'PURCHASE' || activeCycle === 'PL') && (
              <div>
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-100 dark:border-slate-800">
                  <p className="text-[7px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-2">Purchase Audit Calculation</p>
                  <div className="bg-emerald-600 text-white p-2 rounded-none flex items-center justify-between shadow-sm mb-2">
                    <div className="flex flex-col"><span className="text-[5px] font-black uppercase opacity-60">Net Purchase Formula</span><span className="text-[7px] font-black uppercase">PURCH - RETURN = NET</span></div>
                    <span className="text-[10px] font-black font-mono">₹{meta.stats.netPurchases.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-[7px] font-black uppercase text-slate-500">
                    <div className="flex flex-col"><span>Gross (+)</span><span className="text-slate-900 dark:text-white">₹{meta.stats.purchases.toLocaleString()}</span></div>
                    <div className="flex flex-col text-right"><span>Return (-)</span><span className="text-amber-500">₹{meta.stats.purchaseReturns.toLocaleString()}</span></div>
                  </div>
                </div>
                {renderSettlementGrid(meta.stats.paidPurchases, meta.stats.overduePurchases, meta.stats.openPurchases)}
              </div>
           )}

           <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col">
                 <span className="text-[7px] text-slate-400 font-black uppercase mb-1">Final Result (P/L)</span>
                 <span className={`px-2 py-1 text-[10px] font-black uppercase border ${meta.stats.grossPL >= 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-600' : 'bg-rose-50 text-rose-700 border-rose-600'}`}>
                    P/L: ₹{meta.stats.grossPL.toLocaleString()}
                 </span>
              </div>
              <div className="text-right">
                 <p className="text-[7px] text-slate-400 font-bold uppercase">Net Margin</p>
                 <p className="text-[11px] font-black text-slate-900 dark:text-white font-mono mt-0.5">{meta.stats.margin.toFixed(1)}%</p>
              </div>
           </div>
        </div>
      </div>
    );
  };

  if (!selectedPartyMergeKey) {
    return (
      <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-10 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-600 text-white rounded-none shadow-lg"><Database size={16} /></div>
              <div>
                <h1 className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-widest leading-none">Party Analysis Master</h1>
                <p className="text-[7px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Excel-Pattern Bifurcation Enabled</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-none border border-slate-200 dark:border-slate-700 shadow-inner">
                <button onClick={() => setActiveCycle('SALES')} className={`px-5 py-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest transition-all ${activeCycle === 'SALES' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400'}`}><ShoppingCart size={11} /> Sale</button>
                <button onClick={() => setActiveCycle('PURCHASE')} className={`px-5 py-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest transition-all ${activeCycle === 'PURCHASE' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400'}`}><Truck size={11} /> Purchase</button>
                <button onClick={() => setActiveCycle('PL')} className={`px-5 py-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest transition-all ${activeCycle === 'PL' ? 'bg-orange-600 text-white shadow-md' : 'text-slate-400'}`}><Calculator size={11} /> Net P/L</button>
              </div>
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} /><input type="text" placeholder="Find Party or Brand..." className="pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none text-[10px] font-black uppercase tracking-widest w-full outline-none focus:border-indigo-500 dark:text-white shadow-inner" value={partySearch} onChange={(e) => setPartySearch(e.target.value)} />
              </div>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">{paginatedMergeKeys.map(k => renderPartyCard(k))}</div></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 sticky top-0 z-40 shadow-sm print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button onClick={() => setSelectedPartyMergeKey(null)} className="p-1.5 bg-slate-50 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-900 dark:hover:bg-white hover:text-white dark:hover:text-slate-900 transition-all shadow-sm active:scale-95"><ArrowLeft size={14} /></button>
            <div><h1 className="text-[12px] font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">{partyDetails.displayName}</h1><p className="text-[7px] text-slate-400 font-black uppercase mt-1 tracking-widest">CONSOLIDATED AUDIT: Includes {Array.from(partyDetails.marketplaces).filter(Boolean).join(', ') || 'Various'} data</p></div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 border border-slate-200 dark:border-slate-800"><Calendar size={12} className="text-slate-400" /><select className="bg-transparent text-[9px] font-black uppercase tracking-widest outline-none dark:text-white" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}><option value="All">All Periods</option>{Array.from(new Set(currentTransactions.map(t => t.month))).map(m => <option key={m} value={m}>{m}</option>)}</select></div>
            <button 
              onClick={handlePDFExport} 
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-none text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-md transition-all active:scale-95"
            >
              <FileDown size={14} /> PDF Export
            </button>
            <button onClick={() => window.print()} className="px-5 py-2.5 bg-slate-900 text-white rounded-none text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-md"><Printer size={14} /> Party Ledger Export</button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar print:p-0 print:overflow-visible">
        {/* REPORT HEADER FOR PRINT ONLY */}
        <div className="hidden print:block mb-8 border-b-4 border-slate-950 pb-6">
           <div className="flex justify-between items-start">
              <div>
                 <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-950">Party Audit Ledger</h1>
                 <p className="text-xs font-bold text-slate-500 uppercase mt-2 italic tracking-widest">Precision Recon Report • {new Date().toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                 <div className="bg-slate-950 text-white px-6 py-4 shadow-xl">
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Entity Identity</p>
                    <p className="text-xl font-black uppercase tracking-tight">{partyDetails.displayName}</p>
                 </div>
              </div>
           </div>
           <div className="grid grid-cols-4 gap-8 mt-8 border-t border-slate-100 pt-6">
               <div className="border-l-2 border-slate-200 pl-4">
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Marketplace Context</p>
                   <p className="text-sm font-black text-slate-800 uppercase">{Array.from(partyDetails.marketplaces).filter(Boolean).join(', ') || 'N/A'}</p>
               </div>
               <div className="border-l-2 border-slate-200 pl-4">
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Doc Registry Count</p>
                   <p className="text-sm font-black text-slate-800">{partyDetails.totalDocs} Entries</p>
               </div>
               <div className="border-l-2 border-slate-200 pl-4">
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Audited Period</p>
                   <p className="text-sm font-black text-slate-800 uppercase">{monthFilter === 'All' ? 'Complete Timeline' : monthFilter}</p>
               </div>
               <div className="border-l-2 border-indigo-600 pl-4 bg-indigo-50/30 py-2">
                   <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Profit/Loss (Impact)</p>
                   <p className={`text-lg font-black font-mono ${partyDetails.stats.grossPL >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>₹{partyDetails.stats.grossPL.toLocaleString()}</p>
               </div>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 print:mb-12 print:gap-2">
            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 border-l-indigo-600 shadow-sm flex flex-col justify-between h-28 print:h-20 print:shadow-none"><span className="text-[8px] text-slate-400 font-black uppercase tracking-widest leading-none">Net Sale Flow (Consolidated)</span><div><p className="text-xl font-black font-mono text-slate-900 dark:text-white print:text-lg">₹{partyDetails.stats.netSales.toLocaleString()}</p></div></div>
            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 border-l-emerald-600 shadow-sm flex flex-col justify-between h-28 print:h-20 print:shadow-none"><span className="text-[8px] text-slate-400 font-black uppercase tracking-widest leading-none">Net Purchase Flow (Consolidated)</span><div><p className="text-xl font-black font-mono text-slate-900 dark:text-white print:text-lg">₹{partyDetails.stats.netPurchases.toLocaleString()}</p></div></div>
            <div className={`p-5 border shadow-xl flex flex-col justify-between h-28 print:h-20 print:shadow-none print:bg-slate-100 print:text-slate-900 ${partyDetails.stats.grossPL >= 0 ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-rose-600 border-rose-700 text-white'}`}><span className="text-[8px] font-black uppercase tracking-widest leading-none opacity-60">Final P/L Impact</span><div><p className="text-2xl font-black font-mono tracking-tighter print:text-xl">₹{partyDetails.stats.grossPL.toLocaleString()}</p></div></div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm flex flex-col overflow-hidden print:shadow-none print:border-slate-300">
           <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 print:bg-slate-100 hidden print:block">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-900">Comprehensive Transaction Audit Trail</h3>
           </div>
           <div className="overflow-x-auto print:overflow-visible custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[1200px] print:min-w-full">
                <thead>
                  <tr className="bg-white dark:bg-slate-900 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 print:text-slate-900 print:bg-slate-50">
                    <th className="px-6 py-4">Audit Date</th>
                    <th className="px-6 py-4">Marketplace</th>
                    <th className="px-6 py-4">Type</th>
                    <th className="px-6 py-4">Document #</th>
                    <th className="px-6 py-4 text-right">Gross (Taxable)</th>
                    <th className="px-6 py-4 text-right">Tax (GST)</th>
                    <th className="px-6 py-4 text-right">Net (Total)</th>
                    <th className="px-6 py-4 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800 text-[10px] print:text-[9px]">
                  {(typeof window !== 'undefined' && window.matchMedia('print').matches ? currentTransactions : currentTransactions.slice(0, 500)).map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors print:break-inside-avoid print:bg-white">
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white uppercase">{t.date}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 font-black uppercase text-[8px] print:text-[7px] ${t.bifurcated.marketplace === 'Myntra' ? 'text-orange-500' : t.bifurcated.marketplace === 'Ajio' ? 'text-emerald-500' : 'text-indigo-600'}`}>{t.bifurcated.marketplace}</span>
                      </td>
                      <td className="px-6 py-4">{getCategoryBadge(t.category)}</td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">{t.docNumber}</td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-500">
                        {t.category.includes('RETURN') && '-'}₹{t.taxableAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-400">
                        {t.category.includes('RETURN') && '-'}₹{t.taxAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}
                      </td>
                      <td className={`px-6 py-4 text-right font-mono font-black ${t.category.includes('RETURN') ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                        {t.category.includes('RETURN') && '-'}₹{t.amount.toLocaleString(undefined, {minimumFractionDigits: 2})}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className="font-black font-mono text-slate-900 dark:text-white">₹{t.balance.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                          {getStatusBadge(t)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {currentTransactions.length > 0 && (
                  <tfoot className="bg-slate-50 dark:bg-slate-950 border-t-2 border-slate-200 dark:border-slate-800 print:bg-slate-100 print:text-slate-950 font-black">
                     <tr>
                        <td colSpan={6} className="px-6 py-4 text-right uppercase text-[9px] tracking-widest text-slate-500 print:text-slate-900">Total Net Audited Value</td>
                        <td className={`px-6 py-4 text-right font-mono text-[12px] print:text-sm ${partyDetails.stats.grossPL >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                           ₹{partyDetails.stats.grossPL.toLocaleString(undefined, {minimumFractionDigits: 2})}
                        </td>
                        <td></td>
                     </tr>
                  </tfoot>
                )}
              </table>
           </div>
        </div>
        
        {/* REPORT FOOTER FOR PRINT */}
        <div className="hidden print:flex justify-between items-center mt-12 border-t border-slate-200 pt-6">
           <div className="flex items-center gap-2">
              <div className="p-1.5 bg-slate-950 text-white"><Database size={12} /></div>
              <span className="text-[8px] font-black uppercase tracking-widest">Seller Finance Reconciliation Engine v4.0</span>
           </div>
           <span className="text-[8px] font-bold text-slate-400 uppercase">CONFIDENTIAL AUDIT LEDGER • GENERATED AT {new Date().toLocaleTimeString()}</span>
        </div>
      </div>

      <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 3px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 0; }
          @media print {
            @page { size: landscape; margin: 0.5cm; }
            body { background: white !important; color: black !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; overflow: visible !important; }
            .print\:hidden { display: none !important; }
            .print\:overflow-visible { overflow: visible !important; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
            .flex-1 { overflow: visible !important; }
            ::-webkit-scrollbar { display: none; }
          }
      `}</style>
    </div>
  );
};

export default PartyAnalysisView;