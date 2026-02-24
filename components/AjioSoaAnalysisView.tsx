import React, { useMemo, useState, useEffect } from 'react';
import { 
  Search, User, ArrowLeft, Database, ChevronRight, 
  FileSearch, Zap, Banknote, ClipboardList, CheckCircle2, 
  AlertCircle, Calendar, Hash, FileSpreadsheet, ChevronLeft,
  Download, ListFilter, Info, Link2
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface AjioSoaAnalysisViewProps {
  soaData: any[];
}

const VENDOR_MAPPING: Record<string, string> = {
  'DV00342219': '206-Brown Culture',
  'DV00342229': '221-Bellstone',
  'DV00342230': '196-FELIX',
  'DV00342231': '101-BHARVITA',
  'DV00342622': '202-Adina Claim Comfort',
  'DV00342624': '255-PRANJAL',
  'DV00342627': '181-REBELIFY',
  'DV00342640': '182-KADIYU',
  'DV00342661': 'Felopie',
  'DV00342221': 'M. D. FASHION',
  'DV00342666': '127-MORE & MORE',
  'DV00342669': 'KOMZ- THE FASHION STORE',
  'DV00342670': '172-Vimla Print',
  'DV00337143': '157-DEELMO',
  'DV00342222': '180-Uniplanet Store',
  'DV00342223': 'MAYRA FASHION',
  'DV00343217': '119-C J Enterprise',
  'DV00342225': '230-JYESHTA',
  'DV00342226': '215-KESUDI',
  'DV00342227': 'AJ9-MADHAVISTA'
};

const SAP_TYPE_LABELS: Record<string, string> = {
  'KP': 'Outgoing Pymt - Auto',
  'AB': 'Account Clearing',
  'KG': 'GST Retention Doc',
  'IC': 'Invoice Credit Note',
  'G4': 'Dropship vendor IV',
  'ZK': 'Cust.& vend.Postings',
  'KE': 'Rev - Outgoing pymt'
};

const AjioSoaAnalysisView: React.FC<AjioSoaAnalysisViewProps> = ({ soaData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVendorCode, setSelectedVendorCode] = useState<string | null>(null);
  const [selectedClearingDoc, setSelectedClearingDoc] = useState<string | null>(null);
  
  const [detailPage, setDetailPage] = useState(1);
  const DETAIL_PAGE_SIZE = 100;

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const analysis = useMemo(() => {
    const parties = new Map<string, any>();

    soaData.forEach(item => {
      // Extensive header mapping for Ajio SOA variants
      const vCode = String(
        item.vendorcode || item.vendor_code || item.vendor || item.vendor_no || 
        item.account || item['vendor'] || item['account_no'] || 'NA'
      ).trim();

      const pName = VENDOR_MAPPING[vCode] || String(
        item.party_name || item.vendor_name || item.name || item['name_1'] || 'Unknown Party'
      ).trim();
      
      const rawType = String(
        item.type || item.doc_type || item.document_type || item.bl_art || 
        item.bl_art_ || item['doc._type'] || ''
      ).toUpperCase().trim();
      
      let typeCode = 'OTHER';
      for (const code of Object.keys(SAP_TYPE_LABELS)) {
        if (rawType.includes(code)) {
          typeCode = code;
          break;
        }
      }
      
      let amount = 0;
      const debit = item.debit || item['debit'];
      const credit = item.credit || item['credit'];
      if (debit !== undefined && credit !== undefined) {
          amount = parseNum(credit) - parseNum(debit);
      } else {
          const val = item.amount || item.amount_in_local_currency || item.val_in_rep_cur || 
                      item.total || item['amount_in_local_currency'] || 0;
          amount = parseNum(val);
      }

      const clearingDoc = String(item.clearingdoc || item.clearing_doc || item.cl_doc || item.clearing_document || item['clrng_doc.'] || '-').trim();
      const utrNo = String(item.utrno || item.utr || item.utr_number || item.reference || item.xblnr || item['reference'] || '-').trim();
      const assignment = String(item.assignment || item.zuonr || item['assignment'] || '-').trim();
      const text = String(item.text || item.sgtxt || item.item_text || item['text'] || '-').trim();
      
      const docDate = item.docdate || item.doc_date || item.document_date || item.posting_date || item['doc._date'] || '-';
      const clearingDate = item.clearingdocumentda || item.clearing_date || item.cl_date || item['clrng_date'] || '-';
      const fiscalYear = item.fiscalyear || item.fiscal_year || item.year || item['fiscal_year'] || '-';
      const fiscalPeriod = item.period || item.fiscal_period || item['period'] || '-';
      const docNo = item.document_number || item.doc_no || item.belnr || item['doc._no.'] || '-';

      if (!parties.has(vCode)) {
        parties.set(vCode, {
          vCode, pName, invoice: 0, returns: 0, payment: 0, others: 0, totalCount: 0,
          transactions: [],
          clearingBatches: new Map<string, any>()
        });
      }

      const p = parties.get(vCode);
      p.totalCount += 1;
      
      const tx = {
        ...item,
        type: typeCode,
        rawType: rawType,
        amount,
        clearingDoc,
        utrNo,
        assignment,
        text,
        docDate,
        clearingDate,
        fiscalYear,
        fiscalPeriod,
        docNo,
        typeLabel: SAP_TYPE_LABELS[typeCode] || 'General Posting'
      };

      p.transactions.push(tx);

      if (typeCode === 'G4') p.invoice += amount;
      else if (typeCode === 'IC') p.returns += amount;
      else if (typeCode === 'KP' || typeCode === 'KE') p.payment += amount;
      else p.others += amount;

      if (clearingDoc !== '-') {
        if (!p.clearingBatches.has(clearingDoc)) {
          p.clearingBatches.set(clearingDoc, { 
            id: clearingDoc, utr: utrNo, date: clearingDate, amount: 0, count: 0,
            typeSplit: { G4: 0, IC: 0, KG: 0, ZK: 0, KP: 0, KE: 0, AB: 0, OTHER: 0 }
          });
        }
        const batch = p.clearingBatches.get(clearingDoc);
        batch.amount += amount;
        batch.count += 1;
        
        const splitKey = typeCode as keyof typeof batch.typeSplit;
        if (batch.typeSplit[splitKey] !== undefined) batch.typeSplit[splitKey] += amount;
        else batch.typeSplit.OTHER += amount;
      }
    });

    return Array.from(parties.values()).map(p => ({
      ...p,
      clearingBatches: Array.from(p.clearingBatches.values()).sort((a: any, b: any) => b.id.localeCompare(a.id)),
      netBalance: p.invoice + p.returns + p.payment + p.others
    })).sort((a: any, b: any) => Math.abs(b.netBalance) - Math.abs(a.netBalance));
  }, [soaData]);

  const filtered = useMemo(() => {
    const s = searchTerm.toLowerCase();
    return analysis.filter(p => 
      p.vCode.toLowerCase().includes(s) || 
      p.pName.toLowerCase().includes(s)
    );
  }, [analysis, searchTerm]);

  const partyDetails = useMemo(() => {
    return analysis.find(p => p.vCode === selectedVendorCode);
  }, [analysis, selectedVendorCode]);

  const activeTransactions = useMemo(() => {
    if (!partyDetails) return [];
    if (selectedClearingDoc) {
      return partyDetails.transactions.filter((t: any) => 
        t.clearingDoc === selectedClearingDoc && t.type !== 'KP' && t.type !== 'KE'
      );
    }
    return partyDetails.transactions;
  }, [partyDetails, selectedClearingDoc]);

  const paginatedTransactions = useMemo(() => {
    const start = (detailPage - 1) * DETAIL_PAGE_SIZE;
    return activeTransactions.slice(start, start + DETAIL_PAGE_SIZE);
  }, [activeTransactions, detailPage]);

  const activeBatchDetails = useMemo(() => {
    if (!partyDetails || !selectedClearingDoc) return null;
    return partyDetails.clearingBatches.find((b: any) => b.id === selectedClearingDoc);
  }, [partyDetails, selectedClearingDoc]);

  useEffect(() => {
    setDetailPage(1);
  }, [selectedVendorCode, selectedClearingDoc]);

  const handleExport = () => {
    const dataToExport = selectedVendorCode && partyDetails 
      ? activeTransactions.map((t: any) => ({
          'Date': t.docDate || '',
          'Document #': t.docNo || '',
          'Fiscal Year': t.fiscalYear,
          'Type Code': t.type,
          'Description': t.typeLabel,
          'SAP raw type': t.rawType,
          'Amount': t.amount,
          'Clearing Doc': t.clearingDoc,
          'Reference': t.utrNo,
          'Assignment': t.assignment,
          'Text': t.text
        }))
      : filtered.map(p => ({
          'Vendor Code': p.vCode,
          'Party Name': p.pName,
          'G4 (Invoice)': p.invoice,
          'IC (Return)': p.returns,
          'Payments (KP/KE)': p.payment,
          'Net Balance': p.netBalance,
          'Batches Found': p.clearingBatches.length
        }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Recon_Audit");
    XLSX.writeFile(wb, `Ajio_SOA_Audit_${selectedClearingDoc || selectedVendorCode || 'Master'}.xlsx`);
  };

  if (selectedVendorCode && partyDetails) {
    return (
      <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 font-sans animate-in fade-in duration-300">
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-5 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <button 
                onClick={() => { setSelectedVendorCode(null); setSelectedClearingDoc(null); }}
                className="p-2 bg-slate-100 dark:bg-slate-800 rounded-none hover:bg-slate-900 hover:text-white transition-all shadow-sm"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-600 text-white rounded-none shadow-xl transform rotate-1">
                  <User size={22} />
                </div>
                <div>
                  <h1 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">{partyDetails.pName}</h1>
                  <p className="text-[9px] text-slate-400 font-black uppercase mt-1.5 tracking-widest">Ajio Node: {partyDetails.vCode}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
               <button onClick={handleExport} className="px-5 py-2 bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-none text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg">
                  <Download size={14} /> Master Audit Export
               </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex">
          <div className="w-80 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
             <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Settlement Stream (KP/KE)</span>
                <ClipboardList size={14} className="text-slate-400" />
             </div>
             <div className="flex-1 overflow-y-auto custom-scrollbar">
                <button 
                   onClick={() => setSelectedClearingDoc(null)}
                   className={`w-full text-left p-4 border-b border-slate-50 dark:border-slate-800 transition-all ${!selectedClearingDoc ? 'bg-indigo-50 border-l-4 border-l-indigo-600 dark:bg-indigo-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                >
                   <p className="text-[10px] font-black text-slate-900 dark:text-white uppercase">Consolidated Ledger</p>
                   <p className="text-[8px] text-slate-400 font-bold uppercase mt-1">{partyDetails.transactions.length} Total Audit Nodes</p>
                </button>
                {partyDetails.clearingBatches.map((batch: any) => (
                   <button 
                      key={batch.id}
                      onClick={() => setSelectedClearingDoc(batch.id)}
                      className={`w-full text-left p-4 border-b border-slate-50 dark:border-slate-800 transition-all ${selectedClearingDoc === batch.id ? 'bg-amber-50 border-l-4 border-l-amber-500 dark:bg-amber-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                   >
                      <div className="flex justify-between items-start mb-1">
                         <span className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-tighter">CLR: {batch.id}</span>
                         <span className="text-[10px] font-black font-mono text-indigo-700 dark:text-indigo-400">₹{Math.abs(batch.typeSplit.KP + batch.typeSplit.KE).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-[7px] font-black text-slate-400 uppercase tracking-widest">
                         <span className="truncate max-w-[120px]">UTR: {batch.utr}</span>
                         <span>{batch.date}</span>
                      </div>
                   </button>
                ))}
             </div>
          </div>

          <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-6">
             {selectedClearingDoc && activeBatchDetails && (
               <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 animate-in slide-in-from-top-2">
                  <div className="lg:col-span-1 bg-slate-950 text-white p-5 rounded-none shadow-2xl relative overflow-hidden group">
                     <div className="absolute right-[-10px] bottom-[-10px] opacity-10">
                        <Banknote size={80} />
                     </div>
                     <div className="relative z-10">
                        <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400 mb-4 flex items-center gap-2">
                           Advice Matrix
                        </h4>
                        <div className="space-y-2">
                           {[
                              { label: 'G4 - Sales IV', value: activeBatchDetails.typeSplit.G4, color: 'text-white' },
                              { label: 'IC - Credit', value: activeBatchDetails.typeSplit.IC, color: 'text-rose-300' },
                              { label: 'KG - Tax Ret', value: activeBatchDetails.typeSplit.KG, color: 'text-amber-300' },
                              { label: 'ZK - Postings', value: activeBatchDetails.typeSplit.ZK, color: 'text-indigo-300' },
                              { label: 'Other Docs', value: activeBatchDetails.typeSplit.OTHER, color: 'text-slate-400' }
                           ].map(item => (
                              <div key={item.label} className="flex justify-between items-center text-[8px] font-black uppercase border-b border-white/5 pb-1">
                                 <span className="text-white/40">{item.label}</span>
                                 <span className={item.color}>₹{item.value.toLocaleString()}</span>
                              </div>
                           ))}
                           <div className="pt-3 flex justify-between items-end border-t border-white/20 mt-1">
                              <div>
                                 <p className="text-[7px] font-black text-amber-500 uppercase tracking-widest leading-none">Net Offset</p>
                                 <p className="text-sm font-black font-mono mt-0.5">₹{(activeBatchDetails.typeSplit.G4 + activeBatchDetails.typeSplit.IC + activeBatchDetails.typeSplit.KG + activeBatchDetails.typeSplit.ZK + activeBatchDetails.typeSplit.OTHER).toLocaleString()}</p>
                              </div>
                              <div className="text-right">
                                 <p className="text-[7px] font-black text-emerald-400 uppercase tracking-widest leading-none">KP Amount</p>
                                 <p className="text-lg font-black font-mono mt-0.5 text-indigo-400">₹{Math.abs(activeBatchDetails.typeSplit.KP + activeBatchDetails.typeSplit.KE).toLocaleString()}</p>
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>

                  <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                     <div className="bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Posting Timeline</span>
                        <div className="flex items-center gap-3">
                           <Calendar size={18} className="text-indigo-600" />
                           <p className="text-base font-black text-slate-900 dark:text-white font-mono">{activeBatchDetails.date}</p>
                        </div>
                     </div>
                     <div className="bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Bank Reference</span>
                        <div className="flex items-center gap-3">
                           <Hash size={18} className="text-emerald-600" />
                           <p className="text-base font-black text-slate-900 dark:text-white font-mono truncate">{activeBatchDetails.utr}</p>
                        </div>
                     </div>
                     <div className={`p-4 flex flex-col justify-between border-2 ${Math.abs(activeBatchDetails.amount) < 1 ? 'bg-emerald-50 border-emerald-500' : 'bg-rose-50 border-rose-500'}`}>
                        <span className="text-[8px] font-black uppercase text-slate-600 tracking-widest">Balance Verification</span>
                        <div className="flex items-center gap-2">
                           <p className="text-sm font-black uppercase tracking-tighter">
                              {Math.abs(activeBatchDetails.amount) < 1 ? 'Nodes Reconciled' : 'Unbalanced Stream'}
                           </p>
                        </div>
                     </div>
                  </div>
               </div>
             )}

             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                   <div className="flex items-center gap-3">
                      <FileSearch size={14} className="text-indigo-600" />
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-900 dark:text-white">
                         {selectedClearingDoc ? `Audit Nodes for ${selectedClearingDoc}` : 'Master SOA Detail Registry'}
                      </span>
                   </div>
                   <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{activeTransactions.length} Items In View</span>
                </div>
                <div className="overflow-x-auto">
                   <table className="w-full text-left border-collapse table-fixed min-w-[1400px]">
                      <thead>
                        <tr className="bg-white dark:bg-slate-900 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                          <th className="px-6 py-3 w-32">Doc Date</th>
                          <th className="px-4 py-3 w-32">BelNr #</th>
                          <th className="px-4 py-3 w-32">PO No</th>
                          <th className="px-4 py-3 w-40">SAP Category</th>
                          <th className="px-4 py-3 w-60">Reference/UTR</th>
                          <th className="px-4 py-3">Audit Text</th>
                          <th className="px-6 py-3 w-40 text-right">Net Corrected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800 text-[10px]">
                        {paginatedTransactions.map((t: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                            <td className="px-6 py-2 font-black text-slate-900 dark:text-white uppercase truncate">{t.docDate}</td>
                            <td className="px-4 py-2 font-bold text-slate-600 dark:text-slate-400 truncate">{t.docNo}</td>
                            <td className="px-4 py-2 text-[8px] font-black uppercase text-slate-500 truncate">{t.poNo}</td>
                            <td className="px-4 py-2">
                               <div className="flex flex-col gap-0.5">
                                  <span className={`px-1.5 py-0.5 rounded-none border text-[7px] font-black uppercase w-fit leading-none ${
                                    t.type === 'G4' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                    t.type === 'IC' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                    t.type === 'KP' ? 'bg-slate-900 text-white border-slate-900' :
                                    'bg-slate-50 text-slate-500 border-slate-200'
                                  }`}>{t.type}</span>
                                  <span className="text-[7px] text-slate-400 font-bold uppercase truncate">{t.rawType}</span>
                               </div>
                            </td>
                            <td className="px-4 py-2 font-black text-slate-700 dark:text-slate-300 uppercase truncate">{t.utrNo}</td>
                            <td className="px-4 py-2 text-[8px] text-slate-400 uppercase italic truncate">{t.text}</td>
                            <td className={`px-6 py-2 text-right font-mono font-black ${t.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              ₹{t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                   </table>
                </div>

                {activeTransactions.length > DETAIL_PAGE_SIZE && (
                  <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center mt-auto">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Entry Node {detailPage} / {Math.ceil(activeTransactions.length/DETAIL_PAGE_SIZE)}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setDetailPage(p => Math.max(1, p - 1))} disabled={detailPage === 1} className="p-1 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronLeft size={12} className="dark:text-white"/></button>
                      <button onClick={() => setDetailPage(p => Math.min(Math.ceil(activeTransactions.length/DETAIL_PAGE_SIZE), p + 1))} disabled={detailPage * DETAIL_PAGE_SIZE >= activeTransactions.length} className="p-1 border border-slate-200 dark:border-slate-800 rounded-none disabled:opacity-20 hover:bg-white dark:hover:bg-slate-900 shadow-sm"><ChevronRight size={12} className="dark:text-white"/></button>
                    </div>
                  </div>
                )}
             </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 font-sans transition-colors">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-6 sticky top-0 z-30 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-emerald-600 text-white rounded-none shadow-xl transform rotate-2">
              <Banknote size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">Ajio SOA Intelligence</h1>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.2em]">Full Ledger Batch Audit Active</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
             <div className="relative group w-80">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                <input 
                  type="text" 
                  placeholder="Filter Party or VCode..." 
                  className="pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-black uppercase tracking-widest w-full outline-none focus:border-emerald-500 shadow-inner dark:text-white transition-all" 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                />
             </div>
             <button onClick={handleExport} className="px-6 py-2.5 bg-slate-900 text-white rounded-none text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-md">
                <Download size={14} /> Global XLS Audit
             </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-8 custom-scrollbar">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                <th className="px-6 py-5">Party Details</th>
                <th className="px-4 py-5 text-right">G4 (Sales)</th>
                <th className="px-4 py-5 text-right">IC (Returns)</th>
                <th className="px-4 py-5 text-right">Net Batch Bal</th>
                <th className="px-6 py-5 text-right bg-slate-900 text-white font-black tracking-widest">Consolidated Balance</th>
                <th className="px-4 py-5 text-center">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[10px]">
              {filtered.length > 0 ? filtered.map((p, i) => (
                <tr 
                  key={i} 
                  className="hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-colors group cursor-pointer"
                  onClick={() => setSelectedVendorCode(p.vCode)}
                >
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 flex items-center justify-center rounded-none border border-slate-200 dark:border-slate-700">
                        <User size={16} className="text-slate-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-black text-slate-900 dark:text-white uppercase tracking-tight text-[11px]">{p.vCode}</span>
                        <span className="text-[9px] text-slate-400 font-bold uppercase truncate max-w-[250px]">{p.pName}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-5 text-right font-mono font-bold text-slate-700 dark:text-slate-300">₹{p.invoice.toLocaleString()}</td>
                  <td className="px-4 py-5 text-right font-mono font-bold text-rose-500">₹{p.returns.toLocaleString()}</td>
                  <td className="px-4 py-5 text-right font-mono font-bold text-indigo-500">₹{p.payment.toLocaleString()}</td>
                  <td className={`px-6 py-5 text-right font-mono font-black border-l border-slate-100 dark:border-slate-800 ${Math.abs(p.netBalance) < 1 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    ₹{p.netBalance.toLocaleString()}
                  </td>
                  <td className="px-4 py-5 text-center">
                    <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-none text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all inline-block">
                       <ChevronRight size={14} />
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={7} className="px-6 py-24 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-300">
                      <Database size={48} strokeWidth={1} className="opacity-20" />
                      <p className="text-[10px] font-black uppercase tracking-[0.3em]">No SOA data found in active session</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 3px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 0; }`}</style>
    </div>
  );
};

export default AjioSoaAnalysisView;