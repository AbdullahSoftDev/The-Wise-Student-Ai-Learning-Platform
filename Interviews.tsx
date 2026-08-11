import React, { useState, useRef, useEffect, useCallback } from 'react';
import { LiveServerMessage, Modality } from '@google/genai';
import { getGenAIInstance } from './geminiService';
import { Button } from './Button';
import { Input } from './Input';
import { LoadingSpinner } from './LoadingSpinner';
import { decodeAudioData, createBlob } from './audioUtils';
import { decode } from './utils/base64Utils';
import { GEMINI_LIVE_MODEL } from './constants';
import { supabase } from './supabaseClient';
import { useAuth } from './AuthContext';

export const Interviews: React.FC = () => {
  const { user } = useAuth();
  const [field, setField] = useState('');
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [status, setStatus] = useState('Idle');
  const [transcript, setTranscript] = useState<string[]>([]);
  const [currentInputTranscription, setCurrentInputTranscription] = useState('');
  const [currentOutputTranscription, setCurrentOutputTranscription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const backgroundTimerRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [transcript, currentInputTranscription, currentOutputTranscription]);

  const resetAudioState = useCallback(() => {
    for (const source of sourcesRef.current.values()) {
      try { source.stop(); } catch (e) {}
      sourcesRef.current.delete(source);
    }
    nextStartTimeRef.current = 0;
    if (scriptProcessorRef.current) { scriptProcessorRef.current.disconnect(); scriptProcessorRef.current = null; }
    if (mediaStreamRef.current) { mediaStreamRef.current.getTracks().forEach((track) => track.stop()); mediaStreamRef.current = null; }
    if (audioContextRef.current) { audioContextRef.current.close().catch(console.error); audioContextRef.current = null; }
    if (outputAudioContextRef.current) { outputAudioContextRef.current.close().catch(console.error); outputAudioContextRef.current = null; }
  }, []);

  const handleLiveOnMessage = useCallback(async (message: LiveServerMessage) => {
    const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
    if (base64EncodedAudioString) {
      if (!outputAudioContextRef.current) { outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 }); }
      if (outputAudioContextRef.current.state === 'suspended') { await outputAudioContextRef.current.resume(); }
      nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
      try {
        const audioBuffer = await decodeAudioData(decode(base64EncodedAudioString), outputAudioContextRef.current, 24000, 1);
        const source = outputAudioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(outputAudioContextRef.current.destination);
        source.addEventListener('ended', () => { sourcesRef.current.delete(source); });
        source.start(nextStartTimeRef.current);
        nextStartTimeRef.current = nextStartTimeRef.current + audioBuffer.duration;
        sourcesRef.current.add(source);
      } catch (e) { console.error('Audio processing error:', e); }
    }

    if (message.serverContent?.inputTranscription) {
      setCurrentInputTranscription((prev) => prev + message.serverContent.inputTranscription.text);
    }
    if (message.serverContent?.outputTranscription) {
      setCurrentOutputTranscription((prev) => prev + message.serverContent.outputTranscription.text);
    }
    if (message.serverContent?.turnComplete) {
      if (currentInputTranscription.trim() || currentOutputTranscription.trim()) {
        const newLines = [];
        if (currentInputTranscription.trim()) newLines.push(`You: ${currentInputTranscription}`);
        if (currentOutputTranscription.trim()) newLines.push(`AI: ${currentOutputTranscription}`);
        setTranscript((prev) => [...prev, ...newLines]);
        
        // Save to DB
        if (user) {
            supabase.from('ai_call_history').insert({
                firebase_uid: user.uid,
                transcript: `[INTERVIEW: ${field}] ${newLines.join('\n')}`,
                duration_seconds: 0,
                created_at: new Date().toISOString()
            }).then(() => {});
        }
      }
      setCurrentInputTranscription('');
      setCurrentOutputTranscription('');
    }
  }, [currentInputTranscription, currentOutputTranscription, field, user]);

  const startInterviewCall = useCallback(async () => {
    if (!field.trim()) { setError('Please specify the interview field.'); return; }
    
    setIsCalling(true);
    setIsSuspended(false);
    setInterviewStarted(true);
    setStatus('Linking...');
    setError(null);
    setTranscript([]);

    try {
      // Logic requirement: getUserMedia FIRST
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new AudioContext({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
      await audioContextRef.current.resume();
      await outputAudioContextRef.current.resume();

      const ai = await getGenAIInstance();
      sessionPromiseRef.current = ai.live.connect({
        model: GEMINI_LIVE_MODEL,
        callbacks: {
          onopen: () => {
            setStatus('Active');
            const intro = `Interview Lab initialized for: ${field.toUpperCase()}. Assessing technical proficiency...`;
            setTranscript([`AI: ${intro}`]);
            
            sessionPromiseRef.current?.then((session) => {
              session.sendRealtimeInput({ text: `Start a technical interview for a ${field} role. Introduce yourself and ask the first behavioral or technical question.` });
            });

            const source = audioContextRef.current!.createMediaStreamSource(mediaStreamRef.current!);
            scriptProcessorRef.current = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current.onaudioprocess = (event) => {
              const pcmBlob = createBlob(event.inputBuffer.getChannelData(0));
              sessionPromiseRef.current?.then((session) => { session.sendRealtimeInput({ media: pcmBlob }); });
            };
            source.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContextRef.current!.destination);
          },
          onmessage: handleLiveOnMessage,
          onerror: (e) => { setError('Neural link fault.'); stopInterviewCall(); },
          onclose: () => { stopInterviewCall(); },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {}, outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
          systemInstruction: `You are an expert technical interviewer for ${field}. Ask questions one by one. Maintain professional tone. If they speak Urdu, reply in Urdu.`,
        },
      });
      await sessionPromiseRef.current;
    } catch (err) { 
      setError('Mic Access Denied.'); 
      stopInterviewCall(); 
    }
  }, [field, handleLiveOnMessage]);

  const stopInterviewCall = useCallback((isAutoSuspend = false) => {
    setIsCalling(false);
    resetAudioState();
    sessionPromiseRef.current?.then((s) => { try { s.close(); } catch(e) {} }).catch(console.error);
    sessionPromiseRef.current = null;
    if (isAutoSuspend) {
        setIsSuspended(true);
        setStatus('Suspended');
    } else {
        setIsSuspended(false);
        setStatus('Idle');
    }
    if (!isCalling && !isAutoSuspend) setInterviewStarted(false);
  }, [resetAudioState, isCalling]);

  useEffect(() => {
    const handleVisibility = async () => {
      if (!document.hidden) {
        if (backgroundTimerRef.current) {
          clearTimeout(backgroundTimerRef.current);
          backgroundTimerRef.current = null;
        }
        if (isSuspended) return;
        if (isCalling) {
          try {
            if (audioContextRef.current?.state === 'suspended') await audioContextRef.current.resume();
            if (outputAudioContextRef.current?.state === 'suspended') await outputAudioContextRef.current.resume();
          } catch (e) {
            console.warn("Audio resume failed in Interview", e);
            stopInterviewCall();
          }
        }
      } else {
        if (isCalling) {
          backgroundTimerRef.current = setTimeout(() => {
            stopInterviewCall(true);
          }, 60000);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
        if (backgroundTimerRef.current) clearTimeout(backgroundTimerRef.current);
        document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isCalling, isSuspended, stopInterviewCall]);

  if (interviewStarted) {
      return (
        <div className="h-full flex flex-col p-4 md:p-8 bg-[#080a0f]">
             <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6 border-b border-gray-900 pb-8">
                 <div>
                    <h2 className="text-3xl font-black text-white uppercase tracking-tight">Interview Lab: <span className="text-cyan-400">{field}</span></h2>
                    <p className="text-[10px] text-gray-600 font-black uppercase tracking-[0.4em] mt-2">STATUS: {status.toUpperCase()}</p>
                 </div>
                 <div className="flex gap-4 w-full md:w-auto">
                    {isSuspended && (
                        <Button onClick={() => { setIsSuspended(false); startInterviewCall(); }} className="flex-1 md:flex-none bg-cyan-600 hover:bg-cyan-500 text-white px-10 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all shadow-xl">Resume Session</Button>
                    )}
                    <Button onClick={stopInterviewCall} className="flex-1 md:flex-none bg-red-600 hover:bg-red-500 text-white px-10 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all shadow-xl">End Session</Button>
                 </div>
             </div>
             
             <div className="flex-1 bg-black/40 p-6 md:p-10 rounded-[3rem] border border-gray-900 overflow-y-auto custom-scrollbar shadow-inner">
                 <div className="max-w-4xl mx-auto space-y-10 pb-10">
                     {transcript.map((line, idx) => (
                         <div key={idx} className={`flex ${line.startsWith('You:') ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                             <div className={`max-w-[85%] p-8 rounded-[2.5rem] border shadow-2xl ${line.startsWith('You:') ? 'bg-cyan-600/10 border-cyan-500/20 text-white rounded-br-none' : 'bg-gray-900 border-gray-800 text-gray-300 rounded-bl-none shadow-[0_20px_50px_rgba(0,0,0,0.5)]'}`}>
                                 <p className="text-[10px] opacity-40 mb-3 font-black uppercase tracking-[0.2em]">{line.startsWith('You:') ? 'Candidate' : 'Interviewer'}</p>
                                 <p className="text-sm md:text-base leading-relaxed font-medium">{line.replace(/^(You:|AI:)/, '').trim()}</p>
                             </div>
                         </div>
                     ))}
                     {isCalling && (currentInputTranscription || currentOutputTranscription) && (
                         <div className="flex justify-center animate-pulse">
                            <div className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.3em] bg-cyan-900/10 px-6 py-2 rounded-full border border-cyan-500/20">
                                Neural Link Active
                            </div>
                         </div>
                     )}
                     <div ref={messagesEndRef} />
                 </div>
             </div>
        </div>
      )
  }

  return (
    <div className="h-full flex flex-col p-4 md:p-16 overflow-y-auto custom-scrollbar bg-[#080a0f] relative">
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-cyan-500/5 rounded-full blur-[140px] pointer-events-none"></div>
      
      <div className="mb-12 relative z-10 max-w-screen-xl mx-auto w-full">
          <p className="text-cyan-500 text-[10px] font-black uppercase tracking-[0.5em] mb-4">LOGICAL ASSESSMENT ENGINE</p>
          <h1 className="text-5xl md:text-7xl font-black text-white mb-6 uppercase tracking-tighter">Mock <span className="text-cyan-400">Interviews</span></h1>
          <p className="text-gray-500 max-w-2xl text-lg font-medium">Elevate your professional delivery with real-time technical assessment protocols.</p>
      </div>

      <div className="flex flex-col gap-12 max-w-screen-xl mx-auto w-full relative z-10">
          <div className="bg-gray-900/40 border border-gray-800 p-10 md:p-20 rounded-[3rem] md:rounded-[4rem] shadow-2xl transition-all group hover:bg-gray-900/50 hover:border-cyan-500/30">
              <div className="flex flex-col md:flex-row items-center gap-10">
                  <div className="flex-1 w-full text-center md:text-left">
                      <h2 className="text-3xl font-black text-white mb-8 uppercase tracking-tight">Deploy Interviewer</h2>
                      <div className="flex flex-col sm:flex-row gap-5">
                          <Input
                            value={field}
                            onChange={(e) => setField(e.target.value)}
                            placeholder="Role (e.g. Lead SQL Developer, HR Manager)"
                            className="w-full bg-black/60 border-gray-800 text-white py-6 px-10 rounded-[2.5rem] focus:ring-4 focus:ring-cyan-600/20 text-lg border-2 transition-all shadow-inner"
                            onKeyPress={(e) => e.key === 'Enter' && startInterviewCall()}
                          />
                          <Button 
                            onClick={startInterviewCall} 
                            className="bg-cyan-600 hover:bg-cyan-500 text-white py-6 px-14 rounded-[2.5rem] font-black shadow-2xl uppercase tracking-[0.3em] text-xs transition-all active:scale-95 shrink-0"
                          >
                            Deploy Engine
                          </Button>
                      </div>
                      {error && <p className="text-red-400 text-center md:text-left text-[11px] font-black uppercase tracking-widest mt-10 animate-shake bg-red-900/10 py-5 px-10 rounded-3xl border border-red-500/30">{error}</p>}
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
};