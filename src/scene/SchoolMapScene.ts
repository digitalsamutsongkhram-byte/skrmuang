import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMPUS_LOCATIONS, CampusLocation } from '../data/locations';
import {
  BuildingBuildContext,
  NightLightRegistry,
  buildAgriculturalPlot,
  buildBasketballCourt,
  buildCanteen,
  buildEntranceGate,
  buildFlagpoleAndLawn,
  buildLibraryComplex,
  buildMultipurposeDome,
  buildOfficeBuilding,
  buildTambonBuilding,
} from './buildings';
import { EnvironmentAssets, buildEnvironment } from './environment';
import { createContactShadowTexture } from './textures';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export interface SchoolMapSceneCallbacks {
  onSelectLocation: (locId: string) => void;
  onHoverLocation: (locId: string | null) => void;
  onUpdateLabels: (labels: ProjectedLabel[]) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dayBg = new THREE.Color(0xbae6fd);
const _dawnBg = new THREE.Color(0xfdba74);
const _duskBg = new THREE.Color(0xfb7185);
const _nightBg = new THREE.Color(0x0b132b);
const _skyMix = new THREE.Color();

const _daySunColor = new THREE.Color(0xfffbeb);
const _warmSunColor = new THREE.Color(0xfb923c);
const _moonColor = new THREE.Color(0x93c5fd);

const _dayHemiSky = new THREE.Color(0x7dd3fc);
const _nightHemiSky = new THREE.Color(0x1e293b);
const _dayHemiGround = new THREE.Color(0x86efac);
const _nightHemiGround = new THREE.Color(0x0f172a);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

export class SchoolMapScene {
  private container: HTMLElement;
  private callbacks: SchoolMapSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;

  private registry: NightLightRegistry = {
    windowMaterials: [],
    lampBulbMaterials: [],
    nightPointLights: [],
    flagMesh: null,
  };
  private envAssets: EnvironmentAssets;
  private clickableObjects: THREE.Object3D[] = [];
  private locationMap = new Map<string, CampusLocation>();
  private labelAnchors: Array<{ id: string; worldPos: THREE.Vector3 }> = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  private isFlying = false;
  private timeOfDay = 10.5; // Default bright cheerful morning (10:30)
  private nightFactor = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SchoolMapSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Renderer setup with Software-WebGL Guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // 2. Scene & RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = _dayBg.clone();
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0038);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls (360° orbit, zoom, pan)
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 460);
    this.camera.position.set(0, 62, 86);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 165;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06; // Prevent clipping below ground
    this.controls.target.set(0, 2, 0);

    // Cancel camera fly-to immediately when user takes control
    this.controls.addEventListener('start', () => {
      this.isFlying = false;
    });

    // 4. Three-Point + Celestial Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x86efac, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    this.sunLight.position.set(55, 80, 45);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 230;
      const d = 80;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    this.rimLight.position.set(-50, 35, -60);
    this.scene.add(this.rimLight);

    // Visual Low-Poly Sun & Moon Discs in the sky
    this.sunDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.5, 1),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.2, 1),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    this.scene.add(this.moonDisc);

    // 5. Build Environment & All Campus Buildings
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const contactShadowTex = createContactShadowTexture();
    const ctx: BuildingBuildContext = {
      maxAnisotropy,
      contactShadowTex,
      registry: this.registry,
      enableShadows: !this.isSoftwareGl,
    };

    this.envAssets = buildEnvironment(this.scene, maxAnisotropy, this.registry, !this.isSoftwareGl);
    this.buildAllCampusModels(ctx);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Apply initial lighting for 10:30 AM
    this.setTimeOfDay(this.timeOfDay);

    // 6. Bind Interaction & Resize Events
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start render loop
    this.tick();
  }

  private buildAllCampusModels(ctx: BuildingBuildContext) {
    const tambonVariants: Record<number, 'cottage' | 'stilt' | 'hall'> = {
      1: 'hall',
      2: 'cottage',
      3: 'hall',
      4: 'cottage',
      5: 'stilt',
      6: 'cottage',
      7: 'cottage',
      8: 'hall',
      9: 'stilt',
      10: 'cottage',
      11: 'stilt',
    };

    for (const loc of CAMPUS_LOCATIONS) {
      this.locationMap.set(loc.id, loc);
      if (loc.id === 'overview') continue;

      let group: THREE.Group;

      if (loc.id === 'office') {
        group = buildOfficeBuilding(ctx);
      } else if (loc.id === 'library-provincial') {
        group = buildLibraryComplex('provincial', ctx);
      } else if (loc.id === 'library-chalerm') {
        group = buildLibraryComplex('chalerm', ctx);
      } else if (loc.category === 'tambon' && loc.number) {
        const variant = tambonVariants[loc.number] || 'cottage';
        group = buildTambonBuilding(loc.number, loc.shortName, loc.accentColor, variant, ctx);
        // Orient western/eastern pavilions slightly toward central plaza for cozy organic layout
        if (loc.position[0] < -35) group.rotation.y = 0.25;
        if (loc.position[0] > 35) group.rotation.y = -0.25;
      } else if (loc.id === 'entrance') {
        group = buildEntranceGate(ctx);
      } else if (loc.id === 'flagpole') {
        group = buildFlagpoleAndLawn(ctx);
      } else if (loc.id === 'dome') {
        group = buildMultipurposeDome(ctx);
      } else if (loc.id === 'basketball') {
        group = buildBasketballCourt(ctx);
      } else if (loc.id === 'canteen') {
        group = buildCanteen(ctx);
      } else {
        group = buildAgriculturalPlot(ctx);
      }

      group.position.set(loc.position[0], loc.position[1], loc.position[2]);
      group.userData.locationId = loc.id;
      this.scene.add(group);
      this.clickableObjects.push(group);

      this.labelAnchors.push({
        id: loc.id,
        worldPos: new THREE.Vector3(loc.position[0], loc.labelHeight, loc.position[2]),
      });
    }
  }

  public flyToLocation(locId: string) {
    const loc = this.locationMap.get(locId);
    if (!loc) return;
    _targetLookAt.set(
      loc.position[0] + loc.lookAtOffset[0],
      loc.position[1] + loc.lookAtOffset[1],
      loc.position[2] + loc.lookAtOffset[2],
    );
    _targetCamPos.set(
      loc.position[0] + loc.cameraOffset[0],
      loc.position[1] + loc.cameraOffset[1],
      loc.position[2] + loc.cameraOffset[2],
    );
    this.isFlying = true;
  }

  public setTimeOfDay(hours: number) {
    this.timeOfDay = THREE.MathUtils.clamp(hours, 0, 24);
    const h = this.timeOfDay;

    // Sun angle: rises at 6:00, peaks at 12:00, sets at 18:00
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunElev = Math.sin(sunAngle); // >0 daytime, <=0 nighttime
    const sunX = -Math.cos(sunAngle) * 120;
    const sunY = sunElev * 105;
    const sunZ = 42;

    this.sunDisc.position.set(sunX, sunY, sunZ);
    this.sunDisc.visible = sunElev > -0.15;

    // Moon opposite the sun
    const moonX = Math.cos(sunAngle) * 120;
    const moonY = -sunElev * 95;
    const moonZ = -45;
    this.moonDisc.position.set(moonX, moonY, moonZ);
    this.moonDisc.visible = moonY > -15;

    // Compute smooth nightFactor (0 = bright day, 1 = full night)
    if (sunElev > 0.25) {
      this.nightFactor = 0;
    } else if (sunElev < -0.1) {
      this.nightFactor = 1;
    } else {
      this.nightFactor = 1 - THREE.MathUtils.smoothstep(sunElev, -0.1, 0.25);
    }

    // Sky & Fog color transitions across Dawn / Day / Sunset / Night
    if (h >= 5 && h < 7.5) {
      const t = (h - 5) / 2.5;
      _skyMix.copy(_nightBg).lerp(_dawnBg, t);
      if (t > 0.55) _skyMix.lerp(_dayBg, (t - 0.55) / 0.45);
    } else if (h >= 7.5 && h < 16.5) {
      _skyMix.copy(_dayBg);
    } else if (h >= 16.5 && h < 19.2) {
      const t = (h - 16.5) / 2.7;
      if (t < 0.5) {
        _skyMix.copy(_dayBg).lerp(_duskBg, t * 2);
      } else {
        _skyMix.copy(_duskBg).lerp(_nightBg, (t - 0.5) * 2);
      }
    } else {
      _skyMix.copy(_nightBg);
    }

    (this.scene.background as THREE.Color).copy(_skyMix);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyMix);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0034, 0.0052, this.nightFactor);
    }

    // Key directional light switches cleanly between warm Sun and cool Moon
    if (sunElev > 0) {
      this.sunLight.position.set(sunX, Math.max(sunY, 18), sunZ);
      const warmth = 1 - THREE.MathUtils.clamp(sunElev * 2.2, 0, 1);
      this.sunLight.color.copy(_daySunColor).lerp(_warmSunColor, warmth * 0.85);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.45, 1.75, Math.min(1, sunElev * 1.6));
    } else {
      this.sunLight.position.set(moonX, Math.max(moonY, 26), moonZ);
      this.sunLight.color.copy(_moonColor);
      this.sunLight.intensity = 0.42;
    }

    // Hemisphere & Environment IBL balance
    this.hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, this.nightFactor);
    this.hemiLight.groundColor.copy(_dayHemiGround).lerp(_nightHemiGround, this.nightFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.8, 0.38, this.nightFactor);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.45, 0.25, this.nightFactor);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.55, 0.18, this.nightFactor);

    // Night lights inside buildings, streetlamps, and stars!
    const lampStrength = THREE.MathUtils.smoothstep(this.nightFactor, 0.2, 0.85);
    for (const mat of this.registry.windowMaterials) {
      mat.emissiveIntensity = lampStrength * 1.45;
    }
    for (const mat of this.registry.lampBulbMaterials) {
      mat.emissiveIntensity = 0.15 + lampStrength * 2.2;
    }
    for (const entry of this.registry.nightPointLights) {
      entry.light.intensity = entry.maxIntensity * lampStrength;
    }

    // Starfield fade in & ocean tint
    this.envAssets.starsMaterial.opacity = lampStrength * 0.9;
    const seaMat = this.envAssets.seaMesh.material as THREE.MeshStandardMaterial;
    seaMat.color.setHex(0x38bdf8).lerp(new THREE.Color(0x0c4a6e), this.nightFactor * 0.82);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private handleContextRestored = () => {
    this.callbacks.onContextRestored?.();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private findLocationId(obj: THREE.Object3D | null): string | null {
    let cur = obj;
    while (cur) {
      if (cur.userData && typeof cur.userData.locationId === 'string') {
        return cur.userData.locationId;
      }
      cur = cur.parent;
    }
    return null;
  }

  private handlePointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return; // Ignore orbit drag releases

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);
    if (hits.length > 0) {
      const id = this.findLocationId(hits[0].object);
      if (id) {
        this.flyToLocation(id);
        this.callbacks.onSelectLocation(id);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);
    if (hits.length > 0) {
      const id = this.findLocationId(hits[0].object);
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      this.callbacks.onHoverLocation(id);
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverLocation(null);
    }
  };

  private handleResize() {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private updateAnimatedProps(delta: number, elapsed: number) {
    // 1. Waving Thai Flag vertices
    const flag = this.registry.flagMesh;
    if (flag) {
      const pos = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const wave = Math.sin(x * 1.9 - elapsed * 4.2) * (x / 3.6) * 0.28;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
    }

    // 2. Drifting Low-Poly Clouds
    for (const cloud of this.envAssets.clouds) {
      cloud.position.x += (cloud.userData.speed as number) * delta;
      if (cloud.position.x > 95) cloud.position.x = -95;
    }

    // 3. Gentle Boat Bobbing on Gulf of Thailand
    this.envAssets.boat.position.y = -1.55 + Math.sin(elapsed * 1.6) * 0.14;
    this.envAssets.boat.rotation.z = Math.sin(elapsed * 1.2) * 0.04;

    // 4. Driving Low-Poly School Bus & Cars on Southern Main Road
    for (const v of this.envAssets.vehicles) {
      v.group.position.x += v.speed * v.direction * delta;
      if (v.direction === 1 && v.group.position.x > v.limitX) {
        v.group.position.x = -v.limitX;
      } else if (v.direction === -1 && v.group.position.x < -v.limitX) {
        v.group.position.x = v.limitX;
      }
    }
  }

  private projectFloatingLabels() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const projected: ProjectedLabel[] = [];

    for (const anchor of this.labelAnchors) {
      _projVec.copy(anchor.worldPos);
      const distance = _projVec.distanceTo(this.camera.position);
      _projVec.project(this.camera);

      const inFront = _projVec.z >= -1 && _projVec.z <= 1;
      const sx = (_projVec.x * 0.5 + 0.5) * width;
      const sy = (-_projVec.y * 0.5 + 0.5) * height;
      const onScreen = inFront && sx > -60 && sx < width + 60 && sy > -40 && sy < height + 40;

      projected.push({
        id: anchor.id,
        x: sx,
        y: sy,
        visible: onScreen,
        distance,
      });
    }
    this.callbacks.onUpdateLabels(projected);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.elapsedTime;

    // Smooth camera fly-to damping
    if (this.isFlying) {
      const dampLambda = 4.8;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, dampLambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, dampLambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, dampLambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLookAt.x, dampLambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLookAt.y, dampLambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLookAt.z, dampLambda, delta);

      if (
        this.camera.position.distanceTo(_targetCamPos) < 0.25 &&
        this.controls.target.distanceTo(_targetLookAt) < 0.25
      ) {
        this.isFlying = false;
      }
    }

    this.controls.update();
    this.updateAnimatedProps(delta, elapsed);
    this.renderer.render(this.scene, this.camera);
    this.projectFloatingLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);

    this.controls.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
