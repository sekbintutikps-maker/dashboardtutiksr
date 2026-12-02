/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useState } from 'react';
import { AuthStatus, AuthUser, ModuleKey, NotificationItem, School } from './types';
import { apiRequest, setApiToken } from './utils/api';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { LoadingSkeleton, ToastList, ToastMessage } from './components/UiPrimitives';
import { DashboardModule } from './modules/DashboardModule';
import { MapModule } from './modules/MapModule';
import { SchoolsModule } from './modules/SchoolsModule';
import {
  MonitoringProgressModule,
  RaporPendidikanModule,
  SnpQualityModule,
} from './modules/QualityModules';
import {
  SupervisionModule,
  WorkProgramModule,
} from './modules/ProgramAndSupervisionModules';
import {
  AchievementsModule,
  BrandingModule,
  DocumentsDriveModule,
  GalleryModule,
  GoodPracticesModule,
  PriorityProgramsModule,
} from './modules/ShowcaseAndDocsModules';
import {
  AnnouncementsModule,
  RegulationsModule,
  ReportsModule,
  UsersAndSystemModule,
} from './modules/InfoReportAdminModules';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [selectedSchoolId, setSelectedSchoolId] = useState<number | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [demoMode, setDemoMode] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await apiRequest<AuthStatus>('/api/auth/status');
      setAuthStatus(status);
      setDemoMode(status.demoMode);
    } catch {
      pushToast('error', 'Gagal terhubung ke server aplikasi.');
    }
  }, [pushToast]);

  const loadWorkspaceContext = useCallback(async () => {
    try {
      const [schRes, notifRes, setRes] = await Promise.all([
        apiRequest<{ schools: School[] }>('/api/schools'),
        apiRequest<{ items: NotificationItem[] }>('/api/notifications'),
        apiRequest<{ demoMode: boolean }>('/api/settings'),
      ]);
      setSchools(schRes.schools);
      setNotifications(notifRes.items);
      setDemoMode(setRes.demoMode);
    } catch {
      // Handled gracefully by module views
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    if (user) {
      loadWorkspaceContext();
    }
  }, [user, loadWorkspaceContext]);

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setApiToken(null);
    setUser(null);
    setActiveModule('dashboard');
    setSelectedSchoolId(null);
    loadAuthStatus();
  }

  function handleOpenSchool(schoolId: number) {
    setSelectedSchoolId(schoolId);
    setActiveModule('profil_sekolah');
  }

  if (!authStatus) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] p-8 max-w-4xl mx-auto">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen
          status={authStatus}
          onAuthenticated={(u) => {
            setUser(u);
            setActiveModule('dashboard');
            pushToast('success', `Selamat datang, ${u.name}.`);
          }}
        />
        <ToastList
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  return (
    <>
      <AppShell
        user={user}
        activeModule={activeModule}
        onSelectModule={(mod) => {
          if (mod !== 'profil_sekolah') setSelectedSchoolId(null);
          setActiveModule(mod);
        }}
        notifications={notifications}
        onMarkAllRead={async () => {
          await apiRequest('/api/notifications/read-all', { method: 'POST' });
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
        }}
        onLogout={handleLogout}
        onUpdateProfile={async (name, nip) => {
          const res = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
            method: 'PUT',
            body: JSON.stringify({ name, nip }),
          });
          setUser(res.user);
          pushToast('success', 'Profil akun diperbarui.');
        }}
        onChangePassword={async (currentPassword, newPassword) => {
          await apiRequest('/api/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({ currentPassword, newPassword }),
          });
          pushToast('success', 'Kata sandi berhasil diperbarui.');
        }}
        demoMode={demoMode}
      >
        {activeModule === 'dashboard' && (
          <DashboardModule
            schools={schools}
            onNavigate={(mod) => setActiveModule(mod)}
            onOpenSchool={handleOpenSchool}
          />
        )}

        {activeModule === 'peta' && (
          <MapModule onOpenSchool={handleOpenSchool} />
        )}

        {activeModule === 'profil_sekolah' && (
          <SchoolsModule
            user={user}
            selectedSchoolId={selectedSchoolId}
            onClearSelectedSchool={() => setSelectedSchoolId(null)}
            onSchoolsChanged={loadWorkspaceContext}
            onToast={pushToast}
          />
        )}

        {activeModule === 'mutu_snp' && (
          <SnpQualityModule user={user} onToast={pushToast} />
        )}

        {activeModule === 'rapor_pendidikan' && (
          <RaporPendidikanModule user={user} onToast={pushToast} />
        )}

        {activeModule === 'program_kerja' && (
          <WorkProgramModule user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'supervisi_manajerial' && (
          <SupervisionModule mode="manajerial" user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'supervisi_akademik' && (
          <SupervisionModule mode="akademik" user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'monitoring_progres' && (
          <MonitoringProgressModule />
        )}

        {activeModule === 'program_prioritas' && (
          <PriorityProgramsModule user={user} onToast={pushToast} />
        )}

        {activeModule === 'dokumen_drive' && (
          <DocumentsDriveModule user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'branding' && (
          <BrandingModule onOpenSchool={handleOpenSchool} />
        )}

        {activeModule === 'praktik_baik' && (
          <GoodPracticesModule user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'prestasi' && (
          <AchievementsModule user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'informasi_kedinasan' && (
          <AnnouncementsModule user={user} onToast={pushToast} />
        )}

        {activeModule === 'laporan' && (
          <ReportsModule schools={schools} />
        )}

        {activeModule === 'galeri' && (
          <GalleryModule user={user} schools={schools} onToast={pushToast} />
        )}

        {activeModule === 'regulasi' && (
          <RegulationsModule user={user} onToast={pushToast} />
        )}

        {activeModule === 'manajemen_pengguna' && (
          <UsersAndSystemModule
            user={user}
            schools={schools}
            onSettingsUpdated={loadWorkspaceContext}
            onToast={pushToast}
          />
        )}
      </AppShell>

      <ToastList
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </>
  );
}
