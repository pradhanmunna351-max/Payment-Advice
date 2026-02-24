
import React, { useMemo, useState, useEffect } from 'react';
import { ReconciledOrder } from '../types';
import { Search, ArrowRightLeft, Database, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface MyntraVsZohoViewProps {
  myntraData: ReconciledOrder[];
  zohoInvoices: any[];
}

const MyntraVsZohoView: React.FC<MyntraVsZohoViewProps> = ({ myntraData, zohoInvoices }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const reconciledReport = useMemo(() => {
    const aggregatedMyntra = new Map<string, {
      order_id_fk: string;
      sum_taxable: number;
      sum_gst: number;
      sum_total: number;
      order_count: number;
    }>();

    myntraData.forEach(item => {
      const key = item.order_id_fk?.toString().trim();
      if (!key) return;

      const current = aggregatedMyntra.get(key) || {
        order_id_fk: key,
        sum_taxable: 0,
        sum_gst: 0,
        sum_total: 0,
        order_count: 0
      };

      current.sum_taxable += item.Taxable_Amount;
      current.sum_gst += item.GST_Amount;
      current.sum_total += item.Total_Amount;
      current.order_count += 1;

      aggregatedMyntra.set(key, current);
    });

    const zohoMap = new Map<string, any>();
    zohoInvoices.forEach(inv => {
      const ref = inv.reference_number?.toString().trim();
      if (ref) zohoMap.set(ref, inv);
    });

    const results: any[] = [];
    aggregatedMyntra.forEach((mValue, key) => {
      const zohoMatch = zohoMap.get(key);
      const parseZ = (val: any) => parseFloat(val?.toString().replace(/[^\d.-]/g, '') || '0');

      results.push({
        myntra: mValue,
        zoho: zohoMatch ? {
          invoice_number: zohoMatch.invoice_number,
          sgst: parseZ(zohoMatch.sgst),
          cgst: parseZ(zohoMatch.cgst),
          igst: parseZ(zohoMatch.igst),
          amount_without_tax: parseZ(zohoMatch.amount_without_tax),
          bcy_total: parseZ(zohoMatch.bcy_total)
        } : null,
        status: !zohoMatch ? 'NOT_IN_ZOHO' : 
               Math.abs(mValue.sum_total - parseZ(zohoMatch.bcy_total)) < 1 ? 'MATCHED' : 'MISMATCH'
      });
    });

    return results;
  }, [myntraData, zohoInvoices]);

  const filteredResults = useMemo(() => {
    return reconciledReport.filter(res => 
      res.myntra.order_id_fk.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (res.zoho?.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()))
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

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
            <ArrowRightLeft size={18} />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Myntra Aggregated Vs Zoho Invoices</h3>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
          <input 
            type="text"
            placeholder="Search Order ID..."
            className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold uppercase tracking-tight focus:outline-none focus:ring-2 focus:ring-indigo-500/20 w-48 lg:w-72 shadow-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="overflow-x-auto custom-scrollbar min-h-[500px]">
        <table className="w-full text-left border-collapse min-w-[1600px]">
          <thead>
            <tr className="bg-white border-b border-slate-200 sticky top-0 z-10">
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Recon Status</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Myntra (Order ID FK)</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30 text-right">M. Taxable (Sum)</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-indigo-50/30 text-right">M. Total (Sum)</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50">Zoho Invoice #</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-emerald-50/30 text-right">Z. Taxable</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-emerald-50/30 text-right">Z. BCY Total</th>
              <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 text-right">Difference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[10px] font-medium text-slate-600">
            {paginatedResults.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-32 text-center text-slate-300">
                  <Database size={40} strokeWidth={1} />
                  <span className="text-xs font-black uppercase tracking-widest">No matching records found</span>
                </td>
              </tr>
            ) : (
              paginatedResults.map((row, idx) => {
                const diff = row.zoho ? (row.myntra.sum_total - row.zoho.bcy_total) : 0;
                return (
                  <tr key={idx} className="hover:bg-indigo-50/20 transition-colors">
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[9px] font-black uppercase tracking-tighter border ${
                        row.status === 'MATCHED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                        row.status === 'MISMATCH' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                        'bg-slate-50 text-slate-500 border-slate-200'
                      }`}>
                        {row.status === 'MATCHED' ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                        {row.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-black text-slate-900">{row.myntra.order_id_fk} <span className="text-slate-400 font-normal ml-1">({row.myntra.order_count} lines)</span></td>
                    <td className="px-6 py-4 text-right font-mono bg-indigo-50/10">₹{row.myntra.sum_taxable.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-indigo-700 bg-indigo-50/10">₹{row.myntra.sum_total.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                    <td className="px-6 py-4 font-bold text-slate-600">{row.zoho?.invoice_number || '-'}</td>
                    <td className="px-6 py-4 text-right font-mono bg-emerald-50/10">₹{row.zoho?.amount_without_tax.toLocaleString(undefined, {minimumFractionDigits: 2}) || '0.00'}</td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-emerald-700 bg-emerald-50/10">₹{row.zoho?.bcy_total.toLocaleString(undefined, {minimumFractionDigits: 2}) || '0.00'}</td>
                    <td className={`px-6 py-4 text-right font-mono font-black ${diff !== 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {diff !== 0 ? `₹${diff.toLocaleString(undefined, {minimumFractionDigits: 2})}` : '0.00'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <select 
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="text-[10px] font-black border border-slate-200 rounded-md px-2 py-1 bg-white"
          >
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
          </select>
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
            {filteredResults.length.toLocaleString()} Aggregated Rows
          </span>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-20"><ChevronsLeft size={14} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-20"><ChevronLeft size={14} /></button>
            <span className="px-3 text-[9px] font-black">{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-20"><ChevronRight size={14} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-20"><ChevronsRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyntraVsZohoView;
