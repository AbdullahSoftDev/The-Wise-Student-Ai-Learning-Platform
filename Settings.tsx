
import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { useAuth } from './AuthContext';
import { supabase } from './supabaseClient';
import { LoadingSpinner } from './LoadingSpinner';

export const Settings: React.FC = () => {
  const { user } = useAuth();
  const [userKey, setUserKey] = useState('');
  const [isSavingUserKey, setIsSavingUserKey] = useState(false);
  
  // Admin logic
  const [adminGmail, setAdminGmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [globalPaidKey, setGlobalPaidKey] = useState('');
  const [isSavingGlobal, setIsSavingGlobal] = useState(false);

  useEffect(() => {
    const fetchKeys = async () => {
        if (!user || !user.email) return;
        const { data } = await supabase
            .from('keys')
            .select('apikey')
            .eq('user', user.email)
            .maybeSingle();
        if (data?.apikey) setUserKey(data.apikey);
    };
    fetchKeys();
  }, [user]);

  const saveUserKey = async () => {
    if (!user || !user.email) return;
    setIsSavingUserKey(true);
    try {
        const { error } = await supabase.from('keys').upsert({
            user: user.email,
            apikey: userKey,
            created_at: new Date().toISOString()
        }, { onConflict: 'user' });
        
        if (error) throw error;
        
        alert("Personal Identity Key synchronized. Refreshing application...");
        window.location.reload();
    } catch (e: any) { 
        console.error("Save Error:", e); 
        alert("Synchronization failed. Check database logs.");
    } finally { 
        setIsSavingUserKey(false); 
    }
  };

  const handleAdminUnlock = () => {
    const VALID_ADMIN_GMAIL = 'm.abdullah.cs23@gmail.com';
    const VALID_ADMIN_PASS = '8$J#9dGpM!2e';

    if (adminGmail.trim() === VALID_ADMIN_GMAIL && adminPassword === VALID_ADMIN_PASS) {
        setIsAdminUnlocked(true);
        supabase.from('keys').select('apikey').eq('user', 'admin').maybeSingle().then(({data}) => {
            if (data?.apikey) setGlobalPaidKey(data.apikey);
        });
    } else {
        alert("Access Denied.");
    }
  };

  const saveGlobalKey = async () => {
    setIsSavingGlobal(true);
    try {
        const { error } = await supabase.from('keys').upsert({
            user: 'admin',
            apikey: globalPaidKey,
            created_at: new Date().toISOString()
        }, { onConflict: 'user' });
        
        if (error) throw error;
        
        alert("Superior Admin Key Deployed. This key is now active for all system nodes. Refreshing system...");
        window.location.reload();
    } catch (e: any) { 
        console.error(e); 
        alert("Global deployment failed.");
    } finally { 
        setIsSavingGlobal(false); 
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#080a0f] p-8 overflow-y-auto custom-scrollbar">
      <div className="max-w-4xl mx-auto w-full space-y-12 pb-20">
        <div className="mb-8">
            <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.4em] mb-2">INFRASTRUCTURE CONFIG</p>
            <h2 className="text-4xl font-black text-white uppercase tracking-tight">System Environment</h2>
        </div>
        
        <section className="bg-gray-900/40 border border-gray-800 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden group hover:border-cyan-500/30 transition-all duration-500">
            <div className="flex items-center gap-6 mb-10">
                <div className="w-16 h-16 rounded-2xl bg-cyan-600/10 flex items-center justify-center text-cyan-400 text-2xl border border-cyan-500/20 shadow-inner group-hover:scale-110 transition-transform">
                    <i className="fas fa-key"></i>
                </div>
                <div>
                    <h3 className="text-2xl font-black text-white uppercase tracking-tight">Personal Gemini Key</h3>
                    <p className="text-gray-500 text-xs font-medium mt-1 uppercase tracking-widest">Linked: <span className="text-cyan-600">{user?.email}</span></p>
                </div>
            </div>

            <div className="space-y-6">
                <div className="relative">
                    <i className="fas fa-fingerprint absolute left-6 top-1/2 -translate-y-1/2 text-gray-700"></i>
                    <Input 
                        type="password"
                        value={userKey}
                        onChange={(e) => setUserKey(e.target.value)}
                        placeholder="Private API Key ID..."
                        className="w-full bg-black/60 border-gray-800 text-white py-5 pl-14 rounded-2xl focus:ring-4 focus:ring-cyan-600/20 transition-all font-mono text-sm border-2"
                    />
                </div>
                <Button onClick={saveUserKey} className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-black py-5 rounded-2xl text-[10px] uppercase tracking-[0.3em] shadow-xl shadow-cyan-900/40 transition-all transform active:scale-95">
                    {isSavingUserKey ? <LoadingSpinner size="sm"/> : 'SYNCHRONIZE PERSONAL KEY'}
                </Button>
            </div>
        </section>

        <section className="bg-black/40 border border-dashed border-gray-800 rounded-[2.5rem] p-10 shadow-inner group hover:border-white/10 transition-all">
            {!isAdminUnlocked ? (
                <div className="flex flex-col items-center text-center py-6">
                    <div className="w-14 h-14 rounded-2xl bg-gray-900 flex items-center justify-center text-gray-700 mb-8 border border-gray-800 shadow-xl group-hover:text-white transition-colors">
                        <i className="fas fa-user-shield text-xl"></i>
                    </div>
                    <h4 className="text-white font-black text-xs uppercase tracking-[0.5em] mb-8">ADMINISTRATIVE OVERRIDE</h4>
                    <div className="w-full max-w-sm space-y-4">
                        <Input type="email" value={adminGmail} onChange={(e) => setAdminGmail(e.target.value)} placeholder="Admin ID..." className="w-full bg-gray-950 border-gray-800 text-white py-4 px-6 rounded-2xl text-xs" />
                        <Input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Master Credential..." className="w-full bg-gray-950 border-gray-800 text-white py-4 px-6 rounded-2xl text-xs" />
                        <Button onClick={handleAdminUnlock} className="w-full bg-gray-900 hover:bg-white hover:text-black text-gray-500 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.4em] transition-all border border-gray-800">
                            UNLOCK CONSOLE
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="animate-fade-in space-y-10">
                    <div className="flex justify-between items-start border-b border-gray-900 pb-6">
                        <div>
                            <h4 className="text-cyan-400 font-black text-xl uppercase tracking-tight">Superior Admin Key</h4>
                            <p className="text-gray-600 text-[10px] font-black uppercase tracking-widest mt-1">This key overrides all personal keys across the ecosystem.</p>
                        </div>
                    </div>
                    <div className="space-y-6">
                        <Input type="password" value={globalPaidKey} onChange={(e) => setGlobalPaidKey(e.target.value)} placeholder="Global Key Sequence..." className="w-full bg-gray-900/50 border-gray-800 text-white py-6 px-8 rounded-[2rem] font-mono text-sm border-2" />
                        <Button onClick={saveGlobalKey} className="w-full bg-white text-black font-black py-6 rounded-[2.5rem] text-[11px] uppercase tracking-[0.4em] hover:bg-cyan-400 transition-all shadow-2xl">
                            {isSavingGlobal ? <LoadingSpinner size="sm"/> : 'DEPLOY SUPERIOR KEY'}
                        </Button>
                    </div>
                    <button onClick={() => setIsAdminUnlocked(false)} className="text-[9px] font-black text-gray-700 uppercase tracking-widest hover:text-red-500 transition-colors block mx-auto">Terminate Session</button>
                </div>
            )}
        </section>

        <div className="pt-20 opacity-20 text-center border-t border-gray-900">
            <p className="text-gray-500 text-[10px] uppercase font-black tracking-[0.6em]">TWS AI • INFRASTRUCTURE v2.6.5 • NEW KEYS TABLE ACTIVE</p>
        </div>
      </div>
    </div>
  );
};
