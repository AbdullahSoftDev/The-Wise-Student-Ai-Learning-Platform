
import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { generateText } from './geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';

interface QuizQuestion {
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const Quiz: React.FC = () => {
  const { user } = useAuth();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [sessionXp, setSessionXp] = useState(0);
  const [sessionFinished, setSessionFinished] = useState(false);
  
  // Animation state for XP bursts
  const [bursts, setBursts] = useState<{ id: number, x: number, y: number }[]>([]);

  const updateXpAndLevel = async (amount: number) => {
    if (!user) return;
    try {
      const { data: profile } = await supabase.from('profiles').select('*').eq('firebase_uid', user.uid).maybeSingle();
      if (profile) {
        let newXp = (Number(profile.current_xp) || 0) + amount;
        let newLevel = Number(profile.level) || 1;
        let nextXp = Math.max(500, Number(profile.next_level_xp) || 500);
        while (newXp >= nextXp && nextXp > 0) { 
          newXp -= nextXp; 
          newLevel += 1; 
          nextXp = newLevel * 500; 
        }
        await supabase.from('profiles').update({ current_xp: newXp, level: newLevel, next_level_xp: nextXp, updated_at: new Date().toISOString() }).eq('firebase_uid', user.uid);
      }
    } catch (e) {}
  };

  const resetToStart = () => { 
    setQuestions([]); setSessionFinished(false); setCurrentIndex(0); setSessionXp(0); setSelectedOption(null); setIsCorrect(null); setTopic(''); 
  };

  const generateQuiz = async (customTopic?: string) => {
    const searchTopic = (customTopic || topic).trim();
    if (!searchTopic) return;
    setLoading(true); 
    setQuestions([]); setSessionFinished(false); setCurrentIndex(0); setSessionXp(0); setSelectedOption(null); setIsCorrect(null); setTopic(searchTopic);
    try {
      const prompt = `Topic: "${searchTopic}". Generate exactly 5 challenging MCQs. Format strictly as JSON Array: [{ "topic": "${searchTopic}", "question": string, "options": [4 items], "correctIndex": number (0-3), "explanation": string }].`;
      const { text } = await generateText(prompt);
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      const data: QuizQuestion[] = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      if (Array.isArray(data) && data.length > 0) setQuestions(data);
      else throw new Error();
    } catch (e) { alert("Neural link unstable. Sector retry required."); resetToStart(); } finally { setLoading(false); }
  };

  const handleOptionClick = async (index: number, e: React.MouseEvent) => {
    if (selectedOption !== null || !questions[currentIndex]) return;
    setSelectedOption(index);
    const correct = index === questions[currentIndex].correctIndex;
    setIsCorrect(correct);
    
    if (correct) { 
        setSessionXp(prev => prev + 50); 
        
        // XP Burst Animation Logic
        const burstId = Date.now();
        setBursts(prev => [...prev, { id: burstId, x: e.clientX, y: e.clientY }]);
        setTimeout(() => setBursts(prev => prev.filter(b => b.id !== burstId)), 1000);
        
        await updateXpAndLevel(50); 
    }
    
    if (user) { 
        supabase.from('quiz_results').insert({ 
            firebase_uid: user.uid, 
            topic: questions[currentIndex].topic || topic, 
            score: correct ? 1 : 0, 
            total_questions: 1, 
            created_at: new Date().toISOString() 
        }).then(() => {}); 
    }
  };

  const nextQuestion = () => { 
    if (currentIndex + 1 < questions.length) { 
        setCurrentIndex(prev => prev + 1); setSelectedOption(null); setIsCorrect(null); 
    } else { 
        setSessionFinished(true); 
    } 
  };

  if (loading) {
      return (
        <div className="h-full flex flex-col items-center justify-center bg-[#080a0f] p-10 text-center animate-fade-in">
            <div className="relative mb-8">
                <div className="absolute inset-0 bg-cyan-500 blur-3xl opacity-20 animate-pulse"></div>
                <div className="w-24 h-24 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <i className="fas fa-brain text-cyan-400 text-2xl animate-pulse"></i>
                </div>
            </div>
            <h2 className="text-3xl font-black text-white uppercase tracking-tighter mb-4">Constructing Neural Vault</h2>
            <p className="text-gray-500 text-sm font-medium italic animate-pulse">Analyzing topic sector: {topic}</p>
        </div>
      );
  }

  if (sessionFinished) {
      const accuracy = Math.round((sessionXp / (questions.length * 50)) * 100);
      return (
        <div className="h-full flex flex-col items-center justify-center p-6 bg-[#080a0f] text-center animate-fade-in relative overflow-hidden">
            <div className="w-20 h-20 bg-cyan-600/10 rounded-full flex items-center justify-center text-cyan-400 text-3xl mb-8 border border-cyan-500/20 shadow-2xl shadow-cyan-500/10"><i className="fas fa-flag-checkered"></i></div>
            <h2 className="text-3xl font-black text-white mb-2 uppercase tracking-tighter">Sync Complete</h2>
            <p className="text-gray-500 mb-8 font-medium italic text-sm">Topic: <span className="text-cyan-400">{topic}</span></p>
            <div className="bg-gray-900/60 p-8 rounded-[2.5rem] border border-gray-800 shadow-2xl mb-8 w-full max-w-sm backdrop-blur-md">
                <div className="flex justify-between items-center mb-6"><span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Accuracy</span><span className="text-xl font-black text-white">{accuracy}%</span></div>
                <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">Session Gain</span><span className="text-2xl font-black text-yellow-500">+{sessionXp} XP</span></div>
            </div>
            <Button onClick={resetToStart} className="bg-cyan-600 hover:bg-cyan-500 text-white px-12 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-2xl transition-all">Return to Vault</Button>
        </div>
      );
  }

  if (questions.length > 0) {
      const q = questions[currentIndex];
      return (
        <div className="h-full flex flex-col p-4 md:max-w-4xl md:mx-auto overflow-hidden animate-fade-in relative">
             {/* XP Burst Overlay */}
             {bursts.map(burst => (
                 <div 
                    key={burst.id} 
                    className="fixed pointer-events-none z-[999] text-yellow-500 font-black text-2xl animate-xp-burst drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]"
                    style={{ left: burst.x, top: burst.y }}
                 >
                     +50 XP
                 </div>
             ))}

             <div className="flex justify-between items-center mb-4 bg-gray-900/50 p-5 rounded-2xl border border-gray-800 backdrop-blur-md">
                 <button onClick={resetToStart} className="text-gray-500 hover:text-white flex items-center gap-3 font-black text-[10px] uppercase tracking-widest transition-all"><i className="fas fa-times"></i> ABORT</button>
                 <div className="flex gap-8 items-center">
                     <div className="text-right">
                         <p className="text-[9px] text-gray-700 font-black uppercase tracking-widest mb-1">TOTAL XP</p>
                         <span className="text-xl font-black text-yellow-500">+{sessionXp}</span>
                     </div>
                     <div className="text-right border-l border-gray-800 pl-8">
                         <p className="text-[9px] text-gray-700 font-black uppercase tracking-widest mb-1">SEQUENCE</p>
                         <span className="text-lg font-black text-cyan-400">{currentIndex + 1} / {questions.length}</span>
                     </div>
                 </div>
             </div>

             <div className="bg-gray-900/80 border border-gray-800 p-6 md:p-10 rounded-[2.5rem] flex-1 flex flex-col shadow-2xl overflow-hidden backdrop-blur-xl relative">
                  <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 mb-6">
                      <h2 className="text-xl md:text-2xl font-black text-white mb-8 leading-tight uppercase tracking-tight">{q.question}</h2>
                      <div className="grid gap-3 mb-8">
                          {q.options.map((opt, idx) => (
                              <button 
                                key={idx} 
                                onClick={(e) => handleOptionClick(idx, e)} 
                                disabled={selectedOption !== null} 
                                className={`w-full p-4 md:p-5 text-left border rounded-2xl transition-all flex items-center gap-4 ${
                                    selectedOption === null ? 'bg-gray-800/40 border-gray-800 text-gray-300 hover:bg-gray-800 hover:border-cyan-500/30' : 
                                    idx === q.correctIndex ? 'bg-green-600/10 border-green-500 text-green-400 shadow-[0_0_20px_rgba(34,197,94,0.1)]' : 
                                    idx === selectedOption ? 'bg-red-600/10 border-red-500 text-red-400' : 
                                    'bg-gray-950/30 border-gray-900 text-gray-700 opacity-40'
                                }`}
                              >
                                  <span className="w-8 h-8 rounded-lg bg-black/40 flex items-center justify-center text-[10px] font-black shrink-0 border border-white/5">{String.fromCharCode(65 + idx)}</span>
                                  <span className="text-sm font-bold tracking-wide">{opt}</span>
                              </button>
                          ))}
                      </div>
                      {selectedOption !== null && (
                          <div className={`p-6 rounded-2xl border-l-[6px] mb-4 animate-fade-in ${isCorrect ? 'bg-green-900/10 border-green-500' : 'bg-red-900/10 border-red-500'}`}>
                              <h4 className="font-black uppercase tracking-[0.4em] text-[10px] mb-2">Neural insight</h4>
                              <p className="text-xs leading-relaxed text-gray-300 font-medium">{q.explanation}</p>
                          </div>
                      )}
                  </div>
                  <div className="pt-6 border-t border-gray-800 flex justify-end">
                      <Button onClick={nextQuestion} disabled={selectedOption === null} className="w-full md:w-auto bg-cyan-600 hover:bg-cyan-500 text-white px-10 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all active:scale-95 shadow-xl shadow-cyan-900/40">
                          {currentIndex + 1 < questions.length ? 'Next Phase' : 'Finalize Session'} <i className="fas fa-chevron-right ml-4"></i>
                      </Button>
                  </div>
             </div>
        </div>
      );
  }

  return (
    <div className="h-full flex flex-col p-6 md:p-10 overflow-y-auto custom-scrollbar bg-[#080a0f] pb-20 relative">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="mb-10 border-b border-gray-900 pb-8">
          <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.5em] mb-3 animate-pulse">ASSESSMENT PROTOCOLS</p>
          <h1 className="text-4xl md:text-5xl font-black text-white uppercase tracking-tighter">Quiz <span className="text-cyan-400">Vault</span></h1>
      </div>
      <div className="flex flex-col sm:flex-row gap-4 mb-12 max-w-4xl relative z-10">
          <div className="flex-1 relative group">
             <i className="fas fa-brain absolute left-6 top-1/2 -translate-y-1/2 text-gray-700 group-hover:text-cyan-500 transition-colors"></i>
             <Input 
                value={topic} 
                onChange={(e) => setTopic(e.target.value)} 
                placeholder="Target logic sector (e.g. OS Fundamentals, Python OOP)..." 
                className="w-full pl-14 bg-black/40 border-gray-800 text-white rounded-2xl py-5 focus:ring-4 focus:ring-cyan-600/20 text-lg border-2 shadow-inner transition-all" 
                onKeyPress={(e) => e.key === 'Enter' && generateQuiz()} 
             />
          </div>
          <Button onClick={() => generateQuiz()} className="bg-cyan-600 hover:bg-cyan-500 text-white px-12 py-5 rounded-2xl font-black shadow-2xl uppercase text-[10px] tracking-widest h-full shrink-0 transition-all active:scale-95 shadow-cyan-900/40">INITIALIZE</Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
          {['Deep Learning', 'Quantum Logic', 'React Scalability', 'Cyber Defense', 'Behavioral Psychology', 'Cloud Infrastructure'].map((quizTopic, idx) => (
              <div key={idx} className="bg-gray-900/40 p-6 rounded-3xl border border-gray-800 flex items-center justify-between group cursor-pointer hover:border-cyan-500/40 hover:bg-gray-900/60 transition-all shadow-xl hover:-translate-y-1" onClick={() => generateQuiz(quizTopic)}>
                  <h4 className="text-white font-black text-sm uppercase tracking-tight">{quizTopic}</h4>
                  <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-gray-600 group-hover:bg-cyan-600 group-hover:text-white transition-all"><i className="fas fa-arrow-right text-[10px]"></i></div>
              </div>
          ))}
      </div>
    </div>
  );
};
