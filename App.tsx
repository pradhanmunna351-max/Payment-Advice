
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  ShieldCheck, Database, FileText, UserCheck, Truck, Menu as MenuIcon, LayoutDashboard, Loader2, Trash2, 
  Contact, Receipt, Moon, Sun, Layers, Zap, ShoppingBag, CreditCard, FileBarChart, Boxes, ChevronDown, 
  ChevronRight, Briefcase, Boxes as BoxesIcon, ShoppingCart, Activity, Filter, CheckCircle2, Banknote,
  HardDrive, Package
} from 'lucide-react';
import { FileState } from './types';
import FileUploader from './components/FileUploader';
import ZohoReportView from './components/ZohoReportView';
import CustomerReconView from './components/CustomerReconView';
import VendorReconView from './components/VendorReconView';
import ZohoMasterDashboard from './components/ZohoMasterDashboard';
import PartyAnalysisView from './components/PartyAnalysisView';
import GSTReportView from './components/GSTReportView';
import PaymentReadyView from './components/PaymentReadyView';
import ReportsView from './components/ReportsView';
import AjioSoaAnalysisView from './components/AjioSoaAnalysisView';
import StorageNodeView from './components/StorageNodeView';
import InventoryView from './components/InventoryView';
import OrderManagementView from './components/OrderManagementView';
import { loadFilesFromDB, saveFilesToDB, clearDB } from './lib/db';

const SAP_AJIO_CODES = ['DV00342219', 'DV00342229', 'DV00342230', 'DV00342231', 'DV00342622', 'DV00342624', 'DV00342627', 'DV00342640', 'DV00342661', 'DV00342221', 'DV00342666', 'DV00342669', 'DV00342670', 'DV00337143', 'DV00342222', 'DV00342223', 'DV00343217', 'DV00342225', 'DV00342226', 'DV00342227'];

const App: React.FC = () => {
  const [files, setFiles] = useState<FileState>({
    sellerOrders: [], sellerReturns: [], salesRevenue: [], orderFlow: [], pgForwardSettled: [], pgReverseSettled: [], gstrRto: [], gstrRt: [],
    ajioDropshipOrders: [], ajioDropshipRtv: [], ajioSoa: [],
    zohoInvoices: [], zohoCreditNotes: [], zohoBills: [], zohoVendorCredits: [], zohoStatement: []
  });

  const [isLoadingPersistence, setIsLoadingPersistence] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('sources');
  const [zohoMarketplaceFilter, setZohoMarketplaceFilter] = useState<'ALL' | 'MYNTRA' | 'AJIO'>('ALL');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({ myntra: true, ajio: true, zoho: true });
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    const hydrate = async () => {
      const stored = await loadFilesFromDB();
      if (stored) setFiles(stored);
      setIsLoadingPersistence(false);
    };
    hydrate();
  }, []);

  useEffect(() => {
    if (!isLoadingPersistence) saveFilesToDB(files);
  }, [files, isLoadingPersistence]);

  const toggleGroup = (group: string) => {
    setExpandedGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  const handleReset = async () => {
    const confirmed = window.confirm("Reset audit engine? All data in the current session will be cleared permanently.");
    if (confirmed) {
      try {
        await clearDB();
        setFiles({
          sellerOrders: [], sellerReturns: [], salesRevenue: [], orderFlow: [], pgForwardSettled: [], pgReverseSettled: [], gstrRto: [], gstrRt: [],
          ajioDropshipOrders: [], ajioDropshipRtv: [], ajioSoa: [],
          zohoInvoices: [], zohoCreditNotes: [], zohoBills: [], zohoVendorCredits: [], zohoStatement: []
        });
        setActiveTab('sources');
        setZohoMarketplaceFilter('ALL');
        setIsMenuOpen(false);
      } catch (error) {
        console.error("Reset Failed:", error);
      }
    }
  };

  const filteredZohoFiles = useMemo(() => {
    if (zohoMarketplaceFilter === 'ALL') return files;
    
    const filterFn = (item: any) => {
      const searchSpace = String(
        item.customer_name || item.vendor_name || item.vendor || item.vendorcode || item.vendor_code || item.account_name || item.party_name || item.description || item.reference_number || item.reference || item.phobjid || ''
      ).toUpperCase();

      if (zohoMarketplaceFilter === 'MYNTRA') {
        return searchSpace.includes('MYNTRA') || searchSpace.includes('MYSALE') || searchSpace.includes('INDO PRIMO-MY');
      }
      if (zohoMarketplaceFilter === 'AJIO') {
        const isAjioVCode = SAP_AJIO_CODES.some(code => searchSpace.includes(code.toUpperCase()));
        return isAjioVCode || searchSpace.includes('AJIO') || searchSpace.includes('RELIANCE') || searchSpace.includes('AJIOSALE');
      }
      return true;
    };

    return {
      ...files,
      zohoInvoices: files.zohoInvoices.filter(filterFn),
      zohoCreditNotes: files.zohoCreditNotes.filter(filterFn),
      zohoBills: files.zohoBills.filter(filterFn),
      zohoVendorCredits: files.zohoVendorCredits.filter(filterFn),
      zohoStatement: files.zohoStatement.filter(filterFn)
    };
  }, [files, zohoMarketplaceFilter]);

  const myntraItems = [
    { id: 'myntra_raw', label: 'Raw records', icon: Database, desc: 'Sales, PG & GSTR' },
    { id: 'myntra_orders', label: 'Seller orders', icon: ShoppingBag, desc: 'Master order registry' }
  ];

  const ajioItems = [
    { id: 'ajio_soa_analysis', label: 'SOA Analysis', icon: Banknote, desc: 'Party Ledger Bifurcation' },
    { id: 'ajio_raw', label: 'Raw records', icon: Database, desc: 'Dropship & SOA' }
  ];

  const zohoItems = [
    { id: 'zohoDashboard', label: 'Finance summary', icon: LayoutDashboard, desc: 'Unified intelligence' },
    { id: 'inventory', label: 'Inventory Intelligence', icon: Package, desc: 'SKU Mapping Node' },
    { id: 'reports', label: 'Reports Hub', icon: FileBarChart, desc: 'P/L & Exports' },
    { id: 'partyAnalysis', label: 'Party analytics', icon: Contact, desc: 'Vendor ledger audit' },
    { id: 'paymentReady', label: 'Payment to Ready', icon: CreditCard, desc: 'Overdue & credits' },
    { id: 'customerRecon', label: 'Customer ledger', icon: UserCheck, desc: 'Receivable analysis' },
    { id: 'vendorRecon', label: 'Vendor ledger', icon: Truck, desc: 'Payable analysis' },
    { id: 'zoho', label: 'Raw Zoho records', icon: FileText, desc: 'Direct ledger view' }
  ];

  const isZohoTab = zohoItems.some(item => item.id === activeTab);

  if (isLoadingPersistence) return <div className="flex h-screen items-center justify-center bg-slate-900"><Loader2 className="animate-spin text-indigo-500" size={64} /></div>;

  return (
    <div className={`flex h-screen overflow-hidden font-sans transition-colors duration-300 ${isDarkMode ? 'dark' : ''}`}>
      <div className="flex h-full w-full bg-slate-50 dark:bg-slate-950">
        <aside className={`fixed inset-y-0 left-0 z-50 bg-white dark:bg-slate-950 transition-all duration-300 lg:relative lg:translate-x-0 ${isMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0 w-16 hover:w-64'} group border-r border-slate-200 dark:border-slate-800 shadow-2xl lg:shadow-none`}>
          <div className="flex flex-col h-full overflow-hidden">
            <div className="p-4 h-16 border-b border-slate-200 dark:border-slate-800 flex items-center shrink-0">
               <div className="flex items-center gap-4"><div className="p-1.5 bg-indigo-600 text-white rounded-none shadow-md shrink-0"><ShieldCheck size={18} /></div><span className="text-[10px] font-black uppercase opacity-0 group-hover:opacity-100 transition-all tracking-widest text-slate-900 dark:text-white">Audit Engine</span></div>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 space-y-4 mt-2 custom-scrollbar">
              <button onClick={() => { setActiveTab('sources'); setIsMenuOpen(false); }} className={`w-full flex items-center p-2.5 rounded-none transition-all relative ${activeTab === 'sources' ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`}>
                <Database size={18} /><div className="ml-3 opacity-0 group-hover:opacity-100 transition-all overflow-hidden flex flex-col items-start"><span className="text-[10px] font-black uppercase">Sources</span><span className="text-[6px] opacity-60 uppercase">Import Hub</span></div>
              </button>
              
              <button onClick={() => { setActiveTab('storage'); setIsMenuOpen(false); }} className={`w-full flex items-center p-2.5 rounded-none transition-all relative ${activeTab === 'storage' ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`}>
                <HardDrive size={18} /><div className="ml-3 opacity-0 group-hover:opacity-100 transition-all overflow-hidden flex flex-col items-start"><span className="text-[10px] font-black uppercase">Storage Node</span><span className="text-[6px] opacity-60 uppercase">Unlimited Hub</span></div>
              </button>

              <div className="space-y-1">
                <button onClick={() => toggleGroup('myntra')} className={`w-full flex items-center p-2.5 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all ${expandedGroups.myntra ? 'text-indigo-600' : 'text-slate-400'}`}>
                  <ShoppingBag size={18} /><div className="ml-3 flex-1 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-all"><span className="text-[10px] font-black uppercase tracking-widest">MYNTRA</span>{expandedGroups.myntra ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</div>
                </button>
                {expandedGroups.myntra && <div className="ml-0 lg:ml-2 space-y-1">
                  {myntraItems.map((item) => (
                    <button key={item.id} onClick={() => { setActiveTab(item.id); setIsMenuOpen(false); }} className={`w-full flex items-center p-2 rounded-none transition-all ${activeTab === item.id ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`}>
                      <item.icon size={14} /><div className="ml-3 opacity-0 group-hover:opacity-100 transition-all text-left flex flex-col"><span className="text-[9px] font-bold">{item.label}</span><span className="text-[6px] opacity-60 uppercase tracking-tighter">{item.desc}</span></div>
                    </button>
                  ))}
                </div>}
              </div>
              <div className="space-y-1">
                <button onClick={() => toggleGroup('ajio')} className={`w-full flex items-center p-2.5 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all ${expandedGroups.ajio ? 'text-emerald-600' : 'text-slate-400'}`}>
                  <Zap size={18} /><div className="ml-3 flex-1 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-all"><span className="text-[10px] font-black uppercase tracking-widest">AJIO</span>{expandedGroups.ajio ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</div>
                </button>
                {expandedGroups.ajio && <div className="ml-0 lg:ml-2 space-y-1">
                  {ajioItems.map((item) => (
                    <button key={item.id} onClick={() => { setActiveTab(item.id); setIsMenuOpen(false); }} className={`w-full flex items-center p-2 rounded-none transition-all ${activeTab === item.id ? 'bg-emerald-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`}>
                      <item.icon size={14} /><div className="ml-3 opacity-0 group-hover:opacity-100 transition-all text-left flex flex-col"><span className="text-[9px] font-bold">{item.label}</span><span className="text-[6px] opacity-60 uppercase tracking-tighter">{item.desc}</span></div>
                    </button>
                  ))}
                </div>}
              </div>
              <div className="space-y-1">
                <button onClick={() => toggleGroup('zoho')} className={`w-full flex items-center p-2.5 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all ${expandedGroups.zoho ? 'text-blue-600' : 'text-slate-400'}`}>
                  <Briefcase size={18} /><div className="ml-3 flex-1 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-all"><span className="text-[10px] font-black uppercase tracking-widest">ZOHO</span>{expandedGroups.zoho ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</div>
                </button>
                {expandedGroups.zoho && <div className="ml-0 lg:ml-2 space-y-1">
                  {zohoItems.map((item) => (
                    <button key={item.id} onClick={() => { setActiveTab(item.id); setIsMenuOpen(false); }} className={`w-full flex items-center p-2 rounded-none transition-all ${activeTab === item.id ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`}>
                      <item.icon size={14} /><div className="ml-3 opacity-0 group-hover:opacity-100 transition-all text-left flex flex-col"><span className="text-[9px] font-bold">{item.label}</span><span className="text-[6px] opacity-60 uppercase tracking-tighter">{item.desc}</span></div>
                    </button>
                  ))}
                </div>}
              </div>
            </nav>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          <header className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 z-20">
            <button onClick={() => setIsMenuOpen(true)} className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"><MenuIcon size={18} /></button>
            <div className="flex-1 flex justify-center"><h2 className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">{activeTab.replace(/_/g, ' ')} Terminal</h2></div>
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 border border-slate-200 dark:border-slate-700 rounded-none text-slate-500">{isDarkMode ? <Sun size={14} /> : <Moon size={14} />}</button>
          </header>

          {isZohoTab && (
            <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-6 py-3 flex items-center justify-between shrink-0 animate-in slide-in-from-top-2 duration-300">
              <div className="flex items-center gap-3">
                 <div className="p-1.5 bg-slate-100 dark:bg-slate-800 rounded-none text-slate-500"><Filter size={12} /></div>
                 <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Zoho Segment View:</span>
              </div>
              <div className="flex gap-2">
                 <button onClick={() => setZohoMarketplaceFilter('ALL')} className={`px-6 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all rounded-none border ${zohoMarketplaceFilter === 'ALL' ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 hover:border-indigo-500'}`}>All Records</button>
                 <button onClick={() => setZohoMarketplaceFilter('MYNTRA')} className={`px-6 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all rounded-none border flex items-center gap-2 ${zohoMarketplaceFilter === 'MYNTRA' ? 'bg-orange-600 text-white border-orange-600 shadow-md' : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 hover:border-orange-500'}`}><ShoppingBag size={10} /> Myntra</button>
                 <button onClick={() => setZohoMarketplaceFilter('AJIO')} className={`px-6 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all rounded-none border flex items-center gap-2 ${zohoMarketplaceFilter === 'AJIO' ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 hover:border-emerald-500'}`}><Zap size={10} /> Ajio</button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {activeTab === 'sources' && <div className="p-6 max-w-5xl mx-auto"><FileUploader onFilesLoaded={setFiles} onReset={handleReset} files={files} /></div>}
            {activeTab === 'storage' && <StorageNodeView />}
            {activeTab === 'ajio_soa_analysis' && <AjioSoaAnalysisView soaData={files.ajioSoa} />}
            {activeTab === 'inventory' && <InventoryView files={files} />}
            {activeTab === 'myntra_orders' && <OrderManagementView files={files} />}
            {activeTab === 'myntra_raw' && <ZohoReportView 
              files={{ ...files, zohoInvoices: files.salesRevenue, zohoBills: files.pgForwardSettled, zohoCreditNotes: files.pgReverseSettled, zohoVendorCredits: files.gstrRto, zohoStatement: [] }} 
              labels={{ invoices: 'Sales Revenue Packed B2C', bills: 'PG Forward Settled', creditNotes: 'PG Reverse Settled', vendorCredits: 'GSTR report RTO' }}
            />}
            {activeTab === 'ajio_raw' && <ZohoReportView 
              isAjioMode={true}
              files={{ ...files, zohoInvoices: files.ajioDropshipOrders, zohoBills: files.ajioSoa, zohoCreditNotes: files.ajioDropshipRtv, zohoVendorCredits: [], zohoStatement: [] }} 
              labels={{ invoices: 'DROPSHIP ORDER REPORT', bills: 'STATEMENT OF ACCOUNT', creditNotes: 'DROPSHIP RTV REPORT' }}
            />}
            {activeTab === 'zohoDashboard' && <ZohoMasterDashboard files={filteredZohoFiles} />}
            {activeTab === 'reports' && <ReportsView files={filteredZohoFiles} />}
            {activeTab === 'partyAnalysis' && <PartyAnalysisView files={filteredZohoFiles} />}
            {activeTab === 'paymentReady' && <PaymentReadyView zohoBills={filteredZohoFiles.zohoBills} zohoVendorCredits={filteredZohoFiles.zohoVendorCredits} />}
            {activeTab === 'customerRecon' && <CustomerReconView zohoInvoices={filteredZohoFiles.zohoInvoices} zohoCreditNotes={filteredZohoFiles.zohoCreditNotes} />}
            {activeTab === 'vendorRecon' && <VendorReconView zohoBills={filteredZohoFiles.zohoBills} zohoVendorCredits={filteredZohoFiles.zohoVendorCredits} />}
            {activeTab === 'zoho' && <ZohoReportView files={filteredZohoFiles} />}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
