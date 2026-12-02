import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Navigation, Search, ExternalLink } from 'lucide-react';
import { School } from '../types';
import { apiRequest } from '../utils/api';
import { StatusText } from '../components/UiPrimitives';

function getMarkerColor(category?: string): string {
  if (category === 'Baik') return '#16A34A';
  if (category === 'Cukup') return '#EAB308';
  if (category === 'Perlu Penguatan') return '#F97316';
  return '#DC2626';
}

export function MapModule({
  onOpenSchool,
}: {
  onOpenSchool: (schoolId: number) => void;
}) {
  const [schools, setSchools] = useState<School[]>([]);
  const [search, setSearch] = useState('');
  const [quality, setQuality] = useState('');
  const [district, setDistrict] = useState('');
  const [status, setStatus] = useState('');
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams({ search, quality, district, status });
    apiRequest<{ schools: School[] }>(`/api/schools?${qs.toString()}`)
      .then((res) => setSchools(res.schools))
      .catch(() => {});
  }, [search, quality, district, status]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current).setView([-6.915, 107.618], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    const coordsList: [number, number][] = [];
    for (const s of schools) {
      if (typeof s.latitude === 'number' && typeof s.longitude === 'number') {
        coordsList.push([s.latitude, s.longitude]);
        const color = getMarkerColor(s.qualityCategory);
        const marker = L.circleMarker([s.latitude, s.longitude], {
          radius: 10,
          fillColor: color,
          color: '#0B1F3A',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9,
        });
        marker.on('click', () => {
          setSelectedSchool(s);
        });
        marker.bindTooltip(`${s.name} (${s.qualityCategory || '-'} · ${s.qualityScore ?? '-'})`);
        marker.addTo(layer);
      }
    }
    if (coordsList.length > 0) {
      map.fitBounds(coordsList, { padding: [40, 40], maxZoom: 14 });
    }
  }, [schools]);

  const districts = Array.from(new Set(schools.map((s) => s.district))).sort();

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Peta Kualitas Sekolah Binaan</h2>
            <p className="mt-1 text-xs text-slate-600">
              Persebaran lokasi geografis sekolah binaan beserta indikator kategori mutu. Koordinat sekolah demonstrasi bersifat simulasi dan dapat diperbarui pada profil masing-masing sekolah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#16A34A] inline-block" /> Baik
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#EAB308] inline-block" /> Cukup
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#F97316] inline-block" /> Perlu Penguatan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#DC2626] inline-block" /> Prioritas Pendampingan
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Cari sekolah di peta"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NPSN sekolah..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            aria-label="Filter Kategori Mutu"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Kategori Mutu</option>
            <option value="Baik">Baik</option>
            <option value="Cukup">Cukup</option>
            <option value="Perlu Penguatan">Perlu Penguatan</option>
            <option value="Prioritas Pendampingan">Prioritas Pendampingan</option>
          </select>
          <select
            aria-label="Filter Kecamatan"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Kecamatan</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Filter Status Sekolah"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Status</option>
            <option value="Negeri">Negeri</option>
            <option value="Swasta">Swasta</option>
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-3">
          <div
            ref={mapContainerRef}
            data-testid="school-leaflet-map"
            className="h-[460px] w-full rounded-lg overflow-hidden z-10"
          />
          {selectedSchool && (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F5F7FB] p-4">
              <div>
                <p className="text-sm font-bold text-[#0B1F3A]">{selectedSchool.name}</p>
                <p className="text-xs text-slate-600">
                  {selectedSchool.address} · {selectedSchool.status} · Koordinat:{' '}
                  <span className="font-mono-num">
                    {selectedSchool.latitude ?? '-'}, {selectedSchool.longitude ?? '-'}
                  </span>
                </p>
                <p className="mt-1 text-xs">
                  Mutu: <strong className="font-mono-num">{selectedSchool.qualityScore ?? 0}</strong> ({selectedSchool.qualityCategory})
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedSchool.latitude !== null && selectedSchool.longitude !== null && (
                  <a
                    href={`https://www.openstreetmap.org/directions?to=${selectedSchool.latitude},${selectedSchool.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Navigasi</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onOpenSchool(selectedSchool.id)}
                  className="rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
                >
                  Buka Profil Sekolah
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 flex flex-col max-h-[580px]">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">
            Daftar Sekolah ({schools.length})
          </h3>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {schools.map((s) => (
              <div key={s.id} className="py-3 flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSchool(s);
                      if (mapRef.current && s.latitude !== null && s.longitude !== null) {
                        mapRef.current.setView([s.latitude, s.longitude], 14);
                      }
                    }}
                    className="text-left text-xs font-bold text-[#0B1F3A] hover:text-[#9A6B00]"
                  >
                    {s.name}
                  </button>
                  <StatusText status={s.qualityCategory || 'Cukup'} />
                </div>
                <p className="text-[11px] text-slate-500">
                  {s.district} · {s.status} · Skor: <span className="font-mono-num">{s.qualityScore ?? 0}</span>
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenSchool(s.id)}
                    className="text-[11px] font-semibold text-[#0B1F3A] hover:underline"
                  >
                    Lihat Profil
                  </button>
                  {s.latitude !== null && s.longitude !== null ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono-num">
                      <MapPin className="h-3 w-3" /> {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Koordinat belum diisi</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
