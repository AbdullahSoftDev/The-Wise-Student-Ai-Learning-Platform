
import React, { useState } from 'react';
import { findYouTubeVideo, generateText } from './geminiService';
import { LearningPath, Lesson } from './types';
import { Button } from './Button';
import { LoadingSpinner } from './LoadingSpinner';
import { DEFAULT_LEARNING_PATHS } from './constants';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';

interface LearningPathsProps {
  onSelectTopic: (topic: string) => void;
}

export const LearningPaths: React.FC<LearningPathsProps> = ({ onSelectTopic }) => {
  const { user } = useAuth();
  const [selectedPath, setSelectedPath] = useState<LearningPath | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [lessonVideoId, setLessonVideoId] = useState<string | null>(null);
  const [lessonSummary, setLessonSummary] = useState<string>('');
  const [lessonLoading, setLessonLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleStartLesson = async (lesson: Lesson) => {
      setActiveLesson(lesson);
      setLessonLoading(true);
      setLessonVideoId(null);
      setLessonSummary('');
      try {
          const videoId = await findYouTubeVideo(lesson.topic);
          setLessonVideoId(videoId);
          const { text } = await generateText(`Act as an expert tutor. Provide a high-level summary of: ${lesson.topic}. Use bullet points. Focus on key industry standards.`);
          setLessonSummary(text);
      } catch (err) {
          console.error(err);
      } finally {
          setLessonLoading(false);
      }
  };

  const handleSaveToDatabase = async () => {
    if (!selectedPath || !user) return;
    setIsSaving(true);
    try {
        const { error } = await supabase.from('user_notes').insert({
            firebase_uid: user.uid,
            title: `Roadmap: ${selectedPath.title}`,
            content: `3-Month Roadmap for ${selectedPath.title}\n\nMonth 1: Fundamentals & Environment Setup\nMonth 2: Core Architecture & Practical Application\nMonth 3: Advanced Optimization & Project Completion\n\nOriginal Syllabus: ${selectedPath.description}`,
            type: 'general',
            created_at: new Date().toISOString()
        });
        if (!error) alert("Roadmap saved to your Cloud Vault!");
    } catch (e) {
        console.error(e);
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#080a0f] p-4 md:p-8 overflow-hidden relative learning-path-desktop-scaling">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none"></div>
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 md:mb-12 gap-6 relative z-10">
          <div>
            <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.4em] mb-2">CURRICULUM ARCHIVE</p>
            <h2 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tight">Learning Paths</h2>
          </div>
          <div className="flex flex-wrap gap-2 bg-gray-900/40 p-2 rounded-2xl border border-gray-800 self-start md:self-auto overflow-x-auto scrollbar-hide max-w-full">
              {['Tech', 'Business', 'Creative', 'Finance', 'Soft Skills'].map(cat => (
                  <button key={cat} className="px-4 md:px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-white transition-all hover:bg-gray-800 whitespace-nowrap">
                      {cat}
                  </button>
              ))}
          </div>
      </div>

      {/* Main Grid - Mid-aligned icons and titles on mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8 flex-1 overflow-y-auto pr-2 custom-scrollbar relative z-10 pb-8">
        {DEFAULT_LEARNING_PATHS.map((path, idx) => (
          <div 
            key={path.id} 
            onClick={() => setSelectedPath(path)}
            className="bg-gray-900/50 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-gray-800 hover:border-cyan-500/50 transition-all group flex flex-col shadow-2xl overflow-hidden relative cursor-pointer active:scale-95"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 -mr-16 -mt-16 rounded-full blur-2xl group-hover:bg-cyan-500/10 transition-all"></div>
            
            {/* Mid-aligned Header: Perfectly Centered Row on Mobile */}
            <div className="flex flex-row md:flex-col items-center md:items-start gap-5 md:gap-0 h-full md:h-auto">
                <div className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-gray-800 flex items-center justify-center text-cyan-400 text-2xl md:mb-8 shadow-inner shrink-0 group-hover:bg-cyan-600 group-hover:text-white transition-all duration-300">
                    <i className={`fas ${idx % 2 === 0 ? 'fa-code' : 'fa-brain'}`}></i>
                </div>
                {/* Bold White Heading type name - Centered horizontally in the row on mobile */}
                <h3 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight md:mb-4 leading-tight">
                    {path.title}
                </h3>
            </div>

            <p className="text-gray-500 mb-8 text-xs font-medium leading-relaxed flex-1 hidden md:block">{path.description}</p>
            
            <Button className="w-full bg-gray-800 group-hover:bg-cyan-600 text-gray-400 group-hover:text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all border border-gray-700 mt-4 md:mt-auto shadow-lg hidden md:block">
              Open Roadmap
            </Button>
          </div>
        ))}
      </div>

      {/* Path Detailed Modal (3-Month Roadmap) */}
      {selectedPath && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl animate-fade-in">
            <div className="bg-[#0a0c10] border border-gray-800 w-full max-w-4xl rounded-[2.5rem] md:rounded-[3.5rem] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                <div className="p-6 md:p-10 border-b border-gray-800 flex justify-between items-start bg-black/20">
                    <div>
                        <span className="text-cyan-500 text-[9px] font-black uppercase tracking-[0.4em] mb-3 block">3-MONTH MASTERPLAN</span>
                        <h3 className="text-2xl md:text-3xl font-black text-white uppercase tracking-tight">{selectedPath.title}</h3>
                    </div>
                    <button onClick={() => setSelectedPath(null)} className="w-12 h-12 rounded-full bg-gray-900 hover:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-white transition-all border border-gray-800">
                        <i className="fas fa-times"></i>
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 md:p-12 custom-scrollbar space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {[
                            { m: 'Month 1', task: 'Foundations', icon: 'fa-seedling', desc: 'Core principles, environment sync, and syntax mastery.' },
                            { m: 'Month 2', task: 'Architecture', icon: 'fa-cubes', desc: 'Implementing structural patterns and real-world logic.' },
                            { m: 'Month 3', task: 'Optimization', icon: 'fa-rocket', desc: 'Performance tuning, deployment, and final synthesis.' }
                        ].map((month, idx) => (
                            <div key={idx} className="bg-gray-900/40 p-6 rounded-3xl border border-gray-800 relative">
                                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-cyan-600 text-white flex items-center justify-center text-[10px] font-black">{idx + 1}</div>
                                <h4 className="text-cyan-400 text-[10px] font-black uppercase mb-2 tracking-widest">{month.m}</h4>
                                <h5 className="text-white font-black uppercase mb-4 text-sm">{month.task}</h5>
                                <p className="text-gray-500 text-xs leading-relaxed">{month.desc}</p>
                            </div>
                        ))}
                    </div>

                    <div className="space-y-6">
                        <h4 className="text-white font-black text-lg uppercase tracking-tight border-b border-gray-800 pb-4">Modules & Lessons</h4>
                        {selectedPath.topics.map((t, idx) => (
                            <div key={idx} className="bg-black/40 p-6 rounded-[2rem] border border-gray-800">
                                <h5 className="text-cyan-500 text-[10px] font-black uppercase mb-6 tracking-widest">{t.title}</h5>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {t.lessons.map(l => (
                                        <button key={l.id} onClick={(e) => { e.stopPropagation(); handleStartLesson(l); }} className="flex items-center justify-between bg-gray-900/60 p-4 rounded-2xl border border-gray-800 hover:border-cyan-500/40 transition-all text-left group">
                                            <span className="text-xs font-bold text-gray-300 group-hover:text-white truncate pr-4">{l.title}</span>
                                            <i className="fas fa-play text-[10px] text-gray-700 group-hover:text-cyan-400"></i>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="p-6 md:p-10 border-t border-gray-800 bg-black/40 flex flex-col md:flex-row gap-4 justify-between items-center">
                    <p className="text-[10px] text-gray-600 font-black uppercase tracking-widest text-center md:text-left">Cloud persistence ensures roadmap continuity across devices.</p>
                    <div className="flex gap-4 w-full md:w-auto">
                        <Button onClick={handleSaveToDatabase} disabled={isSaving} className="flex-1 md:flex-none bg-gray-800 hover:bg-gray-700 text-white font-black px-8 py-4 rounded-2xl text-[10px] uppercase tracking-widest border border-gray-700">
                            {isSaving ? <LoadingSpinner size="sm"/> : <><i className="fas fa-cloud-upload-alt mr-2"></i> Save to Database</>}
                        </Button>
                        <Button onClick={() => setSelectedPath(null)} className="flex-1 md:flex-none bg-cyan-600 hover:bg-cyan-500 text-white font-black px-10 py-4 rounded-2xl text-[10px] uppercase tracking-widest shadow-xl shadow-cyan-900/40">
                            Got it
                        </Button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* Lesson View Overlay */}
      {activeLesson && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-2xl animate-fade-in">
              <div className="bg-[#0a0c10] border border-gray-800 w-full max-w-5xl rounded-[3rem] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                  <div className="p-8 border-b border-gray-800 flex justify-between items-center bg-black/20">
                      <div className="flex items-center gap-6">
                          <div className="w-16 h-16 rounded-2xl bg-cyan-600 flex items-center justify-center text-white text-2xl shadow-lg">
                              <i className="fas fa-play"></i>
                          </div>
                          <div>
                              <p className="text-cyan-500 text-[10px] font-black uppercase tracking-widest mb-1">{activeLesson.topic}</p>
                              <h3 className="text-2xl font-black text-white uppercase tracking-tight">{activeLesson.title}</h3>
                          </div>
                      </div>
                      <button onClick={() => setActiveLesson(null)} className="w-12 h-12 rounded-full bg-gray-900 hover:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-white transition-all border border-gray-800">
                          <i className="fas fa-times"></i>
                      </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-10 custom-scrollbar space-y-10">
                      {lessonLoading ? (
                          <div className="h-64 flex flex-col items-center justify-center">
                              <LoadingSpinner size="lg" />
                              <p className="text-[10px] font-black text-gray-600 uppercase tracking-widest mt-6">Decrypting modules...</p>
                          </div>
                      ) : (
                          <>
                              {lessonVideoId && (
                                  <div className="aspect-video rounded-[2rem] overflow-hidden border border-gray-800 shadow-2xl bg-black">
                                      <iframe width="100%" height="100%" src={`https://www.youtube.com/embed/${lessonVideoId}?autoplay=1`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="grayscale hover:grayscale-0 transition-all duration-700"></iframe>
                                  </div>
                              )}
                              <div className="bg-gray-900/30 p-10 rounded-[2.5rem] border border-gray-800 shadow-inner">
                                  <h4 className="text-[10px] font-black text-cyan-500 uppercase tracking-[0.3em] mb-6">INTELLIGENCE SUMMARY</h4>
                                  <div className="text-gray-300 whitespace-pre-wrap leading-relaxed font-medium">{lessonSummary}</div>
                              </div>
                          </>
                      )}
                  </div>
                  <div className="p-8 border-t border-gray-800 bg-black/40 flex justify-end gap-4">
                      <Button onClick={() => setActiveLesson(null)} className="bg-gray-900 text-gray-500 font-black px-10 py-4 rounded-2xl text-[10px] uppercase tracking-widest">Exit</Button>
                      <Button onClick={() => { onSelectTopic(activeLesson.topic); setActiveLesson(null); setSelectedPath(null); }} className="bg-cyan-600 hover:bg-cyan-500 text-white font-black px-10 py-4 rounded-2xl text-[10px] uppercase tracking-widest">Analyze Diagram</Button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
