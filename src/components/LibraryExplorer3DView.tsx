import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Building2,
  Compass,
  Info,
  Layers,
  Map as MapIcon,
  MapPin,
  Move,
  RotateCcw,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  Book,
  BookshelfBookLink,
  BuildingFacility,
  BuildingFloor,
  BuildingRoom,
  LibraryBookshelf,
  LibraryBuilding,
} from '../types';
import { ROOM_CATEGORY_LABELS } from '../utils/phaseFour';
import {
  buildBookshelfGroup,
  buildCozyTreeGroup,
  buildFacilityGroup,
  buildReaderAvatar,
  buildRoomProp,
  createGrassGroundTexture,
  createTileFloorTexture,
  detectSoftwareWebGL,
  disposeObjectTree,
  isWebGLAvailable,
} from '../utils/library3dHelpers';
import { BookCoverImage } from './BookCoverImage';

interface LibraryExplorer3DViewProps {
  building: LibraryBuilding;
  floors: BuildingFloor[];
  rooms: BuildingRoom[];
  facilities: BuildingFacility[];
  shelves: LibraryBookshelf[];
  shelfLinks: BookshelfBookLink[];
  books: Book[];
  onOpenBook: (bookId: string) => void;
  onExplored: () => void;
  onLogUsage?: (eventType: 'visit_3d' | 'select_floor' | 'select_room' | 'select_shelf' | 'find_book', targetId?: string) => void;
  previewMode?: boolean;
}

export function LibraryExplorer3DView({
  building,
  floors,
  rooms,
  facilities,
  shelves,
  shelfLinks,
  books,
  onOpenBook,
  onExplored,
  onLogUsage,
  previewMode = false,
}: LibraryExplorer3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [sceneLoading, setSceneLoading] = useState(true);
  const [activeFloorId, setActiveFloorId] = useState<string>('all');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<'free' | 'explore'>('free');
  const [searchQuery, setSearchQuery] = useState('');
  const [findBookQuery, setFindBookQuery] = useState('');
  const [findResult, setFindResult] = useState<{
    book: Book;
    shelf: LibraryBookshelf | null;
    room: BuildingRoom | null;
    floor: BuildingFloor | null;
  } | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [avatarPos, setAvatarPos] = useState<{ x: number; z: number }>({ x: 0, z: 3 });

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    buildingRoot: THREE.Group;
    avatar: THREE.Group;
    requestRender: () => void;
    flyTo: (target: THREE.Vector3, camPos: THREE.Vector3) => void;
    isSoftwareGl: boolean;
  } | null>(null);

  const visibleFloors = useMemo(
    () => [...floors].filter((f) => f.isVisible).sort((a, b) => a.order - b.order),
    [floors]
  );

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const floorById = useMemo(() => new Map(floors.map((f) => [f.id, f])), [floors]);
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const shelfById = useMemo(() => new Map(shelves.map((s) => [s.id, s])), [shelves]);

  const booksByShelfId = useMemo(() => {
    const map = new Map<string, Book[]>();
    shelfLinks.forEach((link) => {
      const b = bookById.get(link.bookId);
      if (!b) return;
      const list = map.get(link.shelfId) || [];
      if (!list.some((x) => x.id === b.id)) list.push(b);
      map.set(link.shelfId, list);
    });
    return map;
  }, [shelfLinks, bookById]);

  const shelfLinkByBookId = useMemo(() => {
    const map = new Map<string, BookshelfBookLink>();
    shelfLinks.forEach((link) => {
      if (!map.has(link.bookId)) map.set(link.bookId, link);
    });
    return map;
  }, [shelfLinks]);

  const selectedRoom = selectedRoomId ? roomById.get(selectedRoomId) || null : null;
  const selectedShelf = selectedShelfId ? shelfById.get(selectedShelfId) || null : null;
  const selectedFloorObj = activeFloorId !== 'all' ? floorById.get(activeFloorId) || null : null;

  // Report exploration on mount (feeds Quest + Achievement)
  useEffect(() => {
    if (!previewMode) {
      onExplored();
      onLogUsage?.('visit_3d', building.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building.id, previewMode]);

  // Unified search results across rooms, shelves, facilities, and books
  const unifiedMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { rooms: [], shelves: [], books: [] };
    return {
      rooms: rooms
        .filter((r) => r.isVisible && (r.name.toLowerCase().includes(q) || ROOM_CATEGORY_LABELS[r.category].toLowerCase().includes(q)))
        .slice(0, 4),
      shelves: shelves
        .filter((s) => s.isVisible && (s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)))
        .slice(0, 4),
      books: books
        .filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.author.toLowerCase().includes(q) ||
            (b.callNumber || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, rooms, shelves, books]);

  const focusOnWorld = (x: number, y: number, z: number, dist = 11) => {
    const api = sceneRefs.current;
    if (!api) return;
    api.flyTo(new THREE.Vector3(x, y + 1.1, z), new THREE.Vector3(x + dist * 0.72, y + dist * 0.65, z + dist * 0.75));
  };

  const resetCamera = () => {
    setActiveFloorId('all');
    setSelectedRoomId(null);
    setSelectedShelfId(null);
    setFindResult(null);
    const api = sceneRefs.current;
    if (!api) return;
    const h = Math.max(4, visibleFloors.length * (building.floorHeight || 5.2) * 0.45);
    api.flyTo(new THREE.Vector3(0, h * 0.55, 0), new THREE.Vector3(24, 19, 24));
  };

  const handleSelectFloor = (floorId: string) => {
    setActiveFloorId(floorId);
    setSelectedRoomId(null);
    setSelectedShelfId(null);
    if (!previewMode && floorId !== 'all') onLogUsage?.('select_floor', floorId);
    if (floorId === 'all') {
      resetCamera();
      return;
    }
    const fl = floorById.get(floorId);
    if (fl && sceneRefs.current) {
      sceneRefs.current.flyTo(
        new THREE.Vector3(0, fl.elevationY + 0.8, 0),
        new THREE.Vector3(18, fl.elevationY + 15, 18)
      );
    }
  };

  const handleSelectRoom = (room: BuildingRoom) => {
    setActiveFloorId(room.floorId);
    setSelectedShelfId(null);
    setSelectedRoomId(room.id);
    if (!previewMode) onLogUsage?.('select_room', room.id);
    const fl = floorById.get(room.floorId);
    focusOnWorld(room.x, fl?.elevationY || 0, room.z, 12);
  };

  const handleSelectShelf = (shelf: LibraryBookshelf) => {
    setActiveFloorId(shelf.floorId);
    setSelectedRoomId(null);
    setSelectedShelfId(shelf.id);
    if (!previewMode) onLogUsage?.('select_shelf', shelf.id);
    const fl = floorById.get(shelf.floorId);
    focusOnWorld(shelf.x, fl?.elevationY || 0, shelf.z, 8.5);
  };

  const handleFindBook = (targetBook?: Book) => {
    const q = findBookQuery.trim().toLowerCase();
    const matched =
      targetBook ||
      books.find(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          (b.callNumber || '').toLowerCase().includes(q)
      );
    if (!matched) {
      setFindResult(null);
      return;
    }
    const link = shelfLinkByBookId.get(matched.id) || null;
    const shelf = link ? shelfById.get(link.shelfId) || null : null;
    const room = shelf ? roomById.get(shelf.roomId) || null : null;
    const floor = shelf ? floorById.get(shelf.floorId) || null : null;

    setFindResult({ book: matched, shelf, room, floor });
    if (!previewMode) onLogUsage?.('find_book', matched.id);

    if (shelf && floor) {
      setActiveFloorId(floor.id);
      setSelectedRoomId(null);
      setSelectedShelfId(shelf.id);
      focusOnWorld(shelf.x, floor.elevationY, shelf.z, 8.5);
    }
  };

  const moveAvatar = (dx: number, dz: number) => {
    setAvatarPos((prev) => {
      const boundW = (building.footprintWidth || 26) / 2 - 1.5;
      const boundD = (building.footprintDepth || 18) / 2 - 1.5;
      const nx = Math.max(-boundW, Math.min(boundW, prev.x + dx));
      const nz = Math.max(-boundD, Math.min(boundD, prev.z + dz));
      return { x: nx, z: nz };
    });
  };

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    if (!containerRef.current) return;
    if (!isWebGLAvailable()) {
      setWebglReady(false);
      setSceneLoading(false);
      return;
    }

    const container = containerRef.current;
    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#DCEEF8');
    scene.fog = new THREE.Fog('#DCEEF8', 48, 120);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 200);
    camera.position.set(24, 19, 24);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm cozy studio lighting
    const hemi = new THREE.HemisphereLight('#FFFDF8', '#A5C4D4', 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF6E6', 1.35);
    sun.position.set(22, 34, 20);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 5;
      sun.shadow.camera.far = 90;
      const d = 24;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
    }
    scene.add(sun);

    const fill = new THREE.DirectionalLight('#B8E1FA', 0.45);
    fill.position.set(-20, 14, -18);
    scene.add(fill);

    // Outdoor lawn ground extending naturally to fog horizon
    const grassTex = createGrassGroundTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.18;
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle stone plaza under building
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry((building.footprintWidth || 26) + 8, 0.22, (building.footprintDepth || 18) + 8),
      new THREE.MeshStandardMaterial({ color: '#EAE2D3', roughness: 0.88 })
    );
    plaza.position.y = -0.09;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Cozy outdoor perimeter trees
    const treePositions: Array<[number, number, number]> = [
      [-18, -11, 1.05],
      [18, -10, 1.15],
      [-17, 11, 0.95],
      [19, 10, 0.9],
      [-14, -15, 0.85],
      [14, -15, 1.0],
    ];
    treePositions.forEach(([x, z, s]) => {
      const tree = buildCozyTreeGroup(s);
      tree.position.set(x, -0.05, z);
      scene.add(tree);
    });

    const buildingRoot = new THREE.Group();
    scene.add(buildingRoot);

    const avatar = buildReaderAvatar();
    avatar.visible = false;
    scene.add(avatar);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 6;
    controls.maxDistance = 58;
    controls.target.set(0, 2.5, 0);
    controls.update();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let animGoal: { target: THREE.Vector3; pos: THREE.Vector3 } | null = null;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        if (animGoal) {
          const lerpAlpha = isSoftwareGl ? 1 : 0.16;
          controls.target.lerp(animGoal.target, lerpAlpha);
          camera.position.lerp(animGoal.pos, lerpAlpha);
          if (
            camera.position.distanceTo(animGoal.pos) < 0.08 &&
            controls.target.distanceTo(animGoal.target) < 0.08
          ) {
            controls.target.copy(animGoal.target);
            camera.position.copy(animGoal.pos);
            animGoal = null;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);

    const flyTo = (target: THREE.Vector3, camPos: THREE.Vector3) => {
      animGoal = { target, pos: camPos };
      requestRender();
    };

    // Raycasting click picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(buildingRoot.children, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.kind === 'shelf') {
            const sh = shelfById.get(obj.userData.id);
            if (sh) {
              handleSelectShelf(sh);
              return;
            }
          }
          if (obj.userData?.kind === 'room') {
            const rm = roomById.get(obj.userData.id);
            if (rm) {
              handleSelectRoom(rm);
              return;
            }
          }
          obj = obj.parent;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!containerRef.current) return;
      const nw = Math.max(320, containerRef.current.clientWidth);
      const nh = Math.max(360, containerRef.current.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      buildingRoot,
      avatar,
      requestRender,
      flyTo,
      isSoftwareGl,
    };

    setSceneLoading(false);
    requestRender();

    return () => {
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.clearTimeout(frameId);
      cancelAnimationFrame(frameId);
      controls.dispose();
      disposeObjectTree(scene);
      renderer.dispose();
      sceneRefs.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild Digital Twin geometry when building data, active floor, or selection changes
  useEffect(() => {
    const api = sceneRefs.current;
    if (!api) return;
    const root = api.buildingRoot;
    disposeObjectTree(root);
    root.clear();

    const activeOrder = activeFloorId !== 'all' ? floorById.get(activeFloorId)?.order ?? 99 : 99;

    visibleFloors.forEach((fl) => {
      const isSelectedFloor = activeFloorId === fl.id;
      const hiddenAbove = activeFloorId !== 'all' && fl.order > activeOrder;
      if (hiddenAbove) return;

      const fg = new THREE.Group();
      fg.position.y = fl.elevationY;

      // Floor slab
      const floorTex = createTileFloorTexture(fl.floorColor || '#F3EBDC');
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(fl.width, 0.36, fl.depth),
        new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.78,
          emissive: isSelectedFloor ? new THREE.Color('#0284C7') : new THREE.Color('#000000'),
          emissiveIntensity: isSelectedFloor ? 0.08 : 0,
        })
      );
      slab.position.y = -0.18;
      slab.receiveShadow = true;
      slab.castShadow = true;
      fg.add(slab);

      // Cutaway back & left cozy walls
      const wallH = Math.min(3.6, (building.floorHeight || 5.2) * 0.62);
      const wallMat = new THREE.MeshStandardMaterial({
        color: building.wallColor || '#FAF6EE',
        roughness: 0.85,
      });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(fl.width, wallH, 0.28), wallMat);
      backWall.position.set(0, wallH / 2, -fl.depth / 2 + 0.14);
      backWall.receiveShadow = true;
      fg.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, fl.depth), wallMat);
      leftWall.position.set(-fl.width / 2 + 0.14, wallH / 2, 0);
      leftWall.receiveShadow = true;
      fg.add(leftWall);

      // Window sky-blue accent trim along back wall
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(fl.width - 1.2, 0.22, 0.34),
        new THREE.MeshStandardMaterial({
          color: isSelectedFloor ? '#DC2626' : building.accentColor || '#0284C7',
          roughness: 0.4,
        })
      );
      trim.position.set(0, wallH + 0.08, -fl.depth / 2 + 0.14);
      fg.add(trim);

      // Rooms on this floor
      rooms
        .filter((r) => r.floorId === fl.id && r.isVisible)
        .forEach((rm) => {
          const isSel = selectedRoomId === rm.id;
          const rGroup = new THREE.Group();
          rGroup.position.set(rm.x, 0.02, rm.z);
          rGroup.userData = { kind: 'room', id: rm.id, floorId: fl.id };

          const pad = new THREE.Mesh(
            new THREE.BoxGeometry(rm.width, isSel ? 0.14 : 0.08, rm.depth),
            new THREE.MeshStandardMaterial({
              color: isSel ? '#BAE6FD' : rm.color || '#EBF4FA',
              roughness: 0.65,
              emissive: isSel ? new THREE.Color('#0284C7') : new THREE.Color('#000000'),
              emissiveIntensity: isSel ? 0.22 : 0,
            })
          );
          pad.position.y = isSel ? 0.07 : 0.04;
          pad.receiveShadow = true;
          rGroup.add(pad);

          const prop = buildRoomProp(rm.category, rm.width, rm.depth);
          if (prop) {
            prop.position.y = 0.08;
            rGroup.add(prop);
          }
          fg.add(rGroup);
        });

      // Facilities as real 3D furniture / objects (synced with Admin 3D Editor)
      facilities
        .filter((fac) => fac.floorId === fl.id && fac.isActive)
        .forEach((fac) => {
          const fgProp = buildFacilityGroup(fac, false);
          fgProp.position.set(fac.x, 0.06, fac.z);
          fg.add(fgProp);
        });

      // Bookshelves on this floor
      shelves
        .filter((s) => s.floorId === fl.id && s.isVisible)
        .forEach((sh) => {
          const count = (booksByShelfId.get(sh.id) || []).length;
          const sg = buildBookshelfGroup(sh, count, selectedShelfId === sh.id);
          sg.position.set(sh.x, 0.06, sh.z);
          const ry = sh.rotationY || 0;
          sg.rotation.y = Math.abs(ry) > 0 && Math.abs(ry) <= 6.29 && !Number.isInteger(ry) ? ry : (ry * Math.PI) / 180;
          fg.add(sg);
        });

      root.add(fg);
    });

    api.requestRender();
  }, [
    building,
    visibleFloors,
    rooms,
    facilities,
    shelves,
    booksByShelfId,
    activeFloorId,
    selectedRoomId,
    selectedShelfId,
    floorById,
  ]);

  // Update avatar visibility and position in Explore Mode
  useEffect(() => {
    const api = sceneRefs.current;
    if (!api) return;
    const fl =
      activeFloorId !== 'all' ? floorById.get(activeFloorId) : visibleFloors[0] || null;
    api.avatar.visible = cameraMode === 'explore';
    if (cameraMode === 'explore') {
      api.avatar.position.set(avatarPos.x, fl?.elevationY || 0, avatarPos.z);
      api.flyTo(
        new THREE.Vector3(avatarPos.x, (fl?.elevationY || 0) + 1.0, avatarPos.z),
        new THREE.Vector3(avatarPos.x + 8, (fl?.elevationY || 0) + 7.5, avatarPos.z + 9)
      );
    }
    api.requestRender();
  }, [cameraMode, avatarPos, activeFloorId, floorById, visibleFloors]);

  // Keyboard controls for Explore Mode
  useEffect(() => {
    if (cameraMode !== 'explore') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const step = 1.2;
      if (e.key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveAvatar(0, -step);
      } else if (e.key === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        moveAvatar(0, step);
      } else if (e.key === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        moveAvatar(-step, 0);
      } else if (e.key === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        moveAvatar(step, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraMode, building]);

  const miniMapFloor = selectedFloorObj || visibleFloors[0] || null;
  const miniMapRooms = miniMapFloor ? rooms.filter((r) => r.floorId === miniMapFloor.id && r.isVisible) : [];
  const miniMapShelves = miniMapFloor ? shelves.filter((s) => s.floorId === miniMapFloor.id && s.isVisible) : [];

  return (
    <section className="space-y-5">
      {/* Top Header & DEMO Label */}
      <div className="rounded-2xl bg-gradient-to-br from-[#EFF7FC] via-white to-[#FAF6EE] border border-[#CBE0EE] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-[#0369A1]">
              <Compass className="w-3.5 h-3.5 text-[#0284C7]" />
              Tatang Lib 3D Explorer
            </span>
            {building.isDemo && (
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300">
                Mode DEMO — Tata Letak Contoh
              </span>
            )}
            {previewMode && (
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded bg-red-50 text-[#B91C1C] border border-red-200">
                Pratinjau Admin
              </span>
            )}
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#0F2740]">{building.name}</h1>
          <p className="text-xs text-slate-600 max-w-2xl">{building.description}</p>
        </div>

        {/* Mode & Utility Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCameraMode((m) => (m === 'free' ? 'explore' : 'free'))}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              cameraMode === 'explore'
                ? 'bg-[#0284C7] text-white border-[#0284C7]'
                : 'bg-white text-[#0F2740] border-[#DCE7EE] hover:bg-[#EFF7FC]'
            }`}
          >
            {cameraMode === 'explore' ? <User className="w-3.5 h-3.5" /> : <Move className="w-3.5 h-3.5" />}
            {cameraMode === 'explore' ? 'Explore Mode (Avatar)' : 'Free Camera Mode'}
          </button>
          <button
            type="button"
            onClick={() => setShowMiniMap((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-[#0F2740] border border-[#DCE7EE] hover:bg-[#EFF7FC] cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" />
            Mini Map
          </button>
          <button
            type="button"
            onClick={resetCamera}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-[#0369A1] border border-[#CBE0EE] hover:bg-[#EFF7FC] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Kamera
          </button>
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            aria-label="Petunjuk navigasi"
            className="p-2 rounded-lg bg-white text-slate-600 border border-[#DCE7EE] hover:bg-[#EFF7FC] cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Find My Book & Unified Search Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleFindBook();
          }}
          className="bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center gap-2"
        >
          <MapPin className="w-4 h-4 text-[#B91C1C] shrink-0" />
          <input
            type="text"
            value={findBookQuery}
            onChange={(e) => setFindBookQuery(e.target.value)}
            placeholder="Find My Book: judul, penulis, ISBN, atau nomor panggil..."
            className="flex-1 min-w-0 text-xs sm:text-sm bg-transparent focus:outline-none text-[#0F2740]"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
          >
            Cari Lokasi
          </button>
        </form>

        <div className="relative bg-white border border-[#DCE7EE] rounded-xl p-3 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter ruangan, kode rak, atau koleksi..."
            className="flex-1 min-w-0 text-xs sm:text-sm bg-transparent focus:outline-none text-[#0F2740]"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          )}
          {searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-[#CBE0EE] rounded-xl shadow-lg p-3 space-y-2 max-h-64 overflow-y-auto">
              {unifiedMatches.rooms.length === 0 &&
              unifiedMatches.shelves.length === 0 &&
              unifiedMatches.books.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-2">Tidak ada objek yang cocok.</p>
              ) : (
                <>
                  {unifiedMatches.rooms.map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => {
                        handleSelectRoom(rm);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#EFF7FC] text-xs flex items-center justify-between"
                    >
                      <span className="font-medium text-[#0F2740]">{rm.name}</span>
                      <span className="text-[10px] text-[#0369A1]">Ruangan</span>
                    </button>
                  ))}
                  {unifiedMatches.shelves.map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => {
                        handleSelectShelf(sh);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#EFF7FC] text-xs flex items-center justify-between"
                    >
                      <span className="font-medium text-[#0F2740]">
                        {sh.code} — {sh.name}
                      </span>
                      <span className="text-[10px] text-amber-700">Rak</span>
                    </button>
                  ))}
                  {unifiedMatches.books.map((bk) => (
                    <button
                      key={bk.id}
                      type="button"
                      onClick={() => {
                        handleFindBook(bk);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#EFF7FC] text-xs flex items-center justify-between"
                    >
                      <span className="font-medium text-[#0F2740] truncate">{bk.title}</span>
                      <span className="text-[10px] text-[#B91C1C]">Buku</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Find My Book Result Banner */}
      {findResult && (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            findResult.shelf ? 'bg-[#EFF7FC] border-[#0284C7]/40' : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#0F2740]">{findResult.book.title}</p>
            {findResult.shelf ? (
              <p className="text-xs text-slate-700">
                Lokasi: <strong>{findResult.floor?.name}</strong> →{' '}
                <strong>{findResult.room?.name}</strong> → Rak{' '}
                <strong className="font-mono text-[#0369A1]">{findResult.shelf.code}</strong>
                {findResult.shelf.shelfNumber ? ` (No. ${findResult.shelf.shelfNumber})` : ''}
                {findResult.book.callNumber ? ` • Panggil: ${findResult.book.callNumber}` : ''}
              </p>
            ) : (
              <p className="text-xs text-amber-900">
                Lokasi buku ini belum dipetakan pada rak mana pun oleh admin. Silakan periksa
                katalog atau hubungi pustakawan.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBook(findResult.book.id)}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
            >
              Detail Buku
            </button>
            <button
              type="button"
              onClick={() => setFindResult(null)}
              className="p-1.5 text-slate-500 hover:text-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DEC8] p-3.5 text-xs text-slate-700 flex flex-wrap gap-x-6 gap-y-1.5">
          <span>• Drag kiri: putar kamera 360°</span>
          <span>• Scroll / cubit: zoom in/out</span>
          <span>• Drag kanan: geser sudut pandang</span>
          <span>• Klik ruangan atau rak buku untuk melihat detail</span>
          <span>• Explore Mode: gunakan WASD / Panah / D-pad</span>
        </div>
      )}

      {/* Main Layout: Floor Nav + 3D Canvas + Details Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-[220px_1fr_300px] gap-4 items-start">
        {/* Floor Navigation Sidebar */}
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2740]">
            <Layers className="w-4 h-4 text-[#0284C7]" />
            Navigasi Lantai ({visibleFloors.length})
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleSelectFloor('all')}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeFloorId === 'all'
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#EFF7FC]/70 text-[#0F2740] hover:bg-[#E0F2FE]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 inline mr-1.5" />
              Semua Lantai (Utama)
            </button>
            {visibleFloors.map((fl) => (
              <button
                key={fl.id}
                type="button"
                onClick={() => handleSelectFloor(fl.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeFloorId === fl.id
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#FAF6EE]/80 text-[#0F2740] hover:bg-[#EFF7FC]'
                }`}
              >
                {fl.name}
              </button>
            ))}
          </div>

          {selectedFloorObj && (
            <div className="pt-2 border-t border-[#EEF3F7] space-y-2">
              <p className="text-[11px] text-slate-600">{selectedFloorObj.description}</p>
              <p className="text-[10px] font-mono uppercase text-slate-500 font-semibold">
                Daftar Ruangan
              </p>
              <div className="space-y-1">
                {rooms
                  .filter((r) => r.floorId === selectedFloorObj.id && r.isVisible)
                  .map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => handleSelectRoom(rm)}
                      className={`w-full text-left px-2.5 py-1.5 rounded text-[11px] transition-colors cursor-pointer ${
                        selectedRoomId === rm.id
                          ? 'bg-[#E0F2FE] text-[#0369A1] font-semibold'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {rm.name}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Center 3D Viewport / Fallback */}
        <div className="relative bg-[#DCEEF8] border border-[#CBE0EE] rounded-2xl overflow-hidden shadow-xs min-h-[460px] h-[520px]">
          {sceneLoading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#EFF7FC]/90 gap-2">
              <Sparkles className="w-6 h-6 text-[#0284C7] animate-pulse" />
              <p className="text-xs font-medium text-[#0369A1]">Memuat model Digital Twin 3D...</p>
            </div>
          )}

          {webglReady ? (
            <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          ) : (
            /* WebGL Fallback: Interactive 2D Blueprint */
            <div className="w-full h-full bg-[#FAF6EE] p-5 overflow-auto flex flex-col justify-between">
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                Perangkat tidak mendukung WebGL. Menampilkan denah interaktif 2D sebagai alternatif.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {miniMapRooms.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => handleSelectRoom(rm)}
                    className="p-3 rounded-xl border border-[#CBE0EE] bg-white text-left hover:border-[#0284C7]"
                  >
                    <p className="text-xs font-semibold text-[#0F2740]">{rm.name}</p>
                    <p className="text-[11px] text-slate-500">{ROOM_CATEGORY_LABELS[rm.category]}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Explore Mode D-Pad Controls */}
          {cameraMode === 'explore' && (
            <div className="absolute bottom-3 left-3 z-20 bg-white/95 border border-[#CBE0EE] rounded-xl p-2 shadow-md grid grid-cols-3 gap-1">
              <div />
              <button type="button" onClick={() => moveAvatar(0, -1.2)} className="p-1.5 rounded bg-[#EFF7FC] hover:bg-[#E0F2FE]">
                <ArrowUp className="w-3.5 h-3.5 text-[#0369A1]" />
              </button>
              <div />
              <button type="button" onClick={() => moveAvatar(-1.2, 0)} className="p-1.5 rounded bg-[#EFF7FC] hover:bg-[#E0F2FE]">
                <ArrowLeft className="w-3.5 h-3.5 text-[#0369A1]" />
              </button>
              <button type="button" onClick={() => moveAvatar(0, 1.2)} className="p-1.5 rounded bg-[#EFF7FC] hover:bg-[#E0F2FE]">
                <ArrowDown className="w-3.5 h-3.5 text-[#0369A1]" />
              </button>
              <button type="button" onClick={() => moveAvatar(1.2, 0)} className="p-1.5 rounded bg-[#EFF7FC] hover:bg-[#E0F2FE]">
                <ArrowRight className="w-3.5 h-3.5 text-[#0369A1]" />
              </button>
            </div>
          )}

          {/* Mini Map Overlay */}
          {showMiniMap && miniMapFloor && (
            <div className="absolute bottom-3 right-3 z-20 w-44 bg-white/95 border border-[#CBE0EE] rounded-xl p-2.5 shadow-md space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#0369A1] font-semibold">
                <span>MINI MAP</span>
                <span>L{miniMapFloor.order + 1}</span>
              </div>
              <svg viewBox="-15 -11 30 22" className="w-full h-24 bg-[#FAF6EE] rounded border border-[#DCE7EE]">
                {miniMapRooms.map((rm) => (
                  <rect
                    key={rm.id}
                    x={rm.x - rm.width / 2}
                    y={rm.z - rm.depth / 2}
                    width={rm.width}
                    height={rm.depth}
                    fill={selectedRoomId === rm.id ? '#38BDF8' : rm.color}
                    stroke="#0369A1"
                    strokeWidth="0.25"
                    className="cursor-pointer"
                    onClick={() => handleSelectRoom(rm)}
                  />
                ))}
                {miniMapShelves.map((sh) => (
                  <rect
                    key={sh.id}
                    x={sh.x - 0.8}
                    y={sh.z - 0.4}
                    width={1.6}
                    height={0.8}
                    fill={selectedShelfId === sh.id ? '#DC2626' : '#8C6239'}
                    className="cursor-pointer"
                    onClick={() => handleSelectShelf(sh)}
                  />
                ))}
                {cameraMode === 'explore' && (
                  <circle cx={avatarPos.x} cy={avatarPos.z} r={0.7} fill="#0284C7" stroke="#FFFFFF" strokeWidth="0.25" />
                )}
              </svg>
            </div>
          )}
        </div>

        {/* Right Details Inspector Panel */}
        <div className="bg-white border border-[#DCE7EE] rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F2740]">
              {selectedShelf
                ? `Rak ${selectedShelf.code}`
                : selectedRoom
                  ? selectedRoom.name
                  : 'Inspektor Objek'}
            </h2>
            {(selectedRoom || selectedShelf) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRoomId(null);
                  setSelectedShelfId(null);
                }}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {selectedShelf ? (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-[#0F2740]">{selectedShelf.name}</p>
                <p>Lantai: {floorById.get(selectedShelf.floorId)?.name || '-'}</p>
                <p>Ruangan: {roomById.get(selectedShelf.roomId)?.name || '-'}</p>
                {selectedShelf.callNumberRange && (
                  <p className="font-mono text-[#0369A1]">Rentang: {selectedShelf.callNumberRange}</p>
                )}
              </div>
              <div className="border-t border-[#EEF3F7] pt-3 space-y-2">
                <p className="text-[11px] font-mono uppercase text-slate-500 font-semibold">
                  Koleksi Terhubung ({(booksByShelfId.get(selectedShelf.id) || []).length})
                </p>
                {(booksByShelfId.get(selectedShelf.id) || []).length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    Belum ada buku katalog yang dihubungkan ke rak ini.
                  </p>
                ) : (
                  (booksByShelfId.get(selectedShelf.id) || []).map((bk) => (
                    <button
                      key={bk.id}
                      type="button"
                      onClick={() => onOpenBook(bk.id)}
                      className="w-full text-left flex gap-2.5 p-2 rounded-xl border border-[#DCE7EE] hover:border-[#0284C7] hover:bg-[#EFF7FC]/50 transition-colors cursor-pointer"
                    >
                      <div className="w-10 h-14 rounded overflow-hidden shrink-0 border border-[#DCE7EE]">
                        <BookCoverImage src={bk.coverUrl} title={bk.title} author={bk.author} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs font-semibold text-[#0F2740] line-clamp-1">{bk.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{bk.author}</p>
                        <p className="text-[10px] font-mono text-[#0369A1]">
                          {bk.availableCopies > 0 ? 'Tersedia' : 'Dipinjam'} • {bk.category}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : selectedRoom ? (
            <div className="space-y-3 text-xs text-slate-600">
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold rounded bg-[#EFF7FC] text-[#0369A1] border border-[#CBE0EE]">
                {ROOM_CATEGORY_LABELS[selectedRoom.category]}
              </span>
              <p>{selectedRoom.description}</p>
              <p>
                Lantai: <strong className="text-[#0F2740]">{floorById.get(selectedRoom.floorId)?.name}</strong>
              </p>
              {selectedRoom.facilities.length > 0 && (
                <div>
                  <p className="text-[10px] font-mono uppercase text-slate-500 font-semibold mb-1">
                    Fasilitas
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {selectedRoom.facilities.map((f) => (
                      <span key={f} className="px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#E6DEC8] text-[11px]">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="border-t border-[#EEF3F7] pt-3 space-y-1.5">
                <p className="text-[10px] font-mono uppercase text-slate-500 font-semibold">
                  Rak di Ruangan Ini
                </p>
                {shelves
                  .filter((s) => s.roomId === selectedRoom.id && s.isVisible)
                  .map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => handleSelectShelf(sh)}
                      className="w-full text-left px-2.5 py-2 rounded-lg border border-[#DCE7EE] hover:border-[#0284C7] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-medium text-[#0F2740]">
                        {sh.code} — {sh.name}
                      </span>
                      <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" />
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs text-slate-500">
              <p className="leading-relaxed">
                Klik salah satu <strong>ruangan</strong> atau <strong>rak buku</strong> pada model
                3D untuk melihat informasi fasilitas dan daftar buku katalog yang terhubung.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded-lg bg-[#EFF7FC] p-2.5 text-center">
                  <p className="text-base font-bold text-[#0F2740]">{visibleFloors.length}</p>
                  <p className="text-[10px]">Lantai</p>
                </div>
                <div className="rounded-lg bg-[#FAF6EE] p-2.5 text-center">
                  <p className="text-base font-bold text-[#0F2740]">{rooms.length}</p>
                  <p className="text-[10px]">Ruangan</p>
                </div>
                <div className="rounded-lg bg-[#FAF6EE] p-2.5 text-center">
                  <p className="text-base font-bold text-[#0F2740]">{shelves.length}</p>
                  <p className="text-[10px]">Rak Buku</p>
                </div>
                <div className="rounded-lg bg-[#EFF7FC] p-2.5 text-center">
                  <p className="text-base font-bold text-[#0F2740]">{shelfLinks.length}</p>
                  <p className="text-[10px]">Buku Terpeta</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
