import { useMemo, useState } from 'react';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  Heart,
  History,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { storage } from '../firebase';
import { COVER_PRESETS } from '../seedBooks';
import { getDefaultDateWindow } from '../seedPhaseTwo';
import type {
  BadgeCategory,
  BadgeColorTone,
  BadgeDefinition,
  BadgeIconName,
  BadgeRuleType,
  Book,
  BookOfTheWeek,
  BookRecommendation,
  BookReservation,
  CategoryConfig,
  ChallengeParticipant,
  ChallengeRewardType,
  ChallengeType,
  DailyQuote,
  FavoriteItem,
  Loan,
  ReadingChallenge,
  RecommendationEvent,
  RecommendationGroupType,
  UserBadge,
} from '../types';
import { formatTanggalId } from '../utils/formatters';
import {
  BADGE_CATEGORY_LABELS,
  BADGE_RULE_LABELS,
  CHALLENGE_TYPE_LABELS,
  findOverlappingBookOfWeek,
  getBookOfWeekPeriodInfo,
  normalizeSlug,
  QUOTE_CATEGORIES,
  safeImageUrl,
} from '../utils/phaseTwo';
import { todayIsoDate } from '../utils/readingStats';
import { BadgeGlyph } from './BadgesView';
import { BookCoverImage } from './BookCoverImage';

/* =====================================================================
 * 6. ADMIN: REKOMENDASI BUKU
 * ===================================================================== */
export function AdminRecommendationsTab({
  books,
  recommendations,
  recEvents,
  onSaveRecommendation,
  onDeleteRecommendation,
  onToggleRecommendation,
}: {
  books: Book[];
  recommendations: BookRecommendation[];
  recEvents: RecommendationEvent[];
  onSaveRecommendation: (data: {
    id?: string;
    bookId: string;
    groupTitle: string;
    groupType: RecommendationGroupType;
    reason: string;
    startDate: string;
    endDate: string;
    sortOrder: number;
    isActive: boolean;
  }) => Promise<void>;
  onDeleteRecommendation: (id: string) => Promise<void>;
  onToggleRecommendation: (rec: BookRecommendation) => Promise<void>;
}) {
  const { monthStart, monthEnd } = getDefaultDateWindow();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookId, setBookId] = useState(books[0]?.id || '');
  const [groupTitle, setGroupTitle] = useState('Pilihan Kurator Bulan Ini');
  const [groupType, setGroupType] = useState<RecommendationGroupType>('featured');
  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(monthEnd);
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const topOpened = useMemo(() => {
    const counts = new Map<string, { title: string; opens: number; favs: number; dismisses: number }>();
    recEvents.forEach((ev) => {
      const curr = counts.get(ev.bookId) || { title: ev.bookTitle, opens: 0, favs: 0, dismisses: 0 };
      if (ev.action === 'open') curr.opens += 1;
      else if (ev.action === 'favorite') curr.favs += 1;
      else if (ev.action === 'dismiss') curr.dismisses += 1;
      counts.set(ev.bookId, curr);
    });
    return Array.from(counts.values())
      .sort((a, b) => b.opens - a.opens)
      .slice(0, 6);
  }, [recEvents]);

  const resetForm = () => {
    setEditingId(null);
    setBookId(books[0]?.id || '');
    setGroupTitle('Pilihan Kurator Bulan Ini');
    setGroupType('featured');
    setReason('');
    setStartDate(monthStart);
    setEndDate(monthEnd);
    setSortOrder(recommendations.length + 1);
    setIsActive(true);
  };

  const startEdit = (rec: BookRecommendation) => {
    setEditingId(rec.id);
    setBookId(rec.bookId);
    setGroupTitle(rec.groupTitle);
    setGroupType(rec.groupType);
    setReason(rec.reason);
    setStartDate(rec.startDate);
    setEndDate(rec.endDate);
    setSortOrder(rec.sortOrder);
    setIsActive(rec.isActive);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookId || !reason.trim() || !groupTitle.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      await onSaveRecommendation({
        id: editingId || undefined,
        bookId,
        groupTitle: groupTitle.trim(),
        groupType,
        reason: reason.trim(),
        startDate,
        endDate,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      });
      setMsg(editingId ? 'Rekomendasi diperbarui.' : 'Rekomendasi baru ditambahkan.');
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const totalClicks = recommendations.reduce((sum, r) => sum + (r.clickCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Kurasi Aktif</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">
            {recommendations.filter((r) => r.isActive).length}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Klik Kurasi</p>
          <p className="text-2xl font-semibold font-mono text-[#0369A1] mt-1">{totalClicks}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Interaksi</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">{recEvents.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Klik Favorit dari Rec</p>
          <p className="text-2xl font-semibold font-mono text-[#B91C1C] mt-1">
            {recEvents.filter((e) => e.action === 'favorite').length}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#0F2740]">
            {editingId ? 'Edit Rekomendasi Kurasi' : 'Tambah Rekomendasi Manual (Unggulan)'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-600 hover:underline">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Pilih Buku</label>
            <select
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.category})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Nama Kelompok / Tema</label>
            <input
              required
              maxLength={100}
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Tipe Kelompok</label>
            <select
              value={groupType}
              onChange={(e) => setGroupType(e.target.value as RecommendationGroupType)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              <option value="featured">Unggulan</option>
              <option value="category">Kategori</option>
              <option value="theme">Tema Khusus</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[#0F2740]">Alasan / Deskripsi Rekomendasi</label>
          <textarea
            required
            rows={2}
            maxLength={400}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Jelaskan singkat mengapa buku ini direkomendasikan..."
            className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Mulai</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Berakhir</label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F2740]">Urutan</label>
            <input
              type="number"
              min={0}
              max={1000}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[#0F2740] pb-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Aktif ditampilkan
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambahkan Rekomendasi'}
          </button>
          {msg && <span className="text-xs text-emerald-700 font-medium">{msg}</span>}
        </div>
      </form>

      {/* Curated List Table */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE] text-[#0F2740]">
            <tr>
              <th className="py-3 px-4 font-semibold">Buku &amp; Kelompok</th>
              <th className="py-3 px-4 font-semibold">Periode</th>
              <th className="py-3 px-4 font-semibold">Urutan</th>
              <th className="py-3 px-4 font-semibold">Klik</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2F7]">
            {recommendations.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  Belum ada rekomendasi manual yang ditambahkan admin. Rekomendasi otomatis tetap berjalan dari aktivitas anggota.
                </td>
              </tr>
            ) : (
              recommendations
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((rec) => {
                  const book = bookMap.get(rec.bookId);
                  return (
                    <tr key={rec.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F2740]">{book?.title || rec.bookId}</p>
                        <p className="text-slate-500">{rec.groupTitle}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {rec.startDate} – {rec.endDate}
                      </td>
                      <td className="py-3 px-4 font-mono">{rec.sortOrder}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#0369A1]">
                        {rec.clickCount}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onToggleRecommendation(rec)}
                          className={`px-2 py-0.5 rounded font-medium ${
                            rec.isActive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {rec.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(rec)}
                            className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecommendation(rec.id)}
                            className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
            )}
          </tbody>
        </table>
      </div>

      {/* Top Opened Books from Recommendation */}
      {topOpened.length > 0 && (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0F2740]">
            Buku Paling Sering Dibuka dari Rekomendasi (Anonim)
          </h4>
          <div className="divide-y divide-[#EBF2F7] text-xs">
            {topOpened.map((item) => (
              <div key={item.title} className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-medium text-[#0F2740]">{item.title}</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {item.opens} buka · {item.favs} fav · {item.dismisses} lewati
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * 7. ADMIN: READING CHALLENGE
 * ===================================================================== */
export function AdminChallengesTab({
  challenges,
  participants,
  badges,
  categories,
  onSaveChallenge,
  onDeleteChallenge,
  onToggleArchiveChallenge,
  onToggleActiveChallenge,
  onSeedDefaultChallenges,
}: {
  challenges: ReadingChallenge[];
  participants: ChallengeParticipant[];
  badges: BadgeDefinition[];
  categories: CategoryConfig[];
  onSaveChallenge: (data: Omit<ReadingChallenge, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteChallenge: (id: string) => Promise<void>;
  onToggleArchiveChallenge: (c: ReadingChallenge) => Promise<void>;
  onToggleActiveChallenge: (c: ReadingChallenge) => Promise<void>;
  onSeedDefaultChallenges: () => Promise<void>;
}) {
  const { monthStart, monthEnd } = getDefaultDateWindow();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_PRESETS[0].url);
  const [challengeType, setChallengeType] = useState<ChallengeType>('books_completed');
  const [targetValue, setTargetValue] = useState(3);
  const [targetCategory, setTargetCategory] = useState('');
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(monthEnd);
  const [rewardType, setRewardType] = useState<ChallengeRewardType>('xp');
  const [rewardLabel, setRewardLabel] = useState('150 XP');
  const [rewardXp, setRewardXp] = useState(150);
  const [rewardBadgeId, setRewardBadgeId] = useState('');
  const [requiresClaim, setRequiresClaim] = useState(true);
  const [eligibilityNote, setEligibilityNote] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const byChal = new Map<string, { total: number; done: number }>();
    participants.forEach((p) => {
      const curr = byChal.get(p.challengeId) || { total: 0, done: 0 };
      curr.total += 1;
      if (p.status === 'completed' || p.status === 'claimed') curr.done += 1;
      byChal.set(p.challengeId, curr);
    });
    const totalDone = participants.filter(
      (p) => p.status === 'completed' || p.status === 'claimed'
    ).length;
    const rate = participants.length > 0 ? Math.round((totalDone / participants.length) * 100) : 0;
    let popularName = '—';
    let maxP = 0;
    challenges.forEach((c) => {
      const count = byChal.get(c.id)?.total || 0;
      if (count > maxP) {
        maxP = count;
        popularName = c.title;
      }
    });
    return { byChal, totalDone, rate, pending: Math.max(0, participants.length - totalDone), popularName };
  }, [challenges, participants]);

  const handleCoverUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    setMsg(null);
    try {
      const path = `challenges/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const sRef = storageRef(storage, path);
      await uploadBytes(sRef, file);
      const url = await getDownloadURL(sRef);
      setCoverUrl(url);
      setMsg('Gambar sampul berhasil diunggah.');
    } catch {
      setMsg('Gagal mengunggah ke Firebase Storage. Gunakan preset atau URL gambar.');
    } finally {
      setUploadingCover(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCoverUrl(COVER_PRESETS[0].url);
    setChallengeType('books_completed');
    setTargetValue(3);
    setTargetCategory('');
    setStartDate(monthStart);
    setEndDate(monthEnd);
    setRewardType('xp');
    setRewardLabel('150 XP');
    setRewardXp(150);
    setRewardBadgeId('');
    setRequiresClaim(true);
    setEligibilityNote('');
    setIsActive(true);
  };

  const startEdit = (c: ReadingChallenge) => {
    setEditingId(c.id);
    setTitle(c.title);
    setDescription(c.description);
    setCoverUrl(c.coverUrl || COVER_PRESETS[0].url);
    setChallengeType(c.challengeType);
    setTargetValue(c.targetValue);
    setTargetCategory(c.targetCategory || '');
    setStartDate(c.startDate);
    setEndDate(c.endDate);
    setRewardType(c.rewardType);
    setRewardLabel(c.rewardLabel);
    setRewardXp(c.rewardXp);
    setRewardBadgeId(c.rewardBadgeId || '');
    setRequiresClaim(c.requiresClaim);
    setEligibilityNote(c.eligibilityNote || '');
    setIsActive(c.isActive);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      await onSaveChallenge({
        id: editingId || `chal_${normalizeSlug(title)}_${Date.now().toString(36)}`,
        title: title.trim(),
        description: description.trim(),
        coverUrl: coverUrl.trim(),
        challengeType,
        targetValue: Math.max(1, Number(targetValue) || 1),
        targetCategory: targetCategory.trim() || undefined,
        startDate,
        endDate,
        rewardType,
        rewardLabel: rewardLabel.trim() || `${rewardXp} XP`,
        rewardXp: Math.max(0, Number(rewardXp) || 0),
        rewardBadgeId: rewardBadgeId || undefined,
        requiresClaim,
        eligibilityNote: eligibilityNote.trim() || undefined,
        isActive,
        isArchived: false,
      });
      setMsg(editingId ? 'Challenge diperbarui.' : 'Challenge baru dibuat.');
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Peserta</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">{participants.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Persentase Selesai</p>
          <p className="text-2xl font-semibold font-mono text-emerald-700 mt-1">{stats.rate}%</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Belum Selesai</p>
          <p className="text-2xl font-semibold font-mono text-[#B91C1C] mt-1">{stats.pending}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Paling Populer</p>
          <p className="text-sm font-semibold text-[#0369A1] mt-2 truncate">{stats.popularName}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F2740]">
            {editingId ? 'Edit Reading Challenge' : 'Buat Reading Challenge Baru'}
          </h3>
          <div className="flex items-center gap-3">
            {challenges.length === 0 && (
              <button
                type="button"
                onClick={() => onSeedDefaultChallenges()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat 5 Template Awal
              </button>
            )}
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-600 hover:underline">
                Batal Edit
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            required
            maxLength={120}
            placeholder="Nama challenge (mis. Book Starter)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={challengeType}
            onChange={(e) => setChallengeType(e.target.value as ChallengeType)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(Object.keys(CHALLENGE_TYPE_LABELS) as ChallengeType[]).map((t) => (
              <option key={t} value={t}>
                {CHALLENGE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={2}
          maxLength={600}
          placeholder="Deskripsi tantangan..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <input
            type="number"
            min={1}
            max={100000}
            value={targetValue}
            onChange={(e) => setTargetValue(Number(e.target.value))}
            placeholder="Target"
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={targetCategory}
            onChange={(e) => setTargetCategory(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="">Kategori (opsional)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <select
            value={rewardType}
            onChange={(e) => setRewardType(e.target.value as ChallengeRewardType)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="xp">Hadiah XP</option>
            <option value="badge">Hadiah Badge</option>
            <option value="decor">Item Dekorasi</option>
          </select>
          <input
            maxLength={160}
            placeholder="Label hadiah"
            value={rewardLabel}
            onChange={(e) => setRewardLabel(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="number"
            min={0}
            max={10000}
            placeholder="XP"
            value={rewardXp}
            onChange={(e) => setRewardXp(Number(e.target.value))}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={rewardBadgeId}
            onChange={(e) => setRewardBadgeId(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="">Badge bonus (opsional)</option>
            {badges.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="flex items-center gap-2">
            <input
              maxLength={500}
              placeholder="URL sampul atau unggah file"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              className="flex-1 px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg cursor-pointer hover:bg-[#E0F2FE] whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {uploadingCover ? '...' : 'Upload'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleCoverUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <input
            maxLength={300}
            placeholder="Syarat keikutsertaan (opsional)"
            value={eligibilityNote}
            onChange={(e) => setEligibilityNote(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={requiresClaim} onChange={(e) => setRequiresClaim(e.target.checked)} />
            Wajib klaim hadiah
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Aktif
          </label>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Buat Challenge'}
          </button>
        </div>
        {msg && <p className="text-xs text-emerald-700 font-medium">{msg}</p>}
      </form>

      {/* Challenges List */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE]">
            <tr>
              <th className="py-3 px-4 font-semibold">Tantangan</th>
              <th className="py-3 px-4 font-semibold">Periode</th>
              <th className="py-3 px-4 font-semibold">Peserta / Selesai</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2F7]">
            {challenges.map((c) => {
              const s = stats.byChal.get(c.id) || { total: 0, done: 0 };
              return (
                <tr key={c.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#0F2740]">{c.title}</p>
                    <p className="text-slate-500">
                      {CHALLENGE_TYPE_LABELS[c.challengeType]} · Target {c.targetValue} · {c.rewardXp} XP
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {c.startDate} – {c.endDate}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    {s.total} peserta · <span className="text-emerald-700 font-semibold">{s.done} selesai</span>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onToggleActiveChallenge(c)}
                      className={`px-2 py-0.5 rounded font-medium ${
                        c.isArchived
                          ? 'bg-slate-200 text-slate-700'
                          : c.isActive
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {c.isArchived ? 'Diarsipkan' : c.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => startEdit(c)} className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onToggleArchiveChallenge(c)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded" title="Arsipkan/Aktifkan">
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onDeleteChallenge(c.id)} className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Participant Progress Monitor */}
      {participants.length > 0 && (
        <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#DCE7EE] bg-[#FAF6EE]">
            <h4 className="text-xs font-semibold text-[#0F2740]">Pantauan Progres Peserta</h4>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE]">
              <tr>
                <th className="py-2.5 px-4">Anggota</th>
                <th className="py-2.5 px-4">Challenge</th>
                <th className="py-2.5 px-4">Progres</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2F7]">
              {participants.slice(0, 40).map((p) => {
                const c = challenges.find((ch) => ch.id === p.challengeId);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-medium text-[#0F2740]">{p.userName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{c?.title || p.challengeId}</td>
                    <td className="py-2.5 px-4 font-mono">
                      {p.progressValue} / {p.targetValue}
                    </td>
                    <td className="py-2.5 px-4 capitalize font-medium text-[#0369A1]">
                      {p.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * 8. ADMIN: BADGE MANAGEMENT
 * ===================================================================== */
export function AdminBadgesTab({
  badges,
  userBadges,
  onSaveBadge,
  onDeleteBadge,
  onToggleBadge,
  onSeedDefaultBadges,
}: {
  badges: BadgeDefinition[];
  userBadges: UserBadge[];
  onSaveBadge: (data: Omit<BadgeDefinition, 'createdBy' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteBadge: (id: string) => Promise<void>;
  onToggleBadge: (b: BadgeDefinition) => Promise<void>;
  onSeedDefaultBadges: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [iconName, setIconName] = useState<BadgeIconName>('award');
  const [iconUrl, setIconUrl] = useState('');
  const [colorTone, setColorTone] = useState<BadgeColorTone>('blue');
  const [category, setCategory] = useState<BadgeCategory>('reading');
  const [ruleType, setRuleType] = useState<BadgeRuleType>('books_completed');
  const [targetValue, setTargetValue] = useState(1);
  const [rewardXp, setRewardXp] = useState(50);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const earnedCounts = useMemo(() => {
    const map = new Map<string, number>();
    userBadges.forEach((ub) => map.set(ub.badgeId, (map.get(ub.badgeId) || 0) + 1));
    return map;
  }, [userBadges]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setDescription('');
    setIconName('award');
    setIconUrl('');
    setColorTone('blue');
    setCategory('reading');
    setRuleType('books_completed');
    setTargetValue(1);
    setRewardXp(50);
    setIsActive(true);
  };

  const startEdit = (b: BadgeDefinition) => {
    setEditingId(b.id);
    setName(b.name);
    setCode(b.code);
    setDescription(b.description);
    setIconName(b.iconName);
    setIconUrl(b.iconUrl || '');
    setColorTone(b.colorTone);
    setCategory(b.category);
    setRuleType(b.ruleType);
    setTargetValue(b.targetValue);
    setRewardXp(b.rewardXp);
    setIsActive(b.isActive);
  };

  const handleIconUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const sRef = storageRef(storage, `badges/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
      await uploadBytes(sRef, file);
      setIconUrl(await getDownloadURL(sRef));
      setMsg('Ikon badge berhasil diunggah.');
    } catch {
      setMsg('Gagal mengunggah ikon ke Storage. Anda tetap bisa memakai ikon bawaan.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setSaving(true);
    setMsg(null);
    const resolvedCode = normalizeSlug(code || name);
    try {
      await onSaveBadge({
        id: editingId || `badge_${resolvedCode}`,
        code: resolvedCode,
        name: name.trim(),
        description: description.trim(),
        iconName,
        iconUrl: iconUrl.trim() || undefined,
        colorTone,
        category,
        ruleType,
        targetValue: Math.max(1, Number(targetValue) || 1),
        rewardXp: Math.max(0, Number(rewardXp) || 0),
        isActive,
      });
      setMsg(editingId ? 'Badge diperbarui.' : 'Badge baru dibuat.');
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F2740]">
            {editingId ? 'Edit Badge' : 'Buat Badge Baru'}
          </h3>
          <div className="flex items-center gap-3">
            {badges.length === 0 && (
              <button
                type="button"
                onClick={() => onSeedDefaultBadges()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat 7 Badge Awal
              </button>
            )}
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-600 hover:underline">
                Batal Edit
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            maxLength={100}
            placeholder="Nama badge"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            maxLength={64}
            placeholder="Kode unik (opsional)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg font-mono"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as BadgeCategory)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(Object.keys(BADGE_CATEGORY_LABELS) as BadgeCategory[]).map((c) => (
              <option key={c} value={c}>
                {BADGE_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={2}
          maxLength={400}
          placeholder="Deskripsi badge..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <select
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value as BadgeRuleType)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(Object.keys(BADGE_RULE_LABELS) as BadgeRuleType[]).map((r) => (
              <option key={r} value={r}>
                {BADGE_RULE_LABELS[r]}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={targetValue}
            onChange={(e) => setTargetValue(Number(e.target.value))}
            placeholder="Target"
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            type="number"
            min={0}
            value={rewardXp}
            onChange={(e) => setRewardXp(Number(e.target.value))}
            placeholder="Hadiah XP"
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={colorTone}
            onChange={(e) => setColorTone(e.target.value as BadgeColorTone)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="blue">Biru Muda</option>
            <option value="cream">Cream</option>
            <option value="red">Merah</option>
            <option value="emerald">Hijau</option>
            <option value="amber">Emas</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <select
            value={iconName}
            onChange={(e) => setIconName(e.target.value as BadgeIconName)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {(['book', 'award', 'trophy', 'flame', 'compass', 'star', 'sparkles', 'shield', 'crown', 'pen'] as BadgeIconName[]).map((ic) => (
              <option key={ic} value={ic}>
                Ikon: {ic}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload Ikon
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleIconUpload(e.target.files?.[0] || null)} />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Aktif
          </label>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Badge' : 'Buat Badge'}
          </button>
        </div>
        {msg && <p className="text-xs text-emerald-700 font-medium">{msg}</p>}
      </form>

      <div className="bg-white border border-[#DCE7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#EFF7FC] border-b border-[#CBE0EE]">
            <tr>
              <th className="py-3 px-4">Badge</th>
              <th className="py-3 px-4">Aturan</th>
              <th className="py-3 px-4">Diperoleh</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2F7]">
            {badges.map((b) => (
              <tr key={b.id}>
                <td className="py-3 px-4 flex items-center gap-2.5">
                  <BadgeGlyph iconName={b.iconName} className="w-4 h-4 text-[#0369A1]" />
                  <div>
                    <p className="font-semibold text-[#0F2740]">{b.name}</p>
                    <p className="text-slate-500 font-mono">{b.code} · +{b.rewardXp} XP</p>
                  </div>
                </td>
                <td className="py-3 px-4 text-slate-600">
                  {b.targetValue} {BADGE_RULE_LABELS[b.ruleType]}
                </td>
                <td className="py-3 px-4 font-mono font-semibold text-[#0369A1]">
                  {earnedCounts.get(b.id) || 0} anggota
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => onToggleBadge(b)}
                    className={`px-2 py-0.5 rounded font-medium ${
                      b.isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {b.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => startEdit(b)} className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => onDeleteBadge(b.id)} className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {userBadges.length > 0 && (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-2">
          <h4 className="text-xs font-semibold text-[#0F2740]">Riwayat Perolehan Badge Terbaru</h4>
          <div className="divide-y divide-[#EBF2F7] text-xs">
            {userBadges.slice(0, 15).map((ub) => (
              <div key={ub.id} className="py-2 flex items-center justify-between gap-4">
                <span>
                  <strong className="text-[#0F2740]">{ub.userName}</strong> meraih{' '}
                  <strong className="text-[#0369A1]">{ub.badgeName}</strong>
                </span>
                <span className="font-mono text-slate-500">{formatTanggalId(ub.earnedAt, true)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * 9. ADMIN: QUOTE OF THE DAY (Calendar + Validation + Top Saved + Image)
 * ===================================================================== */
const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function AdminQuotesTab({
  quotes,
  books,
  onSaveQuote,
  onDeleteQuote,
  onToggleQuote,
  onSeedDefaultQuotes,
}: {
  quotes: DailyQuote[];
  books: Book[];
  onSaveQuote: (data: {
    id?: string;
    text: string;
    author: string;
    sourceBookTitle?: string;
    sourceBookId?: string;
    sourceRef?: string;
    imageUrl?: string;
    category: string;
    scheduledDate?: string;
    isActive: boolean;
    isFeatured: boolean;
  }) => Promise<void>;
  onDeleteQuote: (id: string) => Promise<void>;
  onToggleQuote: (q: DailyQuote) => Promise<void>;
  onSeedDefaultQuotes: () => Promise<void>;
}) {
  const today = todayIsoDate();
  const nowDate = new Date();
  const [calYear, setCalYear] = useState(nowDate.getFullYear());
  const [calMonth, setCalMonth] = useState(nowDate.getMonth());
  const [listFilter, setListFilter] = useState<'all' | 'past' | 'upcoming' | 'evergreen'>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [category, setCategory] = useState<string>(QUOTE_CATEGORIES[1]);
  const [sourceBookId, setSourceBookId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const scheduledActiveMap = useMemo(() => {
    const map = new Map<string, DailyQuote>();
    quotes.forEach((q) => {
      if (q.isActive && q.scheduledDate) {
        map.set(q.scheduledDate, q);
      }
    });
    return map;
  }, [quotes]);

  const topSavedQuotes = useMemo(
    () =>
      quotes
        .slice()
        .sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0))
        .slice(0, 5),
    [quotes]
  );

  const filteredQuotes = useMemo(() => {
    return quotes
      .filter((q) => {
        if (listFilter === 'past') return Boolean(q.scheduledDate && q.scheduledDate < today);
        if (listFilter === 'upcoming') return Boolean(q.scheduledDate && q.scheduledDate >= today);
        if (listFilter === 'evergreen') return !q.scheduledDate;
        return true;
      })
      .sort((a, b) => (b.scheduledDate || '').localeCompare(a.scheduledDate || ''));
  }, [quotes, listFilter, today]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay(); // 0=Sun
    const offset = firstDay === 0 ? 6 : firstDay - 1; // Mon start
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < offset; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonth]);

  const resetForm = () => {
    setEditingId(null);
    setText('');
    setAuthor('');
    setSourceRef('');
    setImageUrl('');
    setCategory(QUOTE_CATEGORIES[1]);
    setSourceBookId('');
    setScheduledDate('');
    setIsFeatured(false);
    setIsActive(true);
  };

  const loadForEdit = (q: DailyQuote) => {
    setEditingId(q.id);
    setText(q.text);
    setAuthor(q.author);
    setSourceRef(q.sourceRef || '');
    setImageUrl(q.imageUrl || '');
    setCategory(q.category);
    setSourceBookId(q.sourceBookId || '');
    setScheduledDate(q.scheduledDate || '');
    setIsFeatured(q.isFeatured);
    setIsActive(q.isActive);
    setFeedback(null);
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingImg(true);
    setFeedback(null);
    try {
      const path = `quotes/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const sRef = storageRef(storage, path);
      await uploadBytes(sRef, file);
      const url = await getDownloadURL(sRef);
      setImageUrl(url);
      setFeedback({ type: 'ok', text: 'Gambar pendukung kutipan berhasil diunggah.' });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mengunggah gambar ke Firebase Storage. Anda tetap bisa mengisi URL gambar.',
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!text.trim() || !author.trim()) return;

    // Enforce 1 active main quote per scheduledDate
    if (isActive && scheduledDate) {
      const conflict = quotes.find(
        (q) => q.isActive && q.scheduledDate === scheduledDate && q.id !== editingId
      );
      if (conflict) {
        setFeedback({
          type: 'err',
          text: `Tanggal ${scheduledDate} sudah memiliki kutipan aktif ("${conflict.text.slice(0, 50)}..."). Nonaktifkan atau ubah tanggalnya terlebih dahulu.`,
        });
        return;
      }
    }

    setSaving(true);
    const linkedBook = books.find((b) => b.id === sourceBookId);
    try {
      await onSaveQuote({
        id: editingId || undefined,
        text: text.trim(),
        author: author.trim(),
        sourceRef: sourceRef.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        category: category.trim() || QUOTE_CATEGORIES[1],
        sourceBookId: linkedBook?.id,
        sourceBookTitle: linkedBook?.title,
        scheduledDate: scheduledDate || undefined,
        isFeatured,
        isActive,
      });
      setFeedback({
        type: 'ok',
        text: editingId ? 'Kutipan berhasil diperbarui.' : 'Kutipan baru berhasil ditambahkan.',
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan kutipan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSafeToggle = async (q: DailyQuote) => {
    setFeedback(null);
    if (!q.isActive && q.scheduledDate) {
      const conflict = quotes.find(
        (other) => other.id !== q.id && other.isActive && other.scheduledDate === q.scheduledDate
      );
      if (conflict) {
        setFeedback({
          type: 'err',
          text: `Tidak dapat mengaktifkan: tanggal ${q.scheduledDate} sudah memiliki kutipan aktif lain.`,
        });
        return;
      }
    }
    await onToggleQuote(q);
  };

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else setCalMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else setCalMonth((m) => m + 1);
  };

  const totalLikes = quotes.reduce((sum, q) => sum + (q.likeCount || 0), 0);

  return (
    <div className="space-y-6">
      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Kutipan</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">{quotes.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Terjadwal Aktif</p>
          <p className="text-2xl font-semibold font-mono text-[#0369A1] mt-1">
            {scheduledActiveMap.size}
          </p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Disimpan Anggota</p>
          <p className="text-2xl font-semibold font-mono text-[#B91C1C] mt-1">{totalLikes}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Kutipan Cadangan</p>
          <p className="text-2xl font-semibold font-mono text-emerald-700 mt-1">
            {quotes.filter((q) => q.isActive && !q.scheduledDate).length}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F2740]">
            {editingId ? 'Edit Quote of the Day' : 'Tambah / Jadwalkan Quote of the Day'}
          </h3>
          <div className="flex items-center gap-3">
            {quotes.length === 0 && (
              <button
                type="button"
                onClick={() => onSeedDefaultQuotes()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat 7 Kutipan Awal
              </button>
            )}
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-600 hover:underline">
                Batal Edit
              </button>
            )}
          </div>
        </div>

        <textarea
          required
          rows={2}
          maxLength={600}
          placeholder="Teks kutipan..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            maxLength={120}
            placeholder="Penulis / Tokoh (wajib sumber jelas)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <input
            maxLength={200}
            placeholder="Sumber / Referensi (mis. Judul karya, hal.)"
            value={sourceRef}
            onChange={(e) => setSourceRef(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            {QUOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <select
            value={sourceBookId}
            onChange={(e) => setSourceBookId(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
          >
            <option value="">Tautkan buku katalog (opsional)</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            title="Kosongkan untuk menjadi kutipan cadangan"
          />
          <div className="flex items-center gap-2">
            <input
              maxLength={500}
              placeholder="URL gambar pendukung (opsional)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {uploadingImg ? '...' : 'Upload'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            Jadikan Unggulan (Cadangan Utama)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Aktif ditayangkan
          </label>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan & Jadwalkan'}
          </button>
        </div>

        {feedback && (
          <p
            className={`text-xs font-medium flex items-center gap-1.5 ${
              feedback.type === 'err' ? 'text-[#B91C1C]' : 'text-emerald-700'
            }`}
          >
            {feedback.type === 'err' ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            {feedback.text}
          </p>
        )}
      </form>

      {/* Scheduling Calendar */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0369A1]" />
            <h4 className="text-sm font-semibold text-[#0F2740]">
              Kalender Penjadwalan Kutipan — {MONTH_NAMES_ID[calMonth]} {calYear}
            </h4>
          </div>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded border border-[#CBE0EE] hover:bg-[#EFF7FC]"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded border border-[#CBE0EE] hover:bg-[#EFF7FC]"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((cell, idx) => {
            if (!cell) return <div key={`empty_${idx}`} className="h-14" />;
            const planned = scheduledActiveMap.get(cell.iso);
            const isTodayCell = cell.iso === today;
            const isSelected = cell.iso === scheduledDate;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  if (planned) {
                    loadForEdit(planned);
                  } else {
                    setEditingId(null);
                    setScheduledDate(cell.iso);
                    setFeedback({
                      type: 'ok',
                      text: `Tanggal ${cell.iso} dipilih. Isi kutipan lalu simpan untuk menjadwalkan.`,
                    });
                  }
                }}
                className={`h-14 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'border-[#0369A1] bg-[#E0F2FE]'
                    : planned
                      ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50'
                      : 'border-[#EBF2F7] bg-[#FAF6EE]/60 hover:bg-[#EFF7FC]'
                }`}
              >
                <span
                  className={`text-[11px] font-mono font-semibold ${
                    isTodayCell ? 'text-[#B91C1C]' : 'text-[#0F2740]'
                  }`}
                >
                  {cell.day}
                </span>
                {planned ? (
                  <span className="text-[10px] leading-tight text-emerald-800 truncate font-medium">
                    {planned.category}
                  </span>
                ) : (
                  <span className="text-[9px] text-slate-400">Cadangan</span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-500">
          Klik tanggal kosong untuk menjadwalkan kutipan baru, atau klik tanggal hijau untuk mengedit kutipan yang sudah terjadwal. Satu tanggal hanya boleh memiliki 1 kutipan aktif.
        </p>
      </div>

      {/* Top Saved Quotes */}
      {topSavedQuotes.some((q) => q.likeCount > 0) && (
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0F2740]">
            Kutipan Paling Banyak Disimpan Anggota
          </h4>
          <div className="divide-y divide-[#EBF2F7] text-xs">
            {topSavedQuotes
              .filter((q) => q.likeCount > 0)
              .map((q) => (
                <div key={q.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-serif italic text-[#0F2740] truncate">&ldquo;{q.text}&rdquo;</p>
                    <p className="text-slate-500">— {q.author} · {q.category}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#B91C1C] shrink-0">
                    <Heart className="w-3.5 h-3.5 fill-[#B91C1C]" />
                    {q.likeCount}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Filter & List */}
      <div className="space-y-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E0F2FE]/80 border border-[#CBE0EE] rounded-lg">
          {(
            [
              { id: 'all', label: `Semua (${quotes.length})` },
              { id: 'past', label: 'Sudah Tayang' },
              { id: 'upcoming', label: 'Terjadwal' },
              { id: 'evergreen', label: 'Cadangan' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setListFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                listFilter === f.id ? 'bg-white text-[#0F2740] shadow-xs' : 'text-slate-600'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#EBF2F7]">
          {filteredQuotes.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              Tidak ada kutipan pada filter ini.
            </p>
          ) : (
            filteredQuotes.map((q) => (
              <div
                key={q.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-3 max-w-2xl">
                  {safeImageUrl(q.imageUrl) && (
                    <img
                      src={safeImageUrl(q.imageUrl)}
                      alt=""
                      className="w-12 h-12 rounded-md object-cover border border-[#DCE7EE] shrink-0"
                    />
                  )}
                  <div className="space-y-1">
                    <p className="font-serif italic text-sm text-[#0F2740]">&ldquo;{q.text}&rdquo;</p>
                    <p className="text-slate-600">
                      — {q.author} · {q.category}
                      {q.sourceRef ? ` · ${q.sourceRef}` : ''}
                      {q.scheduledDate ? ` · Jadwal: ${q.scheduledDate}` : ' · Cadangan'}
                      {q.isFeatured ? ' · Unggulan' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                    <Heart className="w-3.5 h-3.5 text-[#B91C1C]" />
                    {q.likeCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSafeToggle(q)}
                    className={`px-2 py-0.5 rounded font-medium ${
                      q.isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadForEdit(q)}
                    className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteQuote(q.id)}
                    className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 10. ADMIN: BOOK OF THE WEEK (Overlap Check + Preview + Audit Log)
 * ===================================================================== */
export function AdminBookOfWeekTab({
  books,
  items,
  favorites = [],
  loans = [],
  reservations = [],
  onSaveBookOfWeek,
  onDeleteBookOfWeek,
  onToggleBookOfWeek,
  onSeedDefaultBookOfWeek,
}: {
  books: Book[];
  items: BookOfTheWeek[];
  favorites?: FavoriteItem[];
  loans?: Loan[];
  reservations?: BookReservation[];
  onSaveBookOfWeek: (data: {
    id?: string;
    bookId: string;
    weekStartDate: string;
    weekEndDate: string;
    headline: string;
    curatorNote: string;
    highlightPoints: string[];
    isActive: boolean;
  }) => Promise<void>;
  onDeleteBookOfWeek: (id: string) => Promise<void>;
  onToggleBookOfWeek: (item: BookOfTheWeek) => Promise<void>;
  onSeedDefaultBookOfWeek: () => Promise<void>;
}) {
  const { weekStart, weekEnd } = getDefaultDateWindow();
  const today = todayIsoDate();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookId, setBookId] = useState(books[0]?.id || '');
  const [weekStartDate, setWeekStartDate] = useState(weekStart);
  const [weekEndDate, setWeekEndDate] = useState(weekEnd);
  const [headline, setHeadline] = useState('');
  const [curatorNote, setCuratorNote] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const selectedBook = bookMap.get(bookId) || null;

  const interactionStats = useMemo(() => {
    const favCount = new Map<string, number>();
    favorites.forEach((f) => favCount.set(f.bookId, (favCount.get(f.bookId) || 0) + 1));
    const loanCount = new Map<string, number>();
    loans.forEach((l) => loanCount.set(l.bookId, (loanCount.get(l.bookId) || 0) + 1));
    const resCount = new Map<string, number>();
    reservations.forEach((r) => resCount.set(r.bookId, (resCount.get(r.bookId) || 0) + 1));
    return { favCount, loanCount, resCount };
  }, [favorites, loans, reservations]);

  const totalViews = items.reduce((s, i) => s + (i.viewCount || 0), 0);
  const activeCount = items.filter((i) => i.isActive).length;
  const archiveCount = items.filter((i) => i.weekEndDate < today).length;

  const previewPoints = useMemo(
    () =>
      highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
    [highlightsText]
  );

  const resetForm = () => {
    setEditingId(null);
    setBookId(books[0]?.id || '');
    setWeekStartDate(weekStart);
    setWeekEndDate(weekEnd);
    setHeadline('');
    setCuratorNote('');
    setHighlightsText('');
    setIsActive(true);
    setShowPreview(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!bookMap.has(bookId)) {
      setFeedback({
        type: 'err',
        text: 'Buku yang dipilih tidak ditemukan dalam katalog aktif Tatang Lib.',
      });
      return;
    }
    if (!headline.trim() || !curatorNote.trim()) {
      setFeedback({ type: 'err', text: 'Judul sorotan dan alasan kurator wajib diisi.' });
      return;
    }
    if (weekEndDate < weekStartDate) {
      setFeedback({
        type: 'err',
        text: 'Tanggal selesai periode tidak boleh lebih awal dari tanggal mulai.',
      });
      return;
    }
    if (isActive) {
      const overlap = findOverlappingBookOfWeek(items, weekStartDate, weekEndDate, editingId);
      if (overlap) {
        setFeedback({
          type: 'err',
          text: `Periode bertabrakan dengan "${overlap.headline}" (${overlap.weekStartDate} – ${overlap.weekEndDate}). Nonaktifkan salah satu atau pilih rentang minggu berbeda.`,
        });
        return;
      }
    }

    setSaving(true);
    try {
      await onSaveBookOfWeek({
        id: editingId || undefined,
        bookId,
        weekStartDate,
        weekEndDate,
        headline: headline.trim(),
        curatorNote: curatorNote.trim(),
        highlightPoints: previewPoints,
        isActive,
      });
      setFeedback({
        type: 'ok',
        text: editingId
          ? 'Book of the Week diperbarui dan dicatat pada riwayat perubahan.'
          : 'Book of the Week berhasil dijadwalkan/dipublikasikan.',
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan Book of the Week.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSafeToggle = async (item: BookOfTheWeek) => {
    setFeedback(null);
    if (!item.isActive) {
      const overlap = findOverlappingBookOfWeek(
        items,
        item.weekStartDate,
        item.weekEndDate,
        item.id
      );
      if (overlap) {
        setFeedback({
          type: 'err',
          text: `Tidak dapat mengaktifkan: periode bertabrakan dengan "${overlap.headline}" (${overlap.weekStartDate} – ${overlap.weekEndDate}).`,
        });
        return;
      }
    }
    await onToggleBookOfWeek(item);
  };

  return (
    <div className="space-y-6">
      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Jadwal</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">{items.length}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Jadwal Aktif</p>
          <p className="text-2xl font-semibold font-mono text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Kunjungan</p>
          <p className="text-2xl font-semibold font-mono text-[#0369A1] mt-1">{totalViews}</p>
        </div>
        <div className="bg-white border border-[#DCE7EE] rounded-xl p-4">
          <p className="text-xs text-slate-500">Arsip Selesai</p>
          <p className="text-2xl font-semibold font-mono text-[#0F2740] mt-1">{archiveCount}</p>
        </div>
      </div>

      {/* Form + Preview */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE7EE] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F2740]">
            {editingId ? 'Edit Jadwal Book of the Week' : 'Tetapkan / Jadwalkan Book of the Week'}
          </h3>
          <div className="flex items-center gap-3">
            {items.length === 0 && (
              <button
                type="button"
                onClick={() => onSeedDefaultBookOfWeek()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat Contoh Minggu Ini
              </button>
            )}
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-slate-600 hover:underline">
                Batal Edit
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Buku dari Katalog</label>
            <select
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.availableCopies}/{b.totalCopies} tersedia)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Mulai Periode</label>
            <input
              type="date"
              required
              value={weekStartDate}
              onChange={(e) => setWeekStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Selesai Periode</label>
            <input
              type="date"
              required
              value={weekEndDate}
              onChange={(e) => setWeekEndDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
            />
          </div>
        </div>

        <input
          required
          maxLength={160}
          placeholder="Judul promosi / sorotan minggu ini"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />
        <textarea
          required
          rows={3}
          maxLength={1000}
          placeholder="Alasan pemilihan buku & deskripsi promosi..."
          value={curatorNote}
          onChange={(e) => setCuratorNote(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />
        <textarea
          rows={2}
          placeholder="Poin keunggulan / mengapa layak dibaca (pisahkan per baris, maks. 6 poin)"
          value={highlightsText}
          onChange={(e) => setHighlightsText(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
        />

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Aktif ditampilkan
          </label>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-[#0369A1] bg-[#EFF7FC] border border-[#CBE0EE] rounded-lg hover:bg-[#E0F2FE]"
          >
            <Eye className="w-3.5 h-3.5" />
            {showPreview ? 'Tutup Preview' : 'Lihat Preview'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Publikasikan'}
          </button>
        </div>

        {feedback && (
          <p
            className={`text-xs font-medium flex items-center gap-1.5 ${
              feedback.type === 'err' ? 'text-[#B91C1C]' : 'text-emerald-700'
            }`}
          >
            {feedback.type === 'err' ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            {feedback.text}
          </p>
        )}

        {/* Live Preview before Publish */}
        {showPreview && selectedBook && (
          <div className="mt-4 bg-[#0F2740] text-[#FAF6EE] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-3 md:col-span-2">
              <div className="w-24 sm:w-full aspect-[3/4] rounded-lg overflow-hidden border border-white/20 mx-auto">
                <BookCoverImage
                  src={selectedBook.coverUrl}
                  title={selectedBook.title}
                  author={selectedBook.author}
                />
              </div>
            </div>
            <div className="sm:col-span-9 md:col-span-10 space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#7DD3FC]">
                Preview Anggota · {weekStartDate} – {weekEndDate}
              </p>
              <h4 className="text-lg font-semibold">
                {headline.trim() || '(Judul sorotan belum diisi)'}
              </h4>
              <p className="text-xs text-[#E0F2FE]">
                <strong>{selectedBook.title}</strong> — {selectedBook.author} ({selectedBook.year})
                {selectedBook.publisher ? ` · ${selectedBook.publisher}` : ''}
              </p>
              <p className="text-xs text-[#E0F2FE]/90 whitespace-pre-line">
                {curatorNote.trim() || '(Catatan kurator belum diisi)'}
              </p>
              {previewPoints.length > 0 && (
                <ul className="text-xs space-y-1 text-[#BAE6FD]">
                  {previewPoints.map((pt, i) => (
                    <li key={i}>• {pt}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </form>

      {/* Schedule & Archive List with Stats + Change History */}
      <div className="bg-white border border-[#DCE7EE] rounded-xl divide-y divide-[#EBF2F7]">
        {items.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            Belum ada jadwal Book of the Week.
          </p>
        ) : (
          items
            .slice()
            .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate))
            .map((item) => {
              const b = bookMap.get(item.bookId);
              const info = getBookOfWeekPeriodInfo(item, today);
              const favs = interactionStats.favCount.get(item.bookId) || 0;
              const lns = interactionStats.loanCount.get(item.bookId) || 0;
              const rsv = interactionStats.resCount.get(item.bookId) || 0;
              return (
                <div key={item.id} className="p-4 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-slate-500">
                        <span>
                          {item.weekStartDate} – {item.weekEndDate}
                        </span>
                        <span className="inline-flex items-center gap-1 font-sans text-[#0369A1]">
                          <Clock className="w-3 h-3" />
                          {info.label}
                        </span>
                      </div>
                      <p className="font-semibold text-sm text-[#0F2740]">{item.headline}</p>
                      <p className="text-[#0369A1] font-medium">
                        {b ? b.title : `(Buku dihapus: ${item.bookId})`}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {item.viewCount} views · {favs} favorit · {lns} pinjaman · {rsv} reservasi
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSafeToggle(item)}
                        className={`px-2 py-0.5 rounded font-medium ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setBookId(item.bookId);
                          setWeekStartDate(item.weekStartDate);
                          setWeekEndDate(item.weekEndDate);
                          setHeadline(item.headline);
                          setCuratorNote(item.curatorNote);
                          setHighlightsText(item.highlightPoints.join('\n'));
                          setIsActive(item.isActive);
                          setFeedback(null);
                        }}
                        className="p-1.5 text-[#0369A1] hover:bg-[#EFF7FC] rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBookOfWeek(item.id)}
                        className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.changeHistory && item.changeHistory.length > 0 && (
                    <div className="bg-[#FAF6EE] border border-[#EBF2F7] rounded-lg p-3 space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2740]">
                        <History className="w-3 h-3 text-[#0284C7]" />
                        Riwayat Perubahan Admin
                      </p>
                      <ul className="space-y-0.5 text-[11px] text-slate-600">
                        {item.changeHistory.slice(0, 4).map((ch, idx) => (
                          <li key={idx} className="font-mono">
                            {ch.timestampIso.slice(0, 16).replace('T', ' ')} ·{' '}
                            <span className="font-sans font-medium text-[#0F2740]">
                              {ch.adminName}
                            </span>{' '}
                            — <span className="font-sans">{ch.summary}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}
