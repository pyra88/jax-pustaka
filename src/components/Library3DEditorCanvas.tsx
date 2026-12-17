import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  Compass,
  Grid,
  Move,
  Plus,
  RotateCw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  BookshelfBookLink,
  BuildingFacility,
  BuildingFloor,
  BuildingRoom,
  BuildingRoomCategory,
  LibraryBookshelf,
  LibraryBuilding,
} from '../types';
import { ROOM_CATEGORY_LABELS } from '../utils/phaseFour';
import {
  buildBookshelfGroup,
  buildFacilityGroup,
  createTileFloorTexture,
  detectSoftwareWebGL,
  disposeObjectTree,
  isWebGLAvailable,
} from '../utils/library3dHelpers';

export type EditorObjectKind = 'room' | 'shelf' | 'facility';

export interface SelectedEditorObject {
  kind: EditorObjectKind;
  id: string;
}

interface Library3DEditorCanvasProps {
  building: LibraryBuilding;
  floors: BuildingFloor[];
  rooms: BuildingRoom[];
  shelves: LibraryBookshelf[];
  facilities: BuildingFacility[];
  shelfLinks: BookshelfBookLink[];
  activeFloorId: string;
  onChangeFloor: (floorId: string) => void;
  onSaveRoom: (room: BuildingRoom) => Promise<void>;
  onDeleteRoom: (id: string) => Promise<void>;
  onSaveShelf: (shelf: LibraryBookshelf) => Promise<void>;
  onDeleteShelf: (id: string) => Promise<void>;
  onSaveFacility: (fac: BuildingFacility) => Promise<void>;
  onDeleteFacility: (id: string) => Promise<void>;
  onQuickAdd: (kind: EditorObjectKind) => Promise<void>;
}

const FACILITY_TYPES: Array<{ value: NonNullable<BuildingFacility['facilityType']>; label: string }> = [
  { value: 'meja', label: 'Meja Baca' },
  { value: 'kursi', label: 'Kursi' },
  { value: 'sofa', label: 'Sofa Santai' },
  { value: 'opac', label: 'Komputer OPAC' },
  { value: 'komputer', label: 'Komputer / Multimedia' },
  { value: 'layanan', label: 'Meja Layanan' },
  { value: 'tangga', label: 'Tangga' },
  { value: 'lift', label: 'Lift' },
  { value: 'lainnya', label: 'Fasilitas Lain' },
];

export function Library3DEditorCanvas({
  building,
  floors,
  rooms,
  shelves,
  facilities,
  shelfLinks,
  activeFloorId,
  onChangeFloor,
  onSaveRoom,
  onDeleteRoom,
  onSaveShelf,
  onDeleteShelf,
  onSaveFacility,
  onDeleteFacility,
  onQuickAdd,
}: Library3DEditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [selected, setSelected] = useState<SelectedEditorObject | null>(null);
  const [snapGrid, setSnapGrid] = useState(true);
  const [dragMode, setDragMode] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Local editable draft copy of selected object for smooth interactive editing
  const [roomDraft, setRoomDraft] = useState<BuildingRoom | null>(null);
  const [shelfDraft, setShelfDraft] = useState<LibraryBookshelf | null>(null);
  const [facDraft, setFacDraft] = useState<BuildingFacility | null>(null);

  const activeFloor = useMemo(
    () => floors.find((f) => f.id === activeFloorId) || floors[0] || null,
    [floors, activeFloorId]
  );

  const floorRooms = useMemo(
    () => (activeFloor ? rooms.filter((r) => r.floorId === activeFloor.id) : []),
    [rooms, activeFloor]
  );
  const floorShelves = useMemo(
    () => (activeFloor ? shelves.filter((s) => s.floorId === activeFloor.id) : []),
    [shelves, activeFloor]
  );
  const floorFacilities = useMemo(
    () => (activeFloor ? facilities.filter((f) => f.floorId === activeFloor.id) : []),
    [facilities, activeFloor]
  );

  // Sync draft when selection changes
  useEffect(() => {
    if (!selected) {
      setRoomDraft(null);
      setShelfDraft(null);
      setFacDraft(null);
      return;
    }
    if (selected.kind === 'room') {
      const found = rooms.find((r) => r.id === selected.id) || null;
      setRoomDraft(found ? { ...found } : null);
      setShelfDraft(null);
      setFacDraft(null);
    } else if (selected.kind === 'shelf') {
      const found = shelves.find((s) => s.id === selected.id) || null;
      setShelfDraft(found ? { ...found } : null);
      setRoomDraft(null);
      setFacDraft(null);
    } else {
      const found = facilities.find((f) => f.id === selected.id) || null;
      setFacDraft(found ? { ...found } : null);
      setRoomDraft(null);
      setShelfDraft(null);
    }
  }, [selected, rooms, shelves, facilities]);

  const effectiveRooms = useMemo(
    () => floorRooms.map((r) => (roomDraft && r.id === roomDraft.id ? roomDraft : r)),
    [floorRooms, roomDraft]
  );
  const effectiveShelves = useMemo(
    () => floorShelves.map((s) => (shelfDraft && s.id === shelfDraft.id ? shelfDraft : s)),
    [floorShelves, shelfDraft]
  );
  const effectiveFacilities = useMemo(
    () => floorFacilities.map((f) => (facDraft && f.id === facDraft.id ? facDraft : f)),
    [floorFacilities, facDraft]
  );

  const linkCountByShelf = useMemo(() => {
    const map = new Map<string, number>();
    shelfLinks.forEach((l) => map.set(l.shelfId, (map.get(l.shelfId) || 0) + 1));
    return map;
  }, [shelfLinks]);

  const saveDraftRef = useRef({
    snapGrid,
    dragMode,
    selected,
  });
  saveDraftRef.current = { snapGrid, dragMode, selected };

  useEffect(() => {
    if (!isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }
    const container = containerRef.current;
    if (!container || !activeFloor) return;

    const isSW = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = 430;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFF7FC');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 220);
    camera.position.set(16, 20, 22);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSW,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSW ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSW;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#E9DFCE', 1.35);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFF6E5', 1.15);
    sun.position.set(18, 28, 16);
    scene.add(sun);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSW;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 8;
    controls.maxDistance = 65;
    controls.target.set(0, 0, 0);
    controls.update();

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Base floor slab + grid helper for spatial orientation
    const slabW = Math.max(12, activeFloor.width || building.footprintWidth);
    const slabD = Math.max(10, activeFloor.depth || building.footprintDepth);
    const slabTex = createTileFloorTexture(activeFloor.floorColor || '#F3EBDC');
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(slabW, 0.35, slabD),
      new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.78 })
    );
    slab.position.y = -0.18;
    slab.receiveShadow = true;
    worldGroup.add(slab);

    const grid = new THREE.GridHelper(Math.max(slabW, slabD) + 4, Math.max(slabW, slabD) + 4, '#7CB9E8', '#CBD5E1');
    grid.position.y = 0.015;
    worldGroup.add(grid);

    const pickables: THREE.Object3D[] = [];

    // Rooms
    effectiveRooms.forEach((rm) => {
      const isSel = selected?.kind === 'room' && selected.id === rm.id;
      const g = new THREE.Group();
      g.userData = { kind: 'room', id: rm.id };
      g.position.set(rm.x, 0.03, rm.z);

      const zone = new THREE.Mesh(
        new THREE.BoxGeometry(rm.width, 0.08, rm.depth),
        new THREE.MeshStandardMaterial({
          color: isSel ? '#BAE6FD' : rm.color || '#E0F2FE',
          roughness: 0.65,
          transparent: true,
          opacity: isSel ? 0.92 : 0.72,
        })
      );
      zone.position.y = 0.04;
      g.add(zone);

      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(rm.width, 1.35, rm.depth)),
        new THREE.LineBasicMaterial({ color: isSel ? '#DC2626' : '#0284C7' })
      );
      outline.position.y = 0.68;
      g.add(outline);

      worldGroup.add(g);
      pickables.push(g);
    });

    // Shelves
    effectiveShelves.forEach((sh) => {
      const isSel = selected?.kind === 'shelf' && selected.id === sh.id;
      const g = buildBookshelfGroup(sh, linkCountByShelf.get(sh.id) || 0, isSel);
      g.position.set(sh.x, 0.02, sh.z);
      const ry = sh.rotationY || 0;
      g.rotation.y = Math.abs(ry) > 0 && Math.abs(ry) <= 6.29 && !Number.isInteger(ry) ? ry : (ry * Math.PI) / 180;
      g.userData = { kind: 'shelf', id: sh.id };
      worldGroup.add(g);
      pickables.push(g);
    });

    // Facilities
    effectiveFacilities.forEach((fac) => {
      const isSel = selected?.kind === 'facility' && selected.id === fac.id;
      const g = buildFacilityGroup(fac, isSel);
      g.position.set(fac.x, 0.02, fac.z);
      g.userData = { kind: 'facility', id: fac.id };
      worldGroup.add(g);
      pickables.push(g);
    });

    let rafId = 0;
    const renderOnce = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        renderer.render(scene, camera);
      });
    };
    controls.addEventListener('change', renderOnce);
    renderOnce();

    // Pointer pick + XZ plane drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    let dragging: { kind: EditorObjectKind; id: string; group: THREE.Object3D; offsetX: number; offsetZ: number } | null = null;

    const getPointerCoords = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findPickRoot = (obj: THREE.Object3D | null): THREE.Object3D | null => {
      let curr: THREE.Object3D | null = obj;
      while (curr) {
        if (curr.userData?.kind && curr.userData?.id) return curr;
        curr = curr.parent;
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      getPointerCoords(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, true);
      if (hits.length === 0) return;
      const root = findPickRoot(hits[0].object);
      if (!root) return;
      const kind = root.userData.kind as EditorObjectKind;
      const id = root.userData.id as string;
      setSelected({ kind, id });

      if (saveDraftRef.current.dragMode && raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        controls.enabled = false;
        dragging = {
          kind,
          id,
          group: root,
          offsetX: root.position.x - hitPoint.x,
          offsetZ: root.position.z - hitPoint.z,
        };
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      getPointerCoords(ev);
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;
      let nx = hitPoint.x + dragging.offsetX;
      let nz = hitPoint.z + dragging.offsetZ;
      if (saveDraftRef.current.snapGrid) {
        nx = Math.round(nx * 2) / 2;
        nz = Math.round(nz * 2) / 2;
      } else {
        nx = Math.round(nx * 10) / 10;
        nz = Math.round(nz * 10) / 10;
      }
      dragging.group.position.x = nx;
      dragging.group.position.z = nz;
      renderOnce();
    };

    const onPointerUp = () => {
      if (!dragging) return;
      const nx = Number(dragging.group.position.x.toFixed(1));
      const nz = Number(dragging.group.position.z.toFixed(1));
      const { kind, id } = dragging;
      dragging = null;
      controls.enabled = true;
      if (kind === 'room') {
        setRoomDraft((prev) => (prev && prev.id === id ? { ...prev, x: nx, z: nz } : prev));
      } else if (kind === 'shelf') {
        setShelfDraft((prev) => (prev && prev.id === id ? { ...prev, x: nx, z: nz } : prev));
      } else {
        setFacDraft((prev) => (prev && prev.id === id ? { ...prev, x: nx, z: nz } : prev));
      }
      setStatusMsg('Posisi diubah di kanvas — klik "Simpan Objek" untuk menyimpan ke Firestore.');
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(300, container.clientWidth);
      camera.aspect = nw / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, height);
      renderOnce();
    };
    window.addEventListener('resize', onResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envRT.dispose();
      disposeObjectTree(worldGroup);
      renderer.dispose();
    };
  }, [activeFloor, building.footprintDepth, building.footprintWidth, effectiveFacilities, effectiveRooms, effectiveShelves, linkCountByShelf, selected]);

  const handleSaveSelected = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      if (roomDraft) {
        await onSaveRoom(roomDraft);
        setStatusMsg(`Ruangan "${roomDraft.name}" berhasil disimpan.`);
      } else if (shelfDraft) {
        await onSaveShelf(shelfDraft);
        setStatusMsg(`Rak "${shelfDraft.code}" berhasil disimpan.`);
      } else if (facDraft) {
        await onSaveFacility(facDraft);
        setStatusMsg(`Fasilitas "${facDraft.name}" berhasil disimpan.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selected) return;
    if (selected.kind === 'room') await onDeleteRoom(selected.id);
    if (selected.kind === 'shelf') await onDeleteShelf(selected.id);
    if (selected.kind === 'facility') await onDeleteFacility(selected.id);
    setSelected(null);
    setStatusMsg('Objek berhasil dihapus dari tata letak.');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-[#DCE7EE] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#0F2740]">Lantai Aktif:</span>
          <select
            value={activeFloor?.id || ''}
            onChange={(e) => {
              onChangeFloor(e.target.value);
              setSelected(null);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[#CBE0EE] bg-[#EFF7FC] font-medium text-[#0F2740]"
          >
            {[...floors].sort((a, b) => a.order - b.order).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setDragMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
              dragMode ? 'bg-[#0284C7] text-white border-[#0284C7]' : 'bg-white text-slate-600 border-[#DCE7EE]'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            Geser Objek
          </button>
          <button
            type="button"
            onClick={() => setSnapGrid((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
              snapGrid ? 'bg-[#EFF7FC] text-[#0369A1] border-[#CBE0EE]' : 'bg-white text-slate-500 border-[#DCE7EE]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Snap 0.5m
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void onQuickAdd('room')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Ruangan
          </button>
          <button
            type="button"
            onClick={() => void onQuickAdd('shelf')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Rak
          </button>
          <button
            type="button"
            onClick={() => void onQuickAdd('facility')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E6DEC8] font-semibold text-[#0F2740] hover:bg-[#F3ECDE] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Fasilitas
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-sky-200 bg-[#EFF7FC] px-4 py-2 text-xs text-[#0369A1]">
          {statusMsg}
        </div>
      )}

      {/* Split Workspace: 3D Canvas + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white border border-[#DCE7EE] rounded-2xl overflow-hidden relative">
          <div className="px-4 py-2.5 border-b border-[#DCE7EE] bg-[#EFF7FC] flex items-center justify-between text-[11px] text-[#0369A1]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Compass className="w-3.5 h-3.5" />
              Area Kerja Layout 3D — Klik objek untuk memilih, seret untuk memindahkan posisi
            </span>
            <span className="font-mono">
              {floorRooms.length} ruang · {floorShelves.length} rak · {floorFacilities.length} fasilitas
            </span>
          </div>
          {webglReady ? (
            <div ref={containerRef} className="w-full h-[430px] bg-[#EFF7FC]" />
          ) : (
            <div className="p-6 text-center space-y-3 h-[430px] flex flex-col items-center justify-center bg-[#FAF6EE]">
              <Box className="w-8 h-8 text-[#0284C7]" />
              <p className="text-xs text-slate-600 max-w-md">
                WebGL tidak tersedia pada perangkat ini. Anda tetap dapat memilih dan mengatur koordinat objek melalui panel samping di sebelah kanan.
              </p>
            </div>
          )}
        </div>

        {/* Right Side Inspector Panel */}
        <div className="lg:col-span-4 bg-white border border-[#DCE7EE] rounded-2xl p-4 space-y-4 text-xs max-h-[480px] overflow-y-auto">
          <h3 className="text-sm font-semibold text-[#0F2740] border-b border-[#DCE7EE] pb-2">
            Inspector Objek 3D
          </h3>

          {!selected && (
            <div className="space-y-3">
              <p className="text-slate-500">
                Pilih ruangan, rak buku, atau fasilitas langsung di kanvas 3D atau dari daftar cepat di bawah:
              </p>
              <div className="space-y-1.5">
                <p className="font-semibold text-[#0369A1]">Ruangan</p>
                {floorRooms.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'room', id: r.id })}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[#DCE7EE] hover:bg-[#EFF7FC] flex justify-between"
                  >
                    <span className="truncate font-medium">{r.name}</span>
                    <span className="font-mono text-slate-400">({r.x},{r.z})</span>
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-[#0369A1]">Rak Buku</p>
                {floorShelves.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'shelf', id: s.id })}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[#DCE7EE] hover:bg-[#EFF7FC] flex justify-between"
                  >
                    <span className="truncate font-medium">{s.code} — {s.name}</span>
                    <span className="font-mono text-slate-400">{linkCountByShelf.get(s.id) || 0}/{s.capacity || 24}</span>
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-[#0369A1]">Fasilitas</p>
                {floorFacilities.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'facility', id: f.id })}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[#DCE7EE] hover:bg-[#EFF7FC] flex justify-between"
                  >
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="font-mono text-slate-400">({f.x},{f.z})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {roomDraft && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-[#EFF7FC] text-[#0369A1] font-semibold">Ruangan</span>
                <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-[#0F2740]">
                  Tutup
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-slate-500">Nama Ruangan</span>
                <input
                  value={roomDraft.name}
                  onChange={(e) => setRoomDraft({ ...roomDraft, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-500">Kategori</span>
                <select
                  value={roomDraft.category}
                  onChange={(e) => setRoomDraft({ ...roomDraft, category: e.target.value as BuildingRoomCategory })}
                  className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg bg-white"
                >
                  {Object.entries(ROOM_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi X</span>
                  <input type="number" step="0.5" value={roomDraft.x} onChange={(e) => setRoomDraft({ ...roomDraft, x: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi Z</span>
                  <input type="number" step="0.5" value={roomDraft.z} onChange={(e) => setRoomDraft({ ...roomDraft, z: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Lebar (m)</span>
                  <input type="number" step="0.5" min={2} value={roomDraft.width} onChange={(e) => setRoomDraft({ ...roomDraft, width: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Kedalaman (m)</span>
                  <input type="number" step="0.5" min={2} value={roomDraft.depth} onChange={(e) => setRoomDraft({ ...roomDraft, depth: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
              </div>
              <label className="flex items-center gap-2">
                <span className="text-slate-500">Warna Lantai Area</span>
                <input type="color" value={roomDraft.color} onChange={(e) => setRoomDraft({ ...roomDraft, color: e.target.value })} className="w-10 h-7 border rounded" />
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" disabled={saving} onClick={() => void handleSaveSelected()} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1]">
                  <Save className="w-3.5 h-3.5" /> Simpan Objek
                </button>
                <button type="button" onClick={() => void handleDeleteSelected()} className="px-3 py-2 rounded-lg bg-red-50 text-[#B91C1C] border border-red-200 hover:bg-red-100">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {shelfDraft && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-[#FAF6EE] text-[#0F2740] border border-[#E6DEC8] font-semibold">Rak Buku</span>
                <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-[#0F2740]">
                  Tutup
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-500">Kode Rak</span>
                  <input value={shelfDraft.code} onChange={(e) => setShelfDraft({ ...shelfDraft, code: e.target.value.toUpperCase() })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">No. Rak</span>
                  <input value={shelfDraft.shelfNumber || ''} placeholder="01" onChange={(e) => setShelfDraft({ ...shelfDraft, shelfNumber: e.target.value })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg font-mono" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-slate-500">Nama Rak</span>
                <input value={shelfDraft.name} onChange={(e) => setShelfDraft({ ...shelfDraft, name: e.target.value })} className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg" />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-500">Ruangan</span>
                <select value={shelfDraft.roomId} onChange={(e) => setShelfDraft({ ...shelfDraft, roomId: e.target.value })} className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg bg-white">
                  {floorRooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi X</span>
                  <input type="number" step="0.5" value={shelfDraft.x} onChange={(e) => setShelfDraft({ ...shelfDraft, x: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi Z</span>
                  <input type="number" step="0.5" value={shelfDraft.z} onChange={(e) => setShelfDraft({ ...shelfDraft, z: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500 inline-flex items-center gap-1"><RotateCw className="w-3 h-3" /> Rotasi (°)</span>
                  <input type="number" step="15" value={shelfDraft.rotationY} onChange={(e) => setShelfDraft({ ...shelfDraft, rotationY: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Kapasitas Buku</span>
                  <input type="number" min={1} max={200} value={shelfDraft.capacity ?? 24} onChange={(e) => setShelfDraft({ ...shelfDraft, capacity: Math.max(1, Number(e.target.value)) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Lebar (m)</span>
                  <input type="number" step="0.2" min={1.2} value={shelfDraft.width} onChange={(e) => setShelfDraft({ ...shelfDraft, width: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Tinggi (m)</span>
                  <input type="number" step="0.2" min={1.5} value={shelfDraft.height} onChange={(e) => setShelfDraft({ ...shelfDraft, height: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
              </div>
              <label className="flex items-center gap-2">
                <span className="text-slate-500">Warna Kayu Rak</span>
                <input type="color" value={shelfDraft.color || '#A17449'} onChange={(e) => setShelfDraft({ ...shelfDraft, color: e.target.value })} className="w-10 h-7 border rounded" />
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" disabled={saving} onClick={() => void handleSaveSelected()} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1]">
                  <Save className="w-3.5 h-3.5" /> Simpan Objek
                </button>
                <button type="button" onClick={() => void handleDeleteSelected()} className="px-3 py-2 rounded-lg bg-red-50 text-[#B91C1C] border border-red-200 hover:bg-red-100">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {facDraft && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">Fasilitas</span>
                <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-[#0F2740]">
                  Tutup
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-slate-500">Nama Fasilitas</span>
                <input value={facDraft.name} onChange={(e) => setFacDraft({ ...facDraft, name: e.target.value })} className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg" />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-500">Jenis Objek 3D</span>
                <select value={facDraft.facilityType || 'meja'} onChange={(e) => setFacDraft({ ...facDraft, facilityType: e.target.value as BuildingFacility['facilityType'] })} className="w-full px-2.5 py-1.5 border border-[#CBE0EE] rounded-lg bg-white">
                  {FACILITY_TYPES.map((ft) => (
                    <option key={ft.value} value={ft.value}>{ft.label}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi X</span>
                  <input type="number" step="0.5" value={facDraft.x} onChange={(e) => setFacDraft({ ...facDraft, x: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Posisi Z</span>
                  <input type="number" step="0.5" value={facDraft.z} onChange={(e) => setFacDraft({ ...facDraft, z: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Rotasi (°)</span>
                  <input type="number" step="15" value={facDraft.rotationY ?? 0} onChange={(e) => setFacDraft({ ...facDraft, rotationY: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Skala</span>
                  <input type="number" step="0.1" min={0.4} max={2.5} value={facDraft.scale ?? 1} onChange={(e) => setFacDraft({ ...facDraft, scale: Number(e.target.value) })} className="w-full px-2 py-1 border border-[#CBE0EE] rounded-lg" />
                </label>
              </div>
              <label className="flex items-center gap-2">
                <span className="text-slate-500">Warna Utama</span>
                <input type="color" value={facDraft.color || '#0369A1'} onChange={(e) => setFacDraft({ ...facDraft, color: e.target.value })} className="w-10 h-7 border rounded" />
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" disabled={saving} onClick={() => void handleSaveSelected()} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1]">
                  <Save className="w-3.5 h-3.5" /> Simpan Objek
                </button>
                <button type="button" onClick={() => void handleDeleteSelected()} className="px-3 py-2 rounded-lg bg-red-50 text-[#B91C1C] border border-red-200 hover:bg-red-100">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
