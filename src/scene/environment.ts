import * as THREE from 'three';
import { NightLightRegistry } from './buildings';
import { createRoadTexture } from './textures';

export interface AnimatedVehicle {
  group: THREE.Group;
  speed: number;
  direction: 1 | -1;
  limitX: number;
  headlights: THREE.MeshStandardMaterial[];
}

export interface EnvironmentAssets {
  clouds: THREE.Group[];
  boat: THREE.Group;
  vehicles: AnimatedVehicle[];
  starsMaterial: THREE.PointsMaterial;
  seaMesh: THREE.Mesh;
}

function createStreetLamp(
  x: number,
  z: number,
  rotY: number,
  registry: NightLightRegistry,
  withPointLight: boolean,
  enableShadows: boolean,
): THREE.Group {
  const lamp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.75,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.2,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0.1,
  });
  registry.lampBulbMaterials.push(bulbMat);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8), poleMat);
  base.position.y = 0.22;
  lamp.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), poleMat);
  post.position.y = 2.8;
  lamp.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.3), poleMat);
  arm.position.set(0, 5.3, 0.55);
  lamp.add(arm);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.3, 6), poleMat);
  cap.position.set(0, 5.2, 1.15);
  lamp.add(cap);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), bulbMat);
  bulb.position.set(0, 4.95, 1.15);
  lamp.add(bulb);

  if (withPointLight) {
    const light = new THREE.PointLight(0xffd166, 0, 22, 1.5);
    light.position.set(0, 4.7, 1.15);
    lamp.add(light);
    registry.nightPointLights.push({ light, maxIntensity: 2.6 });
  }

  if (enableShadows) {
    post.castShadow = true;
  }

  lamp.position.set(x, 0, z);
  lamp.rotation.y = rotY;
  return lamp;
}

function createLowPolyVehicle(
  bodyColor: number,
  isBus: boolean,
  registry: NightLightRegistry,
  enableShadows: boolean,
): { group: THREE.Group; headlights: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.1 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, metalness: 0.2 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: new THREE.Color(0xfef08a),
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  registry.lampBulbMaterials.push(hlMat);

  const len = isBus ? 5.2 : 3.2;
  const w = isBus ? 1.9 : 1.65;
  const h = isBus ? 1.5 : 0.85;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(len, h, w), bodyMat);
  chassis.position.y = 0.4 + h / 2;
  group.add(chassis);

  if (!isBus) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.38), cabinMat);
    cabin.position.set(-0.1, 0.4 + h + 0.35, 0);
    group.add(cabin);
  } else {
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, w + 0.04), cabinMat);
    windowStrip.position.set(0.1, 1.45, 0);
    group.add(windowStrip);
  }

  const wheelOffsets = isBus ? [-1.6, 1.6] : [-0.95, 0.95];
  for (const wx of wheelOffsets) {
    for (const wz of [-w / 2 - 0.04, w / 2 + 0.04]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 10), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.36, wz);
      group.add(wheel);
    }
  }

  // Front headlights (+X forward)
  for (const hz of [-w * 0.32, w * 0.32]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.28), hlMat);
    hl.position.set(len / 2 + 0.02, 0.75, hz);
    group.add(hl);
  }

  if (enableShadows) {
    chassis.castShadow = true;
  }

  return { group, headlights: [hlMat] };
}

function createCoconutPalm(x: number, z: number, scale: number, enableShadows: boolean): THREE.Group {
  const palm = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.7,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  // Curved 3-segment trunk
  let curY = 0;
  let curX = 0;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - i * 0.03, 0.22 - i * 0.03, 1.8, 7), trunkMat);
    seg.position.set(curX + i * 0.16, curY + 0.9, 0);
    seg.rotation.z = -0.09 * (i + 1);
    if (enableShadows) seg.castShadow = true;
    palm.add(seg);
    curY += 1.68;
    curX += 0.22;
  }

  // Star palm fronds
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.5, 4), frondMat);
    frond.scale.set(0.7, 1, 0.22);
    frond.position.set(curX + Math.cos(angle) * 1.1, curY - 0.1, Math.sin(angle) * 1.1);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -angle + Math.PI / 2;
    frond.rotation.x = Math.PI / 2 + 0.35;
    if (enableShadows) frond.castShadow = true;
    palm.add(frond);
  }

  palm.position.set(x, 0, z);
  palm.scale.setScalar(scale);
  palm.rotation.y = x * 0.7 + z * 0.3;
  return palm;
}

export function buildEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number,
  registry: NightLightRegistry,
  enableShadows: boolean,
): EnvironmentAssets {
  // 1. Vast Coastal Ocean Plane (Gulf of Thailand + Horizon)
  const seaGeo = new THREE.PlaneGeometry(560, 560, 24, 24);
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.25,
    metalness: 0.18,
    flatShading: true,
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.y = -1.6;
  seaMesh.receiveShadow = enableShadows;
  scene.add(seaMesh);

  // 2. Neighboring Mainland Ground on West & North (matching brown/tan districts in Tambon map)
  const neighborGeo = new THREE.BoxGeometry(190, 1.4, 230);
  const neighborMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    roughness: 0.92,
    flatShading: true,
  });
  const neighbor = new THREE.Mesh(neighborGeo, neighborMat);
  neighbor.position.set(-76, -1.8, -56);
  neighbor.receiveShadow = enableShadows;
  scene.add(neighbor);

  // 3. Sculpted Mueang Samut Songkhram Campus Island Plateau (matches map silhouette!)
  // Coordinates in 2D shape (x, y) map to (x, -y) after rotateX(-Math.PI/2)
  const landShape = new THREE.Shape();
  landShape.moveTo(-66, -48); // SW corner near 9 คลองโคน
  landShape.lineTo(-22, -48); // South below 7 แหลมใหญ่
  landShape.lineTo(-10, -64); // South Entrance & Road apron
  landShape.lineTo(14, -64);
  landShape.lineTo(22, -48); // Near 11 บางจะเกร็ง
  landShape.lineTo(54, -34); // East farm / 11 peninsula
  landShape.lineTo(66, -2); // East coast 5 บางแก้ว
  landShape.lineTo(56, 38); // NE 3 ลาดใหญ่
  landShape.lineTo(34, 68); // North tip 10 นางตะเคียน
  landShape.lineTo(10, 68);
  landShape.lineTo(-14, 50); // North 8 คลองเขิน
  landShape.lineTo(-42, 38); // NW 4 บ้านปรก & วัดช่องลม
  landShape.lineTo(-60, 14); // West 2 บางขันแตก
  landShape.lineTo(-66, -48);

  const landGeo = new THREE.ExtrudeGeometry(landShape, {
    steps: 1,
    depth: 1.6,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 1.2,
    bevelSegments: 2,
  });
  landGeo.rotateX(-Math.PI / 2);
  landGeo.translate(0, -1.65, 0);

  const landMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.receiveShadow = enableShadows;
  scene.add(landMesh);

  // Sandy coastal rim beneath campus plateau
  const sandMesh = new THREE.Mesh(
    landGeo.clone(),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9, flatShading: true }),
  );
  sandMesh.scale.set(1.03, 0.7, 1.03);
  sandMesh.position.y = -0.75;
  sandMesh.receiveShadow = enableShadows;
  scene.add(sandMesh);

  // 4. Campus Paved Walkways (offset >= 0.02 on Y to avoid Z-fighting)
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const addPath = (x1: number, z1: number, x2: number, z2: number, width: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, length), pathMat);
    mesh.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    mesh.rotation.y = angle;
    mesh.receiveShadow = enableShadows;
    scene.add(mesh);
  };

  // Main spine: Entrance -> Flagpole -> Central Office Building & Tambon 1
  addPath(0, 54, 0, 17, 4.2);
  addPath(0, 17, 0, -5, 4.0);
  addPath(0, -5, 16, -4, 2.6);
  // Branches to Left & Right Campus Zones
  addPath(0, 17, -26, 14, 2.8);
  addPath(-26, 14, -34, 32, 2.4);
  addPath(0, 17, 29, 11, 2.8);
  addPath(29, 11, 43, 25, 2.4);
  // Branches to Tambon Learning Centers
  addPath(0, -5, -18, -24, 2.0);
  addPath(-18, -24, -4, -40, 2.0);
  addPath(-4, -40, 24, -56, 2.0);
  addPath(16, -4, 31, -12, 2.2);
  addPath(31, -12, 38, -32, 2.0);
  addPath(16, -4, 29, 11, 2.0);
  addPath(38, -32, 50, -6, 2.0);
  addPath(0, -5, -24, -6, 2.0);
  addPath(-18, -24, -38, -20, 2.2);
  addPath(-38, -20, -24, -6, 2.0);
  addPath(-24, -6, -46, 4, 2.0);
  addPath(-46, 4, -52, 36, 2.0);
  addPath(0, 36, -14, 36, 2.0);
  addPath(0, 36, 14, 36, 2.0);

  // 5. South Main Road (ด้านหน้า ทิศใต้: ถนนใหญ่)
  const roadTex = createRoadTexture(maxAnisotropy);
  roadTex.wrapS = THREE.RepeatWrapping;
  roadTex.repeat.set(8, 1);
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(156, 0.16, 10.5),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 }),
  );
  road.position.set(0, 0.08, 59);
  road.receiveShadow = enableShadows;
  scene.add(road);

  // Crosswalk at entrance
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  for (let cx = -3; cx <= 3; cx += 1.2) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 5.2), crosswalkMat);
    stripe.position.set(cx, 0.17, 59);
    scene.add(stripe);
  }

  // 6. Streetlamps along Main Road & Central Campus Walkway
  const roadLampX = [-48, -32, -16, 16, 32, 48];
  roadLampX.forEach((lx, idx) => {
    // Enable point lights on half the lamps to keep GPU shader budget lean and bright
    scene.add(createStreetLamp(lx, 53.2, 0, registry, idx % 2 === 0, enableShadows));
  });
  // Central walkway lamps
  for (const lz of [28, 38]) {
    scene.add(createStreetLamp(-3.5, lz, Math.PI / 2, registry, lz === 38, enableShadows));
    scene.add(createStreetLamp(3.5, lz, -Math.PI / 2, registry, lz === 28, enableShadows));
  }

  // 7. Moving Low-Poly Vehicles on South Road
  const vehicles: AnimatedVehicle[] = [];
  const busData = createLowPolyVehicle(0xfacc15, true, registry, enableShadows);
  busData.group.position.set(-28, 0.16, 56.8);
  scene.add(busData.group);
  vehicles.push({ group: busData.group, speed: 6.5, direction: 1, limitX: 68, headlights: busData.headlights });

  const car1 = createLowPolyVehicle(0xef4444, false, registry, enableShadows);
  car1.group.position.set(22, 0.16, 61.2);
  car1.group.rotation.y = Math.PI;
  scene.add(car1.group);
  vehicles.push({ group: car1.group, speed: 9.0, direction: -1, limitX: 68, headlights: car1.headlights });

  const car2 = createLowPolyVehicle(0x06b6d4, false, registry, enableShadows);
  car2.group.position.set(-55, 0.16, 56.8);
  scene.add(car2.group);
  vehicles.push({ group: car2.group, speed: 8.2, direction: 1, limitX: 68, headlights: car2.headlights });

  // 8. Perimeter Low-Poly Fence along South Front
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const fenceRailMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const fx = side * (11 + i * 5.2);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), fencePostMat);
      post.position.set(fx, 0.9, 49);
      scene.add(post);
      if (i < 5) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.18), fenceRailMat);
        rail.position.set(fx + side * 2.6, 0.85, 49);
        scene.add(rail);
      }
    }
  }

  // 9. InstancedMesh Low-Poly Trees (ต้นไม้รอบรั้ว & ทั่วบริเวณ)
  const treePositions: Array<[number, number]> = [
    // Perimeter south road trees
    [-58, 51], [-44, 51], [-30, 51], [-18, 51], [18, 51], [30, 51], [44, 51], [58, 51],
    // West & North perimeter grove
    [-60, 22], [-58, -12], [-52, -26], [-34, -36], [-18, -46], [8, -56], [38, -56], [52, -38],
    // East & Farm perimeter
    [58, -20], [56, 10], [54, 28], [32, 42], [22, 44], [-24, 44],
    // Inner campus shade trees
    [-12, 8], [14, 15], [-15, 22], [15, 22], [6, -24], [-14, -14], [22, -22], [-50, -12],
    [40, 6], [-38, 22], [-40, 44], [4, -28],
  ];

  const treeCount = treePositions.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.8, 6);
  trunkGeo.translate(0, 0.9, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const crownGeo = new THREE.DodecahedronGeometry(1.5, 0);
  crownGeo.translate(0, 2.75, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    flatShading: true,
  });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

  const dummy = new THREE.Object3D();
  const palette = [0x22c55e, 0x16a34a, 0x4ade80, 0x15803d, 0x65a30d];
  const tint = new THREE.Color();

  treePositions.forEach(([tx, tz], i) => {
    const s = 0.85 + ((i * 37) % 30) / 100; // ±15% natural variation
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    tint.setHex(palette[i % palette.length]);
    crowns.setColorAt(i, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  if (enableShadows) {
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;
  }
  scene.add(trunks);
  scene.add(crowns);

  // 10. Signature Samut Songkhram Coconut Palms (near Farm & Coast)
  const palmSpots: Array<[number, number, number]> = [
    [48, 30, 1.1],
    [52, 20, 0.95],
    [22, 39, 1.05],
    [-44, 42, 1.15],
    [-58, 30, 1.0],
    [57, 2, 1.08],
  ];
  for (const [px, pz, ps] of palmSpots) {
    scene.add(createCoconutPalm(px, pz, ps, enableShadows));
  }

  // 11. Cute Low-Poly Thai Fishing Boat on Gulf of Thailand (SE Coast)
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const trimBoatMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 2.1), hullMat);
  hull.position.y = 0.4;
  boat.add(hull);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 4), trimBoatMat);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(3.6, 0.6, 0);
  boat.add(prow);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 1.5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  cabin.position.set(-0.6, 1.35, 0);
  boat.add(cabin);
  boat.position.set(42, -1.55, 48);
  boat.rotation.y = 0.6;
  scene.add(boat);

  // 12. Fluffy Low-Poly Clouds
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const cloudSpots: Array<[number, number, number]> = [
    [-45, 38, -42],
    [15, 42, -50],
    [55, 36, -15],
    [-30, 40, 28],
    [35, 39, 36],
  ];
  cloudSpots.forEach(([cx, cy, cz], idx) => {
    const cg = new THREE.Group();
    const sizes = [2.6, 3.4, 2.4];
    const offsets = [-2.2, 0, 2.2];
    sizes.forEach((sz, j) => {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), cloudMat);
      puff.position.set(offsets[j], j === 1 ? 0.6 : 0, (j % 2) * 0.4);
      cg.add(puff);
    });
    cg.position.set(cx, cy, cz);
    cg.userData.speed = 0.7 + idx * 0.15;
    clouds.push(cg);
    scene.add(cg);
  });

  // 13. Starfield Dome for Night Mode
  const starCount = 360;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 190;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMaterial = new THREE.PointsMaterial({
    color: 0xfef9c3,
    size: 1.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starsGeo, starsMaterial);
  scene.add(stars);

  return { clouds, boat, vehicles, starsMaterial, seaMesh };
}
