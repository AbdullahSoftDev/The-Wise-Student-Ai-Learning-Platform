
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateText } from './geminiService';
import MarkdownRenderer from './MarkdownRenderer';
import { GEMINI_FLASH_MODEL } from './constants';
import { LoadingSpinner } from './LoadingSpinner';
import { Button } from './Button';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';

interface LearnByDiagramsProps {
  onSaveNote: (title: string, content: string) => void;
}

const LearnByDiagrams: React.FC<LearnByDiagramsProps> = ({ onSaveNote }) => {
  const { user } = useAuth();
  const [topic, setTopic] = useState<string>('');
  const [content, setContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateContent = useCallback(async () => {
    const cleanTopic = topic.trim().toLowerCase();
    if (!cleanTopic) {
      setError('Enter a topic for visualization.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setContent(null);

    try {
      // 1. Instant Cache Retrieval
      const { data: cached } = await supabase
        .from('user_notes')
        .select('content')
        .eq('source_topic', cleanTopic)
        .limit(1)
        .maybeSingle();

      if (cached?.content) {
        setContent(cached.content);
        setIsLoading(false);
        return;
      }

      // 2. Optimized Generation
      const prompt = `Visual analysis for "${cleanTopic}".
      Include: 1. Mermaid code block (graph TD). Nodes MUST be in quotes: A["Label"].
      2. 5 brief steps. Goal: <1s speed.`;

      const { text: rawResponse } = await generateText(prompt, GEMINI_FLASH_MODEL);
      if (!rawResponse) throw new Error('Neural link timeout.');

      setContent(rawResponse);

      // 3. Persistent Vault Save for caching
      if (user) {
          await supabase.from('user_notes').insert({
              firebase_uid: user.uid,
              title: `Analysis: ${topic}`,
              content: rawResponse,
              type: 'diagram',
              source_topic: cleanTopic,
              created_at: new Date().toISOString()
          });
      }

    } catch (e: any) {
      setError(e.message || "Synthesis failed.");
    } finally {
      setIsLoading(false);
    }
  }, [topic, user]);

  return (
    <div className="flex flex-col h-full bg-[#080a0f] rounded-xl shadow-2xl overflow-hidden p-8 border border-gray-900">
      <div className="flex items-center justify-between mb-8 border-b border-gray-900 pb-6">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Neural Canvas</h2>
          <p className="text-cyan-500 text-[10px] font-black uppercase tracking-widest mt-1">Real-time Visualization Engine</p>
        </div>
      </div>

      <div className="flex gap-4 mb-10 relative z-10">
        <input 
          type="text" 
          className="flex-1 bg-black/40 border-2 border-gray-800 text-white p-5 px-10 rounded-[2rem] outline-none transition-all shadow-inner focus:ring-2 focus:ring-cyan-600" 
          placeholder="Topic (e.g. Cryptography, Photosynthesis...)" 
          value={topic} 
          onChange={(e) => setTopic(e.target.value)} 
          onKeyPress={(e) => e.key === 'Enter' && handleGenerateContent()}
          disabled={isLoading} 
        />
        <Button onClick={handleGenerateContent} className="bg-cyan-600 hover:bg-cyan-500 text-white rounded-[2rem] px-12 font-black shadow-xl shadow-cyan-900/40 uppercase tracking-widest transition-all transform active:scale-95" disabled={isLoading}>
          {isLoading ? <LoadingSpinner size="sm"/> : 'VISUALIZE'}
        </Button>
      </div>

      {error && <div className="p-5 bg-red-900/20 text-red-400 border border-red-500/30 rounded-3xl mb-8 text-xs font-black text-center uppercase tracking-widest animate-shake">{error}</div>}
      
      {content ? (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8 bg-[#050608] rounded-[3rem] border border-gray-900 relative group shadow-inner">
          <div className="absolute top-8 right-8 flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => onSaveNote(`Insight: ${topic}`, content)} className="w-10 h-10 rounded-full bg-cyan-600 flex items-center justify-center text-white shadow-lg shadow-cyan-900/40 transition-transform active:scale-90">
                  <i className="fas fa-archive text-xs"></i>
              </button>
          </div>
          <div className="animate-fade-in max-w-5xl mx-auto">
            <MarkdownRenderer content={content} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-20 grayscale">
            {isLoading ? <LoadingSpinner size="lg" /> : <i className="fas fa-microchip text-9xl text-gray-800"></i>}
        </div>
      )}
    </div>
  );
};
export default LearnByDiagrams;
