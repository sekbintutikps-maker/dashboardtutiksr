import React, { useState } from 'react';
import {
  LayoutDashboard,
  MapPin,
  School as SchoolIcon,
  Award,
  BarChart3,
  TrendingUp,
  Briefcase,
  ClipboardCheck,
  BookOpenCheck,
  Target,
  FolderKanban,
  Sparkles,
  Lightbulb,
  Trophy,
  Camera,
  Megaphone,
  Scale,
  FileSpreadsheet,
  Users,
  Bell,
  Menu,
  ChevronLeft,
  ChevronRight,
  LogOut,
  UserCog,
  KeyRound,
  X,
} from 'lucide-react';
import { AuthUser, ModuleKey, NotificationItem } from '../types';
import { Modal } from './UiPrimitives';

interface NavGroup {
  title: string;
  accentBg: string;
  accentText: string;
  items: Array<{
    key: ModuleKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Pemantauan Wilayah',
    accentBg: 'bg-[#F5B700]',
    accentText: 'text-[#0B1F3A]',
    items: [
      { key: 'dashboard', label: 'Dashboard Utama', icon: LayoutDashboard },
      { key: 'peta', label: 'Peta Kualitas Sekolah', icon: MapPin },
      { key: 'profil_sekolah', label: 'Profil Sekolah', icon: SchoolIcon },
    ],
  },
  {
    title: 'Pemetaan Mutu',
    accentBg: 'bg-[#F5B700]',
    accentText: 'text-[#0B1F3A]',
    items: [
      { key: 'mutu_snp', label: 'Pemetaan 8 SNP', icon: Award },
      { key: 'rapor_pendidikan', label: 'Rapor Pendidikan', icon: BarChart3 },
      { key: 'monitoring_progres', label: 'Monitoring Progres', icon: TrendingUp },
    ],
  },
  {
    title: 'Program & Supervisi',
    accentBg: 'bg-[#F5B700]',
    accentText: 'text-[#0B1F3A]',
    items: [
      { key: 'program_kerja', label: 'Program Kerja & Siklus', icon: Briefcase },
      { key: 'supervisi_manajerial', label: 'Supervisi Program', icon: ClipboardCheck },
      { key: 'supervisi_akademik', label: 'Supervisi Pembelajaran', icon: BookOpenCheck },
      { key: 'program_prioritas', label: 'Program Prioritas', icon: Target },
    ],
  },
  {
    title: 'Dokumentasi & Publikasi',
    accentBg: 'bg-[#F5B700]',
    accentText: 'text-[#0B1F3A]',
    items: [
      { key: 'dokumen_drive', label: 'Google Drive & Dokumen', icon: FolderKanban },
      { key: 'branding', label: 'Branding Sekolah', icon: Sparkles },
      { key: 'praktik_baik', label: 'Praktik Baik Sekolah', icon: Lightbulb },
      { key: 'prestasi', label: 'Prestasi & Apresiasi', icon: Trophy },
      { key: 'galeri', label: 'Galeri Kegiatan', icon: Camera },
    ],
  },
  {
    title: 'Informasi & Sistem',
    accentBg: 'bg-[#F5B700]',
    accentText: 'text-[#0B1F3A]',
    items: [
      { key: 'informasi_kedinasan', label: 'Informasi Kedinasan', icon: Megaphone },
      { key: 'regulasi', label: 'Regulasi Pendidikan', icon: Scale },
      { key: 'laporan', label: 'Laporan & Cetak Data', icon: FileSpreadsheet },
      { key: 'manajemen_pengguna', label: 'Manajemen Pengguna', icon: Users },
    ],
  },
];

export function getModuleTitle(key: ModuleKey): string {
  for (const g of NAV_GROUPS) {
    const found = g.items.find((i) => i.key === key);
    if (found) return found.label;
  }
  return 'Dashboard Utama';
}

export function AppShell({
  user,
  activeModule,
  onSelectModule,
  notifications,
  onMarkAllRead,
  onLogout,
  onUpdateProfile,
  onChangePassword,
  demoMode,
  children,
}: {
  user: AuthUser;
  activeModule: ModuleKey;
  onSelectModule: (key: ModuleKey) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onLogout: () => void;
  onUpdateProfile: (name: string, nip: string) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  demoMode: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showDevInfo, setShowDevInfo] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const [profName, setProfName] = useState(user.name);
  const [profNip, setProfNip] = useState(user.nip || '');
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [accountErr, setAccountErr] = useState('');

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  function renderSidebarContent(isMobile = false) {
    return (
      <div className="flex h-full flex-col bg-[#0B1F3A] text-white">
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#F5B700]/20">
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="font-display text-sm font-bold tracking-tight text-white truncate">
                MANAJEMEN MUTU
              </p>
              <p className="text-[11px] font-medium text-[#FACC15] truncate">Supervisi Sekolah Bina</p>
            </div>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu navigasi"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Menu Modul Utama">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => user.permissions[item.key]?.can_view !== false
            );
            if (!visibleItems.length) return null;
            return (
              <div key={group.title}>
                {(!collapsed || isMobile) && (
                  <p className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-300/80">
                    {group.title}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        title={item.label}
                        onClick={() => {
                          onSelectModule(item.key);
                          if (isMobile) setMobileOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-white text-[#0B1F3A] font-semibold shadow-sm'
                            : 'text-slate-200 hover:bg-[#163560] hover:text-[#FACC15]'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                            isActive ? `${group.accentBg} ${group.accentText}` : 'bg-white/10 text-[#FDE047]/90'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        {(!collapsed || isMobile) && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#F5B700]/20 p-3">
          {(!collapsed || isMobile) ? (
            <div className="rounded-lg bg-[#122D54] border border-[#F5B700]/25 px-3 py-2 text-[11px] text-slate-100">
              <p className="font-semibold truncate">{user.name}</p>
              <p className="text-[#FACC15] truncate">{user.role_name}</p>
            </div>
          ) : (
            <div className="flex justify-center text-xs font-bold text-[#FACC15]">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F5F7FB]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{renderSidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => onSelectModule('dashboard')}
                  className="hover:text-[#0B1F3A] whitespace-nowrap"
                >
                  Beranda
                </button>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-[#0B1F3A] truncate">{getModuleTitle(activeModule)}</span>
              </div>
              <h1 className="font-display text-sm sm:text-base font-bold text-[#0B1F3A] truncate">
                DASHBOARD MANAJEMEN MUTU DAN SUPERVISI SEKOLAH BINA
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotif(!showNotif);
                  setShowUserMenu(false);
                }}
                aria-label="Notifikasi"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotif && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-bold text-[#0B1F3A]">Notifikasi Terbaru</span>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[11px] font-medium text-[#9A6B00] hover:underline"
                    >
                      Tandai dibaca
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">Belum ada notifikasi.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onSelectModule(n.module_key || 'dashboard');
                            setShowNotif(false);
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-slate-50 ${
                            n.is_read === 0 ? 'bg-[#FEF6D8]/50' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#0B1F3A]">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowNotif(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
              >
                <div className="h-7 w-7 rounded-md bg-[#0B1F3A] text-[#FACC15] flex items-center justify-center text-xs font-bold">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden md:block">
                  <p className="text-xs font-semibold text-[#0B1F3A] max-w-[130px] truncate">{user.name}</p>
                  <p className="text-[10px] text-slate-500 max-w-[130px] truncate">{user.role_name}</p>
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-40">
                  <div className="border-b border-slate-100 px-4 py-2">
                    <p className="text-xs font-semibold text-[#0B1F3A] truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfName(user.name);
                      setProfNip(user.nip || '');
                      setAccountErr('');
                      setShowProfileModal(true);
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <UserCog className="h-4 w-4" />
                    <span>Pengaturan Profil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCurPass('');
                      setNewPass('');
                      setAccountErr('');
                      setShowPasswordModal(true);
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Ganti Kata Sandi</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Keluar</span>
                  </button>
                </div>
              )}
            </div>

            {/* Required Developer Info Icon "i" in top-right */}
            <button
              type="button"
              onClick={() => setShowDevInfo(true)}
              aria-label="Informasi Pengembang"
              title="Informasi Pengembang"
              className="h-8 w-8 rounded-full border border-[#E5A913]/60 bg-[#FEF6D8] text-[#0B1F3A] flex items-center justify-center font-display text-xs font-bold hover:bg-[#0B1F3A] hover:text-[#FACC15] transition-colors"
            >
              i
            </button>
          </div>
        </header>

        {demoMode && (
          <div className="no-print border-b border-[#F3D266] bg-[#FEF6D8] px-4 sm:px-6 py-2 text-xs text-[#7A4F00] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>DATA DEMONSTRASI — BUKAN DATA RESMI.</strong> Seluruh sekolah dan skor awal merupakan data simulasi. Administrator dapat menghapus atau mengganti data melalui menu Manajemen Pengguna.
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Developer Attribution Modal */}
      <Modal
        open={showDevInfo}
        onClose={() => setShowDevInfo(false)}
        title="Informasi Aplikasi"
        maxWidth="max-w-sm"
      >
        <div className="py-3 text-center">
          <p className="text-xs font-medium text-slate-500">Dikembangkan oleh:</p>
          <p className="mt-2 font-display text-lg font-bold text-[#0B1F3A]">
            Tutik Sri Rejeki, S.Pd., M.Pd.
          </p>
          <p className="mt-4 text-xs text-slate-500">
            DASHBOARD MANAJEMEN MUTU DAN SUPERVISI SEKOLAH BINA
          </p>
        </div>
      </Modal>

      {/* Account Profile Modal */}
      <Modal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        title="Pengaturan Profil Akun"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setAccountErr('');
            try {
              await onUpdateProfile(profName, profNip);
              setShowProfileModal(false);
            } catch (err) {
              setAccountErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
            }
          }}
          className="space-y-4"
        >
          {accountErr && <p className="text-xs text-rose-600">{accountErr}</p>}
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={profName}
              onChange={(e) => setProfName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-nip" className="block text-xs font-medium text-slate-700 mb-1">
              NIP / Identitas Kepegawaian
            </label>
            <input
              id="prof-nip"
              type="text"
              value={profNip}
              onChange={(e) => setProfNip(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
            >
              Simpan Profil
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Ganti Kata Sandi"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setAccountErr('');
            try {
              await onChangePassword(curPass, newPass);
              setShowPasswordModal(false);
            } catch (err) {
              setAccountErr(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
            }
          }}
          className="space-y-4"
        >
          {accountErr && <p className="text-xs text-rose-600">{accountErr}</p>}
          <div>
            <label htmlFor="cur-pass" className="block text-xs font-medium text-slate-700 mb-1">
              Kata Sandi Saat Ini (kosongkan jika akun demo belum bersandi)
            </label>
            <input
              id="cur-pass"
              type="password"
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="new-pass" className="block text-xs font-medium text-slate-700 mb-1">
              Kata Sandi Baru (min. 8 karakter)
            </label>
            <input
              id="new-pass"
              type="password"
              required
              minLength={8}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowPasswordModal(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
            >
              Perbarui Kata Sandi
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
