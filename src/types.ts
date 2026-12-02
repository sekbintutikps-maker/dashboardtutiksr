export type RoleCode = 'pengawas' | 'kepala_sekolah' | 'guru' | 'dinas';

export type ModuleKey =
  | 'dashboard'
  | 'peta'
  | 'profil_sekolah'
  | 'mutu_snp'
  | 'rapor_pendidikan'
  | 'program_kerja'
  | 'supervisi_manajerial'
  | 'supervisi_akademik'
  | 'monitoring_progres'
  | 'program_prioritas'
  | 'dokumen_drive'
  | 'branding'
  | 'praktik_baik'
  | 'prestasi'
  | 'informasi_kedinasan'
  | 'laporan'
  | 'galeri'
  | 'regulasi'
  | 'manajemen_pengguna';

export interface ModulePermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_validate: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  nip: string;
  role_code: RoleCode;
  role_name: string;
  school_id: number | null;
  school_name: string | null;
  avatar_url: string;
  permissions: Record<string, ModulePermission>;
}

export interface DemoAccountInfo {
  role_code: RoleCode;
  name: string;
  email: string;
  role_name: string;
  school_name: string | null;
}

export interface AuthStatus {
  demoMode: boolean;
  needsBootstrap: boolean;
  institutionName: string;
  demoAccounts: DemoAccountInfo[];
}

export interface School {
  id: number;
  npsn: string;
  name: string;
  status: 'Negeri' | 'Swasta';
  level: 'SD' | 'SMP' | 'SMA' | 'SMK' | 'SLB' | 'TK';
  address: string;
  district: string;
  principal_name: string;
  teacher_count: number;
  student_count: number;
  accreditation: string;
  phone: string;
  email: string;
  website: string;
  latitude: number | null;
  longitude: number | null;
  logo_url: string;
  photo_url: string;
  is_demo: number;
  snpAvg?: number;
  raporAvg?: number;
  qualityScore?: number;
  qualityCategory?: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  module_key: ModuleKey;
  is_read: number;
  created_at: string;
}
