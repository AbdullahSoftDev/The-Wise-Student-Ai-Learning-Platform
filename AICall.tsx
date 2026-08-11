import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Modality } from '@google/genai';
import { getGenAIInstance, getActiveApiKey } from './geminiService';
import { Button } from './Button';
import { LoadingSpinner } from './LoadingSpinner';
import { AI_CALL_GREETINGS, GEMINI_LIVE_MODEL } from './constants';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';
import mermaid from 'mermaid';

// ── Audio helpers (inline — avoids @google/genai Blob conflict) ──
function pcmToBlob(float32: Float32Array): { data: string; mimeType: string } {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return { data: btoa(bin), mimeType: 'audio/pcm' };
}

function b64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pcmToAudioBuffer(bytes: Uint8Array, ctx: AudioContext): Promise<AudioBuffer> {
  if (bytes.length === 0) return ctx.createBuffer(1, 1, 24000);
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const buf = ctx.createBuffer(1, int16.length, 24000);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < int16.length; i++) ch[i] = int16[i] / 32768;
  return buf;
}

// ── Mermaid canvas overlay ────────────────────────────────────────
const CallCanvas: React.FC<{ chart: string; topic: string; loading: boolean; onClose: () => void }> = ({ chart, topic, loading, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const uid = useRef(`cc-${Math.random().toString(36).substr(2, 8)}`);

  useEffect(() => {
    mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'loose',
      themeVariables: { primaryColor: '#0891b2', primaryTextColor: '#fff', primaryBorderColor: '#0e7490', lineColor: '#334155', secondaryColor: '#1e293b' }
    });
    if (!ref.current || !chart.trim() || loading) return;
    let dead = false;
    (async () => {
      try {
        const { svg } = await mermaid.render(uid.current, chart);
        if (!dead && ref.current) ref.current.innerHTML = svg;
      } catch {
        if (!dead && ref.current) ref.current.innerHTML = '<p style="color:#f87171;text-align:center;font-size:12px">Diagram render error</p>';
      }
    })();
    return () => { dead = true; };
  }, [chart, loading]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xl p-4 animate-fade-in">
      <div className="bg-[#0a0c10] border border-cyan-500/20 rounded-[2rem] w-full max-w-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <div>
            <p className="text-[9px] text-cyan-500 font-black uppercase tracking-widest">AI Canvas — Live Diagram</p>
            <p className="text-white font-black text-sm mt-0.5 capitalize">{topic}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-900 border border-gray-800 flex items-center justify-center text-gray-500 hover:text-white transition-all">
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>
        <div className="p-6 min-h-[200px] flex items-center justify-center bg-black/40 overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center gap-4">
              <LoadingSpinner size="lg" />
              <p className="text-cyan-500 text-[10px] font-black uppercase tracking-widest animate-pulse">Drawing diagram...</p>
            </div>
          ) : (
            <div ref={ref} className="w-full max-w-full flex justify-center" />
          )}
        </div>
      </div>
    </div>
  );
};

const DIAGRAM_RE = /algorithm|sorting|searching|graph|tree|data.?struct|network|flow|architecture|pipeline|process|cycle|diagram|visuali|binary|queue|stack|linked.?list|a\*|dijkstra|bfs|dfs|neural|machine.?learn|circuit|tcp|osi|database|schema|uml|sequence|state.?machine|explain.*how/i;

const SYSTEM = `You are StudyAI — a smart, friendly AI tutor on a live voice call.

LANGUAGE RULES (NEVER VIOLATE):
- English input → English reply ONLY.
- Roman Urdu → Roman Urdu reply ONLY.
- Urdu script → Urdu script reply ONLY.
- Punjabi → Punjabi reply ONLY.
- HINDI IS COMPLETELY FORBIDDEN — never use Hindi even if Urdu is detected.

DIAGRAM SIGNAL:
- When explaining an algorithm, data structure, system, or any visual concept, say "let me draw that for you" somewhere in your response.
- Keep talking — the diagram appears on screen while you explain verbally.

PERSONALITY:
- Warm, encouraging, conversational.
- Explain things thoroughly since this is a voice call.`;

export const AICall: React.FC = () => {
  const { user } = useAuth();
  const [isCalling, setIsCalling] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [status, setStatus] = useState('Idle');
  const [transcript, setTranscript] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [liveUserText, setLiveUserText] = useState('');
  const [liveAiText, setLiveAiText] = useState('');
  const [showCanvas, setShowCanvas] = useState(false);
  const [canvasChart, setCanvasChart] = useState('');
  const [canvasTopic, setCanvasTopic] = useState('');
  const [diagramLoading, setDiagramLoading] = useState(false);

  const inCtxRef = useRef<AudioContext | null>(null);
  const outCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const nextPlayRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const startTimeRef = useRef<number | null>(null);
  const bgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isCallingRef = useRef(false);
  const isSuspendedRef = useRef(false);
  const transcriptRef = useRef<string[]>([]);
  const liveUserRef = useRef('');
  const liveAiRef = useRef('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { isCallingRef.current = isCalling; }, [isCalling]);
  useEffect(() => { isSuspendedRef.current = isSuspended; }, [isSuspended]);
  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);
  useEffect(() => { liveUserRef.current = liveUserText; }, [liveUserText]);
  useEffect(() => { liveAiRef.current = liveAiText; }, [liveAiText]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [transcript, liveAiText, liveUserText]);

  const stopSources = useCallback(() => {
    for (const s of sourcesRef.current) { try { s.stop(); } catch { } }
    sourcesRef.current.clear();
    nextPlayRef.current = 0;
  }, []);

  const cleanupAudio = useCallback(() => {
    stopSources();
    if (processorRef.current) { try { processorRef.current.disconnect(); } catch { } processorRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => { try { t.stop(); } catch { } }); streamRef.current = null; }
    if (inCtxRef.current) { inCtxRef.current.close().catch(() => { }); inCtxRef.current = null; }
    if (outCtxRef.current) { outCtxRef.current.close().catch(() => { }); outCtxRef.current = null; }
  }, [stopSources]);

  const stopCall = useCallback((suspend = false) => {
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch { }
      sessionRef.current = null;
    }
    cleanupAudio();
    setIsCalling(false); isCallingRef.current = false;
    if (suspend) { setIsSuspended(true); isSuspendedRef.current = true; setStatus('Suspended'); }
    else { setIsSuspended(false); isSuspendedRef.current = false; setStatus('Idle'); }
    if (user && startTimeRef.current) {
      const dur = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (dur > 2) supabase.from('ai_call_history').insert({ firebase_uid: user.uid, transcript: transcriptRef.current.join('\n'), duration_seconds: dur, created_at: new Date().toISOString() }).catch(() => { });
    }
    startTimeRef.current = null;
    setLiveUserText(''); setLiveAiText('');
  }, [cleanupAudio, user]);

  useEffect(() => {
    const onVis = async () => {
      if (document.hidden) {
        if (isCallingRef.current) {
          try {
            if (inCtxRef.current?.state === 'running') await inCtxRef.current.suspend();
            if (outCtxRef.current?.state === 'running') await outCtxRef.current.suspend();
          } catch { }
          if (bgTimerRef.current) clearTimeout(bgTimerRef.current);
          bgTimerRef.current = setTimeout(() => { if (isCallingRef.current) stopCall(true); }, 90000);
        }
      } else {
        if (bgTimerRef.current) { clearTimeout(bgTimerRef.current); bgTimerRef.current = null; }
        if (isSuspendedRef.current) return;
        if (isCallingRef.current) {
          try {
            if (inCtxRef.current?.state === 'suspended') await inCtxRef.current.resume();
            if (outCtxRef.current?.state === 'suspended') await outCtxRef.current.resume();
          } catch { stopCall(); }
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => { if (bgTimerRef.current) clearTimeout(bgTimerRef.current); document.removeEventListener('visibilitychange', onVis); };
  }, [stopCall]);

  useEffect(() => {
    const unlock = () => {
      inCtxRef.current?.state === 'suspended' && inCtxRef.current.resume().catch(() => { });
      outCtxRef.current?.state === 'suspended' && outCtxRef.current.resume().catch(() => { });
    };
    document.addEventListener('click', unlock, { passive: true });
    document.addEventListener('touchstart', unlock, { passive: true });
    return () => { document.removeEventListener('click', unlock); document.removeEventListener('touchstart', unlock); };
  }, []);

  const generateDiagram = useCallback(async (topic: string) => {
    setShowCanvas(true); setDiagramLoading(true); setCanvasTopic(topic); setCanvasChart('');
    try {
      const key = await getActiveApiKey();
      if (!key) return;
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Create a Mermaid diagram (graph TD) for "${topic}". Return ONLY the mermaid code block. All labels in double quotes.` }] }], generationConfig: { maxOutputTokens: 600, temperature: 0.2 } })
      });
      const data = await res.json();
      const raw: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const match = raw.match(/```mermaid\n?([\s\S]*?)```/);
      if (match) setCanvasChart(match[1].trim());
    } catch { } finally { setDiagramLoading(false); }
  }, []);

  const onMessage = useCallback(async (msg: any) => {
    const b64 = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (b64 && outCtxRef.current) {
      const ctx = outCtxRef.current;
      if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { return; } }
      if (ctx.state !== 'running') return;
      try {
        const audioBuf = await pcmToAudioBuffer(b64ToUint8(b64), ctx);
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);
        src.addEventListener('ended', () => sourcesRef.current.delete(src));
        nextPlayRef.current = Math.max(nextPlayRef.current, ctx.currentTime);
        src.start(nextPlayRef.current);
        nextPlayRef.current += audioBuf.duration;
        sourcesRef.current.add(src);
      } catch { }
    }

    const aiChunk = msg.serverContent?.outputTranscription?.text;
    if (aiChunk) setLiveAiText(p => p + aiChunk);
    const userChunk = msg.serverContent?.inputTranscription?.text;
    if (userChunk) setLiveUserText(p => p + userChunk);

    if (msg.serverContent?.turnComplete) {
      const u = liveUserRef.current.trim();
      const a = liveAiRef.current.trim();
      setTranscript(prev => { const next = [...prev]; if (u) next.push(`You: ${u}`); if (a) next.push(`AI: ${a}`); return next; });
      if (a.toLowerCase().includes('let me draw') || a.toLowerCase().includes('draw that for you') || (u && DIAGRAM_RE.test(u))) {
        generateDiagram(u || a.substring(0, 80));
      }
      setLiveUserText(''); setLiveAiText('');
    }
    if (msg.serverContent?.interrupted) stopSources();
  }, [generateDiagram, stopSources]);

  const startCall = useCallback(async () => {
    if (isCallingRef.current) return;
    setIsCalling(true); isCallingRef.current = true;
    setIsSuspended(false); isSuspendedRef.current = false;
    setError(null); setStatus('Linking...'); setTranscript([]);
    setShowCanvas(false); setCanvasChart(''); setCanvasTopic('');
    startTimeRef.current = Date.now();

    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000, channelCount: 1 }
      });
      inCtxRef.current = new AudioContext({ sampleRate: 16000 });
      outCtxRef.current = new AudioContext({ sampleRate: 24000 });
      await inCtxRef.current.resume();
      await outCtxRef.current.resume();

      const ai = await getGenAIInstance();

      const session = await ai.live.connect({
        model: GEMINI_LIVE_MODEL,
        callbacks: {
          onopen: () => {
            setStatus('Active');
            const greeting = AI_CALL_GREETINGS[Math.floor(Math.random() * AI_CALL_GREETINGS.length)];
            setTranscript([`AI: ${greeting}`]);
            try { sessionRef.current?.sendRealtimeInput([{ text: greeting }]); } catch { }

            if (inCtxRef.current && streamRef.current) {
              const src = inCtxRef.current.createMediaStreamSource(streamRef.current);
              processorRef.current = inCtxRef.current.createScriptProcessor(4096, 1, 1);
              processorRef.current.onaudioprocess = (e) => {
                if (!sessionRef.current || inCtxRef.current?.state !== 'running') return;
                try { sessionRef.current.sendRealtimeInput({ media: pcmToBlob(e.inputBuffer.getChannelData(0)) }); } catch { }
              };
              src.connect(processorRef.current);
              // Connect to silent gain — keeps ScriptProcessor firing without mic feedback
              const silent = inCtxRef.current.createGain();
              silent.gain.value = 0;
              processorRef.current.connect(silent);
              silent.connect(inCtxRef.current.destination);
            }
          },
          onmessage: onMessage,
          onerror: (e: any) => {
            const msg = e?.message || '';
            if (msg.includes('403') || msg.includes('key')) setError('API key error — ensure your Gemini key has Live API enabled at aistudio.google.com');
            else setError('Connection error. Check your API key and internet.');
            stopCall();
          },
          onclose: () => { setStatus('Offline'); if (isCallingRef.current) stopCall(); },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: SYSTEM,
        },
      });

      sessionRef.current = session;

    } catch (err: any) {
      if (err?.name === 'NotAllowedError') setError('Microphone access denied. Allow mic in browser settings and retry.');
      else if (err?.message?.includes('403') || err?.message?.includes('key')) setError('API key error — ensure your key has Gemini Live API access.');
      else setError(`Failed to connect: ${err?.message || 'Unknown error'}`);
      stopCall();
    }
  }, [onMessage, stopCall]);

  return (
    <div className="flex flex-col h-full bg-[#080a0f] p-4 md:p-8 overflow-hidden">
      {showCanvas && <CallCanvas chart={canvasChart} topic={canvasTopic} loading={diagramLoading} onClose={() => setShowCanvas(false)} />}

      <div className="mb-5 border-b border-gray-900 pb-5 flex justify-between items-center shrink-0">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Voice Hub</h2>
          <p className={`text-[10px] font-black uppercase mt-1 tracking-[0.4em] ${isCalling ? 'text-cyan-500 animate-pulse' : 'text-gray-700'}`}>STATUS: {status.toUpperCase()}</p>
        </div>
        <div className="flex items-center gap-3">
          {diagramLoading && <div className="flex items-center gap-2 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1.5 rounded-xl"><LoadingSpinner size="sm" /><span className="text-cyan-400 text-[9px] font-black uppercase tracking-widest">Drawing...</span></div>}
          {showCanvas && !diagramLoading && <button onClick={() => setShowCanvas(true)} className="bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-cyan-500/20 transition-all"><i className="fas fa-project-diagram mr-1.5 text-[9px]"></i>Show Diagram</button>}
          {isCalling && <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-xl"><span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span><span className="text-red-400 text-[9px] font-black uppercase tracking-widest">Live</span></div>}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-black/40 rounded-[2.5rem] border border-gray-900 p-6 md:p-10 overflow-hidden shadow-inner">
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-5 pr-2">
          <div className="flex flex-col items-center py-8 shrink-0">
            <div className={`w-28 h-28 rounded-full flex items-center justify-center transition-all duration-700 ${isCalling ? 'bg-cyan-600 shadow-[0_0_80px_rgba(6,182,212,0.3)]' : 'bg-gray-900 border border-gray-800 opacity-40'}`}>
              <i className={`fas fa-microphone-alt text-white text-3xl ${isCalling ? 'animate-pulse' : ''}`}></i>
            </div>
            <p className={`text-lg mt-5 font-black uppercase tracking-[0.4em] ${isCalling ? 'text-cyan-500' : 'text-gray-700'}`}>{status}</p>
            {isCalling && <p className="text-[10px] text-gray-600 font-black uppercase tracking-widest mt-1">Urdu • English • Punjabi — Hindi Forbidden</p>}
          </div>

          {error && <div className="bg-red-900/10 border border-red-500/20 text-red-400 text-xs p-5 rounded-2xl text-center font-black uppercase tracking-wider leading-relaxed">{error}</div>}

          <div className="space-y-4">
            {transcript.map((line, i) => (
              <div key={i} className={`flex ${line.startsWith('You:') ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                <div className={`max-w-[85%] p-5 rounded-[2rem] border shadow-xl ${line.startsWith('You:') ? 'bg-cyan-900/10 border-cyan-500/20 text-white rounded-br-none' : 'bg-gray-900 border-gray-800 text-gray-300 rounded-bl-none'}`}>
                  <p className="text-[9px] uppercase font-black opacity-30 mb-2 tracking-widest">{line.split(':')[0]}</p>
                  <p className="text-sm leading-relaxed">{line.split(':').slice(1).join(':').trim()}</p>
                </div>
              </div>
            ))}
            {liveUserText && <div className="flex justify-end animate-fade-in"><div className="max-w-[85%] p-5 rounded-[2rem] bg-cyan-900/10 border border-cyan-500/20 border-dashed text-white rounded-br-none opacity-70"><p className="text-[9px] uppercase font-black opacity-30 mb-2 tracking-widest">You (live...)</p><p className="text-sm leading-relaxed">{liveUserText}</p></div></div>}
            {liveAiText && <div className="flex justify-start animate-fade-in"><div className="max-w-[85%] p-5 rounded-[2rem] bg-gray-900 border border-gray-800 border-dashed text-gray-300 rounded-bl-none opacity-70"><p className="text-[9px] uppercase font-black opacity-30 mb-2 tracking-widest">AI (live...)</p><p className="text-sm leading-relaxed">{liveAiText}</p></div></div>}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="flex justify-center pt-8 shrink-0">
          {isSuspended ? (
            <div className="flex flex-col items-center gap-3 w-full max-w-md">
              <p className="text-[10px] text-amber-500 font-black uppercase tracking-widest animate-pulse">Session suspended — tab was inactive</p>
              <Button onClick={startCall} className="w-full py-6 bg-cyan-600 hover:bg-cyan-500 text-white text-lg font-black rounded-[2rem] shadow-2xl uppercase tracking-widest shadow-cyan-900/40"><i className="fas fa-phone-alt mr-3"></i> Resume Call</Button>
            </div>
          ) : !isCalling ? (
            <Button onClick={startCall} className="w-full max-w-md py-6 bg-cyan-600 hover:bg-cyan-500 text-white text-lg font-black rounded-[2rem] shadow-2xl uppercase tracking-widest shadow-cyan-900/40"><i className="fas fa-phone-alt mr-3"></i> Start Call</Button>
          ) : (
            <Button onClick={() => stopCall(false)} className="w-full max-w-md py-6 bg-red-600 hover:bg-red-500 active:scale-95 text-white text-lg font-black rounded-[2rem] shadow-2xl uppercase tracking-widest transition-all"><i className="fas fa-phone-slash mr-3"></i> End Call</Button>
          )}
        </div>
      </div>
    </div>
  );
};
