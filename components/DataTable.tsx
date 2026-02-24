import React, { useState, useMemo } from 'react';
import { ReconciledOrder, MatchSource } from '../types';
import { Download, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, HelpCircle, Search, Database, Printer } from 'lucide-react';

interface DataTableProps {
  data: ReconciledOrder[];
  searchTerm: string;
  type: 'all' | 'exceptions';
}

const DataTable: React.FC<DataTableProps> = ({ data, searchTerm, type }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const filteredData = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    if (!s) return data;

    return data.filter(item => {
      return Object.entries(item).some(([key, value]) => {
        if (value === null || value === undefined) return false;
        const stringValue = value.toString().toLowerCase();
        return stringValue.includes(s);
      });
    });
  }, [data, searchTerm]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const stats = useMemo(() => {
    return {
      totalValue: filteredData.reduce((acc, curr) => acc + curr.Total_Amount, 0),
      orderCount: filteredData.length
    };
  }, [filteredData]);

  const downloadCSV = () => {
    if (filteredData.length === 0) return;
    
    const headers = [
      'order_release_id', 'order_line_id', 'seller_order_id', 'order_id_fk',
      'created_on', 'style_id', 'seller_sku_code', 'order_status', 'cancellation_reason',
      'Return_Type', 'Return_Status',
      'Taxable_Amount', 'GST_Amount', 'Total_Amount', 'Match_Source'
    ];

    const csvContent = [
      headers.join(','),
      ...filteredData.map(row => [
        row.order_release_id,
        row.order_line_id,
        row.seller_order_id,
        row.order_id_fk,
        row.created_on,
        row.style_id,
        row.seller_sku_code,
        row.order_status,
        row.cancellation_reason,
        row.return_type ?? '',
        row.return_status ?? '',
        row.Taxable_Amount,
        row.GST_Amount,
        row.Total_Amount,
        row.match_source
      ].map(v => `"${v ?? ''}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `reconciliation_${type}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDF = () => {
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const tableHeaders = [
    { label: 'Release id', tooltip: 'Marketplace release code' },
    { label: 'Line id', tooltip: 'Unique order line identifier' },
    { label: 'Seller order id', tooltip: 'Internal seller reference' },
    { label: 'Order date', tooltip: 'Creation timestamp' },
    { label: 'Sku', tooltip: 'Stock keeping unit' },
    { label: 'Status', tooltip: 'Marketplace order status' },
    { label: 'Type', tooltip: 'Return type from report' },
    { label: 'Return status', tooltip: 'Return tracking status' },
    { label: 'Taxable amt', tooltip: 'Net price before taxes' },
    { label: 'Gst', tooltip: 'Total taxes' },
    { label: 'Total value', tooltip: 'Final customer pay' },
    { label: 'Source', tooltip: 'Match derivation source' },
  ];

  return (
    <div className="flex flex-col h-full bg-white print:overflow-visible">
      <div className="flex flex-col sm:flex-row justify-between items-center px-4 py-2.5 bg-slate-50 border-b border-slate-200 gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <select 
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="text-[9px] font-black border border-slate-200 rounded-none px-2 py-0.5 focus:border-indigo-500 bg-white uppercase tracking-tighter outline-none"
          >
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
            <option value={500}>500 rows</option>
          </select>
          
          <div className="h-3 w-px bg-slate-200"></div>
          
          <div className="flex items-center gap-1">
             <span className="text-[9px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-none uppercase tracking-tighter">
                {type === 'exceptions' ? 'Unmatched nodes' : 'Master audit ledger'}
             </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={downloadCSV}
            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-slate-600 bg-white border border-slate-200 px-4 py-1.5 rounded-none hover:bg-slate-50 transition-all shadow-sm active:scale-95"
          >
            <Download size={11} /> CSV export
          </button>
          <button 
            onClick={handlePrintPDF}
            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-white bg-slate-950 px-4 py-1.5 rounded-none hover:bg-black transition-all shadow-sm active:scale-95"
          >
            <Printer size={11} /> Audit pdf
          </button>
        </div>
      </div>

      <div className="overflow-x-auto min-h-[500px] border-b border-slate-200 custom-scrollbar print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[2000px] print:min-w-full">
          <thead>
            <tr className="bg-white text-slate-400 text-[8px] font-black tracking-widest border-b border-slate-200 sticky top-0 z-10 shadow-sm print:static print:bg-slate-50 print:text-slate-900">
              {tableHeaders.map((header) => (
                <th 
                  key={header.label} 
                  className={`px-4 py-3 border-r border-slate-50 uppercase ${header.label.includes('amt') || header.label === 'Gst' || header.label.includes('value') ? 'text-right' : ''}`}
                >
                  {header.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[9px] font-medium text-slate-600">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-6 py-40 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-300">
                    <Database size={32} strokeWidth={1} />
                    <span className="text-[10px] font-black uppercase tracking-widest">No audit nodes matched</span>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, idx) => (
                <tr key={idx} className="hover:bg-indigo-50/30 transition-colors group print:break-inside-avoid">
                  <td className="px-4 py-2 font-black text-slate-900 group-hover:text-indigo-600">{row.order_release_id}</td>
                  <td className="px-4 py-2 text-slate-400 font-mono text-[8px]">{row.order_line_id}</td>
                  <td className="px-4 py-2 text-slate-500">{row.seller_order_id}</td>
                  <td className="px-4 py-2 text-slate-400 whitespace-nowrap">{row.created_on}</td>
                  <td className="px-4 py-2 font-bold text-slate-600">{row.seller_sku_code}</td>
                  <td className="px-4 py-2">
                    <span className={`px-1.5 py-0.5 rounded-none text-[8px] font-black uppercase tracking-tighter border ${
                      row.order_status?.toUpperCase() === 'CANCELLED' ? 'bg-rose-50 text-rose-600 border-rose-100' : 
                      row.order_status?.toUpperCase() === 'DELIVERED' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                      row.order_status?.toUpperCase() === 'RETURNED' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                      'bg-sky-50 text-sky-600 border-sky-100'
                    }`}>
                      {row.order_status || 'NA'}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    {row.return_type ? (
                      <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-none text-[8px] font-black uppercase tracking-tight">
                        {row.return_type}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-2">
                    {row.return_status ? (
                      <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded-none text-[8px] font-black uppercase tracking-tight">
                        {row.return_status}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold text-slate-700">₹{row.Taxable_Amount.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                  <td className="px-4 py-2 text-right font-mono text-slate-400">₹{row.GST_Amount.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                  <td className="px-4 py-2 text-right font-mono font-black text-slate-900 group-hover:text-indigo-700">₹{row.Total_Amount.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                  <td className="px-4 py-2">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-none text-[8px] font-black uppercase tracking-tighter border ${
                      row.match_source === MatchSource.SALES_REVENUE ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      row.match_source === MatchSource.ORDER_FLOW ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      row.match_source === MatchSource.TAX_REPORT ? 'bg-orange-50 text-orange-700 border-orange-200' :
                      'bg-rose-50 text-rose-700 border-rose-200'
                    }`}>
                      {row.match_source === MatchSource.SALES_REVENUE ? 'Packed' : 
                       row.match_source === MatchSource.ORDER_FLOW ? 'Flow' : 
                       row.match_source === MatchSource.TAX_REPORT ? 'Tax' : 'Missing'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-center px-4 py-2 border-t border-slate-200 bg-slate-50 gap-4 print:hidden shrink-0">
          <div className="text-[8px] font-black text-slate-400 tracking-widest uppercase">
            Audit node {currentPage} of {totalPages}
          </div>
          
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1 border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-20 transition-all rounded-none shadow-sm"><ChevronsLeft size={12} /></button>
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1 border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-20 transition-all rounded-none shadow-sm"><ChevronLeft size={12} /></button>
            <span className="px-4 text-[9px] font-black text-slate-900 tracking-widest uppercase">Page {currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1 border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-20 transition-all rounded-none shadow-sm"><ChevronRight size={12} /></button>
            <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1 border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-20 transition-all rounded-none shadow-sm"><ChevronsRight size={12} /></button>
          </div>

          <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
            {filteredData.length.toLocaleString()} Total records
          </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 3px; height: 3px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 0; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        @media print {
          @page { size: landscape; margin: 0.5cm; }
          body { background: white !important; }
          .print\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default DataTable;