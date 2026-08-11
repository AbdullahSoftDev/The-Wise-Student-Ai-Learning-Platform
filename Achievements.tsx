
import React, { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';
import { LoadingSpinner } from './LoadingSpinner';

interface Achievement {
    title: string;
    desc: string;
    xp: number;
    icon: string;
    type: string;
    color: string;
    bg: string;
    condition: (stats: UserStats) => boolean;
    locked?: boolean;
}

interface UserStats {
    quizzesTaken: number;
    accuracy: number;
    callsMade: number;
    xp: number;
    level: number;
}

export const Achievements: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UserStats>({ quizzesTaken: 0, accuracy: 0, callsMade: 0, xp: 0, level: 1 });

  useEffect(() => {
      const fetchStats = async () => {
          if (!user) return;
          try {
              const { data: profile } = await supabase.from('profiles').select('*').eq('firebase_uid', user.uid).maybeSingle();
              const { data: quizzes } = await supabase.from('quiz_results').select('*').eq('firebase_uid', user.uid);
              const { data: calls } = await supabase.from('ai_call_history').select('*').eq('firebase_uid', user.uid);
              
              const totalQuestions = quizzes?.reduce((acc, curr) => acc + (curr.total_questions || 0), 0) || 0;
              const correctAnswers = quizzes?.reduce((acc, curr) => acc + (curr.score || 0), 0) || 0;
              
              setStats({
                  quizzesTaken: quizzes?.length || 0,
                  accuracy: totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0,
                  callsMade: calls?.length || 0,
                  xp: profile?.current_xp || 0,
                  level: profile?.level || 1
              });
          } catch (e) { console.error(e); } finally { setLoading(false); }
      };
      fetchStats();
  }, [user]);

  const achievementList: Achievement[] = [
    { title: 'First Link', desc: 'Complete your first quiz', xp: 50, icon: 'fa-link', type: 'common', color: 'text-gray-300', bg: 'bg-gray-800', condition: (s) => s.quizzesTaken >= 1 },
    { title: 'Week Warrior', desc: 'Take 7 different quizzes', xp: 100, icon: 'fa-fire', type: 'rare', color: 'text-cyan-400', bg: 'bg-cyan-900/40', condition: (s) => s.quizzesTaken >= 7 },
    { title: 'Quiz Master', desc: 'Maintain 90% accuracy', xp: 200, icon: 'fa-brain', type: 'epic', color: 'text-purple-400', bg: 'bg-purple-900/40', condition: (s) => s.accuracy >= 90 && s.quizzesTaken >= 5 },
    { title: 'Voice Sync', desc: 'Complete 3 AI calls', xp: 150, icon: 'fa-microphone', type: 'rare', color: 'text-blue-400', bg: 'bg-blue-900/40', condition: (s) => s.callsMade >= 3 },
    { title: 'Level 10 Core', desc: 'Reach Level 10', xp: 500, icon: 'fa-star', type: 'legendary', color: 'text-yellow-400', bg: 'bg-yellow-900/40', condition: (s) => s.level >= 10 },
    { title: 'Accuracy Elite', desc: '100% precision in a session', xp: 100, icon: 'fa-crosshairs', type: 'rare', color: 'text-green-400', bg: 'bg-green-900/40', condition: (s) => s.accuracy === 100 && s.quizzesTaken >= 1 },
  ];

  if (loading) return <div className="h-full flex items-center justify-center"><LoadingSpinner /></div>;

  const unlockedCount = achievementList.filter(a => a.condition(stats)).length;

  return (
    <div className="h-full p-4 md:p-10 overflow-y-auto custom-scrollbar bg-[#080a0f]">
       <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-8 border-b border-gray-900 pb-10">
           <div>
               <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.5em] mb-3">MILESTONES</p>
               <h1 className="text-4xl md:text-5xl font-black text-white uppercase tracking-tight">Merit <span className="text-cyan-400">Vault</span></h1>
           </div>
           <div className="grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-12">
               <div className="text-center">
                   <p className="text-gray-700 text-[9px] font-black uppercase tracking-widest mb-1">UNLOCKED</p>
                   <p className="text-2xl font-black text-white">{unlockedCount} / {achievementList.length}</p>
               </div>
               <div className="text-center">
                   <p className="text-gray-700 text-[9px] font-black uppercase tracking-widest mb-1">TOTAL XP</p>
                   <p className="text-2xl font-black text-cyan-400">{stats.xp}</p>
               </div>
               <div className="text-center hidden md:block">
                   <p className="text-gray-700 text-[9px] font-black uppercase tracking-widest mb-1">RANK</p>
                   <p className="text-2xl font-black text-white">LVL {stats.level}</p>
               </div>
           </div>
       </div>

       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
           {achievementList.map((ach, idx) => {
               const isUnlocked = ach.condition(stats);
               return (
                   <div key={idx} className={`bg-gray-900/50 p-8 rounded-[2.5rem] border transition-all relative group overflow-hidden ${isUnlocked ? 'border-cyan-500/30' : 'border-gray-800 opacity-40 grayscale'}`}>
                       <span className={`absolute top-6 right-8 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${isUnlocked ? 'bg-cyan-500/10 text-cyan-400' : 'bg-gray-800 text-gray-500'}`}>{ach.type}</span>
                       
                       <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-8 ${isUnlocked ? ach.bg + ' ' + ach.color : 'bg-gray-800 text-gray-700'}`}>
                           <i className={`fas ${ach.icon}`}></i>
                       </div>

                       <h3 className={`font-black text-xl mb-2 uppercase tracking-tight ${isUnlocked ? 'text-white' : 'text-gray-600'}`}>{ach.title}</h3>
                       <p className={`text-sm mb-8 font-medium ${isUnlocked ? 'text-gray-400' : 'text-gray-700'}`}>{ach.desc}</p>

                       <div className="flex justify-between items-center border-t border-gray-800 pt-6 mt-auto">
                           <span className={`font-black text-xs uppercase tracking-widest ${isUnlocked ? 'text-yellow-500' : 'text-gray-700'}`}>+{ach.xp} XP</span>
                           <span className={`text-[10px] font-black uppercase tracking-widest ${isUnlocked ? 'text-green-500' : 'text-gray-700'}`}>{isUnlocked ? 'UNLOCKED' : 'LOCKED'}</span>
                       </div>
                   </div>
               );
           })}
       </div>
    </div>
  );
};
