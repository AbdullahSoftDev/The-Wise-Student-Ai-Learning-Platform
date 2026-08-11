
import React, { useState, useEffect } from 'react';
import { initializeFirebaseForGoogle, getFirebaseAuth } from './firebaseConfig';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import { useAuth } from './AuthContext';
import { Button } from './Button';
import { Input } from './Input';
import { LoadingSpinner } from './LoadingSpinner';
import { sendOtpEmail } from './emailService';
import { supabase } from './supabaseClient';

type ViewState = 'login' | 'signup_username' | 'signup_email' | 'signup_password' | 'signup_otp';

export const Login: React.FC = () => {
  const { syncProfile, setUser } = useAuth();
  const [view, setView] = useState<ViewState>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [particles, setParticles] = useState<any[]>([]);
  useEffect(() => {
    const p = Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size: `${Math.random() * 150 + 50}px`,
      delay: `${Math.random() * 10}s`,
      duration: `${Math.random() * 20 + 15}s`,
      opacity: Math.random() * 0.15 + 0.05
    }));
    setParticles(p);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      });
      if (authError) throw authError;
    } catch (err: any) {
      setError(err.message || 'Identity verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
      setIsLoading(true);
      setError(null);
      try {
          const { data: dbFirebase } = await supabase.from('firebase').select('*').limit(1).maybeSingle();
          if (!dbFirebase?.apiKey) throw new Error("Google Login not configured.");
          await initializeFirebaseForGoogle(dbFirebase);
          const provider = new firebase.auth.GoogleAuthProvider();
          const auth = getFirebaseAuth();
          const result = await auth.signInWithPopup(provider);
          if (result.user) {
              const userData = {
                  uid: result.user.uid,
                  email: result.user.email || null,
                  displayName: result.user.displayName || 'Student',
                  photoURL: result.user.photoURL || null,
                  provider: 'firebase'
              };
              setUser(userData as any);
              await syncProfile(userData);
          }
      } catch (err: any) {
          setError("Google Link failed.");
      } finally {
          setIsLoading(false);
      }
  };

  const handleVerifyAndSignup = async (e: React.FormEvent) => {
      e.preventDefault();
      if (otp.join('') !== generatedOtp) { setError("Code mismatch."); return; }
      setIsLoading(true);
      setError(null);
      try {
          const { data, error: signupError } = await supabase.auth.signUp({
            email: email.trim(),
            password: password,
            options: { data: { display_name: username.trim() } }
          });
          if (signupError) throw signupError;
          if (data.user) {
              await syncProfile({ uid: data.user.id, email: data.user.email || null, displayName: username.trim() }, username.trim());
          }
          await supabase.auth.signInWithPassword({ email: email.trim(), password: password });
      } catch (err: any) { setError("Registration failed."); } finally { setIsLoading(false); }
  };

  const handleSendOtp = async () => {
      const cleanEmail = email.trim();
      if (!cleanEmail.includes('@')) { setError("Invalid email address."); return; }
      setIsLoading(true);
      setError(null);
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(code);
      try {
          await sendOtpEmail(cleanEmail, username.trim(), code);
          setView('signup_otp');
      } catch (err: any) { setError("Email service busy."); } finally { setIsLoading(false); }
  };

  const handleOtpChange = (element: HTMLInputElement, index: number) => {
    if (isNaN(Number(element.value))) return;
    const newOtp = [...otp];
    newOtp[index] = element.value;
    setOtp(newOtp);
    if (element.value && element.nextSibling) { (element.nextSibling as HTMLInputElement).focus(); }
  };

  return (
    <div className="w-full flex items-center justify-center p-4 relative overflow-hidden bg-[#050608]" style={{ minHeight: 'calc(var(--vh, 1vh) * 100)' }}>
      {/* Background Particles */}
      {particles.map(p => (
        <div key={p.id} className="absolute rounded-full bg-cyan-500 blur-[120px] pointer-events-none animate-float" style={{ left: p.left, top: p.top, width: p.size, height: p.size, animationDelay: p.delay, animationDuration: p.duration, opacity: p.opacity, transform: 'translateZ(0)' }} />
      ))}

      <div className="login-container-wrap flex-shrink-0">
        <div className="w-full max-w-lg relative z-10 animate-slide-up flex-shrink-0">
          <div className="text-center mb-10 flex-shrink-0">
              <div className="relative inline-block flex-shrink-0">
                  <div className="absolute inset-0 bg-cyan-400 blur-[50px] opacity-10 animate-pulse"></div>
                  <div className="w-24 h-24 rounded-[2.2rem] bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-700 flex items-center justify-center shadow-2xl mx-auto mb-6 glow-pulse border-2 border-white/20 relative z-10 transition-transform hover:scale-105">
                      <i className="fas fa-brain text-white text-4xl"></i>
                  </div>
              </div>
              <h1 className="text-6xl font-black text-white mb-2 tracking-tighter uppercase drop-shadow-2xl italic flex-shrink-0">TWS AI</h1>
              <p className="text-cyan-500/80 text-[10px] font-black uppercase tracking-[0.8em] animate-pulse flex-shrink-0">Cognitive Learning Infrastructure</p>
          </div>

          {/* Circling Border Wrapper */}
          <div className="animated-border-wrapper w-full">
            <div className="bg-[#0a0c10]/95 backdrop-blur-[60px] rounded-[3.4rem] p-10 w-full border border-white/5 shadow-[0_40px_100px_rgba(0,0,0,0.8)] flex-shrink-0 flex flex-col relative z-10">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] p-4 rounded-2xl mb-8 text-center font-black uppercase tracking-widest animate-shake">
                    {error}
                  </div>
                )}

                {view === 'login' && (
                    <div className="space-y-6 flex-shrink-0 w-full">
                        <form onSubmit={handleLogin} className="space-y-6 flex-shrink-0">
                            <div className="group space-y-2">
                                <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4 group-focus-within:text-cyan-400 transition-colors">Access ID (Email)</label>
                                <Input 
                                  type="email" 
                                  value={email} 
                                  onChange={(e) => setEmail(e.target.value)} 
                                  placeholder="name@domain.com" 
                                  className="w-full bg-black/40 border-gray-800 text-white py-5 px-6 rounded-2xl border-2 transition-all hover:border-cyan-500/30 hover:bg-cyan-500/5 focus:border-cyan-500 shadow-inner" 
                                  required 
                                />
                            </div>
                            <div className="group space-y-2">
                                <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4 group-focus-within:text-cyan-400 transition-colors">Credential Key (Password)</label>
                                <Input 
                                  type="password" 
                                  value={password} 
                                  onChange={(e) => setPassword(e.target.value)} 
                                  placeholder="••••••••" 
                                  className="w-full bg-black/40 border-gray-800 text-white py-5 px-6 rounded-2xl border-2 transition-all hover:border-cyan-500/30 hover:bg-cyan-500/5 focus:border-cyan-500 shadow-inner" 
                                  required 
                                />
                            </div>
                            <Button type="submit" className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-5 rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] shadow-2xl transition-all transform active:scale-95 flex-shrink-0 shadow-cyan-900/40">
                                {isLoading ? <LoadingSpinner size="sm"/> : 'Verify Credentials'}
                            </Button>
                        </form>

                        <div className="relative my-4">
                            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-800/40"></div></div>
                            <div className="relative flex justify-center text-[8px] font-black uppercase tracking-[0.4em]"><span className="px-4 bg-[#0a0c10] text-gray-600">Hybrid Auth Protocol</span></div>
                        </div>

                        <button 
                          type="button" 
                          onClick={handleGoogleLogin} 
                          className="w-full bg-white/5 hover:bg-white/10 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-3 transition-all border border-white/5 text-[9px] uppercase tracking-widest flex-shrink-0 shadow-xl group"
                        >
                            {/* Google Logo with Hover Effect: Grayscale to Color */}
                            <img 
                              src="https://www.svgrepo.com/show/475656/google-color.svg" 
                              alt="G" 
                              className="w-4 h-4 grayscale group-hover:grayscale-0 transition-all duration-300" 
                            /> 
                            Continue with Google
                        </button>
                        
                        <div className="text-center mt-6 flex-shrink-0">
                            <p className="text-gray-500 text-[9px] font-black uppercase tracking-[0.2em]">
                              New profile? <button type="button" onClick={() => setView('signup_username')} className="text-cyan-400 underline decoration-cyan-500/20 hover:text-cyan-300 transition-colors">Initialize Sync</button>
                            </p>
                        </div>
                    </div>
                )}

                {view === 'signup_username' && (
                    <div className="space-y-6 flex-shrink-0 w-full animate-fade-in">
                        <h3 className="text-white text-xl font-black text-center uppercase tracking-tight flex-shrink-0">Identity Setup</h3>
                        <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Display Name" className="w-full bg-black/40 border-gray-800 text-white py-5 px-6 rounded-2xl border-2 hover:border-cyan-500/30" autoFocus />
                        <Button onClick={() => username.trim() && setView('signup_email')} className="w-full bg-cyan-600 text-white py-5 rounded-2xl font-black text-xs uppercase tracking-widest flex-shrink-0">Next</Button>
                        <button onClick={() => setView('login')} className="w-full text-gray-600 text-[9px] font-black uppercase tracking-[0.4em] mt-4 flex-shrink-0">Abort</button>
                    </div>
                )}

                {view === 'signup_email' && (
                    <div className="space-y-6 flex-shrink-0 w-full animate-fade-in">
                        <h3 className="text-white text-xl font-black text-center uppercase tracking-tight flex-shrink-0">Transmission Target</h3>
                        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full bg-black/40 border-gray-800 text-white py-5 px-6 rounded-2xl border-2 hover:border-cyan-500/30" autoFocus />
                        <div className="flex gap-4 flex-shrink-0">
                            <Button onClick={() => setView('signup_username')} className="w-1/3 bg-gray-900 text-gray-500 py-5 rounded-2xl font-black text-[10px] uppercase border border-gray-800 flex-shrink-0">Back</Button>
                            <Button onClick={() => email.includes('@') && setView('signup_password')} className="w-2/3 bg-cyan-600 text-white py-5 rounded-2xl font-black text-[10px] uppercase flex-shrink-0">Verify</Button>
                        </div>
                    </div>
                )}

                {view === 'signup_password' && (
                    <div className="space-y-6 flex-shrink-0 w-full animate-fade-in">
                        <h3 className="text-white text-xl font-black text-center uppercase tracking-tight flex-shrink-0">Access Key</h3>
                        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full bg-black/40 border-gray-800 text-white py-5 px-6 rounded-2xl border-2 hover:border-cyan-500/30" autoFocus />
                        <div className="flex gap-4 flex-shrink-0">
                            <Button onClick={() => setView('signup_email')} className="w-1/3 bg-gray-900 text-gray-500 py-5 rounded-2xl font-black text-[10px] uppercase border border-gray-800 flex-shrink-0">Back</Button>
                            <Button onClick={handleSendOtp} className="w-2/3 bg-cyan-600 text-white py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex-shrink-0">Deploy OTP</Button>
                        </div>
                    </div>
                )}

                {view === 'signup_otp' && (
                    <form onSubmit={handleVerifyAndSignup} className="space-y-8 text-center flex-shrink-0 w-full flex flex-col items-center animate-fade-in">
                        <div className="flex justify-center gap-3 flex-shrink-0 w-full max-w-xs">
                            {otp.map((data, index) => (
                                <input key={index} type="text" maxLength={1} className="w-10 h-14 bg-black/60 border-2 border-gray-800 rounded-xl text-center text-white text-xl font-black flex-shrink-0 focus:ring-2 focus:ring-cyan-600/50 outline-none" value={data} onChange={(e) => handleOtpChange(e.target, index)} />
                            ))}
                        </div>
                        <Button type="submit" className="w-full bg-green-600 text-white py-5 rounded-[2rem] font-black text-xs uppercase tracking-widest shadow-2xl flex-shrink-0 mt-6 shadow-green-900/40">
                            {isLoading ? <LoadingSpinner size="sm"/> : 'Activate Profile'}
                        </Button>
                    </form>
                )}
            </div>
          </div>
          <p className="text-center mt-10 text-gray-800 text-[9px] font-black uppercase tracking-[0.6em] opacity-30 flex-shrink-0">Identity Protocol v2.6.5</p>
        </div>
      </div>
    </div>
  );
};
