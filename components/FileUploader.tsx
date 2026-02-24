
import React, { useState, useRef } from 'react';
import { 
  Upload, FileCheck, Loader2, AlertCircle, Trash2, Database, 
  ChevronDown, CheckCircle2, ShoppingBag, Zap, Briefcase, 
  Plus, Info, MousePointer2, FileSpreadsheet
} from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FileState } from '../types';

interface FileUploaderProps {
  onFilesLoaded: (files: FileState | ((prev: FileState) => FileState)) => void;
  onReset: () => void;
  files: FileState;
}

type MarketplaceType = 'MYNTRA' | 'AJIO' | 'ZOHO';

const FileUploader: React.FC<FileUploaderProps> = ({ onFilesLoaded, onReset, files }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeMarketplace, setActiveMarketplace] = useState<MarketplaceType>('MYNTRA');
  const [showDropdown, setShowDropdown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [targetKey, setTargetKey] = useState<keyof FileState | 'all'>('all');

  const normalizeHeaders = (header: string) => 
    header.toLowerCase().trim().replace(/[\s\W]+/g, '_');

  const detectFileType = (headers: string[]): keyof FileState | null => {
    const hSet = new Set(headers.map(normalizeHeaders));

    // Automated Routing to Statement Terminal (SAP Format)
    if (hSet.has('phobjid') || hSet.has('clearingdoc') || hSet.has('vendorcode') || hSet.has('utrno') || hSet.has('reference')) {
      return 'zohoStatement';
    }

    if (hSet.has('order_release_id')) return 'sellerOrders';
    if (hSet.has('order_line_id') && (hSet.has('return_type') || hSet.has('type'))) return 'sellerReturns';
    if (hSet.has('sale_order_code') && hSet.has('taxable_amount') && !hSet.has('customer_paid_amt')) return 'salesRevenue';
    if (hSet.has('customer_paid_amt') || hSet.has('total_settlement_fw')) return 'orderFlow';
    if (hSet.has('settlement_id')) return 'pgForwardSettled';
    if (hSet.has('pg_reverse_settled_amount')) return 'pgReverseSettled';
    if (hSet.has('rto_id')) return 'gstrRto';
    if (hSet.has('invoice_number') && hSet.has('gstin_of_customer')) return 'gstrRt';

    if (hSet.has('order_id') && hSet.has('ajio_sku')) return 'ajioDropshipOrders';
    if (hSet.has('rtv_number') || hSet.has('rtv_id')) return 'ajioDropshipRtv';
    if (hSet.has('statement_of_account') || hSet.has('clrng_doc') || hSet.has('assignment')) return 'ajioSoa';

    if (hSet.has('credit_note_number')) return 'zohoCreditNotes';
    if (hSet.has('vendor_credit_number')) return 'zohoVendorCredits';
    if (hSet.has('bill_number')) return 'zohoBills';
    if (hSet.has('invoice_number') || hSet.has('invoice_no')) return 'zohoInvoices';

    return null;
  };

  const processFile = (file: File): Promise<{ type: keyof FileState; data: any[] } | null> => {
    return new Promise((resolve, reject) => {
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

      if (isExcel) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            
            const rawRows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
            if (rawRows.length === 0) return resolve(null);

            let headerRowIndex = 0;
            let maxCols = 0;
            for (let i = 0; i < Math.min(rawRows.length, 50); i++) {
              const row = rawRows[i];
              const nonEmtpyCount = row.filter(cell => cell !== null && cell !== "").length;
              if (nonEmtpyCount > maxCols) {
                maxCols = nonEmtpyCount;
                headerRowIndex = i;
              }
            }

            const sheetJson: any[] = XLSX.utils.sheet_to_json(worksheet, { 
              range: headerRowIndex,
              defval: "" 
            });
            
            if (sheetJson.length === 0) return resolve(null);
            
            const headers = Object.keys(sheetJson[0]);
            const detectedType = detectFileType(headers);
            
            const processedData = sheetJson.map(row => {
              const newRow = { ...row };
              Object.keys(row).forEach(key => {
                const normKey = normalizeHeaders(key);
                if (normKey !== key && !newRow[normKey]) {
                  newRow[normKey] = row[key];
                }
              });
              return newRow;
            });
            
            resolve({ type: (detectedType || 'zohoInvoices') as keyof FileState, data: processedData });
          } catch (err) { reject(err); }
        };
        reader.readAsArrayBuffer(file);
      } else {
        Papa.parse(file, {
          header: true, skipEmptyLines: true,
          complete: (results) => {
            if (results.data.length === 0) return resolve(null);
            const headers = results.meta.fields || [];
            const detectedType = detectFileType(headers);
            
            const processedData = (results.data as any[]).map(row => {
              const newRow = { ...row };
              Object.keys(row).forEach(key => {
                const normKey = normalizeHeaders(key);
                if (normKey !== key && !newRow[normKey]) {
                  newRow[normKey] = row[key];
                }
              });
              return newRow;
            });
            
            resolve({ type: (detectedType || 'zohoInvoices') as keyof FileState, data: processedData });
          },
          error: reject
        });
      }
    });
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = event.target.files;
    if (!uploadedFiles || uploadedFiles.length === 0) return;
    setLoading(true); setError(null);

    try {
      const results = await Promise.all(Array.from(uploadedFiles).map(async (file: File) => {
        try {
          const result = await processFile(file);
          if (result) {
            const finalType = targetKey === 'all' ? result.type : targetKey;
            return { ...result, type: finalType };
          }
          return null;
        } catch (err) { return null; }
      }));

      const validResults = results.filter((r): r is { type: keyof FileState; data: any[] } => r !== null);
      
      onFilesLoaded((prev) => {
        const next = { ...prev };
        validResults.forEach(r => {
          const currentArray = Array.isArray(next[r.type]) ? [...next[r.type]] : [];
          (next[r.type] as any[]) = [...currentArray, ...r.data];
        });
        return next;
      });
    } catch (err) { 
      setError("Processing failed. Please check file format."); 
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTargetKey('all');
    }
  };

  const getReportSlots = (type: MarketplaceType) => {
    switch(type) {
      case 'MYNTRA':
        return [
          { key: 'salesRevenue', label: 'Sales Revenue Packed B2C' },
          { key: 'pgForwardSettled', label: 'PG Forward Settled' },
          { key: 'pgReverseSettled', label: 'PG Reverse Settled' },
          { key: 'orderFlow', label: 'Order Flow' },
          { key: 'gstrRto', label: 'GSTR report RTO' },
          { key: 'gstrRt', label: 'GSTR report RT' },
          { key: 'sellerReturns', label: 'Seller Returns Report' },
          { key: 'sellerOrders', label: 'Seller Orders Report' }
        ];
      case 'AJIO':
        return [
          { key: 'ajioDropshipOrders', label: 'Dropship Order Report' },
          { key: 'ajioDropshipRtv', label: 'Dropship RTV Report' },
          { key: 'ajioSoa', label: 'Statement Of Account' }
        ];
      case 'ZOHO':
        return [
          { key: 'zohoStatement', label: 'Statement' },
          { key: 'zohoInvoices', label: 'Zoho Invoices' },
          { key: 'zohoBills', label: 'Zoho Bills' },
          { key: 'zohoCreditNotes', label: 'Zoho Credit Notes' },
          { key: 'zohoVendorCredits', label: 'Zoho Vendor Credits' }
        ];
      default: return [];
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-8">
        <div className="flex items-center gap-4">
          <div className="p-2.5 bg-indigo-600 text-white rounded-none shadow-xl"><Database size={20} /></div>
          <div>
            <h2 className="text-[13px] font-black uppercase tracking-widest text-slate-900 dark:text-white leading-none">Marketplace Source Terminal</h2>
            <p className="text-[8px] text-slate-400 font-bold uppercase mt-2 tracking-widest flex items-center gap-1.5"><Info size={10} className="text-indigo-500" /> Comprehensive Statement Terminal Active</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <button 
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-4 px-6 py-3 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-none shadow-sm hover:border-indigo-500 transition-all min-w-[240px]"
            >
              {(() => {
                const options = [
                  { id: 'MYNTRA', label: 'Myntra Upload', icon: ShoppingBag, color: 'text-orange-500' },
                  { id: 'AJIO', label: 'Ajio Upload', icon: Zap, color: 'text-emerald-500' },
                  { id: 'ZOHO', label: 'Zoho Upload', icon: Briefcase, color: 'text-indigo-500' },
                ];
                const active = options.find(o => o.id === activeMarketplace);
                return active ? (
                  <div className="flex items-center gap-3 flex-1">
                    <active.icon size={16} className={active.color} />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-white">{active.label}</span>
                  </div>
                ) : null;
              })()}
              <ChevronDown size={14} className={`text-slate-400 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 animate-in slide-in-from-top-2">
                {[
                  { id: 'MYNTRA', label: 'Myntra Upload', icon: ShoppingBag, color: 'text-orange-500' },
                  { id: 'AJIO', label: 'Ajio Upload', icon: Zap, color: 'text-emerald-500' },
                  { id: 'ZOHO', label: 'Zoho Upload', icon: Briefcase, color: 'text-indigo-500' },
                ].map((opt) => (
                  <button 
                    key={opt.id}
                    onClick={() => { setActiveMarketplace(opt.id as MarketplaceType); setShowDropdown(false); }}
                    className="w-full flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all border-b border-slate-50 dark:border-slate-800 last:border-0 text-left"
                  >
                    <opt.icon size={18} className={opt.color} />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-white">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button 
            onClick={() => onReset()} 
            className="p-3 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all border border-rose-100 dark:border-rose-900/40 rounded-none shadow-sm"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div 
          onClick={() => { setTargetKey('all'); fileInputRef.current?.click(); }}
          className="p-6 bg-indigo-600 border-2 border-indigo-700 transition-all cursor-pointer group flex flex-col justify-between h-44 relative overflow-hidden shadow-xl hover:bg-indigo-700"
        >
          <div className="flex justify-between items-start">
            <div className="p-2 bg-white/10 text-white rounded-none shadow-md group-hover:bg-white group-hover:text-indigo-600 transition-all">
              <Upload size={20} />
            </div>
            <span className="text-[8px] font-black text-white uppercase tracking-widest bg-white/20 px-2 py-0.5">Primary Entry</span>
          </div>
          <div className="relative z-10">
            <h3 className="text-[11px] font-black text-white uppercase tracking-tight">Bulk Upload Any Report</h3>
            <p className="text-[8px] text-white/60 font-bold uppercase mt-1 tracking-widest">Auto-Routing Active</p>
          </div>
        </div>

        {getReportSlots(activeMarketplace).map((slot) => {
          const uploadedCount = (files[slot.key as keyof FileState] as any[])?.length || 0;
          return (
            <div 
              key={slot.key}
              onClick={() => { setTargetKey(slot.key as keyof FileState); fileInputRef.current?.click(); }}
              className={`p-6 bg-white dark:bg-slate-900 border-2 transition-all cursor-pointer group flex flex-col justify-between h-44 relative overflow-hidden ${uploadedCount > 0 ? 'border-emerald-500/30 shadow-md' : 'border-slate-100 dark:border-slate-800 hover:border-indigo-500 shadow-sm'}`}
            >
              <div className="flex justify-between items-start">
                <div className={`p-2 rounded-none ${uploadedCount > 0 ? 'bg-emerald-50 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white'} transition-all`}>
                  {uploadedCount > 0 ? <FileCheck size={18} /> : (slot.key === 'zohoStatement' ? <FileSpreadsheet size={18} /> : <Plus size={18} />)}
                </div>
              </div>
              <div className="relative z-10">
                <h3 className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-tight leading-tight">{slot.label}</h3>
                <p className="text-[8px] text-slate-400 font-bold uppercase mt-1 tracking-widest">{uploadedCount.toLocaleString()} Rows Captured</p>
              </div>
            </div>
          );
        })}
      </div>

      <input ref={fileInputRef} type="file" multiple className="hidden" accept=".csv, .xlsx, .xls" onChange={handleUpload} />
      
      {loading && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-md z-[500] flex flex-col items-center justify-center">
          <div className="bg-white dark:bg-slate-900 p-12 rounded-none shadow-2xl flex flex-col items-center gap-6 border border-slate-200 dark:border-slate-800">
            <Loader2 className="animate-spin text-indigo-600" size={48} />
            <div className="text-center">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Analyzing Document Identity...</h3>
              <p className="text-[8px] text-slate-400 font-bold uppercase mt-2 tracking-widest">Performing 1:1 Column Mapping</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUploader;
