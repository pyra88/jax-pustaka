import * as THREE from 'three';
import type { BuildingFacility, BuildingRoomCategory, LibraryBookshelf } from '../types';

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

export function createTileFloorTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(15, 39, 64, 0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(128, 128, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createGrassGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D9ECD6';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i += 1) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 178, 126, 0.25)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x, y, 3, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

// Multi-part procedural cozy bookshelf with colorful book spines
export function buildBookshelfGroup(
  shelf: LibraryBookshelf,
  linkedBookCount: number,
  isHighlighted: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = `shelf_${shelf.id}`;
  group.userData = { kind: 'shelf', id: shelf.id, floorId: shelf.floorId };

  const w = Math.max(1.4, shelf.width);
  const d = Math.max(0.5, shelf.depth);
  const h = Math.max(1.6, shelf.height);

  const woodColor = isHighlighted ? '#0284C7' : shelf.color || '#A17449';
  const woodMat = new THREE.MeshStandardMaterial({
    color: woodColor,
    roughness: isHighlighted ? 0.32 : 0.72,
    metalness: 0.05,
    emissive: isHighlighted ? new THREE.Color('#0284C7') : new THREE.Color('#000000'),
    emissiveIntensity: isHighlighted ? 0.32 : 0,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: isHighlighted ? '#38BDF8' : '#7D5430',
    roughness: 0.42,
    metalness: 0.15,
  });

  // Base plinth (pivot at bottom-center y=0)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.06), trimMat);
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Side panels
  const sideGeo = new THREE.BoxGeometry(0.12, h - 0.24, d);
  const leftSide = new THREE.Mesh(sideGeo, woodMat);
  leftSide.position.set(-w / 2 + 0.06, 0.16 + (h - 0.24) / 2, 0);
  leftSide.castShadow = true;
  group.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, woodMat);
  rightSide.position.set(w / 2 - 0.06, 0.16 + (h - 0.24) / 2, 0);
  rightSide.castShadow = true;
  group.add(rightSide);

  // Back panel
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.24, 0.08), trimMat);
  backPanel.position.set(0, 0.16 + (h - 0.24) / 2, -d / 2 + 0.04);
  group.add(backPanel);

  // Top crown molding
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.1), trimMat);
  crown.position.y = h - 0.07;
  crown.castShadow = true;
  group.add(crown);

  // Horizontal shelves + miniature colorful books
  const palette = ['#0284C7', '#B91C1C', '#E8B86D', '#2D8A68', '#5B7DB1', '#FAF6EE'];
  const shelfLevels = [0.22, h * 0.42, h * 0.69];
  const shelfGeo = new THREE.BoxGeometry(w - 0.2, 0.07, d - 0.1);
  const maxBooksToShow = Math.max(4, Math.min(20, linkedBookCount * 4 + 4));
  let bookIdx = 0;

  shelfLevels.forEach((sy, levelIdx) => {
    const plank = new THREE.Mesh(shelfGeo, woodMat);
    plank.position.set(0, sy, 0.02);
    group.add(plank);

    const innerW = w - 0.45;
    const slots = Math.max(4, Math.floor(innerW / 0.26));
    for (let i = 0; i < slots; i += 1) {
      if (bookIdx >= maxBooksToShow && levelIdx > 0 && i % 3 === 1) continue;
      const bw = 0.14 + ((i + levelIdx) % 2) * 0.04;
      const bh = 0.34 + ((i * 7 + levelIdx * 3) % 4) * 0.045;
      const bd = d * 0.56;
      const bMat = new THREE.MeshStandardMaterial({
        color: palette[(i + levelIdx * 2) % palette.length],
        roughness: 0.58,
        metalness: 0.08,
      });
      const bookMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      const bx = -innerW / 2 + (i + 0.5) * (innerW / slots);
      bookMesh.position.set(bx, sy + 0.035 + bh / 2, 0.04);
      bookMesh.castShadow = true;
      group.add(bookMesh);
      bookIdx += 1;
    }
  });

  // Top highlight beacon ring when focused / found
  if (isHighlighted) {
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(w, d) * 0.48, 0.06, 12, 32),
      new THREE.MeshStandardMaterial({
        color: '#DC2626',
        emissive: new THREE.Color('#DC2626'),
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.3,
      })
    );
    beacon.rotation.x = Math.PI / 2;
    beacon.position.y = h + 0.45;
    beacon.name = 'highlight_beacon';
    group.add(beacon);
  }

  return group;
}

// Multi-part cozy tree for outdoor grounds
export function buildCozyTreeGroup(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8C6239', roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.5, 8), trunkMat);
  trunk.position.y = 0.75;
  trunk.castShadow = true;
  g.add(trunk);

  const leafColors = ['#6BB37C', '#5AA36C', '#7BC28A'];
  const positions: Array<[number, number, number, number]> = [
    [0, 2.0, 0, 1.05],
    [-0.55, 1.75, 0.3, 0.7],
    [0.5, 1.8, -0.25, 0.74],
  ];
  positions.forEach(([x, y, z, r], i) => {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.8 })
    );
    crown.position.set(x, y, z);
    crown.castShadow = true;
    g.add(crown);
  });

  g.scale.setScalar(scale);
  return g;
}

// Multi-part cozy reader avatar for Explore Mode
export function buildReaderAvatar(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'reader_avatar';

  // Ground shadow ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 24),
    new THREE.MeshBasicMaterial({ color: '#0284C7', side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  // Shoes
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#4A3422', roughness: 0.7 });
  [-0.14, 0.14].forEach((x) => {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), shoeMat);
    shoe.position.set(x, 0.07, 0.04);
    shoe.castShadow = true;
    g.add(shoe);
  });

  // Tunic body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 0.72, 12),
    new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.55 })
  );
  body.position.y = 0.5;
  body.castShadow = true;
  g.add(body);

  // Cream scarf collar
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.065, 8, 18),
    new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.7 })
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.88;
  g.add(scarf);

  // Red scarf tail
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.28, 0.06),
    new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.6 })
  );
  tail.position.set(0.12, 0.74, 0.24);
  g.add(tail);

  // Head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 16, 14),
    new THREE.MeshStandardMaterial({ color: '#F5D0B0', roughness: 0.65 })
  );
  head.position.y = 1.15;
  head.castShadow = true;
  g.add(head);

  // Cute beret hat
  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.23, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.6 })
  );
  hat.position.set(0, 1.38, -0.02);
  hat.rotation.z = 0.08;
  g.add(hat);

  // Tiny held book
  const heldBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.32, 0.06),
    new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.5 })
  );
  heldBook.position.set(0.32, 0.62, 0.18);
  heldBook.rotation.y = -0.35;
  g.add(heldBook);

  return g;
}

// Cozy interior room prop based on category (table, OPAC kiosk, sofa, stairs)
export function buildRoomProp(category: BuildingRoomCategory, w: number, d: number): THREE.Group | null {
  const g = new THREE.Group();
  if (category === 'ruang_baca' || category === 'diskusi') {
    const topMat = new THREE.MeshStandardMaterial({ color: '#D4A876', roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#4A5D6E', roughness: 0.35, metalness: 0.45 });
    const tableTop = new THREE.Mesh(
      category === 'diskusi'
        ? new THREE.CylinderGeometry(1.15, 1.15, 0.1, 18)
        : new THREE.BoxGeometry(Math.min(2.6, w * 0.45), 0.1, Math.min(1.3, d * 0.4)),
      topMat
    );
    tableTop.position.y = 0.78;
    tableTop.castShadow = true;
    g.add(tableTop);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.76, 8), legMat);
    leg.position.y = 0.38;
    g.add(leg);

    const lamp = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: '#FAF6EE', emissive: '#FDE68A', emissiveIntensity: 0.35, roughness: 0.4 })
    );
    lamp.position.set(0, 1.15, 0);
    g.add(lamp);
    return g;
  }

  if (category === 'opac' || category === 'multimedia') {
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.78, 0.9),
      new THREE.MeshStandardMaterial({ color: '#E2D4BC', roughness: 0.65 })
    );
    desk.position.y = 0.39;
    desk.castShadow = true;
    g.add(desk);
    [-0.5, 0.5].forEach((x) => {
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.42, 0.06),
        new THREE.MeshStandardMaterial({ color: '#0F2740', roughness: 0.25, metalness: 0.5 })
      );
      monitor.position.set(x, 1.05, -0.1);
      g.add(monitor);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.47, 0.34),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.4 })
      );
      screen.position.set(x, 1.05, -0.065);
      g.add(screen);
    });
    return g;
  }

  if (category === 'layanan') {
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(3.2, w * 0.58), 1.0, 1.1),
      new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.45 })
    );
    counter.position.y = 0.5;
    counter.castShadow = true;
    g.add(counter);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(3.35, w * 0.6), 0.1, 1.25),
      new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.4 })
    );
    top.position.y = 1.04;
    g.add(top);
    return g;
  }

  if (category === 'tangga') {
    const stepMat = new THREE.MeshStandardMaterial({ color: '#C8B08F', roughness: 0.72 });
    for (let i = 0; i < 6; i += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35 + i * 0.32, 0.42), stepMat);
      step.position.set(0, (0.35 + i * 0.32) / 2, -1.0 + i * 0.4);
      step.castShadow = true;
      g.add(step);
    }
    return g;
  }

  return null;
}

export function buildFacilityGroup(
  facility: BuildingFacility,
  isHighlighted = false
): THREE.Group {
  const g = new THREE.Group();
  g.name = `facility_${facility.id}`;
  g.userData = { kind: 'facility', id: facility.id, floorId: facility.floorId };

  const fType = facility.facilityType || (
    /tangga/i.test(facility.name) || facility.iconKey === 'stairs' ? 'tangga'
      : /lift|elevator/i.test(facility.name) || facility.iconKey === 'lift' ? 'lift'
      : /opac/i.test(facility.name) || facility.iconKey === 'search' ? 'opac'
      : /komputer|pc|multimedia/i.test(facility.name) || facility.iconKey === 'monitor' ? 'komputer'
      : /meja layanan|resepsionis|sirkulasi/i.test(facility.name) || facility.iconKey === 'desk' ? 'layanan'
      : /sofa|lounge/i.test(facility.name) ? 'sofa'
      : /kursi|chair/i.test(facility.name) ? 'kursi'
      : /meja|table/i.test(facility.name) ? 'meja'
      : 'lainnya'
  );

  const primary = isHighlighted ? '#0284C7' : facility.color || '#0369A1';
  const matPrimary = new THREE.MeshStandardMaterial({
    color: primary,
    roughness: 0.45,
    emissive: isHighlighted ? new THREE.Color('#0284C7') : new THREE.Color('#000000'),
    emissiveIntensity: isHighlighted ? 0.35 : 0,
  });
  const matWood = new THREE.MeshStandardMaterial({ color: facility.color || '#C99B6B', roughness: 0.62 });
  const matCream = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.5 });

  if (fType === 'meja') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.1), matWood);
    top.position.y = 0.76;
    top.castShadow = true;
    g.add(top);
    [[-0.85, -0.42], [0.85, -0.42], [-0.85, 0.42], [0.85, 0.42]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), matPrimary);
      leg.position.set(lx, 0.375, lz);
      g.add(leg);
    });
  } else if (fType === 'kursi') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.09, 0.65), matPrimary);
    seat.position.y = 0.45;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.08), matPrimary);
    back.position.set(0, 0.75, -0.28);
    g.add(back);
    [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 6), matWood);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    });
  } else if (fType === 'sofa') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.85), matPrimary);
    base.position.y = 0.26;
    base.castShadow = true;
    g.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.18), matPrimary);
    back.position.set(0, 0.65, -0.34);
    g.add(back);
    [-0.86, 0.86].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.85), matCream);
      arm.position.set(ax, 0.52, 0);
      g.add(arm);
    });
  } else if (fType === 'opac' || fType === 'komputer') {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.75), matCream);
    desk.position.y = 0.425;
    desk.castShadow = true;
    g.add(desk);
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.44, 0.07),
      new THREE.MeshStandardMaterial({ color: '#0F2740', roughness: 0.3, metalness: 0.45 })
    );
    monitor.position.set(0, 1.15, -0.05);
    g.add(monitor);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.36),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.45 })
    );
    screen.position.set(0, 1.15, -0.01);
    g.add(screen);
  } else if (fType === 'layanan') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.0), matPrimary);
    body.position.y = 0.5;
    body.castShadow = true;
    g.add(body);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 1.16), matCream);
    counter.position.y = 1.05;
    g.add(counter);
  } else if (fType === 'tangga') {
    for (let i = 0; i < 6; i += 1) {
      const sh = 0.32 + i * 0.28;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, sh, 0.38), matWood);
      step.position.set(0, sh / 2, -0.9 + i * 0.38);
      step.castShadow = true;
      g.add(step);
    }
  } else if (fType === 'lift') {
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.8, 1.6),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.3 })
    );
    shaft.position.y = 1.4;
    shaft.castShadow = true;
    g.add(shaft);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), matPrimary);
    door.position.set(0, 1.1, 0.81);
    g.add(door);
  } else {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.0, 12), matPrimary);
    pillar.position.y = 0.5;
    pillar.castShadow = true;
    g.add(pillar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matCream);
    cap.position.y = 1.15;
    g.add(cap);
  }

  if (isHighlighted) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.08, 28),
      new THREE.MeshBasicMaterial({ color: '#DC2626', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);
  }

  const s = Math.max(0.4, Math.min(3, facility.scale ?? 1));
  g.scale.setScalar(s);
  g.rotation.y = ((facility.rotationY || 0) * Math.PI) / 180;
  return g;
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    }
  });
}
