import * as THREE from 'three';
import {
  createBasketballCourtTexture,
  createLibrarySignTexture,
  createOfficeSignTexture,
  createSchoolSignTexture,
  createTambonPlaqueTexture,
  createThaiFlagTexture,
  loadEmblemTexture,
} from './textures';

export interface NightLightRegistry {
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterials: THREE.MeshStandardMaterial[];
  nightPointLights: Array<{ light: THREE.PointLight; maxIntensity: number }>;
  flagMesh: THREE.Mesh | null;
}

export interface BuildingBuildContext {
  maxAnisotropy: number;
  contactShadowTex: THREE.CanvasTexture;
  registry: NightLightRegistry;
  enableShadows: boolean;
}

function addContactShadow(
  group: THREE.Group,
  width: number,
  depth: number,
  tex: THREE.CanvasTexture,
) {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  group.add(mesh);
}

function makeWindowMaterial(registry: NightLightRegistry, tint = 0x93c5fd): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.15,
    metalness: 0.15,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0,
  });
  registry.windowMaterials.push(mat);
  return mat;
}

function makeBulbMaterial(registry: NightLightRegistry, color = 0xfef08a): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.2,
    metalness: 0.1,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.15,
  });
  registry.lampBulbMaterials.push(mat);
  return mat;
}

function addPointLight(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color: number,
  maxIntensity: number,
  distance: number,
  registry: NightLightRegistry,
) {
  const light = new THREE.PointLight(color, 0, distance, 1.6);
  light.position.set(x, y, z);
  parent.add(light);
  registry.nightPointLights.push({ light, maxIntensity });
}

function tagShadows(obj: THREE.Object3D, enableShadows: boolean) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.material && (m.material as THREE.Material).transparent && (m.material as THREE.MeshBasicMaterial).depthWrite === false) {
        return;
      }
      m.castShadow = enableShadows;
      m.receiveShadow = enableShadows;
    }
  });
}

function createPitchedRoof(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const shape = new THREE.Shape();
  const hw = width / 2;
  shape.moveTo(-hw - 0.6, 0);
  shape.lineTo(0, height);
  shape.lineTo(hw + 0.6, 0);
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: depth + 1.2,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 1,
  };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geo.translate(0, 0, -(depth + 1.2) / 2);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.08,
    flatShading: true,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * ศูนย์การเรียนรู้ระดับตำบล (1-11) - อาคารชั้นเดียวสไตล์ Low-Poly
 */
export function buildTambonBuilding(
  num: number,
  shortLabel: string,
  accentHex: string,
  variant: 'cottage' | 'stilt' | 'hall',
  ctx: BuildingBuildContext,
): THREE.Group {
  const group = new THREE.Group();
  const colorNum = new THREE.Color(accentHex).getHex();
  addContactShadow(group, 13, 11, ctx.contactShadowTex);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.85, metalness: 0.02 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const winMat = makeWindowMaterial(ctx.registry, 0xbae6fd);

  const baseHeight = variant === 'stilt' ? 1.4 : 0.45;
  if (variant === 'stilt') {
    // Coastal/mangrove stilt platform (คลองโคน / บางจะเกร็ง / บางแก้ว)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 7.4), woodMat);
    deck.position.y = baseHeight;
    group.add(deck);

    const stiltCoords = [
      [-4.2, -3.1], [0, -3.1], [4.2, -3.1],
      [-4.2, 3.1], [0, 3.1], [4.2, 3.1],
    ];
    for (const [sx, sz] of stiltCoords) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, baseHeight, 7), woodMat);
      post.position.set(sx, baseHeight / 2, sz);
      group.add(post);
    }
  } else {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.4, baseHeight, 7.2), baseMat);
    plinth.position.y = baseHeight / 2;
    group.add(plinth);
  }

  // Main house / pavilion body
  const bodyH = variant === 'hall' ? 4.0 : 3.4;
  const bodyW = variant === 'hall' ? 8.8 : 7.8;
  const bodyD = variant === 'hall' ? 6.0 : 5.4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), wallMat);
  body.position.y = baseHeight + bodyH / 2;
  group.add(body);

  // Porch pillars & awning
  const porchPosts = [-3.2, 3.2];
  for (const px of porchPosts) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, bodyH, 8), woodMat);
    post.position.set(px, baseHeight + bodyH / 2, bodyD / 2 + 0.8);
    group.add(post);
  }

  // Front steps
  const steps = new THREE.Mesh(new THREE.BoxGeometry(2.8, baseHeight * 0.65, 1.3), woodMat);
  steps.position.set(0, baseHeight * 0.32, bodyD / 2 + 1.1);
  group.add(steps);

  // Glowing windows & door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.16), woodMat);
  door.position.set(0, baseHeight + 1.1, bodyD / 2 + 0.06);
  group.add(door);

  for (const wx of [-2.4, 2.4]) {
    const winF = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.16), winMat);
    winF.position.set(wx, baseHeight + 1.85, bodyD / 2 + 0.06);
    group.add(winF);

    const winB = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.16), winMat);
    winB.position.set(wx, baseHeight + 1.85, -bodyD / 2 - 0.06);
    group.add(winB);
  }

  // Colorful Low-Poly Roof
  const roof = createPitchedRoof(bodyD + 1.2, 2.6, bodyW + 0.6, colorNum);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = baseHeight + bodyH;
  group.add(roof);

  // Porch overhang
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.85, 0.18, 1.5),
    new THREE.MeshStandardMaterial({ color: colorNum, roughness: 0.45 }),
  );
  awning.rotation.x = 0.25;
  awning.position.set(0, baseHeight + bodyH - 0.45, bodyD / 2 + 0.55);
  group.add(awning);

  // Front Tambon Number Plaque
  const cleanName = shortLabel.replace(/^\d+\.\s*/, '');
  const plaqueTex = createTambonPlaqueTexture(num, cleanName, accentHex, ctx.maxAnisotropy);
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.05, 0.15),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.35 }),
  );
  plaque.position.set(0, baseHeight + bodyH + 1.0, bodyD / 2 + 0.3);
  group.add(plaque);

  // Porch warm night light
  const porchBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    makeBulbMaterial(ctx.registry, 0xfef08a),
  );
  porchBulb.position.set(0, baseHeight + bodyH - 0.65, bodyD / 2 + 0.9);
  group.add(porchBulb);

  addPointLight(group, 0, baseHeight + 2.4, bodyD / 2 + 2.2, 0xffd166, 2.0, 18, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * ด้านหน้า (ทิศใต้): ประตูทางเข้าและป้ายชื่อโรงเรียน
 */
export function buildEntranceGate(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 20, 8, ctx.contactShadowTex);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
  const bulbMat = makeBulbMaterial(ctx.registry, 0xfef08a);

  // Twin grand entrance columns
  for (const sx of [-5.8, 5.8]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.7), brickMat);
    base.position.set(sx, 0.35, 0);
    group.add(base);

    const col = new THREE.Mesh(new THREE.BoxGeometry(1.25, 4.6, 1.25), pillarMat);
    col.position.set(sx, 0.7 + 2.3, 0);
    group.add(col);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.1, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(sx, 5.85, 0);
    group.add(cap);

    // Pillar lantern
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), bulbMat);
    lantern.position.set(sx, 4.9, 0.85);
    group.add(lantern);
  }

  // Overhead archway beam
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.9, 1.0), roofMat);
  archBeam.position.set(0, 4.85, 0);
  group.add(archBeam);

  // School Name Signboard above entrance (ป้ายชื่อโรงเรียน)
  const signTex = createSchoolSignTexture(ctx.maxAnisotropy);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 2.3, 0.3),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 }),
  );
  signBoard.position.set(0, 6.1, 0);
  group.add(signBoard);

  // ตรากรมส่งเสริมการเรียนรู้ on Entrance Gate Signboard
  const doleEmblemTex = loadEmblemTexture('/assets/aistudio/logo__1__ccf25902.png', ctx.maxAnisotropy);
  const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.7 });
  const emblemDiscMat = new THREE.MeshStandardMaterial({
    map: doleEmblemTex,
    roughness: 0.3,
    transparent: true,
    alphaTest: 0.1,
  });

  // Single grand golden crest emblem centered above the entrance signboard
  const crestFrame = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.22, 32), goldRimMat);
  crestFrame.rotation.x = Math.PI / 2;
  crestFrame.position.set(0, 8.2, 0);
  group.add(crestFrame);
  for (const zSide of [0.13, -0.13]) {
    const crestFace = new THREE.Mesh(new THREE.CircleGeometry(1.02, 32), emblemDiscMat);
    crestFace.position.set(0, 8.2, zSide);
    if (zSide < 0) crestFace.rotation.y = Math.PI;
    group.add(crestFace);
  }

  // Open decorative wrought-iron gate wings
  for (const side of [-1, 1]) {
    const gateWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 0.12), ironMat);
    gateWing.rotation.y = side * 0.9;
    gateWing.position.set(side * 4.3, 1.15, -1.1);
    group.add(gateWing);
  }

  // Cute Guardhouse on the right of gate
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.7, 2.8), pillarMat);
  booth.position.set(8.6, 1.35, -1.0);
  group.add(booth);
  const boothWin = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.0, 2.9),
    makeWindowMaterial(ctx.registry, 0x93c5fd),
  );
  boothWin.position.set(8.6, 1.7, -1.0);
  group.add(boothWin);
  const boothRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.2, 4), roofMat);
  boothRoof.rotation.y = Math.PI / 4;
  boothRoof.position.set(8.6, 3.3, -1.0);
  group.add(boothRoof);

  // Night spotlights illuminating school sign
  addPointLight(group, -3.2, 5.2, 2.2, 0xfde68a, 2.6, 22, ctx.registry);
  addPointLight(group, 3.2, 5.2, 2.2, 0xfde68a, 2.6, 22, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * โซนกลาง: เสาธงชาติและฐานหินอ่อน + สนามหญ้ารอบลาน
 */
export function buildFlagpoleAndLawn(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();

  // Central lush green lawn disc/pad
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9, metalness: 0.0 });
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.18, 24), lawnMat);
  lawn.position.y = 0.09;
  lawn.receiveShadow = ctx.enableShadows;
  group.add(lawn);

  // Stepped white marble dais
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.05 });
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.35, 8), marbleMat);
  step1.position.y = 0.25;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.35, 8), marbleMat);
  step2.position.y = 0.6;
  group.add(step2);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 8), marbleMat);
  pedestal.position.y = 1.2;
  group.add(pedestal);

  // Tapered chrome flagpole
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 12.2, 10), poleMat);
  pole.position.y = 7.4;
  group.add(pole);

  // Gold finial
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.8 });
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), goldMat);
  finial.position.y = 13.65;
  group.add(finial);

  // Subdivided Thai flag mesh for gentle waving animation
  const flagGeo = new THREE.PlaneGeometry(3.6, 2.2, 14, 6);
  // Shift pivot to left edge (pole side)
  flagGeo.translate(1.8, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    map: createThaiFlagTexture(ctx.maxAnisotropy),
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.08, 12.1, 0);
  ctx.registry.flagMesh = flag;
  group.add(flag);

  // Uplight on flagpole for night time
  addPointLight(group, 0, 2.5, 2.2, 0xfef3c7, 2.2, 18, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * โซนซ้าย: อาคารโดมอเนกประสงค์
 */
export function buildMultipurposeDome(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 20, 15, ctx.contactShadowTex);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.38,
    metalness: 0.15,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const bulbMat = makeBulbMaterial(ctx.registry, 0xfef9c3);

  // Concrete platform
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 11.5), floorMat);
  floor.position.y = 0.25;
  group.add(floor);

  // Painted inner activity court
  const innerCourt = new THREE.Mesh(
    new THREE.BoxGeometry(14.2, 0.05, 9.6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65 }),
  );
  innerCourt.position.y = 0.52;
  group.add(innerCourt);

  // Raised stage at back
  const stage = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.6, 2.6), accentMat);
  stage.position.set(0, 0.8, -3.6);
  group.add(stage);

  // Steel support columns (left & right rows)
  for (const sx of [-7.2, -2.4, 2.4, 7.2]) {
    for (const sz of [-5.2, 5.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5.5, 8), steelMat);
      col.position.set(sx, 0.5 + 2.75, sz);
      group.add(col);
    }
  }

  // Barrel-vaulted curved low-poly dome roof
  const archGeo = new THREE.CylinderGeometry(6.1, 6.1, 16.4, 12, 1, true, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  archGeo.rotateX(-Math.PI / 2);
  const archRoof = new THREE.Mesh(archGeo, domeMat);
  archRoof.scale.set(1, 0.72, 1);
  archRoof.position.set(0, 5.5, 0);
  group.add(archRoof);

  // Coral trim ribs along arch ends
  for (const ex of [-8.1, 0, 8.1]) {
    const ribGeo = new THREE.TorusGeometry(6.1, 0.2, 6, 14, Math.PI);
    const rib = new THREE.Mesh(ribGeo, accentMat);
    rib.rotation.y = Math.PI / 2;
    rib.scale.set(1, 0.72, 1);
    rib.position.set(ex, 5.5, 0);
    group.add(rib);
  }

  // Hanging overhead dome lamps
  for (const lx of [-4, 4]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bulbMat);
    bulb.position.set(lx, 7.8, 0);
    group.add(bulb);
  }
  addPointLight(group, 0, 7.2, 0, 0xfef08a, 3.0, 24, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * โซนซ้าย: สนามบาสเกตบอลกลางแจ้ง
 */
export function buildBasketballCourt(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 19, 12, ctx.contactShadowTex);

  const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.26, 9.4), slabMat);
  slab.position.y = 0.13;
  group.add(slab);

  const courtTex = createBasketballCourtTexture(ctx.maxAnisotropy);
  const courtTop = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8.6),
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.6 }),
  );
  courtTop.rotation.x = -Math.PI / 2;
  courtTop.position.y = 0.28;
  group.add(courtTop);

  // Two Basketball Hoops
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.4 });
  const netMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, wireframe: true });

  for (const side of [-1, 1]) {
    const hoop = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), poleMat);
    post.position.set(0, 1.7, 0);
    hoop.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.14), poleMat);
    arm.position.set(-side * 0.45, 3.2, 0);
    hoop.add(arm);

    const backboard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 1.6), boardMat);
    backboard.position.set(-side * 0.9, 3.25, 0);
    hoop.add(backboard);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 12), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-side * 1.25, 2.95, 0);
    hoop.add(rim);

    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.18, 0.45, 8, 1, true), netMat);
    net.position.set(-side * 1.25, 2.7, 0);
    hoop.add(net);

    hoop.position.set(side * 7.5, 0.26, 0);
    group.add(hoop);
  }

  // Spectator benches
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 });
  for (const bx of [-3.5, 3.5]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.7), benchMat);
    bench.position.set(bx, 0.48, -4.4);
    group.add(bench);
  }

  // Court Floodlights
  const bulbMat = makeBulbMaterial(ctx.registry, 0xe0f2fe);
  for (const fx of [-6.5, 6.5]) {
    const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8), poleMat);
    fPole.position.set(fx, 3.1, -4.6);
    group.add(fPole);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.4), bulbMat);
    head.position.set(fx, 6.1, -4.3);
    head.rotation.x = 0.45;
    group.add(head);
  }
  addPointLight(group, 0, 6.0, 0, 0xe0f2fe, 2.5, 22, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * โซนขวา: โรงอาหาร
 */
export function buildCanteen(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 16, 12, ctx.contactShadowTex);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, flatShading: true });
  const bulbMat = makeBulbMaterial(ctx.registry, 0xfde68a);

  // Platform floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.45, 9.5), floorMat);
  floor.position.y = 0.22;
  group.add(floor);

  // Back food stall counter wall
  const stallBack = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.2, 1.8), counterMat);
  stallBack.position.set(0, 2.05, -3.4);
  group.add(stallBack);

  // Stall service counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.0, 0.9), pillarMat);
  counter.position.set(0, 0.95, -2.1);
  group.add(counter);

  // Open pavilion columns
  for (const px of [-5.8, -2, 2, 5.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.6, 8), pillarMat);
    col.position.set(px, 2.25, 4.1);
    group.add(col);
  }

  // Colorful dining tables & stools
  const tableColors = [0x38bdf8, 0x34d399, 0xfbbf24, 0xfb7185];
  const tablePositions = [
    [-3.6, 0.2], [0, 0.2], [3.6, 0.2],
    [-3.6, 2.4], [0, 2.4], [3.6, 2.4],
  ];
  tablePositions.forEach(([tx, tz], idx) => {
    const tMat = new THREE.MeshStandardMaterial({ color: tableColors[idx % tableColors.length], roughness: 0.5 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.0), tMat);
    top.position.set(tx, 1.08, tz);
    group.add(top);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.62, 0.45), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 }));
    leg.position.set(tx, 0.75, tz);
    group.add(leg);
  });

  // Two-tier warm gable roof
  const lowerRoof = createPitchedRoof(10.2, 2.1, 14.0, 0xd97706);
  lowerRoof.rotation.y = Math.PI / 2;
  lowerRoof.position.y = 3.85;
  group.add(lowerRoof);

  const upperVent = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.9, 3.0), roofMat);
  upperVent.position.y = 5.4;
  group.add(upperVent);

  // Warm pendant lamps
  for (const lx of [-3.5, 0, 3.5]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
    bulb.position.set(lx, 3.5, 1.2);
    group.add(bulb);
  }
  addPointLight(group, 0, 3.3, 1.0, 0xffcc66, 2.6, 20, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * โซนขวา: แปลงเกษตรเรียนรู้พอเพียง
 */
export function buildAgriculturalPlot(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 16, 13, ctx.contactShadowTex);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.75, flatShading: true });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.1 });

  // Garden border frame
  const gardenBase = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 0.2, 10.5),
    new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.9 }),
  );
  gardenBase.position.y = 0.1;
  group.add(gardenBase);

  // 6 Raised vegetable beds
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const bx = -3.8 + col * 3.0;
      const bz = -2.2 + row * 3.6;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 2.6), woodMat);
      frame.position.set(bx, 0.38, bz);
      group.add(frame);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.38, 2.35), soilMat);
      soil.position.set(bx, 0.4, bz);
      group.add(soil);

      // Cute low-poly cabbages / crops inside bed
      for (let cx = -0.6; cx <= 0.6; cx += 0.6) {
        for (let cz = -0.7; cz <= 0.7; cz += 0.7) {
          const crop = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.24, 0),
            (row + col) % 2 === 0 ? leafMat1 : leafMat2,
          );
          crop.position.set(bx + cx, 0.72, bz + cz);
          group.add(crop);
        }
      }
    }
  }

  // Mini Greenhouse on the right side of farm
  const ghFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.4, 4.4),
    new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
    }),
  );
  ghFrame.position.set(4.5, 1.4, -1.6);
  group.add(ghFrame);
  const ghRoof = createPitchedRoof(3.2, 1.1, 4.4, 0x10b981);
  ghRoof.position.set(4.5, 2.6, -1.6);
  group.add(ghRoof);

  // Blue water storage tank on stand
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), woodMat);
  stand.position.set(4.6, 0.9, 3.0);
  group.add(stand);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.8, 12), tankMat);
  tank.position.set(4.6, 2.5, 3.0);
  group.add(tank);

  // Farm solar lantern
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6), woodMat);
  pole.position.set(-5.8, 1.7, 3.8);
  group.add(pole);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    makeBulbMaterial(ctx.registry, 0xfef08a),
  );
  lampBulb.position.set(-5.8, 3.5, 3.8);
  group.add(lampBulb);
  addPointLight(group, -5.8, 3.5, 3.8, 0xfde68a, 1.8, 16, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * ตึกสำนักงานรวม: ศูนย์ส่งเสริมการเรียนรู้ระดับอำเภอเมืองสมุทรสงคราม
 */
export function buildOfficeBuilding(ctx: BuildingBuildContext): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 17, 13, ctx.contactShadowTex);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ff, roughness: 0.82, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.42, metalness: 0.15 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd8b4fe, roughness: 0.65, metalness: 0.05 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.7 });
  const winMat = makeWindowMaterial(ctx.registry, 0xe9d5ff);

  // Foundation plinth & front terrace steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.55, 8.8), baseMat);
  plinth.position.y = 0.27;
  group.add(plinth);

  for (let s = 0; s < 2; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2 - s * 0.4, 0.22, 1.5 - s * 0.35), baseMat);
    step.position.set(0, 0.11 + s * 0.22, 4.75 - s * 0.2);
    group.add(step);
  }

  // 2-Story Administrative Office Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(12.4, 6.4, 6.8), wallMat);
  body.position.y = 0.55 + 3.2;
  group.add(body);

  // Mid-floor cornice band & 2nd floor balcony
  const midBand = new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.3, 7.5), trimMat);
  midBand.position.y = 3.85;
  group.add(midBand);

  const topBand = new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.3, 7.5), trimMat);
  topBand.position.y = 6.95;
  group.add(topBand);

  // Front Portico Pillars
  for (const px of [-5.2, -2.2, 2.2, 5.2]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 6.4, 8), pillarMat);
    pillar.position.set(px, 0.55 + 3.2, 3.7);
    group.add(pillar);
  }

  // Glass Lobby Entrance & Double Windows across 2 Floors
  const lobbyFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.5, 0.25), trimMat);
  lobbyFrame.position.set(0, 1.8, 3.45);
  group.add(lobbyFrame);
  const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.28), winMat);
  lobbyGlass.position.set(0, 1.8, 3.46);
  group.add(lobbyGlass);

  for (const floor of [0, 1]) {
    const wy = floor === 0 ? 1.95 : 5.25;
    for (const wx of [-4.0, 0, 4.0]) {
      if (floor === 0 && wx === 0) continue;
      const winF = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.16), winMat);
      winF.position.set(wx, wy, 3.42);
      group.add(winF);
      const winB = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.16), winMat);
      winB.position.set(wx, wy, -3.42);
      group.add(winB);
    }
  }

  // Royal-Purple Pitched Roof + Front Gable
  const mainRoof = createPitchedRoof(8.4, 2.8, 13.2, 0x6d28d9);
  mainRoof.rotation.y = Math.PI / 2;
  mainRoof.position.y = 7.05;
  group.add(mainRoof);

  const frontGable = createPitchedRoof(5.4, 2.1, 3.8, 0x5b21b6);
  frontGable.position.set(0, 7.05, 2.75);
  group.add(frontGable);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.22, 0.24), goldMat);
  ridge.position.set(0, 9.9, 0);
  group.add(ridge);

  // Office Fascia Signboard
  const officeSignTex = createOfficeSignTexture(ctx.maxAnisotropy);
  const officeSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.35, 0.18),
    new THREE.MeshStandardMaterial({ map: officeSignTex, roughness: 0.35 }),
  );
  officeSign.position.set(0, 4.15, 3.88);
  group.add(officeSign);

  // Circular Office Emblem on the Front Gable
  const officeEmblemTex = loadEmblemTexture(
    '/assets/aistudio/__________________._________________3_-_3_cf43e7cb.png',
    ctx.maxAnisotropy,
  );
  const emblemBack = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 28), goldMat);
  emblemBack.rotation.x = Math.PI / 2;
  emblemBack.position.set(0, 8.0, 5.42);
  group.add(emblemBack);

  const emblemFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.76, 28),
    new THREE.MeshStandardMaterial({
      map: officeEmblemTex,
      roughness: 0.3,
      transparent: true,
      alphaTest: 0.1,
    }),
  );
  emblemFace.position.set(0, 8.0, 5.52);
  group.add(emblemFace);

  // Night lighting inside & front porch
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    makeBulbMaterial(ctx.registry, 0xfef08a),
  );
  bulb.position.set(0, 3.55, 4.15);
  group.add(bulb);
  addPointLight(group, 0, 3.4, 5.0, 0xffd166, 2.6, 22, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

/**
 * อาคารห้องสมุดประชาชน + โบสถ์/เจดีย์วัดใกล้เคียง (วัดเพชรสมุทรวรวิหาร / วัดช่องลม)
 */
export function buildLibraryComplex(
  variant: 'provincial' | 'chalerm',
  ctx: BuildingBuildContext,
): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 18, 12, ctx.contactShadowTex);

  const isProvincial = variant === 'provincial';
  const libX = isProvincial ? -2.2 : 2.2;
  const templeX = isProvincial ? 4.6 : -4.6;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.84, metalness: 0.02 });
  const roofHex = isProvincial ? 0x0f766e : 0x7e22ce;
  const trimMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.45, metalness: 0.12 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 });
  const templeRoofMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, flatShading: true });
  const winMat = makeWindowMaterial(ctx.registry, 0xbae6fd);
  const bulbMat = makeBulbMaterial(ctx.registry, 0xfef08a);

  // 1. Library Building
  const libGroup = new THREE.Group();
  libGroup.position.set(libX, 0, 0);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 6.8), baseMat);
  plinth.position.y = 0.22;
  libGroup.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.2, 5.6), wallMat);
  body.position.y = 0.45 + 2.1;
  libGroup.add(body);

  // Wide reading room glass bays on front & back
  for (const wx of [-2.3, 2.3]) {
    const winF = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.16), winMat);
    winF.position.set(wx, 2.55, 2.84);
    libGroup.add(winF);
    const winB = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.16), winMat);
    winB.position.set(wx, 2.55, -2.84);
    libGroup.add(winB);
  }

  // Front double glass library door
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.2), trimMat);
  doorFrame.position.set(0, 1.75, 2.85);
  libGroup.add(doorFrame);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.24), winMat);
  doorGlass.position.set(0, 1.75, 2.86);
  libGroup.add(doorGlass);

  // Two-tier Library Roof
  const mainRoof = createPitchedRoof(6.6, 2.3, 8.4, roofHex);
  mainRoof.rotation.y = Math.PI / 2;
  mainRoof.position.y = 4.65;
  libGroup.add(mainRoof);

  const gable = createPitchedRoof(3.8, 1.6, 2.4, roofHex);
  gable.position.set(0, 4.65, 2.1);
  libGroup.add(gable);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.18, 0.2), goldMat);
  ridge.position.set(0, 7.0, 0);
  libGroup.add(ridge);

  // Open-book decorative sculpture above entrance
  const bookLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.65, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
  );
  bookLeft.rotation.y = 0.25;
  bookLeft.position.set(-0.42, 5.45, 4.08);
  libGroup.add(bookLeft);
  const bookRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.65, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
  );
  bookRight.rotation.y = -0.25;
  bookRight.position.set(0.42, 5.45, 4.08);
  libGroup.add(bookRight);

  // Library Signboard
  const signTex = createLibrarySignTexture(
    isProvincial ? 'ห้องสมุดประชาชนจังหวัดสมุทรสงคราม' : 'ห้องสมุดประชาชนเฉลิมราชกุมารีฯ',
    isProvincial ? 'ใกล้วัดเพชรสมุทรวรวิหาร' : 'ในบริเวณวัดช่องลม · อ.เมืองฯ',
    isProvincial ? '#0F766E' : '#6B21A8',
    ctx.maxAnisotropy,
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.15, 0.16),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 }),
  );
  sign.position.set(0, 3.95, 3.1);
  libGroup.add(sign);

  const libBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), bulbMat);
  libBulb.position.set(0, 3.2, 3.2);
  libGroup.add(libBulb);

  group.add(libGroup);

  // 2. Adjacent Thai Temple Landmark (วัดเพชรสมุทรวรวิหาร / วัดช่องลม)
  const templeGroup = new THREE.Group();
  templeGroup.position.set(templeX, 0, -0.4);

  const tBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.5, 5.4), baseMat);
  tBase.position.y = 0.25;
  templeGroup.add(tBase);

  const ubosot = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.7, 4.2), wallMat);
  ubosot.position.y = 0.5 + 1.35;
  templeGroup.add(ubosot);

  // Multi-tiered Thai temple roof
  const tRoof1 = createPitchedRoof(4.2, 1.4, 4.6, 0xdc2626);
  tRoof1.position.set(0, 3.2, 0);
  templeGroup.add(tRoof1);

  const tRoof2 = createPitchedRoof(3.0, 1.2, 3.4, 0x0284c7);
  tRoof2.position.set(0, 3.9, 0);
  templeGroup.add(tRoof2);

  // Golden Chofah finials
  for (const cz of [-2.1, 2.1]) {
    const chofah = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 5), goldMat);
    chofah.position.set(0, 5.35, cz);
    templeGroup.add(chofah);
  }

  // Golden Chedi Stupa beside Ubosot
  const chediBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 8), wallMat);
  chediBase.position.set(0, 0.45, 3.5);
  templeGroup.add(chediBase);
  const chediBell = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.3, 12), goldMat);
  chediBell.position.set(0, 2.0, 3.5);
  templeGroup.add(chediBell);
  const chediSpire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.3, 8), goldMat);
  chediSpire.position.set(0, 3.6, 3.5);
  templeGroup.add(chediSpire);

  // Temple lantern
  const tLamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bulbMat);
  tLamp.position.set(0, 2.9, 2.4);
  templeGroup.add(tLamp);

  // Keep templeRoofMat referenced cleanly
  tRoof1.material = templeRoofMat;
  group.add(templeGroup);

  addPointLight(group, libX, 3.2, 4.2, 0xffd166, 2.4, 22, ctx.registry);
  addPointLight(group, templeX, 3.0, 3.4, 0xfde68a, 1.8, 18, ctx.registry);

  tagShadows(group, ctx.enableShadows);
  return group;
}

