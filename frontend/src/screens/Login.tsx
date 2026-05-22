import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldAlert, ShieldCheck, Terminal, Shield, RefreshCw } from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Input } from '../components/Input';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCaptchaRefreshing, setIsCaptchaRefreshing] = useState(false);
  const [captchaCode, setCaptchaCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');

  const refreshCaptcha = async () => {
    try {
      setIsCaptchaRefreshing(true);
      const response = await API.get('/auth/captcha');
      setCaptchaCode(response.data.captcha_code);
      setCaptchaToken(response.data.captcha_token);
    } catch (err) {
      setErrorMsg('Gagal mengambil CAPTCHA dari server.');
    } finally {
      setIsCaptchaRefreshing(false);
    }
  };

  useEffect(() => {
    refreshCaptcha();
  }, []);

  const schema = yup.object().shape({
    username: yup.string().required('ID Administrator wajib diisi untuk verifikasi'),
    password: yup.string().min(6, 'Kata sandi enkripsi minimal 6 karakter').required('Kata sandi wajib diisi'),
    captcha: yup.string()
      .transform((value) => value.toUpperCase())
      .required('Kode verifikasi wajib diisi')
     
      .test('match-captcha', 'Kode verifikasi keamanan tidak cocok', function(value) {
        return value === captchaCode;
      }),
  });

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: yupResolver(schema),
  });

  const handleRefreshCaptcha = async () => {
    setValue('captcha', '');
    await refreshCaptcha();
  };

  const onSubmit = async (data: any) => {
    setIsLoading(true);
    setErrorMsg('');

    try {
      const response = await API.post('/auth/login', {
        username: data.username,
        password: data.password,
        captcha: data.captcha,
        captcha_token: captchaToken,
      });

      const token = response.data.access_token;
      const refreshToken = response.data.refresh_token;
      login(token, refreshToken);
      navigate('/dashboard');
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Login gagal. Periksa kembali kredensial Anda.';
      setErrorMsg(message);
      await handleRefreshCaptcha();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-cyber-bg overflow-hidden font-sans select-none">
      
      {/* BACKGROUND LAYER MATRIX & GLOW EFFECT */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-30" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[600px] h-[300px] sm:h-[600px] bg-gradient-to-tr from-blue-500/10 to-cyan-500/5 rounded-full blur-[80px] sm:blur-[150px] pointer-events-none" />
      
      {/* MAIN LOG-IN TERMINAL FRAME */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="glassmorphism w-full max-w-[440px] rounded-2xl shadow-neon relative z-10 overflow-hidden"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 via-cyber-neonBlue to-cyan-400" />
        
        <div className="p-6 sm:p-8">
          {/* HEADER SECTION */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="relative mb-3">
              <div className="p-3 bg-slate-950/80 border border-cyber-border rounded-xl shadow-neon">
                <Shield className="text-cyber-neonBlue w-7 h-7" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyber-neonGreen opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyber-neonGreen"></span>
              </span>
            </div>
            
            <h2 className="text-xl sm:text-2xl font-black tracking-[0.2em] text-white uppercase">
              SMART <span className="text-cyber-neonBlue">DOOR LOCK</span>
            </h2>
            <p className="text-slate-400 text-xs mt-1.5 font-mono tracking-wide">
              MONITORING SMART DOORLOCK AI LIVENESS DETECTION
            </p>
          </div>

          {/* DYNAMIC ERROR ALERTS PANEL */}
          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-5 p-3 bg-red-950/40 border-l-4 border-cyber-neonRed rounded-r-xl flex items-start gap-3 shadow-neonRed overflow-hidden"
              >
                <ShieldAlert size={18} className="text-cyber-neonRed shrink-0 mt-0.5" />
                <span className="text-cyber-neonRed text-xs font-mono font-medium leading-relaxed">{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* SYSTEM FORM */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            
            {/* ADMIN USERNAME INPUT */}
            <div className="space-y-1">
              <Input 
                label="Username" 
                type="text" 
                {...register('username')} 
                error={errors.username?.message} 
                placeholder="Masukkan ID Administrator" 
              />
            </div>

            {/* PASSWORD INPUT WITH SHOW/HIDE TOGGLE */}
            <div className="space-y-1 relative">
              <Input 
                label="Kata Sandi" 
                type={showPassword ? 'text' : 'password'} 
                {...register('password')} 
                error={errors.password?.message} 
                placeholder="••••••••" 
              />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)} 
                className="absolute right-3.5 top-[35px] text-slate-500 hover:text-cyber-neonBlue transition-colors focus:outline-none"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {/* HIGH-TECH INTERACTIVE CAPTCHA INTERFACE (NOW DYNAMIC!) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-cyber-neonBlue tracking-widest uppercase">
                Verifikasi Captcha
              </label>
              
              <div className="flex flex-col sm:flex-row gap-3 w-full">
                {/* Visual Captcha Display Box */}
                <div className="flex-1 h-[46px] bg-slate-950 border border-cyber-border rounded-lg flex items-center justify-between px-4 relative overflow-hidden group shadow-[inset_0_0_12px_rgba(0,0,0,0.8)]">
                  <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,240,255,0.05)_1px,transparent_1px)] bg-[size:100%_4px] pointer-events-none" />
                  
                  {/* Efek Gerak Acak Kode CAPTCHA */}
                  <motion.span 
                    key={captchaCode} // Memicu re-render animasi setiap kali kode berubah
                    initial={{ y: -10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 15 }}
                    className="font-mono tracking-[0.3em] text-lg font-black text-cyber-neonGreen italic select-none drop-shadow-[0_0_6px_rgba(57,255,20,0.6)]"
                  >
                    {captchaCode}
                  </motion.span>
                  
                  <button
                    type="button"
                    onClick={handleRefreshCaptcha}
                    className="p-1.5 rounded-md hover:bg-slate-900 border border-transparent hover:border-cyber-border text-slate-500 hover:text-cyber-neonGreen transition-all focus:outline-none"
                    title="Segarkan Kode Security"
                  >
                    <RefreshCw size={14} className={`${isCaptchaRefreshing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Input Text Box Field */}
                <div className="flex-1">
                  <input
                    type="text"
                    {...register('captcha')}
                    maxLength={6}
                    placeholder="masukan"
                    className={`h-[46px] w-full px-4 bg-slate-950/80 border ${
                      errors.captcha ? 'border-cyber-neonRed shadow-neonRed' : 'border-cyber-border'
                    } rounded-lg text-white font-mono placeholder-slate-600 uppercase text-center focus:outline-none focus:border-cyber-neonBlue focus:ring-1 focus:ring-cyber-neonBlue transition-all duration-300`}
                  />
                </div>
              </div>
              {errors.captcha && (
                <p className="text-cyber-neonRed text-xs font-semibold tracking-wide mt-1">{errors.captcha?.message}</p>
              )}
            </div>

            {/* REMEMBER PERIPHERAL OPTION */}
            <div className="flex items-center text-xs text-slate-400 pt-1">
              <label className="flex items-center gap-2.5 cursor-pointer group">
                <input 
                  type="checkbox" 
                  className="w-4 h-4 rounded bg-slate-950 border border-cyber-border text-cyber-neonBlue accent-cyber-neonBlue focus:ring-0 transition-all cursor-pointer" 
                /> 
                <span className="group-hover:text-slate-200 transition-colors tracking-wide font-mono text-[11px]">Ingat Perangkat Ini</span>
              </label>
            </div>

            {/* FIREWALL DEPLOY / LOGIN BUTTON */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-600 bg-[size:200%_auto] hover:bg-right text-white font-bold rounded-xl shadow-neon uppercase tracking-[0.2em] text-xs transition-all duration-500 flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span className="tracking-widest">MEMUAT HALAMAN DASHBOARD...</span>
                </>
              ) : (
                <>
                  <Terminal size={14} className="text-white animate-pulse" />
                  <span>LOGIN</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* BOTTOM DEVICE SECURITY ENCRYPTION FOOTER */}
        <div className="bg-slate-950/50 py-3.5 border-t border-cyber-border/40 text-center flex items-center justify-center gap-2 font-mono text-[9px] tracking-[0.15em] text-slate-500 uppercase">
          <ShieldCheck size={12} className="text-cyber-neonBlue" />
          <span>@2026 Smart Door Lock AI</span>
        </div>
      </motion.div>
    </div>
  );
};