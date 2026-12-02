import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, UserCheck, ArrowRight, KeyRound, Info } from 'lucide-react';
import { AuthStatus, AuthUser, RoleCode } from '../types';
import { apiRequest, setApiToken } from '../utils/api';

export function AuthScreen({
  status,
  onAuthenticated,
}: {
  status: AuthStatus;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<'login' | 'bootstrap'>(status.needsBootstrap ? 'login' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('pengawas.demo@sekolahbina.id');
  const [setupPassword, setSetupPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setApiToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  }

  async function handleBootstrapAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/setup-admin', {
        method: 'POST',
        body: JSON.stringify({
          name: setupName,
          email: setupEmail,
          password: setupPassword,
        }),
      });
      setApiToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktivasi akun administrator.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(roleCode: RoleCode) {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ roleCode }),
      });
      setApiToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan akun demonstrasi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col justify-between">
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#0B1F3A] border border-[#F5B700]/60 flex items-center justify-center text-[#FACC15] font-bold text-sm">
            SM
          </div>
          <span className="font-display text-sm sm:text-base font-bold text-[#0B1F3A] tracking-tight">
            DASHBOARD MANAJEMEN MUTU DAN SUPERVISI SEKOLAH BINA
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowInfo(!showInfo)}
          aria-label="Informasi Pengembang"
          className="h-8 w-8 rounded-full border border-[#E5A913]/60 bg-[#FEF6D8] text-[#0B1F3A] flex items-center justify-center hover:bg-[#0B1F3A] hover:text-[#FACC15] transition-colors text-xs font-semibold"
        >
          i
        </button>
      </header>

      {showInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-label="Informasi Pengembang">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-center">
            <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-[#FEF6D8] text-[#9A6B00] flex items-center justify-center">
              <Info className="h-5 w-5" />
            </div>
            <p className="text-xs font-medium text-slate-500">Dikembangkan oleh:</p>
            <p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">
              Tutik Sri Rejeki, S.Pd., M.Pd.
            </p>
            <button
              type="button"
              onClick={() => setShowInfo(false)}
              className="mt-5 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#163560]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {/* Left Panel */}
          <div className="lg:col-span-5 bg-[#0B1F3A] text-white p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#FACC15] tracking-wide">
                SISTEM INFORMASI PENGAWASAN PENDIDIKAN
              </p>
              <h1 className="mt-3 font-display text-2xl font-bold leading-snug text-balance">
                Dashboard Manajemen Mutu dan Supervisi Sekolah Bina
              </h1>
              <p className="mt-4 text-sm text-slate-200 leading-relaxed">
                Pusat informasi terintegrasi untuk pemetaan 8 SNP, Rapor Pendidikan, program kerja empat siklus pendampingan, supervisi manajerial dan pembelajaran, serta pelaporan mutu sekolah.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-[#F5B700]/25 pt-6 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span>Kontrol akses berbasis peran (RBAC) hingga tingkat server & basis data</span>
              </div>
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span>Terhubung untuk Pengawas, Kepala Sekolah, Guru, dan Dinas Pendidikan</span>
              </div>
            </div>
          </div>

          {/* Right Panel */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              {status.needsBootstrap && (
                <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#F3D266] bg-[#FEF6D8] px-4 py-3 text-xs text-[#7A4F00]">
                  <div>
                    <span className="font-semibold">Aktivasi Pengawas Awal:</span> Kata sandi administrator belum ditetapkan. Anda dapat menetapkan kata sandi atau menggunakan akses demonstrasi.
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode(mode === 'bootstrap' ? 'login' : 'bootstrap')}
                    className="shrink-0 rounded-lg bg-[#0B1F3A] px-3 py-1.5 font-medium text-[#FACC15] hover:bg-[#163560]"
                  >
                    {mode === 'bootstrap' ? 'Kembali Login' : 'Atur Sandi Admin'}
                  </button>
                </div>
              )}

              {error && (
                <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
                  {error}
                </div>
              )}

              {mode === 'bootstrap' ? (
                <form onSubmit={handleBootstrapAdmin} className="space-y-4">
                  <div className="flex items-center gap-2 text-[#0B1F3A]">
                    <KeyRound className="h-5 w-5 text-[#D99B00]" />
                    <h2 className="font-display text-lg font-bold">Aktivasi Akun Administrator Utama</h2>
                  </div>
                  <p className="text-xs text-slate-600">
                    Tetapkan kata sandi pengawas pertama. Kata sandi akan dienkripsi menggunakan scrypt di server.
                  </p>
                  <div>
                    <label htmlFor="setup-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Lengkap Pengawas
                    </label>
                    <input
                      id="setup-name"
                      type="text"
                      value={setupName}
                      onChange={(e) => setSetupName(e.target.value)}
                      placeholder="Contoh: Pengawas Sekolah Wilayah I"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email Administrator
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      required
                      value={setupEmail}
                      onChange={(e) => setSetupEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-pass" className="block text-xs font-medium text-slate-700 mb-1">
                      Kata Sandi Baru (min. 8 karakter)
                    </label>
                    <input
                      id="setup-pass"
                      type="password"
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163560] disabled:opacity-50"
                  >
                    {loading ? 'Menyimpan...' : 'Aktifkan & Masuk sebagai Administrator'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Masuk ke Aplikasi</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Gunakan akun terdaftar atau pilih akun demonstrasi sesuai peran di bawah ini.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Alamat Email
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@sekolahbina.id"
                        className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm focus:border-[#0B1F3A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        id="login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm focus:border-[#0B1F3A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163560] disabled:opacity-50 transition-colors"
                  >
                    <span>{loading ? 'Memverifikasi...' : 'Masuk dengan Email & Sandi'}</span>
                    <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                  </button>
                </form>
              )}

              {status.demoMode && status.demoAccounts.length > 0 && (
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-[#0B1F3A]">
                      Akses Cepat Akun Demonstrasi (DATA DEMONSTRASI — BUKAN DATA RESMI)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {status.demoAccounts.map((acc) => (
                      <button
                        key={acc.role_code}
                        type="button"
                        disabled={loading}
                        onClick={() => handleDemoLogin(acc.role_code)}
                        className="flex flex-col items-start rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-left hover:border-[#D99B00] hover:bg-[#FEF6D8]/60 transition-colors disabled:opacity-50"
                      >
                        <span className="text-xs font-bold text-[#0B1F3A]">{acc.role_name}</span>
                        <span className="text-[11px] text-slate-600 truncate w-full">{acc.email}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="px-6 py-3 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
        {status.institutionName} · Sistem Manajemen Mutu & Supervisi Sekolah Bina
      </footer>
    </div>
  );
}
