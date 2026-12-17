import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  Image as ImageIcon,
  Layers,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Book,
  BrandAlign,
  BrandAspectRatio,
  BrandObjectFit,
  BrandSizePreset,
  BuildingAssetItem,
  HomeAppearancePayload,
  HomeAppearanceSettings,
  HomeBannerSlide,
  LogoPlacementConfig,
  LogoPlacementKey,
  MediaAssetCategory,
  MediaAssetItem,
  SiteBrandingPayload,
  SiteBrandingSettings,
} from '../types';
import {
  checkMediaAssetUsage,
  MEDIA_CATEGORY_LABELS,
  validateImageFile,
} from '../utils/mediaStorage';
import { formatUkuranFile } from '../utils/formatters';

/* =====================================================================
 * 1. ADMIN HOME APPEARANCE TAB (Foto & Banner Beranda Pemustaka)
 * ===================================================================== */
interface AdminHomeAppearanceTabProps {
  settings: HomeAppearanceSettings;
  mediaAssets: MediaAssetItem[];
  onUploadMedia: (file: File, category: MediaAssetCategory, name?: string) => Promise<MediaAssetItem>;
  onSaveDraft: (draft: HomeAppearancePayload) => Promise<void>;
  onPublish: (payload: HomeAppearancePayload) => Promise<void>;
}

export function AdminHomeAppearanceTab({
  settings,
  mediaAssets,
  onUploadMedia,
  onSaveDraft,
  onPublish,
}: AdminHomeAppearanceTabProps) {
  const [draft, setDraft] = useState<HomeAppearancePayload>(() => ({
    heroImageUrl: settings.draft.heroImageUrl || '',
    heroCaption: settings.draft.heroCaption || '',
    heroEyebrow: settings.draft.heroEyebrow || '',
    showCarousel: Boolean(settings.draft.showCarousel),
    slides: [...(settings.draft.slides || [])].sort((a, b) => a.order - b.order),
  }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);

  const homeMedia = useMemo(
    () => mediaAssets.filter((m) => m.category === 'foto_beranda' || m.category === 'header'),
    [mediaAssets]
  );

  const activeSlides = useMemo(
    () => draft.slides.filter((s) => s.isActive).sort((a, b) => a.order - b.order),
    [draft.slides]
  );

  const handleHeroFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const asset = await onUploadMedia(file, 'foto_beranda', `Hero Beranda - ${file.name}`);
      setDraft((prev) => ({ ...prev, heroImageUrl: asset.downloadUrl }));
      setNotice('Foto hero berhasil diunggah ke Firebase Storage. Klik Simpan Draft atau Publikasikan.');
    } catch (uploadErr) {
      setError(uploadErr instanceof Error ? uploadErr.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const handleSlideFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const asset = await onUploadMedia(file, 'foto_beranda', `Banner Slide - ${file.name}`);
      const nextSlide: HomeBannerSlide = {
        id: `sld_${Date.now().toString(36)}`,
        imageUrl: asset.downloadUrl,
        title: 'Banner Baru Tatang Lib',
        description: 'Jelajahi koleksi pilihan dan fitur literasi terbaru.',
        caption: '',
        order: draft.slides.length,
        isActive: true,
      };
      setDraft((prev) => ({ ...prev, slides: [...prev.slides, nextSlide], showCarousel: true }));
      setNotice('Slide banner baru ditambahkan.');
    } catch (uploadErr) {
      setError(uploadErr instanceof Error ? uploadErr.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const moveSlide = (index: number, delta: number) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draft.slides.length) return;
    const next = [...draft.slides];
    const [item] = next.splice(index, 1);
    next.splice(nextIdx, 0, item);
    setDraft({
      ...draft,
      slides: next.map((s, idx) => ({ ...s, order: idx })),
    });
  };

  const previewSlide =
    draft.showCarousel && activeSlides.length > 0
      ? activeSlides[previewIdx % activeSlides.length]
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740] inline-flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#0284C7]" />
            Tampilan Foto &amp; Banner Beranda
          </h2>
          <p className="text-xs text-slate-500">
            Status: <strong>{settings.status === 'published' ? 'Dipublikasikan' : 'Memiliki Draft'}</strong> · Pemustaka hanya melihat versi yang sudah dipublikasikan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setError(null);
              try {
                await onSaveDraft(draft);
                setNotice('Draft tampilan beranda berhasil disimpan.');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Gagal menyimpan draft.');
              } finally {
                setSaving(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] text-xs font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmPublish(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Publikasikan ke Beranda
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Live Preview */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1]">
            <Eye className="w-3.5 h-3.5" /> Preview Hero / Carousel Beranda Pemustaka
          </span>
          {activeSlides.length > 1 && draft.showCarousel && (
            <div className="flex gap-1">
              {activeSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPreviewIdx(idx)}
                  className={`w-6 h-1.5 rounded-full ${idx === previewIdx % activeSlides.length ? 'bg-[#0284C7]' : 'bg-slate-200'}`}
                />
              ))}
            </div>
          )}
        </div>
        <div className="relative rounded-xl overflow-hidden border border-[#DCE7EE] h-52 bg-[#EFF7FC]">
          {(previewSlide?.imageUrl || draft.heroImageUrl) ? (
            <img
              src={previewSlide?.imageUrl || draft.heroImageUrl}
              alt="Preview Beranda"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
              Belum ada gambar beranda
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2740]/85 via-[#0F2740]/40 to-transparent p-4 text-white">
            {previewSlide ? (
              <>
                <p className="font-semibold text-sm">{previewSlide.title}</p>
                <p className="text-xs text-slate-100/90">{previewSlide.description}</p>
              </>
            ) : (
              <p className="text-xs font-mono text-[#EFF7FC]">{draft.heroCaption || 'Ruang Baca Tatang Lib'}</p>
            )}
          </div>
        </div>
      </div>

      {/* Hero Section Controls */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-[#0F2740]">Gambar Utama Hero Section</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#EFF7FC] border border-[#CBE0EE] text-[#0369A1] font-semibold cursor-pointer hover:bg-[#E0F2FE]">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Mengunggah...' : 'Unggah Foto Hero Baru'}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleHeroFile} className="sr-only" />
            </label>
            <p className="text-[11px] text-slate-500">Format PNG/JPG/WebP/GIF · Maksimal 5 MB · Tersimpan di Firebase Storage</p>
            {draft.heroImageUrl && (
              <button
                type="button"
                onClick={() => setDraft({ ...draft, heroImageUrl: '' })}
                className="text-[#B91C1C] font-semibold hover:underline"
              >
                Kosongkan Gambar Hero
              </button>
            )}
            {homeMedia.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <p className="font-semibold text-slate-600">Pilih dari Media Library:</p>
                <div className="flex flex-wrap gap-2">
                  {homeMedia.slice(0, 8).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, heroImageUrl: m.downloadUrl })}
                      className={`w-14 h-10 rounded overflow-hidden border-2 ${draft.heroImageUrl === m.downloadUrl ? 'border-[#0284C7]' : 'border-[#DCE7EE]'}`}
                      title={m.name}
                    >
                      <img src={m.downloadUrl} alt={m.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-slate-500">Teks Eyebrow Hero</span>
              <input
                value={draft.heroEyebrow || ''}
                onChange={(e) => setDraft({ ...draft, heroEyebrow: e.target.value })}
                placeholder="Perpustakaan Digital & Ruang Baca Daring"
                className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-500">Keterangan Foto Hero</span>
              <input
                value={draft.heroCaption}
                onChange={(e) => setDraft({ ...draft, heroCaption: e.target.value })}
                placeholder="Ruang Baca Tatang Lib · Akses Daring 24 Jam"
                className="w-full px-3 py-1.5 border border-[#CBE0EE] rounded-lg"
              />
            </label>
            <label className="flex items-center gap-2 font-medium text-[#0F2740]">
              <input
                type="checkbox"
                checked={draft.showCarousel}
                onChange={(e) => setDraft({ ...draft, showCarousel: e.target.checked })}
              />
              Aktifkan Carousel Banner di Beranda Pemustaka
            </label>
          </div>
        </div>
      </div>

      {/* Carousel Slides */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0F2740]">Daftar Slide Banner / Carousel ({draft.slides.length})</h3>
            <p className="text-[11px] text-slate-500">Atur urutan, judul, deskripsi, dan status aktif setiap gambar.</p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer hover:bg-[#0369A1]">
            <Plus className="w-3.5 h-3.5" />
            Unggah Slide Banner
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleSlideFile} className="sr-only" />
          </label>
        </div>

        {draft.slides.length === 0 ? (
          <p className="text-slate-500 py-4 text-center border border-dashed border-[#CBE0EE] rounded-xl">
            Belum ada slide carousel tambahan. Unggah gambar untuk menampilkan banner bergulir pada beranda.
          </p>
        ) : (
          <div className="space-y-3">
            {draft.slides.map((sl, idx) => (
              <div key={sl.id} className="border border-[#DCE7EE] rounded-xl p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-[#FAF6EE]/40">
                <div className="md:col-span-3 h-24 rounded-lg overflow-hidden border border-[#DCE7EE] bg-white">
                  <img src={sl.imageUrl} alt={sl.title} className="w-full h-full object-cover" />
                </div>
                <div className="md:col-span-6 space-y-2">
                  <input
                    value={sl.title}
                    onChange={(e) => {
                      const next = [...draft.slides];
                      next[idx] = { ...sl, title: e.target.value };
                      setDraft({ ...draft, slides: next });
                    }}
                    placeholder="Judul banner"
                    className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg bg-white font-semibold"
                  />
                  <input
                    value={sl.description}
                    onChange={(e) => {
                      const next = [...draft.slides];
                      next[idx] = { ...sl, description: e.target.value };
                      setDraft({ ...draft, slides: next });
                    }}
                    placeholder="Deskripsi singkat banner"
                    className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                  />
                </div>
                <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
                  <label className="inline-flex items-center gap-1 mr-1">
                    <input
                      type="checkbox"
                      checked={sl.isActive}
                      onChange={(e) => {
                        const next = [...draft.slides];
                        next[idx] = { ...sl, isActive: e.target.checked };
                        setDraft({ ...draft, slides: next });
                      }}
                    />
                    Aktif
                  </label>
                  <button type="button" onClick={() => moveSlide(idx, -1)} disabled={idx === 0} className="p-1.5 rounded border border-[#DCE7EE] bg-white disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => moveSlide(idx, 1)} disabled={idx === draft.slides.length - 1} className="p-1.5 rounded border border-[#DCE7EE] bg-white disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, slides: draft.slides.filter((x) => x.id !== sl.id) })}
                    className="p-1.5 rounded border border-red-200 bg-red-50 text-[#B91C1C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {confirmPublish && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-[#0F2740]">Publikasikan Tampilan Beranda?</h3>
            <p className="text-xs text-slate-600">
              Gambar hero dan slide banner aktif akan langsung tampil pada halaman Beranda pemustaka.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmPublish(false)} className="px-4 py-2 text-xs border border-[#CBE0EE] rounded-lg">Batal</button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmPublish(false);
                  setSaving(true);
                  try {
                    await onPublish(draft);
                    setNotice('Tampilan beranda berhasil dipublikasikan ke pemustaka!');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg"
              >
                Ya, Publikasikan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * 2. ADMIN SITE BRANDING TAB (Logo, Header & Penempatan Fleksibel)
 * ===================================================================== */
const PLACEMENT_META: Record<LogoPlacementKey, { label: string; desc: string }> = {
  sidebar: { label: 'Sidebar Navigasi', desc: 'Tampilan brand di bagian atas panel sidebar kiri.' },
  topbar: { label: 'Header / Top Bar', desc: 'Tampilan di bilah header ramping bagian atas halaman.' },
  login: { label: 'Halaman Login & Daftar', desc: 'Panel visual pada halaman Masuk Anggota, Daftar, dan Admin.' },
  hero: { label: 'Hero Section Beranda', desc: 'Area sambutan utama di bagian atas beranda pemustaka.' },
  footer: { label: 'Footer Bawah', desc: 'Bilah footer identitas platform di bagian bawah setiap halaman.' },
};

interface AdminSiteBrandingTabProps {
  settings: SiteBrandingSettings;
  mediaAssets: MediaAssetItem[];
  onUploadMedia: (file: File, category: MediaAssetCategory, name?: string) => Promise<MediaAssetItem>;
  onSaveDraft: (draft: SiteBrandingPayload) => Promise<void>;
  onPublish: (payload: SiteBrandingPayload) => Promise<void>;
}

export function AdminSiteBrandingTab({
  settings,
  mediaAssets,
  onUploadMedia,
  onSaveDraft,
  onPublish,
}: AdminSiteBrandingTabProps) {
  const [draft, setDraft] = useState<SiteBrandingPayload>(() =>
    JSON.parse(JSON.stringify(settings.draft)) as SiteBrandingPayload
  );
  const [uploading, setUploading] = useState<'logo' | 'header' | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);

  const logoAssets = useMemo(() => mediaAssets.filter((m) => m.category === 'logo'), [mediaAssets]);
  const headerAssets = useMemo(() => mediaAssets.filter((m) => m.category === 'header' || m.category === 'foto_beranda'), [mediaAssets]);

  const handleUpload = async (kind: 'logo' | 'header', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setUploading(kind);
    setError(null);
    try {
      const cat: MediaAssetCategory = kind === 'logo' ? 'logo' : 'header';
      const item = await onUploadMedia(file, cat, `${kind === 'logo' ? 'Logo' : 'Header'} - ${file.name}`);
      if (kind === 'logo') setDraft((prev) => ({ ...prev, logoUrl: item.downloadUrl }));
      else setDraft((prev) => ({ ...prev, headerImageUrl: item.downloadUrl }));
      setNotice(`${kind === 'logo' ? 'Logo' : 'Gambar header'} berhasil diunggah.`);
    } catch (uploadErr) {
      setError(uploadErr instanceof Error ? uploadErr.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(null);
    }
  };

  const updatePlacement = (key: LogoPlacementKey, patch: Partial<LogoPlacementConfig>) => {
    setDraft((prev) => ({
      ...prev,
      placements: {
        ...prev.placements,
        [key]: { ...prev.placements[key], ...patch },
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740] inline-flex items-center gap-2">
            <Palette className="w-5 h-5 text-[#0284C7]" />
            Logo, Header &amp; Identitas Website
          </h2>
          <p className="text-xs text-slate-500">
            Atur logo, banner header, visibilitas, ukuran, rasio, dan penempatan fleksibel di setiap area website.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setError(null);
              try {
                await onSaveDraft(draft);
                setNotice('Draft identitas website berhasil disimpan.');
              } finally {
                setSaving(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] text-xs font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmPublish(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Publikasikan Identitas
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Brand Assets Upload Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F2740]">Logo Website</h3>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-[#CBE0EE] bg-[#EFF7FC] flex items-center justify-center overflow-hidden shrink-0">
              {draft.logoUrl ? (
                <img src={draft.logoUrl} alt="Preview Logo" className="w-full h-full object-contain p-1" />
              ) : (
                <span className="text-[10px] text-slate-400 text-center px-1">Logo Bawaan</span>
              )}
            </div>
            <div className="space-y-2 flex-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading === 'logo' ? 'Mengunggah...' : 'Unggah Logo'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => handleUpload('logo', e)} className="sr-only" />
              </label>
              {draft.logoUrl && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, logoUrl: '' })}
                  className="block text-[#B91C1C] font-semibold hover:underline"
                >
                  Kembali ke Logo SVG Bawaan
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                  placeholder="Nama Brand"
                  className="px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg"
                />
                <input
                  value={draft.brandTagline}
                  onChange={(e) => setDraft({ ...draft, brandTagline: e.target.value })}
                  placeholder="Tagline"
                  className="px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg"
                />
              </div>
            </div>
          </div>
          {logoAssets.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {logoAssets.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, logoUrl: m.downloadUrl })}
                  className={`w-10 h-10 rounded border-2 overflow-hidden bg-[#EFF7FC] ${draft.logoUrl === m.downloadUrl ? 'border-[#0284C7]' : 'border-[#DCE7EE]'}`}
                >
                  <img src={m.downloadUrl} alt={m.name} className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F2740]">Gambar Header / Banner Utama</h3>
          <div className="h-20 rounded-xl border border-[#CBE0EE] bg-[#EFF7FC] overflow-hidden flex items-center justify-center">
            {draft.headerImageUrl ? (
              <img src={draft.headerImageUrl} alt="Preview Header" className="w-full h-full object-cover" />
            ) : (
              <span className="text-[11px] text-slate-400">Belum ada gambar header khusus</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading === 'header' ? 'Mengunggah...' : 'Unggah Gambar Header'}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => handleUpload('header', e)} className="sr-only" />
            </label>
            {draft.headerImageUrl && (
              <button
                type="button"
                onClick={() => setDraft({ ...draft, headerImageUrl: '' })}
                className="text-[#B91C1C] font-semibold hover:underline"
              >
                Hapus Header
              </button>
            )}
          </div>
          {headerAssets.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {headerAssets.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, headerImageUrl: m.downloadUrl })}
                  className={`w-14 h-9 rounded border-2 overflow-hidden ${draft.headerImageUrl === m.downloadUrl ? 'border-[#0284C7]' : 'border-[#DCE7EE]'}`}
                >
                  <img src={m.downloadUrl} alt={m.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Placement Matrix */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-[#0F2740]">Penempatan &amp; Visibilitas per Area Website</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(Object.keys(PLACEMENT_META) as LogoPlacementKey[]).map((key) => {
            const p = draft.placements[key];
            return (
              <div key={key} className="border border-[#DCE7EE] rounded-xl p-4 space-y-3 bg-[#FAF6EE]/40">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#0F2740]">{PLACEMENT_META[key].label}</p>
                    <p className="text-[11px] text-slate-500">{PLACEMENT_META[key].desc}</p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#0369A1] shrink-0">
                    <input
                      type="checkbox"
                      checked={p.enabled}
                      onChange={(e) => updatePlacement(key, { enabled: e.target.checked })}
                    />
                    Aktif
                  </label>
                </div>

                {p.enabled && (
                  <div className="space-y-2 pt-2 border-t border-[#E6DEC8]">
                    <div className="flex flex-wrap gap-3">
                      <label className="inline-flex items-center gap-1">
                        <input type="checkbox" checked={p.showLogo} onChange={(e) => updatePlacement(key, { showLogo: e.target.checked })} />
                        Logo
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <input type="checkbox" checked={p.showBrandText} onChange={(e) => updatePlacement(key, { showBrandText: e.target.checked })} />
                        Teks Nama
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <input type="checkbox" checked={p.showHeaderImage} onChange={(e) => updatePlacement(key, { showHeaderImage: e.target.checked })} />
                        Banner Header
                      </label>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Posisi</span>
                        <select value={p.align} onChange={(e) => updatePlacement(key, { align: e.target.value as BrandAlign })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded bg-white">
                          <option value="left">Kiri</option>
                          <option value="center">Tengah</option>
                          <option value="right">Kanan</option>
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Ukuran</span>
                        <select value={p.size} onChange={(e) => updatePlacement(key, { size: e.target.value as BrandSizePreset })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded bg-white">
                          <option value="sm">Kecil</option>
                          <option value="md">Sedang</option>
                          <option value="lg">Besar</option>
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Rasio</span>
                        <select value={p.aspectRatio} onChange={(e) => updatePlacement(key, { aspectRatio: e.target.value as BrandAspectRatio })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded bg-white">
                          <option value="square">1:1</option>
                          <option value="wide">Lebar</option>
                          <option value="auto">Otomatis</option>
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Tampilan</span>
                        <select value={p.objectFit} onChange={(e) => updatePlacement(key, { objectFit: e.target.value as BrandObjectFit })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded bg-white">
                          <option value="contain">Contain</option>
                          <option value="cover">Cover</option>
                        </select>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {confirmPublish && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-[#0F2740]">Publikasikan Identitas Visual?</h3>
            <p className="text-xs text-slate-600">
              Logo, gambar header, dan pengaturan penempatan terbaru akan langsung diterapkan pada seluruh area website Tatang Lib.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmPublish(false)} className="px-4 py-2 text-xs border border-[#CBE0EE] rounded-lg">Batal</button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmPublish(false);
                  setSaving(true);
                  try {
                    await onPublish(draft);
                    setNotice('Logo & header website berhasil dipublikasikan!');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg"
              >
                Ya, Publikasikan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * 3. UNIFIED MEDIA LIBRARY TAB (Pengelolaan Aset dan Media)
 * ===================================================================== */
interface AdminMediaLibraryTabProps {
  mediaAssets: MediaAssetItem[];
  books: Book[];
  homeAppearance: HomeAppearanceSettings;
  siteBranding: SiteBrandingSettings;
  buildingAssets: BuildingAssetItem[];
  onUploadMedia: (file: File, category: MediaAssetCategory, name?: string) => Promise<MediaAssetItem>;
  onReplaceMediaFile: (asset: MediaAssetItem, file: File) => Promise<void>;
  onDeleteMedia: (asset: MediaAssetItem) => Promise<void>;
}

export function AdminMediaLibraryTab({
  mediaAssets,
  books,
  homeAppearance,
  siteBranding,
  buildingAssets,
  onUploadMedia,
  onReplaceMediaFile,
  onDeleteMedia,
}: AdminMediaLibraryTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | MediaAssetCategory>('all');
  const [uploadCategory, setUploadCategory] = useState<MediaAssetCategory>('foto_beranda');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    asset: MediaAssetItem;
    usages: ReturnType<typeof checkMediaAssetUsage>;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaAssets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (q && !`${a.name} ${a.fileName} ${MEDIA_CATEGORY_LABELS[a.category]}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [mediaAssets, categoryFilter, search]);

  const usageById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof checkMediaAssetUsage>>();
    mediaAssets.forEach((a) => {
      map.set(a.id, checkMediaAssetUsage(a, { books, homeAppearance, siteBranding, buildingAssets }));
    });
    return map;
  }, [mediaAssets, books, homeAppearance, siteBranding, buildingAssets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F2740] inline-flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#0284C7]" />
            Pengelolaan Aset &amp; Media
          </h2>
          <p className="text-xs text-slate-500">
            Seluruh gambar tersimpan di Firebase Storage dengan metadata terorganisasi di Firestore dan pemeriksaan penggunaan sebelum hapus.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value as MediaAssetCategory)}
            className="px-2.5 py-2 border border-[#CBE0EE] rounded-lg bg-white"
          >
            {(Object.entries(MEDIA_CATEGORY_LABELS) as Array<[MediaAssetCategory, string]>).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0284C7] text-white font-semibold cursor-pointer hover:bg-[#0369A1]">
            <Upload className="w-3.5 h-3.5" />
            {busy ? 'Mengunggah...' : 'Unggah Aset Baru'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                setBusy(true);
                setError(null);
                try {
                  await onUploadMedia(f, uploadCategory, f.name);
                  setNotice(`Aset "${f.name}" berhasil diunggah ke kategori ${MEDIA_CATEGORY_LABELS[uploadCategory]}.`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Gagal mengunggah.');
                } finally {
                  setBusy(false);
                }
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 rounded-lg font-semibold ${categoryFilter === 'all' ? 'bg-[#0284C7] text-white' : 'bg-white border border-[#DCE7EE] text-[#0F2740]'}`}
        >
          Semua ({mediaAssets.length})
        </button>
        {(Object.entries(MEDIA_CATEGORY_LABELS) as Array<[MediaAssetCategory, string]>).map(([k, v]) => {
          const count = mediaAssets.filter((a) => a.category === k).length;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setCategoryFilter(k)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${categoryFilter === k ? 'bg-[#0284C7] text-white' : 'bg-white border border-[#DCE7EE] text-[#0F2740]'}`}
            >
              {v} ({count})
            </button>
          );
        })}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama file / aset..."
          className="ml-auto px-3 py-1.5 border border-[#CBE0EE] rounded-lg bg-white min-w-[200px]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-[#CBE0EE] rounded-2xl p-10 text-center text-xs text-slate-500">
          Belum ada aset pada filter ini. Unggah sampul buku, foto beranda, logo, header, atau tekstur 3D.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {filtered.map((a) => {
            const usages = usageById.get(a.id) || [];
            return (
              <div key={a.id} className="bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden flex flex-col">
                <div className="h-36 bg-[#EFF7FC] flex items-center justify-center overflow-hidden border-b border-[#DCE7EE]">
                  <img src={a.downloadUrl} alt={a.name} className="w-full h-full object-contain p-2" referrerPolicy="no-referrer" />
                </div>
                <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#E6DEC8] text-[10px] font-semibold text-[#0F2740]">
                      {MEDIA_CATEGORY_LABELS[a.category]}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">{formatUkuranFile(a.fileSizeBytes)}</span>
                  </div>
                  <p className="font-semibold text-[#0F2740] truncate">{a.name}</p>
                  {usages.length > 0 ? (
                    <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                      Digunakan di {usages.length} tempat ({usages.map((u) => u.label).slice(0, 2).join(', ')}{usages.length > 2 ? '...' : ''})
                    </p>
                  ) : (
                    <p className="text-[10px] text-emerald-700">Belum terikat halaman aktif</p>
                  )}
                  <div className="mt-auto pt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(a.downloadUrl);
                        setNotice(`URL aset "${a.name}" disalin.`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#CBE0EE] bg-[#EFF7FC] text-[#0369A1] font-semibold"
                    >
                      <Copy className="w-3 h-3" /> Salin URL
                    </button>
                    <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DCE7EE] bg-white text-[#0F2740] font-semibold cursor-pointer">
                      <RefreshCw className="w-3 h-3" /> Ganti
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="sr-only"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          setBusy(true);
                          try {
                            await onReplaceMediaFile(a, f);
                            setNotice(`File untuk aset "${a.name}" berhasil diperbarui.`);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Gagal mengganti file.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ asset: a, usages })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 bg-red-50 text-[#B91C1C] font-semibold ml-auto"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#0F2740]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#CBE0EE] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#0F2740]">Hapus Aset Media?</h3>
                <p className="text-xs text-slate-600">
                  Aset <strong>{deleteTarget.asset.name}</strong> akan dihapus permanen dari daftar media dan Firebase Storage.
                </p>
                {deleteTarget.usages.length > 0 && (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-[11px] text-[#B91C1C] space-y-1">
                    <p className="font-semibold">Peringatan: Aset ini masih digunakan di:</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {deleteTarget.usages.slice(0, 6).map((u, i) => (
                        <li key={i}>{u.area}: {u.label}</li>
                      ))}
                    </ul>
                    <p>Ganti gambar pada halaman tersebut terlebih dahulu agar tampilan tidak rusak.</p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-xs border border-[#CBE0EE] rounded-lg">Batal</button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteTarget.asset;
                  setDeleteTarget(null);
                  await onDeleteMedia(target);
                  setNotice(`Aset "${target.name}" telah dihapus.`);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg"
              >
                Tetap Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
