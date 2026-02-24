
import React, { useMemo, useState, useDeferredValue, useCallback, useEffect } from 'react';
import { 
  CreditCard, 
  Search, 
  AlertTriangle, 
  CheckCircle2,
  Printer,
  FileSpreadsheet,
  Filter,
  CheckSquare,
  Square,
  ArrowRightCircle,
  FileDown,
  Trash2,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Archive,
  Loader2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

interface PaymentReadyViewProps {
  zohoBills: any[];
  zohoVendorCredits: any[];
}

const PaymentReadyView: React.FC<PaymentReadyViewProps> = ({ zohoBills = [], zohoVendorCredits = [] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedParty, setSelectedParty] = useState<string>('ALL');
  const [selectedBillIds, setSelectedBillIds] = useState<Set<string>>(new Set());
  const [selectedCreditIds, setSelectedCreditIds] = useState<Set<string>>(new Set());
  const [isZipping, setIsZipping] = useState(false);
  
  // Pagination State
  const [pageSize, setPageSize] = useState(100);
  const [currentBillPage, setCurrentBillPage] = useState(1);
  const [currentCreditPage, setCurrentCreditPage] = useState(1);
  
  const deferredSearch = useDeferredValue(searchTerm);

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const overdueBills = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return zohoBills.filter(bill => {
      const balance = parseNum(bill.balance || bill.bcy_balance || 0);
      const status = String(bill.status || '').toLowerCase();
      if (status === 'void' || balance <= 0.01) return false;
      if (status === 'overdue') return true;
      const dueDateStr = bill.due_date || '';
      if (dueDateStr) {
        const dDate = new Date(dueDateStr);
        return !isNaN(dDate.getTime()) && dDate < today;
      }
      return false;
    }).map((bill, index) => ({
      id: `bill-${bill.bill_number}-${index}`,
      party_name: bill.vendor_name || bill.vendor || bill.party_name || '-',
      date: bill.date || bill.bill_date || '-',
      due_date: bill.due_date || '-',
      bill_number: bill.bill_number || '-',
      reference_number: bill.reference_number || '-',
      status: 'Overdue',
      total: parseNum(bill.bcy_total || bill.amount || 0)
    }));
  }, [zohoBills]);

  const openCredits = useMemo(() => {
    return zohoVendorCredits.filter(credit => {
      const balance = parseNum(credit.balance || credit.bcy_balance || 0);
      const status = String(credit.status || '').toLowerCase();
      return balance > 0.01 || status === 'open' || status === 'active';
    }).map((credit, index) => ({
      id: `credit-${credit.vendor_credit_number}-${index}`,
      party_name: credit.vendor_name || credit.vendor || credit.party_name || '-',
      date: credit.date || credit.vendor_credit_date || '-',
      cf_system_credit_numbers: 
        credit.vendor_credit_cf_system_credit_note_numbers ||
        credit['vendor_credit_cf_system_credit_note_-_numbers'] ||
        credit.cf_system_credit_note_numbers || 
        credit.system_credit_note_numbers || 
        credit['cf_system_credit_note_-_numbers'] ||
        credit['system_credit_note_-_numbers'] || '-',
      vendor_credit_number: credit.vendor_credit_number || '-',
      reference_number: credit.reference_number || '-',
      status: 'Open',
      total: parseNum(credit.bcy_total || credit.total || 0)
    }));
  }, [zohoVendorCredits]);

  const parties = useMemo(() => {
    const set = new Set<string>();
    overdueBills.forEach(b => set.add(b.party_name));
    openCredits.forEach(c => set.add(c.party_name));
    return Array.from(set).sort();
  }, [overdueBills, openCredits]);

  const filteredBills = useMemo(() => {
    const s = deferredSearch.toLowerCase();
    return overdueBills.filter(b => 
      (selectedParty === 'ALL' || b.party_name === selectedParty) &&
      (b.bill_number.toLowerCase().includes(s) || 
       b.reference_number.toLowerCase().includes(s) ||
       b.party_name.toLowerCase().includes(s))
    );
  }, [overdueBills, deferredSearch, selectedParty]);

  const filteredCredits = useMemo(() => {
    const s = deferredSearch.toLowerCase();
    return openCredits.filter(c => 
      (selectedParty === 'ALL' || c.party_name === selectedParty) &&
      (c.vendor_credit_number.toLowerCase().includes(s) || 
       c.reference_number.toLowerCase().includes(s) ||
       c.party_name.toLowerCase().includes(s))
    );
  }, [openCredits, deferredSearch, selectedParty]);

  const totalBillPages = Math.ceil(filteredBills.length / pageSize);
  const totalCreditPages = Math.ceil(filteredCredits.length / pageSize);

  const paginatedBills = useMemo(() => {
    const start = (currentBillPage - 1) * pageSize;
    return filteredBills.slice(start, start + pageSize);
  }, [filteredBills, currentBillPage, pageSize]);

  const paginatedCredits = useMemo(() => {
    const start = (currentCreditPage - 1) * pageSize;
    return filteredCredits.slice(start, start + pageSize);
  }, [filteredCredits, currentCreditPage, pageSize]);

  useEffect(() => {
    setCurrentBillPage(1);
    setCurrentCreditPage(1);
  }, [deferredSearch, selectedParty, pageSize]);

  const toggleBill = useCallback((id: string) => {
    setSelectedBillIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleCredit = useCallback((id: string) => {
    setSelectedCreditIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectPageBills = () => {
    const nextBills = new Set(selectedBillIds);
    paginatedBills.forEach(b => nextBills.add(b.id));
    setSelectedBillIds(nextBills);
  };

  const selectPageCredits = () => {
    const nextCredits = new Set(selectedCreditIds);
    paginatedCredits.forEach(c => nextCredits.add(c.id));
    setSelectedCreditIds(nextCredits);
  };

  const handleGlobalBatchExport = () => {
    const billsSource = selectedBillIds.size > 0 
      ? filteredBills.filter(b => selectedBillIds.has(b.id)) 
      : filteredBills;
    const creditsSource = selectedCreditIds.size > 0 
      ? filteredCredits.filter(c => selectedCreditIds.has(c.id)) 
      : [...filteredCredits];

    const wb = XLSX.utils.book_new();
    const batchSheetNames: string[] = [];
    
    let creditIdx = 0;
    let batchCounter = 0;

    // 1. GENERATE NON-NEGATIVE BATCHES
    for (let i = 0; i < billsSource.length; i += 100) {
      batchCounter++;
      const currentBillBatch = billsSource.slice(i, i + 100);
      const billBatchTotal = currentBillBatch.reduce((sum, b) => sum + b.total, 0);
      
      const currentCreditBatch: any[] = [];
      let runningCreditTotal = 0;

      // Greedily consume credits only if net stays >= 0
      while (creditIdx < creditsSource.length) {
        const nextCredit = creditsSource[creditIdx];
        if (runningCreditTotal + nextCredit.total <= billBatchTotal) {
          currentCreditBatch.push(nextCredit);
          runningCreditTotal += nextCredit.total;
          creditIdx++;
        } else {
          // Next credit would cause negative net, stop here for this batch
          break;
        }
      }

      const sName = `Batch_${batchCounter}`;
      batchSheetNames.push(sName);

      const sheetData = [];
      sheetData.push({
        'BILL DATE': `GLOBAL BATCH ${batchCounter}`,
        'BILL DUE DATE': '',
        'BILL NUMBER': '',
        'BILL REFERENCE': '',
        'VENDOR NAME': '',
        'BILL STATUS': '',
        'BILL AMOUNT': billBatchTotal,
        '---': ' | ',
        'CREDIT DATE': `CREDIT SUM:`,
        'CREDIT NUMBER': '',
        'CREDIT REFERENCE': '',
        'CREDIT PARTY': '',
        'CREDIT STATUS': '',
        'CREDIT AMOUNT': runningCreditTotal,
        'SYSTEM LINK IDS': `NET: ₹${(billBatchTotal - runningCreditTotal).toLocaleString()}`
      });

      const maxLen = Math.max(currentBillBatch.length, currentCreditBatch.length);
      for (let j = 0; j < maxLen; j++) {
        const b = currentBillBatch[j];
        const c = currentCreditBatch[j];
        sheetData.push({
          'BILL DATE': b?.date || '',
          'BILL DUE DATE': b?.due_date || '',
          'BILL NUMBER': b?.bill_number || '',
          'BILL REFERENCE': b?.reference_number || '',
          'VENDOR NAME': b?.party_name || '',
          'BILL STATUS': b?.status || '',
          'BILL AMOUNT': b?.total || '',
          '---': ' | ',
          'CREDIT DATE': c?.date || '',
          'CREDIT NUMBER': c?.vendor_credit_number || '',
          'CREDIT REFERENCE': c?.reference_number || '',
          'CREDIT PARTY': c?.party_name || '',
          'CREDIT STATUS': c?.status || '',
          'CREDIT AMOUNT': c?.total || '',
          'SYSTEM LINK IDS': c?.cf_system_credit_numbers || ''
        });
      }

      const ws = XLSX.utils.json_to_sheet(sheetData);
      ws['!cols'] = [
        {wch: 12}, {wch: 12}, {wch: 15}, {wch: 18}, {wch: 25}, {wch: 12}, {wch: 12}, 
        {wch: 5}, 
        {wch: 12}, {wch: 15}, {wch: 18}, {wch: 25}, {wch: 12}, {wch: 12}, {wch: 35}
      ];
      XLSX.utils.book_append_sheet(wb, ws, sName);
    }

    // 2. HANDLE OVERFLOW CREDITS (Credits that didn't fit in any bill batch)
    if (creditIdx < creditsSource.length) {
      const remainingCredits = creditsSource.slice(creditIdx);
      const overflowData = remainingCredits.map(c => ({
        'CREDIT DATE': c.date,
        'CREDIT NUMBER': c.vendor_credit_number,
        'CREDIT REFERENCE': c.reference_number,
        'CREDIT PARTY': c.party_name,
        'CREDIT STATUS': c.status,
        'CREDIT AMOUNT': c.total,
        'SYSTEM LINK IDS': c.cf_system_credit_numbers
      }));
      const wsOverflow = XLSX.utils.json_to_sheet(overflowData);
      XLSX.utils.book_append_sheet(wb, wsOverflow, "OVERFLOW_CREDITS");
    }

    // 3. GENERATE AUDIT SUMMARY
    if (batchSheetNames.length > 0) {
      const billFormula = batchSheetNames.map(name => `'${name}'!G2`).join(',');
      const creditFormula = batchSheetNames.map(name => `'${name}'!N2`).join(',');

      const aoaSummary = [
        ['AUDIT METRIC', 'VALUE (BCY)'],
        ['TOTAL BILLS AUDITED', { f: `SUM(${billFormula})` }],
        ['TOTAL VENDOR CREDITS APPLIED', { f: `SUM(${creditFormula})` }],
        ['NET SETTLEMENT AMOUNT', { f: 'B2-B3' }],
        ['', ''],
        ['TOTAL OVERFLOW CREDITS', creditIdx < creditsSource.length ? creditsSource.slice(creditIdx).reduce((a,c)=>a+c.total,0) : 0],
        ['RECORD COUNT (BILLS)', billsSource.length],
        ['RECORD COUNT (CREDITS)', creditIdx],
        ['EXPORT TIMESTAMP', new Date().toLocaleString()]
      ];

      const wsSummary = XLSX.utils.aoa_to_sheet(aoaSummary);
      wsSummary['!cols'] = [{ wch: 40 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsSummary, "AUDIT_SUMMARY");
      
      const names = wb.SheetNames;
      const last = names.pop()!;
      wb.SheetNames = [last, ...names];

      XLSX.writeFile(wb, `Global_Audit_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      alert("No bills available for export.");
    }
  };

  const handleZipPartyExport = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const billMap = new Map<string, any[]>();
      const creditMap = new Map<string, any[]>();

      filteredBills.forEach(b => {
        const list = billMap.get(b.party_name) || [];
        list.push(b);
        billMap.set(b.party_name, list);
      });

      filteredCredits.forEach(c => {
        const list = creditMap.get(c.party_name) || [];
        list.push(c);
        creditMap.set(c.party_name, list);
      });

      const uniqueParties = Array.from(new Set([...billMap.keys(), ...creditMap.keys()])).sort();

      for (const party of uniqueParties) {
        const partyBills = billMap.get(party) || [];
        const partyCredits = [...(creditMap.get(party) || [])];
        
        if (partyBills.length === 0) continue;

        const wb = XLSX.utils.book_new();
        const pBatchSheetNames: string[] = [];
        let pCreditIdx = 0;
        let pBatchCounter = 0;

        for (let i = 0; i < partyBills.length; i += 100) {
          pBatchCounter++;
          const bBatch = partyBills.slice(i, i + 100);
          const bBatchTotal = bBatch.reduce((sum, b) => sum + b.total, 0);
          
          const cBatch: any[] = [];
          let runningC = 0;

          while (pCreditIdx < partyCredits.length) {
            const nextC = partyCredits[pCreditIdx];
            if (runningC + nextC.total <= bBatchTotal) {
              cBatch.push(nextC);
              runningC += nextC.total;
              pCreditIdx++;
            } else {
              break;
            }
          }

          const sName = `Batch_${pBatchCounter}`;
          pBatchSheetNames.push(sName);

          const sheetData = [];
          sheetData.push({
            'BILL DATE': `PARTY: ${party}`,
            'BILL DUE DATE': `BATCH: ${pBatchCounter}`,
            'BILL NUMBER': '',
            'BILL REFERENCE': '',
            'VENDOR NAME': '',
            'BILL STATUS': '',
            'BILL AMOUNT': bBatchTotal,
            '---': ' | ',
            'CREDIT DATE': `CREDIT SUM:`,
            'CREDIT NUMBER': '',
            'CREDIT REFERENCE': '',
            'CREDIT PARTY': '',
            'CREDIT STATUS': '',
            'CREDIT AMOUNT': runningC,
            'SYSTEM LINK IDS': `NET: ₹${(bBatchTotal - runningC).toLocaleString()}`
          });

          const max = Math.max(bBatch.length, cBatch.length);
          for (let j = 0; j < max; j++) {
            const b = bBatch[j];
            const c = cBatch[j];
            sheetData.push({
              'BILL DATE': b?.date || '', 'BILL DUE DATE': b?.due_date || '', 'BILL NUMBER': b?.bill_number || '', 'BILL REFERENCE': b?.reference_number || '', 'VENDOR NAME': b?.party_name || '', 'BILL STATUS': b?.status || '', 'BILL AMOUNT': b?.total || '', '---': ' | ',
              'CREDIT DATE': c?.date || '', 'CREDIT NUMBER': c?.vendor_credit_number || '', 'CREDIT REFERENCE': c?.reference_number || '', 'CREDIT PARTY': c?.party_name || '', 'CREDIT STATUS': c?.status || '', 'CREDIT AMOUNT': c?.total || '', 'SYSTEM LINK IDS': c?.cf_system_credit_numbers || ''
            });
          }

          const ws = XLSX.utils.json_to_sheet(sheetData);
          XLSX.utils.book_append_sheet(wb, ws, sName);
        }

        if (pCreditIdx < partyCredits.length) {
          const rem = partyCredits.slice(pCreditIdx);
          const wsRem = XLSX.utils.json_to_sheet(rem);
          XLSX.utils.book_append_sheet(wb, wsRem, "OVERFLOW_CREDITS");
        }

        if (pBatchCounter > 0) {
          const bF = pBatchSheetNames.map(n => `'${n}'!G2`).join(',');
          const cF = pBatchSheetNames.map(n => `'${n}'!N2`).join(',');
          const aoaPS = [['ENTITY AUDIT', 'VALUE'], ['PARTY NAME', party], ['TOTAL BILLS', { f: `SUM(${bF})` }], ['TOTAL CREDITS', { f: `SUM(${cF})` }], ['NET PAYABLE', { f: 'B3-B4' }], ['BILL COUNT', partyBills.length], ['CREDIT COUNT', pCreditIdx]];
          const wsPS = XLSX.utils.aoa_to_sheet(aoaPS);
          XLSX.utils.book_append_sheet(wb, wsPS, "PARTY_SUMMARY");
          const names = wb.SheetNames;
          const last = names.pop()!;
          wb.SheetNames = [last, ...names];
          const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          const cleanPartyName = party.replace(/[/\\?%*:|"<>]/g, '_').substring(0, 50);
          zip.file(`${cleanPartyName}.xlsx`, wbOut);
        }
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Parties_Audit_Export_${new Date().toISOString().split('T')[0]}.zip`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Export failed.");
    } finally {
      setIsZipping(false);
    }
  };

  const totalSelected = selectedBillIds.size + selectedCreditIds.size;
  const netSelectedValue = useMemo(() => {
    const billsVal = filteredBills.filter(b => selectedBillIds.has(b.id)).reduce((a, b) => a + b.total, 0);
    const creditsVal = filteredCredits.filter(c => selectedCreditIds.has(c.id)).reduce((a, c) => a + c.total, 0);
    return billsVal - creditsVal;
  }, [filteredBills, filteredCredits, selectedBillIds, selectedCreditIds]);

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 transition-colors duration-300 overflow-y-auto p-6 scroll-smooth">
      <div className="mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:hidden">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-600 text-white rounded-none shadow-xl transform hover:rotate-3 transition-transform">
            <CreditCard size={24} />
          </div>
          <div>
            <h1 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none">Payment to Ready</h1>
            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
              <Layers size={10} className="text-indigo-500" /> BATCH RECONCILIATION ENGINE
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2 shadow-sm">
            <Filter size={12} className="text-slate-400" />
            <select 
              className="bg-transparent text-[9px] font-black uppercase tracking-widest outline-none dark:text-white cursor-pointer"
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
            >
              <option value="ALL">Filtered Party: All</option>
              {parties.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
            <input 
              type="text" 
              placeholder="Search IDs..."
              className="pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none text-[10px] font-black uppercase tracking-widest w-full outline-none focus:border-indigo-500 shadow-inner dark:text-white transition-all" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1 shadow-sm">
            <span className="text-[8px] font-black text-slate-400 uppercase">Page Size:</span>
            <select 
              className="bg-transparent text-[10px] font-black outline-none dark:text-white cursor-pointer"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              <option value={100}>100</option>
              <option value={250}>250</option>
              <option value={500}>500</option>
              <option value={1000}>1000</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={handleZipPartyExport}
              disabled={isZipping}
              className="px-6 py-2.5 bg-indigo-900 dark:bg-indigo-600 text-white rounded-none text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50"
            >
              {isZipping ? <Loader2 size={14} className="animate-spin" /> : <Archive size={14} />} 
              {isZipping ? 'Zipping...' : 'Export Party ZIP'}
            </button>
            <button 
              onClick={handleGlobalBatchExport}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-none text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-2 shadow-lg transition-all active:scale-95"
            >
              <FileDown size={14} /> Global Batch Export
            </button>
          </div>
          
          <button onClick={() => window.print()} className="px-6 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-none text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-md hover:bg-slate-800 transition-all">
            <Printer size={14} /> Print Audit
          </button>
        </div>
      </div>

      <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] transition-all duration-500 transform ${totalSelected > 0 ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'}`}>
        <div className="bg-slate-900 dark:bg-indigo-950 text-white p-5 shadow-2xl border-t-4 border-indigo-500 flex items-center gap-10 min-w-[600px] backdrop-blur-md bg-opacity-95">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-600 flex items-center justify-center font-black text-xl shadow-inner animate-pulse">{totalSelected}</div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300">Selected for Advice</p>
                <p className="text-[8px] text-white/50 font-bold uppercase tracking-widest mt-0.5">Ready for Batch Export</p>
              </div>
           </div>
           <div className="flex-1 border-x border-white/10 px-8">
              <p className="text-[9px] font-black uppercase tracking-widest text-indigo-400 mb-1">Net Selection Value</p>
              <p className={`text-2xl font-mono font-black tracking-tighter ${netSelectedValue < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                ₹{netSelectedValue.toLocaleString()}
              </p>
           </div>
           <div className="flex gap-4">
              <button 
                onClick={() => { setSelectedBillIds(new Set()); setSelectedCreditIds(new Set()); }} 
                className="px-4 py-2 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-rose-400 transition-colors flex items-center gap-2"
              >
                <Trash2 size={12} /> Reset
              </button>
              <button 
                onClick={handleGlobalBatchExport}
                className="px-8 py-3 bg-indigo-600 hover:bg-indigo-50 text-white font-black text-[10px] uppercase tracking-[0.2em] flex items-center gap-3 shadow-lg transition-all active:scale-95"
              >
                <ArrowRightCircle size={16} /> Export Selected
              </button>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-12 pb-40">
        <section className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="p-1.5 bg-rose-50 dark:bg-rose-900/20 text-rose-500"><AlertTriangle size={16} /></div>
            <h2 className="text-[12px] font-black text-slate-900 dark:text-white uppercase tracking-[0.2em]">Overdue Bill Audit</h2>
            <div className="flex-1"></div>
            <button 
              onClick={selectPageBills}
              className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-1.5 uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100 dark:border-indigo-900/50"
            >
              Select Page
            </button>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{filteredBills.length} RECORDS</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                    <th className="px-6 py-4 w-12 text-center">Select</th>
                    <th className="px-6 py-4">Party Identity</th>
                    <th className="px-6 py-4">Timeline</th>
                    <th className="px-6 py-4">Bill #</th>
                    <th className="px-6 py-4">Ref #</th>
                    <th className="px-6 py-4 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
                  {paginatedBills.length > 0 ? paginatedBills.map((bill) => (
                    <tr 
                      key={bill.id} 
                      onClick={() => toggleBill(bill.id)} 
                      className={`cursor-pointer transition-all duration-200 group ${selectedBillIds.has(bill.id) ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                    >
                      <td className="px-6 py-4 text-center">
                        {selectedBillIds.has(bill.id) ? <CheckSquare size={16} className="text-indigo-600 mx-auto" /> : <Square size={16} className="text-slate-300 mx-auto" />}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-black text-slate-900 dark:text-white uppercase tracking-tight block">{bill.party_name}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-700 dark:text-slate-300">{bill.date}</span>
                          <span className="text-rose-500 font-black text-[9px] uppercase">Due: {bill.due_date}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">{bill.bill_number}</td>
                      <td className="px-6 py-4 text-slate-500 font-mono text-[9px]">{bill.reference_number}</td>
                      <td className="px-6 py-4 text-right font-mono font-black text-slate-900 dark:text-white">
                        ₹{bill.total.toLocaleString()}
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={6} className="px-6 py-24 text-center text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">No bills found</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            
            {totalBillPages > 1 && (
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  Page {currentBillPage} / {totalBillPages}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setCurrentBillPage(1)} disabled={currentBillPage === 1} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronsLeft size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentBillPage(p => Math.max(1, p - 1))} disabled={currentBillPage === 1} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronLeft size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentBillPage(p => Math.min(totalBillPages, p + 1))} disabled={currentBillPage === totalBillPages} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronRight size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentBillPage(totalBillPages)} disabled={currentBillPage === totalBillPages} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronsRight size={14} className="dark:text-white"/></button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700">
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500"><CheckCircle2 size={16} /></div>
            <h2 className="text-[12px] font-black text-slate-900 dark:text-white uppercase tracking-[0.2em]">Open Vendor Credits</h2>
            <div className="flex-1"></div>
            <button 
              onClick={selectPageCredits}
              className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-1.5 uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100 dark:border-indigo-900/50"
            >
              Select Page
            </button>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{filteredCredits.length} RECORDS</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                    <th className="px-6 py-4 w-12 text-center">Select</th>
                    <th className="px-6 py-4">Party Identity</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Credit #</th>
                    <th className="px-6 py-4">System Link</th>
                    <th className="px-6 py-4 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
                  {paginatedCredits.length > 0 ? paginatedCredits.map((credit) => (
                    <tr 
                      key={credit.id} 
                      onClick={() => toggleCredit(credit.id)} 
                      className={`cursor-pointer transition-all duration-200 group ${selectedCreditIds.has(credit.id) ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                    >
                      <td className="px-6 py-4 text-center">
                        {selectedCreditIds.has(credit.id) ? <CheckSquare size={16} className="text-indigo-600 mx-auto" /> : <Square size={16} className="text-slate-300 mx-auto" />}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-black text-slate-900 dark:text-white uppercase tracking-tight block">{credit.party_name}</span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-300">{credit.date}</td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">{credit.vendor_credit_number}</td>
                      <td className="px-6 py-4 text-indigo-600 font-black text-[9px] truncate max-w-[150px]">{credit.cf_system_credit_numbers}</td>
                      <td className="px-6 py-4 text-right font-mono font-black text-rose-600">
                        ₹{credit.total.toLocaleString()}
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={6} className="px-6 py-24 text-center text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">No credits available</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalCreditPages > 1 && (
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  Page {currentCreditPage} / {totalCreditPages}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setCurrentCreditPage(1)} disabled={currentCreditPage === 1} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronsLeft size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentCreditPage(p => Math.max(1, p - 1))} disabled={currentBillPage === 1} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronLeft size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentCreditPage(p => Math.min(totalCreditPages, p + 1))} disabled={currentCreditPage === totalCreditPages} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronRight size={14} className="dark:text-white"/></button>
                  <button onClick={() => setCurrentCreditPage(totalCreditPages)} disabled={currentCreditPage === totalCreditPages} className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronsRight size={14} className="dark:text-white"/></button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #6366f133; border-radius: 0; }
        @media print {
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default PaymentReadyView;
