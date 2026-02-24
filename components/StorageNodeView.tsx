import React, { useState, useEffect } from 'react';
import { 
  HardDrive, ShieldCheck, Database, Zap, Info, 
  RefreshCw, Lock, Unlock, AlertCircle, CheckCircle2 
} from 'lucide-react';
import { checkPersistenceStatus, requestHardenedPersistence, getStorageEstimate } from '../lib/db';

const StorageNodeView: React.FC = () => {
  const [isPersisted, setIsPersisted] = useState(false);
  const [stats, setStats] = useState<{ usage: number; quota: number }>({ usage: 0, quota: 0 });
  const [isChecking, setIsChecking] = useState(true);

  const updateStats = async () => {
    const persistent = await checkPersistenceStatus();
    const estimate = await getStorageEstimate();
    setIsPersisted(persistent);
    setStats({ 
      usage: estimate.usage || 0, 
      quota: estimate.quota || 0 
    });
    setIsChecking(false);
  };

  useEffect(() => {
    updateStats();
  }, []);

  const handleTogglePersistence = async () => {
    const result = await requestHardenedPersistence();
    if (result) {
      alert("Hardened Persistence Granted! Your browser will now prioritize this data even during low storage.");
    } else {
      alert("The browser denied the request. This often happens if the app is not 'installed' as a PWA or has low user interaction.");
    }
    updateStats();
  };

  const usageMB = (stats.usage / (1024 * 1024)).toFixed(2);
  const quotaGB = (stats.quota / (1024 * 1024 * 1024)).toFixed(2);
  const percentUsed = stats.quota ? (stats.usage / stats.quota) * 100 : 0;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 mb-2">
        <div className="p-3 bg-indigo-600 text-white rounded-none shadow-xl transform hover:rotate-3 transition-transform">
          <HardDrive size={24} />
        </div>
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">Unlimited Data Intelligence</h1>
          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1 flex items-center gap-2">
            <Database size={10} className="text-indigo-500" /> Persistent Local Database Terminal
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Persistence Status Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-none shadow-sm flex flex-col justify-between group">
          <div className="flex justify-between items-start mb-6">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Hardened Persistence</span>
            <div className={`p-1.5 ${isPersisted ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'} rounded-none`}>
              {isPersisted ? <Lock size={14} /> : <Unlock size={14} />}
            </div>
          </div>
          
          <div className="space-y-4">
            <p className="text-sm font-black text-slate-900 dark:text-white uppercase">
              Mode: {isPersisted ? 'RELIABLE (STAY)' : 'BEST EFFORT (TEMP)'}
            </p>
            <p className="text-[10px] text-slate-400 font-medium leading-relaxed uppercase">
              {isPersisted 
                ? "Your data is locked. The browser will not clear these reports unless you manually wipe them."
                : "The browser may clear your data if your computer runs low on storage space."}
            </p>
            {!isPersisted && (
              <button 
                onClick={handleTogglePersistence}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-black uppercase tracking-[0.2em] shadow-lg transition-all active:scale-95"
              >
                Request Persistence
              </button>
            )}
          </div>
        </div>

        {/* Quota Statistics Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-none shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-6">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Storage Utilization</span>
            <RefreshCw 
              onClick={updateStats}
              size={14} 
              className={`text-slate-300 cursor-pointer hover:text-indigo-600 transition-colors ${isChecking ? 'animate-spin' : ''}`} 
            />
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">{usageMB} MB</p>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">OF {quotaGB} GB QUOTA</p>
            </div>
            
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-none overflow-hidden border border-slate-200 dark:border-slate-700">
              <div 
                className="h-full bg-indigo-600 transition-all duration-1000" 
                style={{ width: `${Math.max(2, percentUsed)}%` }}
              ></div>
            </div>
            
            <div className="flex items-center gap-2 text-emerald-600">
               <CheckCircle2 size={12} />
               <span className="text-[8px] font-black uppercase tracking-widest">Disk Health Optimized</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 p-8 rounded-none text-white/90">
         <div className="flex items-center gap-3 mb-6">
            <Info size={20} className="text-indigo-400" />
            <h4 className="text-[11px] font-black uppercase tracking-[0.2em]">Unlimited Storage Methodology</h4>
         </div>
         <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
               <p className="text-[10px] font-black text-indigo-300 uppercase">IndexedDB Engine</p>
               <p className="text-[9px] text-slate-400 leading-relaxed font-bold uppercase">We use advanced IndexedDB technology. Unlike LocalStorage which is limited to 5MB, IndexedDB can store millions of rows across multiple Gigabytes.</p>
            </div>
            <div className="space-y-3">
               <p className="text-[10px] font-black text-emerald-300 uppercase">Automated Sync</p>
               <p className="text-[9px] text-slate-400 leading-relaxed font-bold uppercase">Every time you upload a report or update a reconciliation, the engine background-syncs the data to the encrypted browser vault.</p>
            </div>
            <div className="space-y-3">
               <p className="text-[10px] font-black text-rose-300 uppercase">Offline Ready</p>
               <p className="text-[9px] text-slate-400 leading-relaxed font-bold uppercase">Once data is stored, you can close the browser or lose internet connection—your financial audits remain available instantly.</p>
            </div>
         </div>
      </div>
    </div>
  );
};

export default StorageNodeView;