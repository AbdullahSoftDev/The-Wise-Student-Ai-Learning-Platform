
import React, { useState, useRef, useEffect } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { startChat } from './geminiService';
import { LoadingSpinner } from './LoadingSpinner';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';
import { Chat } from '@google/genai';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Message {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

export const AIChat: React.FC = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const chatSessionRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeRecordId = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => { if (isMounted && historyLoading) setHistoryLoading(false); }, 4000);

    const restoreHistory = async () => {
      if (!user) return;
      try {
        const { data } = await supabase.from('ai_chat_history').select('*').eq('firebase_uid', user.uid).order('created_at', { ascending: false }).limit(1);
        if (!isMounted) return;
        if (data && data.length > 0) {
          const latestChat = data[0];
          activeRecordId.current = latestChat.id;
          if (latestChat.transcript?.trim()) {
            const transcriptParts = latestChat.transcript.split(/\n---\n/);
            const restored = transcriptParts.map((part: string, idx: number) => {
              const cleanPart = part.trim();
              return { id: `res-${idx}`, role: cleanPart.startsWith('User: ') ? 'user' : 'ai', text: cleanPart.replace(/^(User: |AI: )/, '').trim() } as Message;
            }).filter(m => m.text.length > 0);
            setMessages(restored);
            chatSessionRef.current = await startChat(restored);
          } else { chatSessionRef.current = await startChat([]); }
        } else {
          const { data: nr } = await supabase.from('ai_chat_history').insert({ firebase_uid: user.uid, transcript: '', duration_seconds: 0, created_at: new Date().toISOString() }).select();
          if (nr && nr[0]) activeRecordId.current = nr[0].id;
          chatSessionRef.current = await startChat([]);
        }
      } catch (e) { chatSessionRef.current = await startChat([]); } finally { if (isMounted) { setHistoryLoading(false); clearTimeout(timer); } }
    };
    restoreHistory();
    return () => { isMounted = false; clearTimeout(timer); };
  }, [user]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const saveToDatabase = async (currentMessages: Message[]) => {
    if (!user || !activeRecordId.current) return;
    const transcript = currentMessages.map(m => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text}`).join('\n---\n');
    try { await supabase.from('ai_chat_history').update({ transcript }).eq('id', activeRecordId.current); } catch (e) {}
  };

  const startNewChat = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await supabase.from('ai_chat_history').insert({ firebase_uid: user.uid, transcript: '', duration_seconds: 0, created_at: new Date().toISOString() }).select();
      if (data && data[0]) { activeRecordId.current = data[0].id; setMessages([]); chatSessionRef.current = await startChat([]); }
    } catch (e) {} finally { setLoading(false); }
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userText = input.trim();
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: userText };
    const updated = [...messages, userMsg];
    setMessages(updated); setInput(''); setLoading(true);
    await saveToDatabase(updated);
    try {
      if (!chatSessionRef.current) chatSessionRef.current = await startChat(messages);
      const response = await chatSessionRef.current.sendMessage({ message: userText });
      const aiMsg: Message = { id: (Date.now() + 1).toString(), role: 'ai', text: response.text || "" };
      const final = [...updated, aiMsg];
      setMessages(final); await saveToDatabase(final);
    } catch (e) { setMessages(prev => [...prev, { id: 'err', role: 'ai', text: "Neural link timeout. Transcript saved." }]); } finally { setLoading(false); }
  };

  const downloadFile = (content: string, lang: string) => {
    const extMap: any = { 'javascript': 'js', 'json': 'json', 'python': 'py', 'react': 'tsx', 'html': 'html', 'css': 'css', 'sql': 'sql' };
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `sequence_${Date.now()}.${extMap[lang] || 'txt'}`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const renderMessageContent = (msg: Message) => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const parts = []; let lastIndex = 0; let match;
    while ((match = codeBlockRegex.exec(msg.text)) !== null) {
      if (match.index > lastIndex) parts.push(<MarkdownRenderer key={lastIndex} content={msg.text.substring(lastIndex, match.index)} />);
      const lang = (match[1] || 'text').toLowerCase(); const code = match[2];
      parts.push(
        <div key={match.index} className="my-6 bg-black rounded-[2rem] border border-gray-800 overflow-hidden shadow-2xl group/code">
          <div className="bg-gray-900/60 px-6 py-3 flex justify-between items-center border-b border-gray-800">
            <span className="text-cyan-500 uppercase font-black text-[9px] tracking-widest">{lang} source</span>
            <button onClick={() => downloadFile(code, lang)} className="hidden md:flex bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 px-3 py-1.5 rounded-xl border border-cyan-500/20 items-center gap-2 transition-all active:scale-95">
              <i className="fas fa-file-download text-[10px]"></i><span className="text-[9px] font-black uppercase">Download</span>
            </button>
          </div>
          <pre className="p-6 overflow-x-auto custom-scrollbar text-cyan-400 leading-relaxed bg-black/40"><code>{code}</code></pre>
        </div>
      );
      lastIndex = codeBlockRegex.lastIndex;
    }
    if (lastIndex < msg.text.length) parts.push(<MarkdownRenderer key={lastIndex} content={msg.text.substring(lastIndex)} />);
    return <div className="leading-relaxed">{parts}</div>;
  };

  return (
    <div className="h-full w-full p-4 md:p-8 flex flex-col overflow-hidden bg-[#080a0f]">
      <div className="flex flex-col h-full bg-[#0a0c10] rounded-[2.5rem] border border-gray-800 overflow-hidden shadow-2xl relative">
        <div className="bg-[#0a0c10] p-6 border-b border-gray-800 flex items-center justify-between z-10">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 border border-cyan-500/20 animate-float"><i className="fas fa-comment-dots text-xl"></i></div>
            <div><h2 className="font-black text-white uppercase tracking-tight text-xl">AI Synapse</h2></div>
          </div>
          <Button onClick={startNewChat} className="bg-gray-900 hover:bg-gray-800 text-gray-400 hover:text-white px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-gray-800 transition-all shadow-xl">New Sync</Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-8 space-y-10 bg-[#050608] custom-scrollbar relative">
          {historyLoading ? <div className="flex flex-col justify-center items-center h-full gap-6"><LoadingSpinner size="lg" /><p className="text-gray-600 text-[10px] font-black uppercase tracking-widest animate-pulse">Syncing Vault...</p></div> : 
            <>{messages.length === 0 && <div className="flex flex-col items-center justify-center h-full opacity-10"><i className="fas fa-brain text-9xl mb-12"></i><p className="text-sm font-black uppercase tracking-[0.5em]">Awaiting Input</p></div>}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                  <div className={`max-w-[85%] p-8 rounded-[3rem] border shadow-2xl ${msg.role === 'user' ? 'bg-cyan-600/10 border-cyan-500/20 text-white rounded-br-none' : 'bg-gray-900 border-gray-800 text-gray-200 rounded-bl-none'}`}>
                    <p className="text-[9px] font-black uppercase tracking-widest opacity-30 mb-4">{msg.role === 'user' ? 'Initiator' : 'Neural Core'}</p>
                    {renderMessageContent(msg)}
                  </div>
                </div>
              ))}
            </>
          }
          <div ref={messagesEndRef} />
        </div>
        
        <div className="p-8 bg-[#0a0c10] border-t border-gray-800 z-10">
          <div className="flex gap-4 max-w-5xl mx-auto items-center">
            <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSend()} placeholder="Input logical sequence..." className="flex-1 bg-black border-gray-800 text-white rounded-[2rem] py-5 px-10 focus:ring-4 focus:ring-cyan-600/20 shadow-inner" />
            <Button onClick={handleSend} disabled={loading || !input.trim()} className="bg-cyan-600 hover:bg-cyan-500 text-white font-black px-12 py-5 rounded-[2rem] transition-all shadow-2xl uppercase tracking-widest text-xs h-full min-w-[140px] shadow-cyan-900/40">{loading ? <LoadingSpinner size="sm" /> : 'EXECUTE'}</Button>
          </div>
        </div>
      </div>
    </div>
  );
};
