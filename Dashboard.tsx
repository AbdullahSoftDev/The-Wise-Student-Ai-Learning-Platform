
import React, { useEffect, useState } from 'react';
import { Button } from './Button';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';
import { LoadingSpinner } from './LoadingSpinner';

interface DashboardProps {
    onNavigate: (tab: string) => void;
}

interface DashboardStats {
    studyTime: string;
    goalsMet: string;
    improvement: string;
    achievements: string;
    level: number;
    xp: number;
    nextLevelXp: number;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    studyTime: '0.00 hrs',
    goalsMet: '0/10',
    improvement: '+0%',
    achievements: '0',
    level: 1,
    xp: 0,
    nextLevelXp: 500
  });

  useEffect(() => {
    let isMounted = true;
    const safetyTimer = setTimeout(() => { if (isMounted && loading) setLoading(false); }, 4000);
    const fetchDashboardData = async () => {
        if (!user) return;
        try {
            const [profileRes, callsRes, quizzesRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('firebase_uid', user.uid).maybeSingle(),
                supabase.from('ai_call_history').select('duration_seconds').eq('firebase_uid', user.uid),
                supabase.from('quiz_results').select('score, total_questions').eq('firebase_uid', user.uid)
            ]);
            if (!isMounted) return;
            const profile = profileRes.data;
            const calls = callsRes.data || [];
            const quizzes = quizzesRes.data || [];
            const totalCallSeconds = calls.reduce((acc, curr) => acc + (Number(curr.duration_seconds) || 0), 0);
            const studyHours = (totalCallSeconds / 3600).toFixed(2);
            const totalQuestions = quizzes.reduce((acc, curr) => acc + (Number(curr.total_questions) || 0), 0);
            const correctAnswers = quizzes.reduce((acc, curr) => acc + (Number(curr.score) || 0), 0);
            const safeTotalQ = Math.max(1, totalQuestions);
            const accuracy = Math.round((correctAnswers / safeTotalQ) * 100);
            const cl = Number(profile?.level) || 1;
            const cx = Number(profile?.current_xp) || 0;
            const nx = Math.max(500, Number(profile?.next_level_xp) || 500);
            setStats({ studyTime: `${studyHours} hrs`, goalsMet: `${quizzes.length}/10`, improvement: `+${accuracy}%`, achievements: `${cl * 3}`, level: cl, xp: cx, nextLevelXp: nx });
        } catch (e) { console.error(e); } finally { if (isMounted) { setLoading(false); clearTimeout(safetyTimer); } }
    };
    fetchDashboardData();
    return () => { isMounted = false; clearTimeout(safetyTimer); };
  }, [user]);

  if (loading) {
      return (
        <div className="h-full flex flex-col items-center justify-center bg-[#080a0f]">
            <div className="relative"><div className="absolute inset-0 bg-cyan-500 blur-3xl opacity-20 animate-pulse"></div><LoadingSpinner size="lg" /></div>
            <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.6em] mt-8 animate-pulse">Syncing Neural Stats...</p>
        </div>
      );
  }

  const xpProgress = Math.min(100, (stats.xp / Math.max(1, stats.nextLevelXp)) * 100);

  return (
    <div className="h-full overflow-y-auto custom-scrollbar p-4 md:p-10 bg-[#080a0f] relative overflow-x-hidden">
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[140px] pointer-events-none animate-pulse"></div>
      
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 md:mb-16 gap-8 relative z-10 animate-fade-in">
        <div className="transform transition-all duration-700">
          <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.5em] mb-4 animate-pulse">COMMAND CENTER</p>
          <h1 className="text-4xl md:text-6xl font-black text-white mb-4 tracking-tighter">Status: <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-cyan-400 animate-gradient-x">Optimal</span></h1>
          <p className="text-gray-500 font-medium italic">Welcome, {user?.displayName}. Delta: <span className="text-green-400 font-bold underline decoration-green-500/30">+{stats.improvement}</span></p>
        </div>
        
        {/* NEW RANK CARD: Glowing and Spinning on Hover */}
        <div className="group shrink-0 cursor-pointer">
            <div className="flex items-center gap-6 bg-gray-900/80 p-6 px-10 rounded-[2.5rem] border border-gray-800 backdrop-blur-xl shadow-2xl transition-all duration-500 hover:border-cyan-500/40 hover:bg-gray-800 hover:shadow-[0_0_50px_rgba(6,182,212,0.3)]">
                <div className="text-right">
                    <p className="text-gray-700 text-[9px] font-black uppercase tracking-widest mb-1 group-hover:text-cyan-600 transition-colors">CURRENT RANK</p>
                    <p className="text-2xl font-black text-white uppercase tracking-tighter group-hover:text-cyan-400 transition-colors">Level {stats.level}</p>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white shadow-xl text-xl transition-all duration-700 group-hover:rotate-[360deg] group-hover:scale-110">
                    <i className="fas fa-bolt"></i>
                </div>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-12 relative z-10">
        {[
            { label: 'Voice Sync', value: stats.studyTime, sub: 'UPTIME', icon: 'fa-microphone-alt', color: 'text-cyan-400' },
            { label: 'Objective Score', value: stats.goalsMet, sub: 'ACCURACY', icon: 'fa-bullseye', color: 'text-orange-400' },
            { label: 'Neural Growth', value: stats.improvement, sub: 'RATIO', icon: 'fa-chart-line', color: 'text-green-400' },
            { label: 'Milestones', value: stats.achievements, sub: 'TOTAL', icon: 'fa-medal', color: 'text-yellow-400' },
        ].map((stat, idx) => (
          <div key={idx} className="bg-gray-900/50 p-8 rounded-[3rem] border border-gray-800 hover:border-cyan-500/50 transition-all shadow-2xl overflow-hidden relative group cursor-pointer hover:-translate-y-2 duration-300">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-white/5 to-transparent rounded-bl-full translate-x-12 -translate-y-12 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-500"></div>
            <div className="flex justify-between items-start mb-6 relative z-10">
              <div className={`w-12 h-12 rounded-2xl bg-gray-800 flex items-center justify-center ${stat.color} shadow-inner group-hover:scale-110 transition-all`}><i className={`fas ${stat.icon} text-xl`}></i></div>
              <span className="text-[9px] font-black text-gray-700 uppercase tracking-widest bg-black/40 px-2 py-1 rounded-lg group-hover:text-cyan-400 transition-colors">{stat.sub}</span>
            </div>
            <h3 className="text-4xl font-black text-white mb-1 tracking-tight relative z-10">{stat.value}</h3>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest relative z-10">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 relative z-10">
        <div className="lg:col-span-2 bg-gray-900/30 p-10 rounded-[4rem] border border-gray-800 shadow-2xl backdrop-blur-md">
            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-10">Active Modules</h2>
            <div className="space-y-6">
                {[ { title: 'Data Structures', progress: 65, color: 'from-cyan-500 to-blue-500', icon: 'fa-layer-group' }, { title: 'System Design', progress: 30, color: 'from-purple-500 to-indigo-500', icon: 'fa-project-diagram' } ].map((item, idx) => (
                    <div key={idx} className="bg-black/40 p-6 rounded-[2.5rem] flex items-center gap-6 border border-gray-800 group cursor-pointer hover:bg-gray-800/40 transition-all">
                        <div className={`w-16 h-16 rounded-3xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white text-2xl shadow-lg shrink-0 group-hover:rotate-6 transition-transform`}><i className={`fas ${item.icon}`}></i></div>
                        <div className="flex-1 min-w-0">
                            <h4 className="text-white font-black text-lg uppercase tracking-tight mb-4">{item.title}</h4>
                            <div className="w-full bg-gray-800 rounded-full h-3 overflow-hidden shadow-inner p-0.5"><div className={`bg-gradient-to-r ${item.color} h-full rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(6,182,212,0.5)]`} style={{ width: `${item.progress}%` }}></div></div>
                        </div>
                        <i className="fas fa-chevron-right text-gray-800 group-hover:text-cyan-500 group-hover:translate-x-2 transition-all"></i>
                    </div>
                ))}
            </div>
        </div>

        <div className="bg-gray-900/50 p-12 rounded-[4rem] border border-gray-800 shadow-2xl relative overflow-hidden group">
            <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-cyan-500/5 rounded-full blur-3xl group-hover:bg-cyan-500/10 transition-all"></div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight mb-10">Cloud Rank</h3>
            <div className="flex items-center justify-between mb-4"><p className="text-cyan-500 text-[10px] font-black uppercase tracking-widest">Efficiency</p><p className="text-white text-[10px] font-black">{stats.xp} / {stats.nextLevelXp} XP</p></div>
            <div className="w-full bg-black/40 rounded-full h-6 mb-12 p-1.5 shadow-inner border border-gray-800"><div className="bg-gradient-to-r from-cyan-500 via-blue-600 to-cyan-500 h-full rounded-full shadow-[0_0_20px_rgba(6,182,212,0.4)] transition-all duration-1000 animate-gradient-x" style={{ width: `${xpProgress}%` }}></div></div>
            <Button onClick={() => onNavigate('quiz')} className="w-full bg-cyan-600 hover:bg-cyan-500 text-white rounded-3xl py-6 font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl transition-all transform active:scale-95 shadow-cyan-900/40">Engage AI Tutor</Button>
        </div>
      </div>
    </div>
  );
};
