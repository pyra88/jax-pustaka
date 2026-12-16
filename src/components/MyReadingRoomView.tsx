import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Package,
  Palette,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MemberInventoryItem,
  MemberReadingRoom,
  PlacedDecoration,
  RoomDecorationItem,
  RoomTheme,
} from '../types';
import { safeImageUrl } from '../utils/phaseTwo';
import { isDecorationUnlocked } from '../utils/phaseThree';
import { RoomDecorationSvg } from './RoomDecorationSvg';

interface MyReadingRoomViewProps {
  ownerName: string;
  currentLevel: number;
  decorations: RoomDecorationItem[];
  themes: RoomTheme[];
  inventory: MemberInventoryItem[];
  earnedBadgeIds: Set<string>;
  savedRoom: MemberReadingRoom | null;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onSaveRoom: (room: {
    roomName: string;
    themeId: string;
    isPublic: boolean;
    placements: PlacedDecoration[];
  }) => Promise<void>;
}

const DEFAULT_STARTER_PLACEMENTS: PlacedDecoration[] = [
  { instanceId: 'init_win', decorationId: 'deco_window_arch', x: 50, y: 28, scale: 1.15, rotation: 0, zIndex: 1 },
  { instanceId: 'init_cur', decorationId: 'deco_curtain_cream', x: 50, y: 29, scale: 1.15, rotation: 0, zIndex: 2 },
  { instanceId: 'init_shelf', decorationId: 'deco_shelf_tall', x: 18, y: 48, scale: 1.05, rotation: 0, zIndex: 3 },
  { instanceId: 'init_rug', decorationId: 'deco_rug_sky', x: 50, y: 80, scale: 1.35, rotation: 0, zIndex: 2 },
  { instanceId: 'init_desk', decorationId: 'deco_desk_oak', x: 56, y: 66, scale: 1.1, rotation: 0, zIndex: 5 },
  { instanceId: 'init_chair', decorationId: 'deco_chair_blue', x: 38, y: 69, scale: 0.95, rotation: 0, zIndex: 4 },
  { instanceId: 'init_plant', decorationId: 'deco_plant_monstera', x: 82, y: 58, scale: 1.0, rotation: 0, zIndex: 4 },
];

export function MyReadingRoomView({
  ownerName,
  currentLevel,
  decorations,
  themes,
  inventory,
  earnedBadgeIds,
  savedRoom,
  isSignedIn,
  onRequireLogin,
  onSaveRoom,
}: MyReadingRoomViewProps) {
  const [editMode, setEditMode] = useState(false);
  const [panelTab, setPanelTab] = useState<'none' | 'inventory' | 'theme'>('none');
  const [roomName, setRoomName] = useState(savedRoom?.roomName || `Ruang Baca ${ownerName}`);
  const [themeId, setThemeId] = useState(savedRoom?.themeId || themes[0]?.id || 'theme_cream_sky');
  const [isPublic, setIsPublic] = useState(savedRoom?.isPublic ?? false);
  const [placements, setPlacements] = useState<PlacedDecoration[]>(
    savedRoom?.placements?.length ? savedRoom.placements : DEFAULT_STARTER_PLACEMENTS
  );
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string } | null>(null);

  useEffect(() => {
    if (savedRoom) {
      setRoomName(savedRoom.roomName || `Ruang Baca ${ownerName}`);
      setThemeId(savedRoom.themeId || themes[0]?.id || 'theme_cream_sky');
      setIsPublic(Boolean(savedRoom.isPublic));
      setPlacements(savedRoom.placements?.length ? savedRoom.placements : DEFAULT_STARTER_PLACEMENTS);
    }
  }, [savedRoom, ownerName, themes]);

  const decoById = useMemo(() => new Map(decorations.map((d) => [d.id, d])), [decorations]);
  const activeTheme = useMemo(
    () => themes.find((t) => t.id === themeId) || themes[0],
    [themes, themeId]
  );
  const selectedPlacement = placements.find((p) => p.instanceId === selectedInstanceId) || null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode || !dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(90, Math.max(14, ((e.clientY - rect.top) / rect.height) * 100));
    const id = dragRef.current.id;
    setPlacements((prev) => prev.map((p) => (p.instanceId === id ? { ...p, x, y } : p)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const addItemToRoom = (item: RoomDecorationItem) => {
    const check = isDecorationUnlocked(item, currentLevel, inventory, earnedBadgeIds);
    if (!check.unlocked) return;
    if (placements.length >= 40) {
      setFeedback('Maksimal 40 dekorasi di dalam ruangan.');
      return;
    }
    const inst: PlacedDecoration = {
      instanceId: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      decorationId: item.id,
      x: 50 + Math.round((Math.random() - 0.5) * 20),
      y: item.category === 'jendela' || item.category === 'lukisan' || item.category === 'jam' ? 30 : 62,
      scale: item.defaultScale || 1,
      rotation: 0,
      zIndex: placements.length + 1,
    };
    setPlacements((prev) => [...prev, inst]);
    setSelectedInstanceId(inst.instanceId);
    setEditMode(true);
    setFeedback(`"${item.name}" ditambahkan ke ruangan. Geser untuk mengatur posisi!`);
  };

  const updateSelected = (patch: Partial<PlacedDecoration>) => {
    if (!selectedInstanceId) return;
    setPlacements((prev) =>
      prev.map((p) => (p.instanceId === selectedInstanceId ? { ...p, ...patch } : p))
    );
  };

  const removeSelected = () => {
    if (!selectedInstanceId) return;
    setPlacements((prev) => prev.filter((p) => p.instanceId !== selectedInstanceId));
    setSelectedInstanceId(null);
  };

  const handleSave = async () => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveRoom({
        roomName: roomName.trim().slice(0, 80) || `Ruang Baca ${ownerName}`,
        themeId,
        isPublic,
        placements,
      });
      setEditMode(false);
      setFeedback('Tata letak My Reading Room berhasil disimpan!');
    } finally {
      setSaving(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-12 text-center space-y-4">
        <Armchair className="w-10 h-10 text-[#0284C7] mx-auto" />
        <h2 className="text-xl font-semibold text-[#0F2740]">Masuk untuk Mengakses My Reading Room</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Dekorasi ruang baca virtual pribadi Anda dengan furnitur hangat, tanaman hias, lampu meja, dan hadiah kenaikan level!
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0369A1] text-white"
        >
          Masuk Sekarang
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* Header Controls */}
      <div className="border-b border-[#CBE0EE] pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Ruang Baca Virtual Pribadi · Level {currentLevel}
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740] flex items-center gap-2">
            {roomName}
          </h2>
          <p className="text-xs text-slate-600">
            Pemilik: <strong>{ownerName}</strong> ·{' '}
            {isPublic ? 'Dapat dilihat anggota lain' : 'Ruang pribadi'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditMode((v) => !v);
              setSelectedInstanceId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              editMode
                ? 'bg-[#0369A1] text-white border-[#0369A1]'
                : 'bg-white text-[#0F2740] border-[#CBE0EE] hover:bg-[#EFF7FC]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editMode ? 'Mode Edit Aktif' : 'Edit Room'}
          </button>

          <button
            type="button"
            onClick={() => setPanelTab((t) => (t === 'inventory' ? 'none' : 'inventory'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              panelTab === 'inventory'
                ? 'bg-[#E0F2FE] text-[#0369A1] border-[#0284C7]'
                : 'bg-white text-[#0F2740] border-[#CBE0EE] hover:bg-[#EFF7FC]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Inventory
          </button>

          <button
            type="button"
            onClick={() => setPanelTab((t) => (t === 'theme' ? 'none' : 'theme'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              panelTab === 'theme'
                ? 'bg-[#E0F2FE] text-[#0369A1] border-[#0284C7]'
                : 'bg-white text-[#0F2740] border-[#CBE0EE] hover:bg-[#EFF7FC]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Change Theme
          </button>

          <button
            type="button"
            onClick={() => {
              setPlacements(DEFAULT_STARTER_PLACEMENTS);
              setSelectedInstanceId(null);
              setFeedback('Tata letak dikembalikan ke susunan awal (klik Save Changes untuk menyimpan).');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#CBE0EE] bg-[#FAF6EE] text-[#0F2740] hover:bg-[#F3ECDE]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Layout
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-900 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Cozy Interactive Room Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`${panelTab === 'none' ? 'xl:col-span-12' : 'xl:col-span-8'} space-y-4`}>
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onClick={() => {
              if (editMode) setSelectedInstanceId(null);
            }}
            className={`relative w-full aspect-[16/9] min-h-[340px] rounded-3xl overflow-hidden border-2 shadow-md select-none touch-none ${
              editMode ? 'border-[#0284C7] ring-2 ring-[#BAE6FD]' : 'border-[#CBE0EE]'
            }`}
            style={{ backgroundColor: activeTheme?.wallColor || '#FAF4E8' }}
          >
            {/* Cozy Wall Accent Panel + Baseboard */}
            <div
              className="absolute inset-x-0 top-0 h-[62%]"
              style={{
                background: `linear-gradient(180deg, ${activeTheme?.wallColor || '#FAF4E8'} 0%, ${activeTheme?.wallAccentColor || '#DCEEF8'} 100%)`,
              }}
            />
            {/* Warm Window Glow */}
            <div
              className="absolute top-[6%] left-[34%] w-[32%] h-[42%] rounded-full blur-3xl opacity-55 pointer-events-none"
              style={{ backgroundColor: activeTheme?.windowGlow || '#E0F2FE' }}
            />
            {/* Wooden Baseboard */}
            <div
              className="absolute inset-x-0 top-[60%] h-3"
              style={{ backgroundColor: activeTheme?.floorTrimColor || '#B8976F' }}
            />
            {/* Floor Planks */}
            <div
              className="absolute inset-x-0 bottom-0 h-[39%]"
              style={{
                backgroundColor: activeTheme?.floorColor || '#DFC7A7',
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(110,79,50,0.08) 0px, rgba(110,79,50,0.08) 2px, transparent 2px, transparent 28px)',
              }}
            />

            {/* Mode indicator */}
            <div className="absolute top-3 left-3 z-50 px-3 py-1 rounded-full bg-white/85 backdrop-blur-xs border border-[#CBE0EE] text-[11px] font-medium text-[#0F2740]">
              {editMode
                ? 'Seret furnitur untuk memindahkan posisi · Klik item untuk atur ukuran & rotasi'
                : `✨ ${roomName}`}
            </div>

            {/* Placed Decorations */}
            {placements.map((pl) => {
              const item = decoById.get(pl.decorationId);
              if (!item) return null;
              const isSelected = editMode && selectedInstanceId === pl.instanceId;
              return (
                <div
                  key={pl.instanceId}
                  onPointerDown={(e) => {
                    if (!editMode) return;
                    e.stopPropagation();
                    dragRef.current = { id: pl.instanceId };
                    setSelectedInstanceId(pl.instanceId);
                  }}
                  onClick={(e) => {
                    if (!editMode) return;
                    e.stopPropagation();
                    setSelectedInstanceId(pl.instanceId);
                  }}
                  style={{
                    left: `${pl.x}%`,
                    top: `${pl.y}%`,
                    zIndex: pl.zIndex,
                    transform: `translate(-50%, -50%) scale(${pl.scale}) rotate(${pl.rotation}deg)`,
                  }}
                  className={`absolute transition-shadow ${
                    editMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                  } ${isSelected ? 'ring-2 ring-[#0284C7] rounded-xl bg-white/30' : ''}`}
                  title={editMode ? `Geser: ${item.name}` : item.name}
                >
                  {item.imageUrl && safeImageUrl(item.imageUrl) ? (
                    <img
                      src={safeImageUrl(item.imageUrl)}
                      alt={item.name}
                      draggable={false}
                      className="w-24 h-24 object-contain drop-shadow-md pointer-events-none"
                    />
                  ) : (
                    <RoomDecorationSvg
                      artworkKey={item.artworkKey}
                      colorAccent={item.colorAccent}
                      className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-md pointer-events-none"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected Object Fine Controls */}
          {editMode && selectedPlacement && (
            <div className="bg-white border border-[#CBE0EE] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#0F2740]">
                  {decoById.get(selectedPlacement.decorationId)?.name || 'Dekorasi'}
                </p>
                <p className="text-[11px] text-slate-500">Atur ukuran, rotasi, atau hapus objek</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-slate-600">Ukuran</span>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.05}
                    value={selectedPlacement.scale}
                    onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
                  />
                  <span className="font-mono w-8">{selectedPlacement.scale.toFixed(1)}x</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateSelected({
                      rotation: Math.max(-30, selectedPlacement.rotation - 10),
                    })
                  }
                  className="p-1.5 rounded-lg border border-[#CBE0EE] hover:bg-[#EFF7FC]"
                  title="Putar kiri"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelected({
                      rotation: Math.min(30, selectedPlacement.rotation + 10),
                    })
                  }
                  className="p-1.5 rounded-lg border border-[#CBE0EE] hover:bg-[#EFF7FC]"
                  title="Putar kanan"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={removeSelected}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          )}

          {/* Room Identity Bar */}
          <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Nama Ruang Baca
              </label>
              <input
                type="text"
                maxLength={80}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full max-w-sm px-3 py-1.5 text-xs bg-[#FAF6EE] border border-[#CBE0EE] rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsPublic((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border ${
                isPublic
                  ? 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]'
                  : 'bg-[#FAF6EE] text-slate-700 border-[#DCE7EE]'
              }`}
            >
              {isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {isPublic ? 'Tampil untuk Anggota Lain' : 'Hanya Saya (Privat)'}
            </button>
          </div>
        </div>

        {/* Right Side Panel: Inventory OR Theme */}
        {panelTab !== 'none' && (
          <aside className="xl:col-span-4 bg-white border border-[#CBE0EE] rounded-2xl p-5 space-y-4 max-h-[600px] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#DCE7EE] pb-3">
              <h3 className="text-base font-semibold text-[#0F2740]">
                {panelTab === 'inventory' ? 'Inventory Dekorasi' : 'Pilih Tema Ruangan'}
              </h3>
              <button type="button" onClick={() => setPanelTab('none')}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {panelTab === 'inventory' ? (
              <div className="grid grid-cols-2 gap-3">
                {decorations
                  .filter((d) => d.isActive)
                  .map((item) => {
                    const check = isDecorationUnlocked(
                      item,
                      currentLevel,
                      inventory,
                      earnedBadgeIds
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!check.unlocked}
                        onClick={() => addItemToRoom(item)}
                        className={`text-left rounded-xl border p-3 space-y-2 transition-colors ${
                          check.unlocked
                            ? 'bg-[#FAF6EE]/70 border-[#CBE0EE] hover:border-[#0284C7] hover:bg-[#EFF7FC] cursor-pointer'
                            : 'bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="h-16 flex items-center justify-center">
                          {item.imageUrl && safeImageUrl(item.imageUrl) ? (
                            <img
                              src={safeImageUrl(item.imageUrl)}
                              alt={item.name}
                              className="h-14 object-contain"
                            />
                          ) : (
                            <RoomDecorationSvg
                              artworkKey={item.artworkKey}
                              colorAccent={item.colorAccent}
                              className="w-16 h-16"
                            />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[#0F2740] line-clamp-1">
                            {item.name}
                          </p>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            {!check.unlocked && <Lock className="w-3 h-3 shrink-0" />}
                            <span className="line-clamp-1">{check.reason}</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            ) : (
              <div className="space-y-3">
                {themes
                  .filter((t) => t.isActive)
                  .map((t) => {
                    const active = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        className={`w-full text-left rounded-xl border p-3.5 space-y-2 transition-colors ${
                          active
                            ? 'border-[#0284C7] bg-[#EFF7FC]'
                            : 'border-[#DCE7EE] bg-white hover:border-[#0284C7]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#0F2740]">{t.name}</span>
                          {active && <Check className="w-4 h-4 text-[#0369A1]" />}
                        </div>
                        <div className="flex h-6 rounded-lg overflow-hidden border border-black/10">
                          <span className="flex-1" style={{ backgroundColor: t.wallColor }} />
                          <span className="flex-1" style={{ backgroundColor: t.wallAccentColor }} />
                          <span className="flex-1" style={{ backgroundColor: t.floorColor }} />
                          <span className="w-6" style={{ backgroundColor: t.floorTrimColor }} />
                        </div>
                        <p className="text-[11px] text-slate-600">{t.description}</p>
                      </button>
                    );
                  })}
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
