import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import { 
  LayoutDashboard, Cpu, Activity, LogOut, Radio, 
  ShieldCheck, DoorOpen, Users, FileSpreadsheet, 
  Camera, ScanFace, Trash2, ShieldX, Mail, Phone, User, KeyRound,
  Bell, ShieldAlert, X
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const mockChartData = [
  { waktu: '09:00', Liveness: 14, Spoofing: 0 },
  { waktu: '11:00', Liveness: 28, Spoofing: 1 },
  { waktu: '13:00', Liveness: 42, Spoofing: 3 },
  { waktu: '15:00', Liveness: 21, Spoofing: 0 },
  { waktu: '17:00', Liveness: 38, Spoofing: 2 },
];

// Interface untuk data Notifikasi
interface Notif {
  id: number;
  tipe: string;
  message: string;
  timestamp: string;
  is_read: boolean;
}

export const Dashboard: React.FC = () => {
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'register' | 'pengguna' | 'log'>('dashboard');

  // ================= STATE PUSAT NOTIFIKASI =================
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [notifikasis, setNotifikasis] = useState<Notif[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  // Hitung jumlah notifikasi yang belum dibaca
  const unreadCount = notifikasis.filter(n => !n.is_read).length;

  // Fungsi menandai semua notif sudah dibaca
  const handleMarkAllAsRead = async () => {
    try {
      await API.put('/notifications/read-all');
      setNotifikasis((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (error: any) {
      console.error('Gagal menandai notifikasi sebagai dibaca:', error?.response?.data?.message || error.message);
    }
  };

  const handleDeleteNotif = async (id: number) => {
    try {
      await API.delete(`/notifications/${id}`);
      setNotifikasis((prev) => prev.filter((notif) => notif.id !== id));
    } catch (error: any) {
      console.error('Gagal menghapus notifikasi:', error?.response?.data?.message || error.message);
    }
  };

  interface UserData {
    id: number;
    nama: string;
    email: string;
    telepon: string;
    foto_wajah?: string;
  }

  interface LogEntry {
    id: number;
    waktu: string;
    lokasi: string;
    status_liveness: string;
    tindakan_hardware: string;
  }

  // ================= STATE DAFTAR WAJAH + OTP =================
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [telepon, setTelepon] = useState('');
  
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [registerMessage, setRegisterMessage] = useState('');
  const [timer, setTimer] = useState(60);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);

  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const [users, setUsers] = useState<UserData[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    let interval: any;
    if (otpSent && timer > 0 && !isEmailVerified) {
      interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    }
    if (timer === 0) {
      setOtpError('Kode OTP kedaluwarsa. Silakan kirim ulang.');
      setOtpSent(false);
    }
    return () => clearInterval(interval);
  }, [otpSent, timer, isEmailVerified]);

  useEffect(() => {
    if (activeTab === 'pengguna') {
      fetchUsers();
    }
    if (activeTab === 'log') {
      fetchLogs();
    }
  }, [activeTab]);

  useEffect(() => {
    if (showNotifPanel) {
      fetchNotifications();
    }
  }, [showNotifPanel]);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await API.get('/users');
      setUsers(response.data || []);
    } catch (error: any) {
      console.error('Gagal memuat pengguna:', error?.response?.data?.message || error.message);
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchLogs = async () => {
    setLoadingLogs(true);
    try {
      const response = await API.get('/logs');
      setLogs(response.data || []);
    } catch (error: any) {
      console.error('Gagal memuat log:', error?.response?.data?.message || error.message);
    } finally {
      setLoadingLogs(false);
    }
  };

  const fetchNotifications = async () => {
    setLoadingNotifications(true);
    try {
      const response = await API.get('/notifications');
      setNotifikasis(response.data || []);
    } catch (error: any) {
      console.error('Gagal memuat notifikasi:', error?.response?.data?.message || error.message);
    } finally {
      setLoadingNotifications(false);
    }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      await API.delete(`/users/${id}`);
      fetchUsers();
    } catch (error: any) {
      console.error('Gagal menghapus pengguna:', error?.response?.data?.message || error.message);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama || !email || !telepon) {
      alert('Mohon lengkapi data Nama, Email, dan No. Telepon terlebih dahulu!');
      return;
    }
    setOtpError('');
    setRegisterMessage('');

    try {
      const response = await API.post('/register/send-otp', { nama, email, telepon });
      setOtpSent(true);
      setTimer(60);
      setVerificationToken(response.data.verification_token || null);
      setRegisterMessage(`Kode OTP berhasil dikirim ke ${email}.`);
    } catch (error: any) {
      setOtpError(error?.response?.data?.message || 'Gagal mengirim kode OTP.');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) {
      setOtpError('Masukkan kode OTP terlebih dahulu.');
      return;
    }
    try {
      await API.post('/register/verify-otp', { email, otp_code: otpCode });
      setIsEmailVerified(true);
      setOtpError('');
      setRegisterMessage('Email berhasil diverifikasi. Silakan lanjutkan dengan capture wajah.');
    } catch (error: any) {
      setOtpError(error?.response?.data?.message || 'Kode OTP tidak valid atau kedaluwarsa.');
    }
  };

  const handleCaptureFace = () => {
    setIsCapturing(true);
    setTimeout(() => {
      setCapturedImage('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==');
      setIsCapturing(false);
    }, 1500);
  };

  const handleSaveUser = async () => {
    if (!isEmailVerified || !capturedImage) {
      setRegisterMessage('Selesaikan verifikasi dan capture wajah terlebih dahulu.');
      return;
    }
    try {
      await API.post('/register/save-user', {
        nama,
        email,
        telepon,
        foto_wajah: capturedImage,
        verification_token: verificationToken,
      });
      setRegisterMessage('User berhasil disimpan. Daftar pengguna diperbarui.');
      handleResetForm();
      fetchUsers();
    } catch (error: any) {
      setRegisterMessage(error?.response?.data?.message || 'Gagal menyimpan user.');
    }
  };

  const handleResetForm = () => {
    setNama('');
    setEmail('');
    setTelepon('');
    setOtpSent(false);
    setOtpCode('');
    setIsEmailVerified(false);
    setCapturedImage(null);
    setVerificationToken(null);
    setRegisterMessage('');
    setOtpError('');
    setTimer(60);
  };

  return (
    <div className="min-h-screen bg-cyber-bg text-white flex flex-col md:flex-row font-sans selection:bg-cyber-neonBlue/20">
      
      {/* ================= SIDEBAR UTAMA ================= */}
      <aside className="w-full md:w-64 glassmorphism border-b md:border-b-0 md:border-r border-cyber-border p-5 flex flex-col justify-between shrink-0 z-20">
        <div>
          <div className="flex items-center gap-3 mb-8 pb-4 border-b border-cyber-border/30">
            <Cpu className="text-cyber-neonBlue w-7 h-7 animate-pulse" />
            <span className="font-black tracking-widest text-sm font-mono text-white">SMART DOOR LOCK</span>
          </div>
          
          <nav className="space-y-1.5">
            <button onClick={() => setActiveTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-xs font-bold tracking-wider uppercase ${activeTab === 'dashboard' ? 'text-cyber-neonBlue bg-blue-500/10 border-cyber-neonBlue/30 shadow-neon' : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-900/50'}`}>
              <LayoutDashboard size={16}/> 1. Monitor Realtime
            </button>
            <button onClick={() => setActiveTab('register')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-xs font-bold tracking-wider uppercase ${activeTab === 'register' ? 'text-cyber-neonBlue bg-blue-500/10 border-cyber-neonBlue/30 shadow-neon' : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-900/50'}`}>
              <ScanFace size={16}/> 2. Daftar Wajah User
            </button>
            <button onClick={() => setActiveTab('pengguna')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-xs font-bold tracking-wider uppercase ${activeTab === 'pengguna' ? 'text-cyber-neonBlue bg-blue-500/10 border-cyber-neonBlue/30 shadow-neon' : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-900/50'}`}>
              <Users size={16}/> 3. Kelola Pengguna
            </button>
            <button onClick={() => setActiveTab('log')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-xs font-bold tracking-wider uppercase ${activeTab === 'log' ? 'text-cyber-neonBlue bg-blue-500/10 border-cyber-neonBlue/30 shadow-neon' : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-900/50'}`}>
              <FileSpreadsheet size={16}/> 4. Log Akses Pintu
            </button>
          </nav>
        </div>

        <button onClick={logout} className="mt-8 w-full flex items-center gap-3 text-cyber-neonRed hover:bg-red-500/10 px-4 py-3 rounded-xl border border-transparent hover:border-cyber-neonRed/20 transition-all font-bold text-xs tracking-widest uppercase">
          <LogOut size={16}/> LOGOUT
        </button>
      </aside>

      {/* ================= AREA PANEL UTAMA ================= */}
      <main className="flex-1 p-5 md:p-8 overflow-y-auto space-y-6 relative">
        
        {/* GLOBAL TOPBAR STATUS */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-cyber-border/40 pb-4 gap-4 relative z-30">
          <div>
            <h1 className="text-xl font-black tracking-widest uppercase text-white">
              MONITORING SMART DOOR LOCK <span className="text-cyber-neonBlue">{activeTab}</span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">Terminal ID: <span className="text-cyber-neonGreen font-mono font-bold">RASPBERRY PI 4 MODE B</span></p>
          </div>
          
          <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
            <div className="glassmorphism px-4 py-2 rounded-xl text-xs flex items-center gap-2 border border-cyber-border">
              <Radio size={14} className="text-cyber-neonGreen animate-ping" />
              <span className="font-mono text-slate-300 text-[11px]">DASHBOARD ADMIN</span>
            </div>

            {/* ================= TOMBOL NOTIFIKASI BERCEKAT ================= */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifPanel(!showNotifPanel)}
                className={`p-2.5 rounded-xl border transition-all relative ${
                  unreadCount > 0 
                    ? 'bg-red-950/30 border-cyber-neonRed text-cyber-neonRed shadow-neonRed animate-pulse-slow' 
                    : 'bg-slate-900 border-cyber-border text-slate-400 hover:text-white'
                }`}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyber-neonRed text-[9px] font-black text-white font-mono">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* DROPDOWN BOX PUSAT NOTIFIKASI */}
              {showNotifPanel && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-[#0c1324] border border-cyber-border rounded-2xl shadow-neon z-50 overflow-hidden font-sans">
                  <div className="p-4 bg-slate-950/80 border-b border-cyber-border/60 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={14} className="text-cyber-neonRed" />
                      <span className="text-xs font-black tracking-wider uppercase text-white">Log Ancaman Keamanan</span>
                    </div>
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllAsRead} className="text-[10px] text-cyber-neonBlue hover:underline uppercase font-bold tracking-wide">
                        Tandai Dibaca
                      </button>
                    )}
                  </div>

                  {/* Daftar List Notif */}
                  <div className="max-h-72 overflow-y-auto divide-y divide-cyber-border/30">
                    {loadingNotifications ? (
                      <div className="p-6 text-center text-xs text-slate-500 font-mono">Memuat notifikasi...</div>
                    ) : notifikasis.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 font-mono">Tidak ada log aktivitas mencurigakan.</div>
                    ) : (
                      notifikasis.map((notif) => (
                        <div key={notif.id} className={`p-4 transition-all relative group ${notif.is_read ? 'bg-transparent' : 'bg-blue-500/5 border-l-2 border-l-cyber-neonRed'}`}>
                          <div className="flex justify-between items-start gap-2">
                            <span className={`text-[10px] font-black tracking-wide uppercase font-mono px-1.5 py-0.5 rounded ${
                              notif.tipe === 'Serangan Spoofing' || notif.tipe.toLowerCase().includes('serangan') ? 'text-cyber-neonRed bg-red-500/10' :
                              notif.tipe === 'Upaya Paksa Solenoid' || notif.tipe.toLowerCase().includes('paksa') ? 'text-yellow-500 bg-yellow-500/10' : 'text-cyber-neonGreen bg-green-500/10'
                            }`}>
                              {notif.tipe.toUpperCase()}
                            </span>
                            <button onClick={() => handleDeleteNotif(notif.id)} className="text-slate-600 hover:text-white transition-colors">
                              <X size={12} />
                            </button>
                          </div>
                          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed font-mono">{notif.message}</p>
                          <div className="text-[9px] text-slate-500 font-mono mt-2 text-right">{notif.timestamp}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ---------------- TAB 1: REALTIME MONITOR ---------------- */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glassmorphism p-5 rounded-xl border-l-4 border-l-cyber-neonBlue">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Total User</div>
                <div className="text-2xl font-extrabold mt-1 font-mono">02 <span className="text-xs text-slate-500 font-normal">User</span></div>
              </div>
              <div className="glassmorphism p-5 rounded-xl border-l-4 border-l-cyber-neonGreen">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Status Pintu</div>
                <div className="text-2xl font-extrabold mt-1 font-mono text-cyber-neonGreen flex items-center gap-2">
                  <DoorOpen size={20} /> TERKUNCI
                </div>
              </div>
              <div className="glassmorphism p-5 rounded-xl border-l-4 border-l-purple-500">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">AI Liveness Berhasil</div>
                <div className="text-2xl font-extrabold mt-1 font-mono text-purple-400">98% <span className="text-xs text-slate-500 font-normal">Berhasil</span></div>
              </div>
              <div className="glassmorphism p-5 rounded-xl border-l-4 border-l-cyber-neonRed shadow-neonRed">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Serangan Foto/Spoofing</div>
                <div className="text-2xl font-extrabold mt-1 font-mono text-cyber-neonRed">5 <span className="text-xs text-slate-500 font-normal">Diblokir</span></div>
              </div>
            </section>

            <section className="glassmorphism p-5 rounded-xl">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2">
                <Activity size={14} className="text-cyber-neonBlue" /> Grafik Analisis Aktifitas AI Liveness Realtime
              </h3>
              <div className="h-[260px] w-full font-mono">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mockChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" />
                    <XAxis dataKey="waktu" stroke="#475569" fontSize={11} />
                    <YAxis stroke="#475569" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(59, 130, 246, 0.2)', borderRadius: '8px' }} />
                    <Line type="monotone" name="Liveness Asli" dataKey="Liveness" stroke="#00f0ff" strokeWidth={2.5} activeDot={{ r: 6 }} />
                    <Line type="monotone" name="Serangan Palsu" dataKey="Spoofing" stroke="#ff007f" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        )}

        {/* ---------------- TAB 2: REGISTER PENGGUNA + LIVE MONITOR KAMERA + OTP ---------------- */}
        {activeTab === 'register' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="glassmorphism p-5 rounded-xl lg:col-span-5 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyber-neonBlue border-b border-cyber-border/30 pb-2">
                  1. Daftar Wajah User
                </h3>
                
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div className="relative">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Nama Lengkap</label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 text-slate-500 w-4 h-4" />
                      <input type="text" value={nama} onChange={(e) => setNama(e.target.value)} disabled={otpSent} placeholder="Nama sesuai KTP" className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-cyber-border rounded-lg text-xs font-mono text-white focus:outline-none focus:border-cyber-neonBlue disabled:opacity-50" required />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Alamat Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 text-slate-500 w-4 h-4" />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={otpSent} placeholder="admin@domain.com" className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-cyber-border rounded-lg text-xs font-mono text-white focus:outline-none focus:border-cyber-neonBlue disabled:opacity-50" required />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Nomor Telepon</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 text-slate-500 w-4 h-4" />
                      <input type="tel" value={telepon} onChange={(e) => setTelepon(e.target.value)} disabled={otpSent} placeholder="0812XXXXXXXX" className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-cyber-border rounded-lg text-xs font-mono text-white focus:outline-none focus:border-cyber-neonBlue disabled:opacity-50" required />
                    </div>
                  </div>

                  {!otpSent && (
                    <button type="submit" className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold uppercase tracking-widest rounded-lg shadow-neon active:scale-95 transition-all">
                      Kirim Kode OTP Verifikasi Email
                    </button>
                  )}
                </form>

                {otpSent && !isEmailVerified && (
                  <div className="p-4 bg-slate-950 rounded-xl border border-cyber-border/60 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-cyber-neonGreen">
                      <KeyRound size={14} />
                      <span className="tracking-wider uppercase">Verifikasi Token Email</span>
                    </div>
                    <p className="text-[11px] text-slate-400">Masukkan 4 digit kode yang dikirim ke email. Pastikan menggunakan email yang terdaftar untuk verifikasi.</p>
                    
                    <div className="flex gap-2">
                      <input type="text" maxLength={4} value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="KODE OTP" className="flex-1 px-3 py-2 bg-slate-900 border border-cyber-border rounded-lg text-center font-mono font-black tracking-widest text-sm text-cyber-neonGreen focus:outline-none focus:border-cyber-neonGreen" />
                      <button onClick={handleVerifyOtp} className="px-4 bg-cyber-neonGreen/20 hover:bg-cyber-neonGreen text-cyber-neonGreen hover:text-slate-950 font-bold text-xs rounded-lg border border-cyber-neonGreen/30 transition-all uppercase">
                        Verifikasi
                      </button>
                    </div>
                    {otpError && <p className="text-cyber-neonRed text-[10px] font-semibold">{otpError}</p>}
                    {registerMessage && !otpError && <p className="text-cyber-neonGreen text-[10px] font-semibold">{registerMessage}</p>}
                    <div className="text-right text-[10px] text-slate-500 font-mono">Kirim ulang dalam: {timer}s</div>
                  </div>
                )}

                {isEmailVerified && (
                  <div className="p-3 bg-green-500/10 border border-cyber-neonGreen rounded-lg flex items-center gap-2 text-cyber-neonGreen text-xs font-mono font-bold">
                    <ShieldCheck size={16} />
                    <span>EMAIL TERVERIFIKASI</span>
                  </div>
                )}
              </div>

              {isEmailVerified && (
                <button onClick={handleSaveUser} disabled={!capturedImage || !isEmailVerified} className="w-full py-3 bg-gradient-to-r from-green-600 to-emerald-500 disabled:from-slate-800 disabled:to-slate-800 text-white text-xs font-bold uppercase tracking-widest rounded-lg transition-all shadow-neon">
                  Simpan Semua Data & Wajah
                </button>
              )}
              {registerMessage && (
                <p className="mt-3 text-[11px] text-slate-300 font-mono">{registerMessage}</p>
              )}
            </div>

            <div className="glassmorphism p-5 rounded-xl lg:col-span-7 flex flex-col min-h-[380px] relative">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                  <Camera size={14} className="text-cyber-neonBlue"/> 2. Live Monitor Kamera Register
                </h3>
                {isEmailVerified && <span className="text-[9px] bg-red-500/20 text-cyber-neonRed px-2 py-0.5 rounded border border-cyber-neonRed/30 font-bold animate-pulse">LIVE MONITOR ACTIVE</span>}
              </div>

              <div className="flex-1 bg-slate-950 rounded-lg border border-cyber-border relative flex items-center justify-center overflow-hidden min-h-[250px]">
                {isEmailVerified ? (
                  capturedImage ? (
                    <img src={capturedImage} alt="Captured Face" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <div className="absolute inset-6 border border-dashed border-cyan-500/20 rounded-full animate-spin-slow" />
                      <div className="absolute w-44 h-44 border-2 border-cyber-neonGreen border-dashed rounded-full animate-pulse flex items-center justify-center">
                        <div className="text-[10px] font-mono text-cyber-neonGreen tracking-widest bg-slate-950/80 px-2 py-1 rounded">FACE RADAR</div>
                      </div>
                      <p className="text-xs font-mono text-cyber-neonBlue z-10 text-center px-4">[LIVE MONITORING: POSISIKAN WAJAH USER]</p>
                    </>
                  )
                ) : (
                  <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-2 z-10">
                    <ShieldX size={40} className="text-cyber-neonRed animate-bounce" />
                    <h4 className="text-xs font-bold tracking-widest text-white uppercase font-mono">Akses Kamera Terkunci</h4>
                    <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">Silakan isi data identitas user dan selesaikan verifikasi OTP Email terlebih dahulu untuk membuka live monitor register wajah.</p>
                  </div>
                )}
                
                {isCapturing && (
                  <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-2 z-20">
                    <div className="w-6 h-6 border-2 border-cyber-neonBlue border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs font-mono text-cyber-neonBlue">Mengekstrak Koordinat Wajah Biometrik...</p>
                  </div>
                )}
              </div>

              {isEmailVerified && (
                <div className="mt-4 flex gap-3">
                  <button onClick={handleCaptureFace} disabled={isCapturing} className="flex-1 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold uppercase rounded-lg shadow-neon active:scale-95 transition-all">
                    Ambil Capture Wajah
                  </button>
                  {capturedImage && (
                    <button onClick={() => setCapturedImage(null)} className="px-4 py-2.5 bg-slate-900 border border-cyber-border hover:border-cyber-neonRed text-slate-400 hover:text-cyber-neonRed text-xs font-bold uppercase rounded-lg transition-all">
                      Ulangi
                  </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ---------------- TAB 3: KELOLA PENGGUNA ---------------- */}
        {activeTab === 'pengguna' && (
          <section className="glassmorphism p-5 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2">
              <Users size={14} className="text-cyber-neonBlue"/> Manajemen Hak Akses Pengguna Terdaftar
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="border-b border-cyber-border text-slate-400">
                    <th className="pb-3 tracking-wider">FOTO USER</th>
                    <th className="pb-3 tracking-wider">NAMA PENGGUNA</th>
                    <th className="pb-3 tracking-wider">EMAIL</th>
                    <th className="pb-3 tracking-wider">NOMOR TELEPON</th>
                    <th className="pb-3 tracking-wider text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyber-border/20 text-slate-200">
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">Memuat daftar pengguna...</td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">Belum ada pengguna terdaftar.</td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr key={user.id}>
                        <td className="py-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-cyber-neonBlue overflow-hidden">
                            <img src={user.foto_wajah || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=40&h=40&fit=crop'} alt="User Face" className="object-cover" />
                          </div>
                        </td>
                        <td className="py-3 font-bold">{user.nama}</td>
                        <td className="py-3 text-slate-400">{user.email}</td>
                        <td className="py-3 text-slate-400">{user.telepon}</td>
                        <td className="py-3 text-center">
                          <button onClick={() => handleDeleteUser(user.id)} className="p-1.5 hover:bg-red-500/20 border border-transparent hover:border-cyber-neonRed rounded-md text-slate-500 hover:text-cyber-neonRed transition-all">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ---------------- TAB 4: LOG AKSES PINTU ---------------- */}
        {activeTab === 'log' && (
          <section className="glassmorphism p-5 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2">
              <ShieldCheck size={14} className="text-cyber-neonGreen"/> Jurnal Log Riwayat Akses Solenoid & Deteksi Liveness
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="border-b border-cyber-border text-slate-400">
                    <th className="pb-2 tracking-wider">WAKTU (TIMESTAMP)</th>
                    <th className="pb-2 tracking-wider">LOKASI PERANGKAT</th>
                    <th className="pb-2 tracking-wider">HASIL AI LIVENESS</th>
                    <th className="pb-2 tracking-wider">TINDAKAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyber-border/20 text-slate-200">
                  {loadingLogs ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">Memuat log aktivitas...</td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">Belum ada riwayat akses.</td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 text-slate-500">{log.waktu}</td>
                        <td>{log.lokasi}</td>
                        <td><span className="text-cyber-neonGreen bg-green-500/10 px-2 py-0.5 rounded border border-cyber-neonGreen/20 text-[10px] font-bold">{log.status_liveness}</span></td>
                        <td className="text-cyber-neonBlue font-semibold">{log.tindakan_hardware}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

      </main>
    </div>
  );
};