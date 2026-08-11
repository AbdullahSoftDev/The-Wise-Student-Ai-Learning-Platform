import React, { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { Note } from "./types";

import { AICall } from "./AICall";
import { CodingHelper } from "./CodingHelper";
import LearnByDiagrams from "./LearnByDiagrams";
import { LearningPaths } from "./LearningPaths";
import { Interviews } from "./Interviews";
import { AIChat } from "./AIChat";
import { Quiz } from "./Quiz";
import { Settings } from "./Settings";
import { Dashboard } from "./Dashboard";
import { Analytics } from "./Analytics";
import { Achievements } from "./Achievements";
import { Profile } from "./Profile";
import { Login } from "./Login";
import { useAuth } from "./AuthContext";
import { supabase } from './supabaseClient';
import { LoadingSpinner } from "./LoadingSpinner";

const Icons = {
  Home: () => <i className="fas fa-home"></i>,
  Phone: () => <i className="fas fa-phone-alt"></i>,
  Map: () => <i className="fas fa-map-signs"></i>,
  Code: () => <i className="fas fa-code"></i>,
  UserTie: () => <i className="fas fa-user-tie"></i>,
  StickyNote: () => <i className="fas fa-sticky-note"></i>,
  SignOut: () => <i className="fas fa-sign-out-alt"></i>,
  Brain: () => <i className="fas fa-brain"></i>,
  Chat: () => <i className="fas fa-comments"></i>,
  Quiz: () => <i className="fas fa-question-circle"></i>,
  Cog: () => <i className="fas fa-cog"></i>,
  Chart: () => <i className="fas fa-chart-bar"></i>,
  Trophy: () => <i className="fas fa-trophy"></i>,
  User: () => <i className="far fa-user"></i>,
  Menu: () => <i className="fas fa-bars"></i>,
  Close: () => <i className="fas fa-times"></i>
};

const Notes: React.FC = () => {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  useEffect(() => {
    const fetchNotes = async () => {
      if (!user) return;
      try {
        const { data } = await supabase.from('user_notes').select('*').eq('firebase_uid', user.uid).order('created_at', { ascending: false });
        if (data) {
          setNotes(data.map((n: any) => ({
            id: n.id.toString(), title: n.title, content: n.content,
            date: new Date(n.created_at).toLocaleDateString(), type: n.type
          })));
        }
      } catch (e) {
        console.error('Notes fetch error', e);
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, [user]);

  if (loading) return <div className="p-10 flex justify-center"><LoadingSpinner /></div>;

  return (
    <div className="p-4 md:p-8 bg-[#0f172a] h-full overflow-y-auto rounded-xl custom-scrollbar">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-3xl font-black mb-10 text-white">
          Study Notes <span className="block md:inline text-cyan-400 font-normal text-[10px] md:text-sm mt-1 md:ml-4 opacity-50">CLOUDSYNC ACTIVE</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
          {notes.map(n => (
            <div key={n.id} className="bg-gray-900/60 border border-gray-800 p-6 rounded-3xl hover:border-cyan-500/30 transition-all group relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 -mr-8 -mt-8 rounded-full blur-2xl"></div>
              <div className="flex justify-between items-start mb-4 relative z-10">
                <h3 className="font-bold text-lg text-white group-hover:text-cyan-400 transition-colors line-clamp-2">{n.title}</h3>
                <span className="text-[10px] bg-cyan-900/50 text-cyan-400 px-2.5 py-1 rounded-full uppercase font-black tracking-tighter border border-cyan-500/20 shrink-0 ml-2">{n.type}</span>
              </div>
              <p className="text-[10px] text-gray-500 mb-4 font-bold">{n.date}</p>
              <p className="text-gray-400 whitespace-pre-wrap text-sm line-clamp-4 leading-relaxed">{n.content}</p>
              <button onClick={() => setSelectedNote(n)} className="mt-6 text-cyan-400 text-xs font-black uppercase tracking-widest hover:text-white transition-colors">Open Full Note</button>
            </div>
          ))}
          {notes.length === 0 && (
            <div className="text-center col-span-full py-40 border-2 border-dashed border-gray-800 rounded-3xl opacity-20">
              <i className="fas fa-sticky-note text-4xl mb-4"></i>
              <p className="text-sm font-medium italic">Your cloud-synced notes will appear here.</p>
            </div>
          )}
        </div>
      </div>
      {selectedNote && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl animate-fade-in">
          <div className="bg-[#0a0c10] border border-gray-800 w-full max-w-2xl rounded-[3rem] overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-8 border-b border-gray-800 flex justify-between items-start bg-black/20">
              <div>
                <span className="text-cyan-500 text-[9px] font-black uppercase tracking-[0.3em] mb-2 block">{selectedNote.type} • {selectedNote.date}</span>
                <h3 className="text-2xl font-black text-white uppercase tracking-tight">{selectedNote.title}</h3>
              </div>
              <button onClick={() => setSelectedNote(null)} className="w-10 h-10 rounded-full bg-gray-900 hover:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-white transition-all border border-gray-800 shrink-0 ml-4">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-10 custom-scrollbar">
              <div className="text-gray-300 whitespace-pre-wrap leading-relaxed font-medium">{selectedNote.content}</div>
            </div>
            <div className="p-8 border-t border-gray-800 bg-black/40 flex justify-end">
              <button onClick={() => setSelectedNote(null)} className="bg-cyan-600 hover:bg-cyan-500 text-white font-black px-10 py-4 rounded-2xl text-[10px] uppercase tracking-widest transition-all">Done Viewing</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const App = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const { user, logout, loading } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentTopic, setCurrentTopic] = useState("");

  // FIX: Persist active tab in sessionStorage so tab switches don't reset navigation
  useEffect(() => {
    const saved = sessionStorage.getItem('twsai_active_tab');
    if (saved) setActiveTab(saved);
  }, []);

  const handleNavClick = useCallback((tab: string) => {
    setActiveTab(tab);
    sessionStorage.setItem('twsai_active_tab', tab);
    setIsMobileMenuOpen(false);
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#080a0f]">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-cyan-500 blur-3xl opacity-20 animate-pulse"></div>
          <LoadingSpinner size="lg" />
        </div>
        <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.8em] animate-pulse">Neural Interface Loading</p>
      </div>
    );
  }

  if (!user) return <Login />;

  const saveNote = async (title: string, content: string, type: 'general' | 'diagram' | 'chat' = 'general') => {
    if (!user) return;
    try {
      await supabase.from('user_notes').insert({ firebase_uid: user.uid, title, content, type, created_at: new Date().toISOString() });
    } catch (e) {
      console.error('Cloud save failed', e);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard": return <Dashboard onNavigate={handleNavClick} />;
      case "analytics": return <Analytics />;
      case "achievements": return <Achievements />;
      case "profile": return <Profile />;
      case "call": return <AICall />;
      case "chat": return <AIChat />;
      case "learning-paths": return <LearningPaths onSelectTopic={(t) => { setCurrentTopic(t); handleNavClick('diagrams'); }} />;
      case "diagrams": return <LearnByDiagrams onSaveNote={(t, c) => saveNote(t, c, 'diagram')} />;
      case "code": return <CodingHelper />;
      case "interview": return <Interviews />;
      case "quiz": return <Quiz />;
      case "notes": return <Notes />;
      case "settings": return <Settings />;
      default: return <Dashboard onNavigate={handleNavClick} />;
    }
  };

  const NavItem = ({ id, icon, label }: { id: string, icon: any, label: string }) => (
    <button
      onClick={() => handleNavClick(id)}
      className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all mb-1.5 ${activeTab === id ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-xl shadow-cyan-900/20 font-black' : 'text-gray-500 hover:bg-gray-800/50 hover:text-gray-300'}`}
    >
      <div className={`w-8 text-center text-lg ${activeTab === id ? 'text-white' : 'text-gray-600'}`}>{icon}</div>
      <span className="text-sm font-bold uppercase tracking-tight">{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen w-screen bg-[#080a0f] overflow-hidden font-sans relative">
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 w-full h-16 bg-[#0a0c10] border-b border-gray-800 z-50 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg">
            <i className="fas fa-brain text-white text-xs"></i>
          </div>
          <span className="text-white font-black text-lg tracking-tighter">TWS AI</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-white text-2xl p-2 focus:outline-none">
          {isMobileMenuOpen ? <Icons.Close /> : <Icons.Menu />}
        </button>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/90 z-40 md:hidden backdrop-blur-xl animate-fade-in" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <div className={`fixed md:relative top-0 left-0 h-full w-72 bg-[#0a0c10] flex flex-col p-6 border-r border-gray-800/50 z-50 transition-transform duration-500 ease-in-out transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} pt-24 md:pt-6`}>
        <div className="text-white text-2xl font-black mb-14 items-center gap-4 px-2 hidden md:flex">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.3)] animate-float">
            <i className="fas fa-brain text-white text-2xl"></i>
          </div>
          <div>
            <span className="block text-white leading-none tracking-tight">TWS AI</span>
            <span className="text-[9px] text-cyan-500 font-black uppercase tracking-[0.4em] mt-2 block animate-pulse">Cloud Node</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar -mx-2 px-2">
          <p className="text-[10px] text-gray-700 font-black uppercase tracking-[0.4em] mb-4 ml-4">Core Protocols</p>
          <NavItem id="dashboard" icon={<Icons.Home />} label="Dashboard" />
          <NavItem id="chat" icon={<Icons.Chat />} label="AI Chat" />
          <NavItem id="call" icon={<Icons.Phone />} label="AI Call" />
          <NavItem id="code" icon={<Icons.Code />} label="Logic IDE" />

          <p className="text-[10px] text-gray-700 font-black uppercase tracking-[0.4em] my-6 ml-4">Neural Library</p>
          <NavItem id="learning-paths" icon={<Icons.Map />} label="Roadmaps" />
          <NavItem id="diagrams" icon={<Icons.Brain />} label="Canvas" />
          <NavItem id="quiz" icon={<Icons.Quiz />} label="Quizzes" />
          <NavItem id="notes" icon={<Icons.StickyNote />} label="Vault" />
          <NavItem id="interview" icon={<Icons.UserTie />} label="Simulations" />

          <p className="text-[10px] text-gray-700 font-black uppercase tracking-[0.4em] my-6 ml-4">Status</p>
          <NavItem id="analytics" icon={<Icons.Chart />} label="Analytics" />
          <NavItem id="achievements" icon={<Icons.Trophy />} label="Merit" />
          <NavItem id="profile" icon={<Icons.User />} label="Profile" />
          <NavItem id="settings" icon={<Icons.Cog />} label="System" />
        </nav>

        <button onClick={logout} className="mt-8 flex items-center gap-4 p-5 text-red-500/60 hover:text-red-400 hover:bg-red-500/10 rounded-2xl transition-all w-full group border border-transparent hover:border-red-500/20">
          <Icons.SignOut />
          <span className="text-[10px] font-black uppercase tracking-[0.4em] group-hover:translate-x-1 transition-transform">Terminate Session</span>
        </button>
      </div>

      {/* Main */}
      <div className="flex-1 relative bg-[#080a0f] w-full">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.05),transparent)] pointer-events-none"></div>
        <main className="h-full relative z-10 pt-16 md:pt-0 overflow-hidden">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};
