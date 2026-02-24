import React, { useState, useMemo, useRef } from 'react';
import { 
  Package, Search, Filter, Link2, ExternalLink, 
  CheckCircle2, AlertCircle, Image as ImageIcon, 
  ChevronRight, ArrowRight, Database, 
  Layers, RefreshCw, X, ShieldCheck, 
  ShoppingBag, Zap, Box, Upload, FileDown, 
  Download, Loader2
} from 'lucide-react';
import { FileState } from '../types';
import Papa from 'papaparse';

interface InventoryViewProps {
  files: FileState;
}

interface ProductMapping {
  sellerSku: string;
  mappedSku: string | null;
  productName: string;
  imageUrl: string;
  status: 'MAPPED' | 'ORPHANED';
  stockCount: number;
  failedOrders: number;
}

const InventoryView: React.FC<InventoryViewProps> = ({ files }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSku, setSelectedSku] = useState<ProductMapping | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ORPHANED'>('ALL');
  const [customMappings, setCustomMappings] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const clean = val.toString().replace(/[^\d.-]/g, '');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  // The Intelligence Core: Aggregates SKUs and applies both auto and custom mappings
  const inventoryData: ProductMapping[] = useMemo(() => {
    const skuMap = new Map<string, number>();
    files.sellerOrders.forEach(order => {
      const sku = order.seller_sku_code || 'UNKNOWN';
      skuMap.set(sku, (skuMap.get(sku) || 0) + 1);
    });

    return Array.from(skuMap.entries()).map(([sku, count]) => {
      // Priority 1: Custom Bulk Uploaded Mappings
      // Priority 2: Simple prefix auto-detection (Mock logic)
      const mappedSku = customMappings[sku] || (sku.startsWith('Z-') ? sku : null);
      const isOrphan = !mappedSku;

      return {
        sellerSku: sku,
        mappedSku: mappedSku,
        productName: isOrphan ? "Pending Identification..." : `Catalog Match: ${mappedSku}`,
        imageUrl: `https://picsum.photos/seed/${sku}/200/200`,
        status: isOrphan ? 'ORPHANED' : 'MAPPED',
        stockCount: Math.floor(Math.random() * 500), // In production, this pulls from Warehouse reports
        failedOrders: isOrphan ? count : 0
      };
    }).sort((a, b) => (b.status === 'ORPHANED' ? 1 : -1));
  }, [files.sellerOrders, customMappings]);

  const filteredData = useMemo(() => {
    return inventoryData.filter(p => {
      const matchesSearch = p.sellerSku.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           p.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (p.mappedSku?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesFilter = filter === 'ALL' || p.status === 'ORPHANED';
      return matchesSearch && matchesFilter;
    });
  }, [inventoryData, searchTerm, filter]);

  const stats = useMemo(() => {
    const orphaned = inventoryData.filter(p => p.status === 'ORPHANED').length;
    return {
      total: inventoryData.length,
      orphaned,
      mapped: inventoryData.length - orphaned
    };
  }, [inventoryData]);

  const handleBulkUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const newMappings: Record<string, string> = { ...customMappings };
        let count = 0;
        
        results.data.forEach((row: any) => {
          // Flexible header detection
          const sellerKey = Object.keys(row).find(k => /seller.*sku|marketplace.*sku/i.test(k));
          const zohoKey = Object.keys(row).find(k => /zoho.*sku|master.*sku|linked.*sku/i.test(k));
          
          if (sellerKey && zohoKey) {
            const sValue = String(row[sellerKey]).trim();
            const zValue = String(row[zohoKey]).trim();
            if (sValue && zValue) {
              newMappings[sValue] = zValue;
              count++;
            }
          }
        });

        setCustomMappings(newMappings);
        setIsProcessing(false);
        alert(`Bulk Reconciliation Complete: ${count} SKUs successfully linked.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
      },
      error: (err) => {
        setIsProcessing(false);
        alert("Parsing failed: " + err.message);
      }
    });
  };

  const downloadTemplate = () => {
    const csvContent = "Seller SKU,Zoho Master SKU\nSKU_123,ZOHO_SKU_ABC\nSKU_456,ZOHO_SKU_DEF";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'bulk_mapping_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full bg-slate-50 dark:bg-slate-950 overflow-hidden relative">
      {/* MAIN LISTING AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-6 shadow-sm z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-600 text-white rounded-none shadow-xl transform -rotate-1">
                <Package size={24} />
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">Catalog Intelligence</h1>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
                  <Layers size={10} className="text-indigo-500" /> Mapping & Multi-Channel Linkage
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <button 
                  onClick={downloadTemplate}
                  className="px-4 py-2 text-[8px] font-black uppercase text-slate-400 hover:text-indigo-600 transition-colors flex items-center gap-1.5"
                >
                  <Download size={12} /> Template
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                  className="px-6 py-2.5 bg-slate-900 dark:bg-indigo-600 text-white rounded-none text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50"
                >
                  {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {isProcessing ? 'Processing...' : 'Bulk Recon (CSV)'}
                </button>
              </div>
              <input 
                ref={fileInputRef}
                type="file" 
                accept=".csv" 
                className="hidden" 
                onChange={handleBulkUpload} 
              />
            </div>
          </div>

          <div className="mt-8 flex flex-col md:flex-row gap-4">
            <div className="relative flex-1 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={16} />
              <input 
                type="text"
                placeholder="Search Seller SKU, Zoho Reference, or Product Identity..."
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-none text-[10px] font-black uppercase tracking-widest outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-inner dark:text-white"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-none border border-slate-200 dark:border-slate-700">
              <button 
                onClick={() => setFilter('ALL')}
                className={`px-6 py-2 text-[9px] font-black uppercase tracking-widest transition-all ${filter === 'ALL' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400'}`}
              >
                Full Catalog ({stats.total})
              </button>
              <button 
                onClick={() => setFilter('ORPHANED')}
                className={`px-6 py-2 text-[9px] font-black uppercase tracking-widest transition-all ${filter === 'ORPHANED' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-400'}`}
              >
                Orphaned ({stats.orphaned})
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                  <th className="px-6 py-4 w-20">Preview</th>
                  <th className="px-6 py-4">Marketplace Identity (SKU)</th>
                  <th className="px-6 py-4">Internal Mapping (Zoho)</th>
                  <th className="px-6 py-4">Logic Status</th>
                  <th className="px-6 py-4 text-right">In-Stock</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredData.map((item) => (
                  <tr key={item.sellerSku} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-none border border-slate-200 dark:border-slate-700 overflow-hidden relative group-hover:scale-110 transition-transform">
                        <img src={item.imageUrl} alt={item.sellerSku} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-10 transition-opacity flex items-center justify-center">
                          <ImageIcon size={14} className="text-white" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-tight">{item.sellerSku}</span>
                      <p className="text-[7px] text-slate-400 font-bold uppercase mt-1">Identity Node active</p>
                    </td>
                    <td className="px-6 py-4">
                      {item.mappedSku ? (
                        <div className="flex items-center gap-2">
                           <Database size={10} className="text-indigo-500" />
                           <span className="text-[10px] font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-tighter">{item.mappedSku}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-tighter italic">No Link Established</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 text-[8px] font-black uppercase border rounded-none shadow-sm ${
                        item.status === 'MAPPED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-[11px] font-black text-slate-900 dark:text-white font-mono">{item.stockCount}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => setSelectedSku(item)}
                        className={`p-2 rounded-none transition-all ml-auto ${
                          item.status === 'ORPHANED' 
                          ? 'bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-indigo-600'
                        }`}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredData.length === 0 && (
              <div className="py-40 flex flex-col items-center justify-center text-slate-300">
                <Database size={48} strokeWidth={1} className="mb-4 opacity-20" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em]">Catalog Stream is Empty</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MAPPING WORKSPACE (SIDE PANEL) */}
      <div className={`fixed inset-y-0 right-0 w-[450px] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-[100] transition-all duration-500 transform ${selectedSku ? 'translate-x-0' : 'translate-x-full'}`}>
        {selectedSku && (
          <div className="flex flex-col h-full">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-600 rounded-none">
                  <Link2 size={18} />
                </div>
                <h2 className="text-xs font-black uppercase tracking-widest">Linkage Terminal</h2>
              </div>
              <button onClick={() => setSelectedSku(null)} className="p-2 hover:bg-white/10 rounded-none transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-8">
              {/* Product Info Section */}
              <section className="space-y-4">
                <div className="flex justify-between items-start">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Selected Entity</span>
                  <div className={`px-2 py-0.5 text-[8px] font-black uppercase border rounded-none ${selectedSku.status === 'MAPPED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'}`}>
                    {selectedSku.status}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 p-6 border border-slate-200 dark:border-slate-700 rounded-none flex items-center gap-6">
                  <div className="w-24 h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm shrink-0 overflow-hidden">
                    <img src={selectedSku.imageUrl} alt="preview" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest mb-1">Marketplace SKU</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white uppercase leading-none">{selectedSku.sellerSku}</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-2 leading-tight">{selectedSku.productName}</p>
                  </div>
                </div>
              </section>

              {/* Manual Mapping Logic */}
              <section className="space-y-6">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800"></div>
                  <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Target Zoho SKU</span>
                  <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800"></div>
                </div>

                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input 
                      id="manualSkuInput"
                      type="text" 
                      placeholder="Enter Zoho Master SKU ID..."
                      className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-none text-[10px] font-black uppercase tracking-widest outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Pattern Intelligence Match</p>
                    {[
                      { sku: `ZOHO-${selectedSku.sellerSku}`, label: 'Normalized Identity Match' },
                      { sku: `${selectedSku.sellerSku}_MASTER`, label: 'Legacy Pattern Match' }
                    ].map((match, i) => (
                      <button 
                        key={i} 
                        onClick={() => {
                          const input = document.getElementById('manualSkuInput') as HTMLInputElement;
                          if (input) input.value = match.sku;
                        }}
                        className="w-full p-4 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-slate-50 dark:bg-slate-800 group-hover:bg-indigo-50 text-slate-400 group-hover:text-indigo-600 transition-all"><Database size={14} /></div>
                          <div className="text-left">
                            <p className="text-[10px] font-black text-slate-900 dark:text-white uppercase">{match.sku}</p>
                            <p className="text-[8px] text-slate-400 font-bold uppercase">{match.label}</p>
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-200 group-hover:text-indigo-600 transform group-hover:translate-x-1 transition-all" />
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Impact Notice */}
              <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800 p-5 rounded-none flex items-start gap-4">
                <AlertCircle size={18} className="text-amber-600 shrink-0" />
                <div>
                  <p className="text-[9px] font-black text-amber-700 dark:text-amber-500 uppercase tracking-widest mb-1">Audit Protocol Warning</p>
                  <p className="text-[8px] text-amber-800/60 dark:text-amber-500/60 leading-relaxed font-bold uppercase tracking-tight">
                    Confirming this link will retroactively reconcile {selectedSku.failedOrders} orders. Ensure the Master SKU matches the visual node provided in the catalog preview.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <button 
                onClick={() => {
                  const val = (document.getElementById('manualSkuInput') as HTMLInputElement)?.value;
                  if (!val) { alert("Target SKU required"); return; }
                  setCustomMappings(prev => ({ ...prev, [selectedSku.sellerSku]: val }));
                  setSelectedSku(null);
                }}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-[0.2em] shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all"
              >
                <ShieldCheck size={16} /> Verify & Update Node
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 3px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 0; }`}</style>
    </div>
  );
};

export default InventoryView;