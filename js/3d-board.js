/**
 * UZ CHESS GAMES — Three.js WebGL 3D Shaxmat Taxtasi va Donalar Dvigateli
 * 3–12 qismli protsedurali Staunton donalari, PBR materiallar, RoomEnvironment,
 * soyalar, silliq yurish animatsiyalari, kamera burchaklari va sensorli boshqaruv.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const BOARD_TOP_Y = 0.16;
const SQ_SIZE = 1.0;

// Pre-allocated scratch math helpers (zero GC in loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

function detectSoftwareGl() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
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

function createProceduralWoodOrMarbleTexture(baseHex, isDark, isMarble, maxAniso) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (isMarble) {
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(60,70,90,0.12)';
    for (let i = 0; i < 16; i++) {
      ctx.lineWidth = 0.8 + (i % 3) * 0.7;
      ctx.beginPath();
      let x = (i * 37) % 256;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 1; step <= 8; step++) {
        x += Math.sin(step * 1.3 + i) * 18;
        y = step * 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = isDark ? 'rgba(0,0,0,0.16)' : 'rgba(130,85,40,0.12)';
    for (let i = 0; i < 42; i++) {
      ctx.lineWidth = 1 + (i % 2);
      const y = (i * 6.2) % 256;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCoordLabelTexture(text, colorHex, maxAniso) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = colorHex;
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Har bir shaxmat donasini 3–12 qismdan iborat realistik Lathe + Extrude THREE.Group sifatida yaratadi.
 * Barcha donalar pastki-markazda (y = 0) joylashgan.
 */
function buildPieceGeometryGroup(type, color, mainMat, accentMat, kidsStyle = false) {
  const group = new THREE.Group();
  const s = kidsStyle ? 1.08 : 1.0;

  const addLathe = (points, mat = mainMat, segs = 24) => {
    const vecs = points.map(([r, y]) => new THREE.Vector2(r * s, y * s));
    const geo = new THREE.LatheGeometry(vecs, segs);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  if (type === 'p') {
    addLathe([
      [0.0, 0.0], [0.30, 0.0], [0.30, 0.06], [0.25, 0.11],
      [0.16, 0.19], [0.11, 0.38], [0.15, 0.44], [0.09, 0.48], [0.0, 0.48],
    ]);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145 * s, 0.025 * s, 10, 24), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.43 * s;
    collar.castShadow = true;
    group.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145 * s, 20, 16), mainMat);
    head.position.y = 0.59 * s;
    head.castShadow = true;
    head.receiveShadow = true;
    group.add(head);
  } else if (type === 'r') {
    addLathe([
      [0.0, 0.0], [0.34, 0.0], [0.34, 0.07], [0.28, 0.13],
      [0.21, 0.22], [0.18, 0.52], [0.24, 0.60], [0.24, 0.72], [0.17, 0.72], [0.17, 0.64], [0.0, 0.64],
    ]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20 * s, 0.024 * s, 10, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.58 * s;
    group.add(ring);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.10 * s, 0.07 * s), mainMat);
      merlon.position.set(Math.cos(angle) * 0.20 * s, 0.76 * s, Math.sin(angle) * 0.20 * s);
      merlon.rotation.y = -angle;
      merlon.castShadow = true;
      group.add(merlon);
    }
  } else if (type === 'n') {
    addLathe([
      [0.0, 0.0], [0.34, 0.0], [0.34, 0.07], [0.28, 0.14], [0.24, 0.21], [0.0, 0.21],
    ]);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.024 * s, 10, 24), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.19 * s;
    group.add(collar);

    const shape = new THREE.Shape();
    shape.moveTo(-0.14, 0.0);
    shape.lineTo(0.15, 0.0);
    shape.quadraticCurveTo(0.19, 0.22, 0.11, 0.42);
    shape.lineTo(0.22, 0.50);
    shape.lineTo(0.18, 0.60);
    shape.lineTo(0.05, 0.65);
    shape.lineTo(-0.01, 0.75);
    shape.lineTo(-0.08, 0.64);
    shape.quadraticCurveTo(-0.22, 0.42, -0.14, 0.0);

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    extrudeGeo.translate(0, 0, -0.08);
    const horseBody = new THREE.Mesh(extrudeGeo, mainMat);
    horseBody.scale.setScalar(s);
    horseBody.position.y = 0.18 * s;
    horseBody.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
    horseBody.castShadow = true;
    horseBody.receiveShadow = true;
    group.add(horseBody);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026 * s, 8, 8), accentMat);
    const eyeR = eyeL.clone();
    const zSign = color === 'w' ? 1 : -1;
    eyeL.position.set(0.085 * s, 0.72 * s, zSign * 0.08 * s);
    eyeR.position.set(-0.085 * s, 0.72 * s, zSign * 0.08 * s);
    group.add(eyeL, eyeR);
  } else if (type === 'b') {
    addLathe([
      [0.0, 0.0], [0.33, 0.0], [0.33, 0.07], [0.27, 0.13],
      [0.18, 0.24], [0.13, 0.56], [0.19, 0.63], [0.11, 0.68], [0.0, 0.68],
    ]);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18 * s, 0.025 * s, 10, 24), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.62 * s;
    group.add(collar);

    const mitre = new THREE.Mesh(new THREE.SphereGeometry(0.165 * s, 20, 16), mainMat);
    mitre.scale.set(0.92, 1.38, 0.92);
    mitre.position.y = 0.80 * s;
    mitre.castShadow = true;
    group.add(mitre);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 12, 12), accentMat);
    tip.position.y = 1.05 * s;
    tip.castShadow = true;
    group.add(tip);
  } else if (type === 'q') {
    addLathe([
      [0.0, 0.0], [0.36, 0.0], [0.36, 0.08], [0.29, 0.15],
      [0.20, 0.28], [0.14, 0.68], [0.22, 0.78], [0.25, 0.92], [0.16, 0.96], [0.0, 0.96],
    ]);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21 * s, 0.028 * s, 10, 24), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.77 * s;
    group.add(collar);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036 * s, 10, 10), accentMat);
      orb.position.set(Math.cos(a) * 0.22 * s, 0.98 * s, Math.sin(a) * 0.22 * s);
      group.add(orb);
    }

    const crownOrb = new THREE.Mesh(new THREE.SphereGeometry(0.09 * s, 14, 14), mainMat);
    crownOrb.position.y = 1.02 * s;
    crownOrb.castShadow = true;
    group.add(crownOrb);

    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05 * s), accentMat);
    jewel.position.y = 1.13 * s;
    group.add(jewel);
  } else if (type === 'k') {
    addLathe([
      [0.0, 0.0], [0.38, 0.0], [0.38, 0.08], [0.31, 0.16],
      [0.21, 0.30], [0.15, 0.74], [0.24, 0.86], [0.27, 1.02], [0.17, 1.06], [0.0, 1.06],
    ]);
    const collar1 = new THREE.Mesh(new THREE.TorusGeometry(0.23 * s, 0.028 * s, 10, 24), accentMat);
    collar1.rotation.x = Math.PI / 2;
    collar1.position.y = 0.84 * s;
    group.add(collar1);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.065 * s, 0.22 * s, 0.065 * s), accentMat);
    crossV.position.y = 1.19 * s;
    crossV.castShadow = true;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.06 * s, 0.065 * s), accentMat);
    crossH.position.y = 1.22 * s;
    crossH.castShadow = true;
    group.add(crossV, crossH);
  }

  return group;
}

function buildStarTargetGroup() {
  const group = new THREE.Group();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.85,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), starMat);
  core.position.y = 0.42;
  core.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 10, 24), starMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  group.add(core, ring);
  group.userData.isSpinningTarget = true;
  return group;
}

export class ChessBoard3D {
  constructor(mountEl, options = {}) {
    this.mountEl = mountEl;
    this.onSquareClick = options.onSquareClick || (() => {});
    this.theme = options.theme || {};
    this.kidsStyle = !!options.kidsStyle;
    this.flipped = !!options.flipped;

    this.isSoftwareGl = detectSoftwareGl();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e13);
    this.scene.fog = new THREE.FogExp2(0x0c0e13, 0.028);

    const width = mountEl.clientWidth || 720;
    const height = mountEl.clientHeight || 540;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.targetCamPos = new THREE.Vector3(0, 7.6, this.flipped ? -7.2 : 7.2);
    this.camera.position.copy(this.targetCamPos);
    this.cameraTransitionActive = false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mountEl.innerHTML = '';
    mountEl.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 16;
    this.controls.maxPolarAngle = Math.PI / 2.15;
    this.controls.minPolarAngle = 0.25;
    this.controls.target.set(0, 0.2, 0);

    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    this.squareMeshes = new Map();
    this.highlightMeshes = new Map();
    this.pieceGroups = new Map();
    this.animations = [];
    this.particles = [];
    this.clickableSquares = [];

    this.selectedSquare = null;
    this.legalTargets = new Map();
    this.lastMoveSquares = null;
    this.checkSquare = null;
    this.hintSquares = null;

    this._setupLighting();
    this._buildBoard();
    this._setupInteraction();

    this.clock = new THREE.Clock();
    this.disposed = false;
    this.frameId = 0;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this._resizeObserver = new ResizeObserver(() => this.handleResize());
    this._resizeObserver.observe(this.mountEl);

    this._onContextLost = (e) => {
      e.preventDefault();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost);

    this._startLoop();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x2a231c, 0.72);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.85);
    key.position.set(5.5, 9.5, 5.2);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xa5c4ff, 0.65);
    rim.position.set(-6, 5, -6);
    this.scene.add(rim);
  }

  _squareToWorld(square) {
    const fileIdx = FILES.indexOf(square[0]);
    const rankIdx = parseInt(square[1], 10) - 1;
    const x = (fileIdx - 3.5) * SQ_SIZE;
    const z = (3.5 - rankIdx) * SQ_SIZE;
    return { x, z };
  }

  _buildBoard() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const t = this.theme;
    const isMarble = t.id === 'marble_royal' || t.id === 'gold_imperial' || t.id === 'silver_obsidian';

    const frameMat = new THREE.MeshStandardMaterial({
      color: t.frame || '#3d2516',
      roughness: 0.35,
      metalness: t.id === 'gold_imperial' ? 0.45 : 0.15,
    });
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.32, 9.0), frameMat);
    baseFrame.position.y = 0.0;
    baseFrame.receiveShadow = true;
    baseFrame.castShadow = true;
    this.scene.add(baseFrame);

    // Gold trim border around playing grid
    const trimMat = new THREE.MeshStandardMaterial({
      color: t.accent || '#d4af37',
      roughness: 0.22,
      metalness: 0.85,
    });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.14, 0.33, 8.14), trimMat);
    trim.position.y = 0.002;
    this.scene.add(trim);

    // Subtle ground table surface under board
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x101218,
      roughness: 0.85,
      metalness: 0.05,
    });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.2, 48), tableMat);
    table.position.y = -0.26;
    table.receiveShadow = true;
    this.scene.add(table);

    const lightTex = createProceduralWoodOrMarbleTexture(t.lightSq || '#e8d5b5', false, isMarble, maxAniso);
    const darkTex = createProceduralWoodOrMarbleTexture(t.darkSq || '#7c4e2d', true, isMarble, maxAniso);

    const lightMat = new THREE.MeshStandardMaterial({
      map: lightTex,
      roughness: t.roughness ?? 0.45,
      metalness: t.metalness ?? 0.08,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      map: darkTex,
      roughness: t.roughness ?? 0.45,
      metalness: t.metalness ?? 0.08,
    });

    const sqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.08, SQ_SIZE);
    const hiGeo = new THREE.PlaneGeometry(SQ_SIZE * 0.9, SQ_SIZE * 0.9);
    hiGeo.rotateX(-Math.PI / 2);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sqName = `${FILES[c]}${8 - r}`;
        const isLight = (r + c) % 2 === 0;
        const { x, z } = this._squareToWorld(sqName);

        const sqMesh = new THREE.Mesh(sqGeo, isLight ? lightMat : darkMat);
        sqMesh.position.set(x, BOARD_TOP_Y - 0.02, z);
        sqMesh.receiveShadow = true;
        sqMesh.userData.square = sqName;
        this.scene.add(sqMesh);
        this.squareMeshes.set(sqName, sqMesh);
        this.clickableSquares.push(sqMesh);

        const hiMat = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const hiMesh = new THREE.Mesh(hiGeo, hiMat);
        hiMesh.position.set(x, BOARD_TOP_Y + 0.024, z);
        hiMesh.visible = false;
        this.scene.add(hiMesh);
        this.highlightMeshes.set(sqName, hiMesh);
      }
    }

    // Rank & File labels along the frame
    const labelGeo = new THREE.PlaneGeometry(0.32, 0.32);
    labelGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const fTex = createCoordLabelTexture(FILES[i].toUpperCase(), '#d4af37', maxAniso);
      const fMat = new THREE.MeshBasicMaterial({ map: fTex, transparent: true, depthWrite: false });
      const fMesh = new THREE.Mesh(labelGeo, fMat);
      fMesh.position.set((i - 3.5) * SQ_SIZE, BOARD_TOP_Y + 0.015, 4.26);
      this.scene.add(fMesh);

      const rTex = createCoordLabelTexture(String(8 - i), '#d4af37', maxAniso);
      const rMat = new THREE.MeshBasicMaterial({ map: rTex, transparent: true, depthWrite: false });
      const rMesh = new THREE.Mesh(labelGeo, rMat);
      rMesh.position.set(-4.26, BOARD_TOP_Y + 0.015, (i - 3.5) * SQ_SIZE);
      this.scene.add(rMesh);
    }
  }

  _getPieceMaterials(color) {
    const t = this.theme;
    const isWhite = color === 'w';
    if (this.kidsStyle) {
      const main = new THREE.MeshStandardMaterial({
        color: isWhite ? '#fffbeb' : '#2563eb',
        roughness: 0.35,
        metalness: 0.1,
      });
      const acc = new THREE.MeshStandardMaterial({
        color: isWhite ? '#f59e0b' : '#fbbf24',
        roughness: 0.25,
        metalness: 0.55,
      });
      return { main, acc };
    }

    const main = new THREE.MeshStandardMaterial({
      color: isWhite ? (t.whitePiece || '#f4ead5') : (t.blackPiece || '#261c16'),
      roughness: t.roughness ?? 0.32,
      metalness: t.metalness ?? 0.18,
    });
    const acc = new THREE.MeshStandardMaterial({
      color: t.accent || '#d4af37',
      roughness: 0.2,
      metalness: 0.85,
    });
    return { main, acc };
  }

  syncBoard(boardMatrix) {
    const desired = new Map();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = boardMatrix[r][c];
        if (!cell) continue;
        const sq = cell.square || `${FILES[c]}${8 - r}`;
        desired.set(sq, cell);
      }
    }

    // Remove pieces no longer at their square (unless animating into it)
    for (const [sq, grp] of this.pieceGroups.entries()) {
      const target = desired.get(sq);
      if (
        !target ||
        target.type !== grp.userData.type ||
        target.color !== grp.userData.color ||
        target.tag !== grp.userData.tag
      ) {
        this.scene.remove(grp);
        this.pieceGroups.delete(sq);
      }
    }

    // Add missing pieces
    for (const [sq, cell] of desired.entries()) {
      if (this.pieceGroups.has(sq)) continue;
      let grp;
      if (cell.tag === 'star' || cell.tag === 'target') {
        grp = buildStarTargetGroup();
      } else {
        const { main, acc } = this._getPieceMaterials(cell.color);
        grp = buildPieceGeometryGroup(cell.type, cell.color, main, acc, this.kidsStyle);
      }
      const { x, z } = this._squareToWorld(sq);
      grp.position.set(x, BOARD_TOP_Y + 0.02, z);
      grp.userData.square = sq;
      grp.userData.type = cell.type;
      grp.userData.color = cell.color;
      grp.userData.tag = cell.tag || null;
      this.scene.add(grp);
      this.pieceGroups.set(sq, grp);
    }
  }

  animateMove(fromSq, toSq, isKnight = false, onDone = null) {
    const grp = this.pieceGroups.get(fromSq);
    if (!grp) {
      if (onDone) onDone();
      return;
    }

    const captured = this.pieceGroups.get(toSq);
    if (captured) {
      this.scene.remove(captured);
      this.pieceGroups.delete(toSq);
    }

    this.pieceGroups.delete(fromSq);
    this.pieceGroups.set(toSq, grp);
    grp.userData.square = toSq;

    const start = grp.position.clone();
    const { x, z } = this._squareToWorld(toSq);
    const end = new THREE.Vector3(x, BOARD_TOP_Y + 0.02, z);

    this.animations.push({
      grp,
      start,
      end,
      elapsed: 0,
      duration: 0.26,
      hopHeight: isKnight ? 0.95 : 0.34,
      onDone,
    });
  }

  setHighlights({ selectedSquare = null, legalMoves = [], lastMove = null, checkSquare = null, hintMove = null }) {
    this.selectedSquare = selectedSquare;
    this.legalTargets.clear();
    for (const m of legalMoves) {
      this.legalTargets.set(m.to, !!m.captured);
    }
    this.lastMoveSquares = lastMove ? [lastMove.from, lastMove.to] : null;
    this.checkSquare = checkSquare;
    this.hintSquares = hintMove ? [hintMove.from, hintMove.to] : null;

    for (const [sq, mesh] of this.highlightMeshes.entries()) {
      let visible = false;
      let color = 0x22c55e;
      let opacity = 0.45;

      if (sq === this.checkSquare) {
        visible = true;
        color = 0xef4444;
        opacity = 0.72;
      } else if (sq === this.selectedSquare) {
        visible = true;
        color = 0xfacc15;
        opacity = 0.62;
      } else if (this.legalTargets.has(sq)) {
        visible = true;
        color = this.legalTargets.get(sq) ? 0xf97316 : 0x22c55e;
        opacity = 0.56;
      } else if (this.hintSquares && this.hintSquares.includes(sq)) {
        visible = true;
        color = 0x38bdf8;
        opacity = 0.52;
      } else if (this.lastMoveSquares && this.lastMoveSquares.includes(sq)) {
        visible = true;
        color = 0x38bdf8;
        opacity = 0.28;
      }

      mesh.visible = visible;
      if (visible) {
        mesh.material.color.setHex(color);
        mesh.material.opacity = opacity;
      }
    }
  }

  triggerCheckmateCelebration() {
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xfacc15 : 0xf8fafc,
        emissive: 0xd4af37,
        emissiveIntensity: 0.4,
        roughness: 0.2,
        metalness: 0.8,
      });
      const p = new THREE.Mesh(geo, mat);
      p.position.set((Math.random() - 0.5) * 5, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 5);
      p.userData.vy = 1.4 + Math.random() * 2.2;
      p.userData.life = 0;
      this.scene.add(p);
      this.particles.push(p);
    }
  }

  setCameraPreset(preset) {
    if (preset === 'white') {
      this.targetCamPos.set(0, 7.6, 7.2);
    } else if (preset === 'black') {
      this.targetCamPos.set(0, 7.6, -7.2);
    } else if (preset === 'top') {
      this.targetCamPos.set(0, 10.8, 0.25);
    } else if (preset === 'cinematic') {
      this.targetCamPos.set(5.8, 6.2, 6.2);
    }
    this.cameraTransitionActive = true;
  }

  _setupInteraction() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    this._onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    this._onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 9) return; // Dragged to rotate camera

      const rect = this.renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, this.camera);

      // Check pieces first, then squares
      const pieceMeshes = [];
      for (const grp of this.pieceGroups.values()) {
        pieceMeshes.push(grp);
      }
      const pHits = raycaster.intersectObjects(pieceMeshes, true);
      if (pHits.length > 0) {
        let obj = pHits[0].object;
        while (obj && !obj.userData.square) obj = obj.parent;
        if (obj?.userData?.square) {
          this.onSquareClick(obj.userData.square);
          return;
        }
      }

      const sqHits = raycaster.intersectObjects(this.clickableSquares, false);
      if (sqHits.length > 0 && sqHits[0].object.userData.square) {
        this.onSquareClick(sqHits[0].object.userData.square);
      }
    };

    this.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this._onPointerUp);
  }

  handleResize() {
    if (this.disposed || !this.mountEl) return;
    const width = this.mountEl.clientWidth || 720;
    const height = this.mountEl.clientHeight || 540;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  _afterDraw(cb) {
    const gl = this.renderer.getContext();
    if (!gl || !gl.fenceSync) {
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
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  _startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.08);
      const elapsed = this.clock.getElapsedTime();

      // Smooth damped camera preset transitions
      if (this.cameraTransitionActive) {
        const lambda = 7.0;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, lambda, dt);
        if (this.camera.position.distanceTo(this.targetCamPos) < 0.04) {
          this.camera.position.copy(this.targetCamPos);
          this.cameraTransitionActive = false;
        }
      }

      // Piece move animations
      for (let i = this.animations.length - 1; i >= 0; i--) {
        const anim = this.animations[i];
        anim.elapsed += dt;
        const t = Math.min(anim.elapsed / anim.duration, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        _vec3A.lerpVectors(anim.start, anim.end, eased);
        _vec3A.y += Math.sin(t * Math.PI) * anim.hopHeight;
        anim.grp.position.copy(_vec3A);
        if (t >= 1) {
          anim.grp.position.copy(anim.end);
          this.animations.splice(i, 1);
          if (anim.onDone) anim.onDone();
        }
      }

      // Spin target stars gently
      for (const grp of this.pieceGroups.values()) {
        if (grp.userData.isSpinningTarget) {
          grp.rotation.y = elapsed * 1.8;
          grp.position.y = BOARD_TOP_Y + 0.04 + Math.sin(elapsed * 3) * 0.06;
        }
      }

      // Victory particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.userData.life += dt;
        p.position.y += p.userData.vy * dt;
        p.rotation.y += dt * 3;
        p.userData.vy -= 2.4 * dt;
        if (p.userData.life > 2.4 || p.position.y < 0.1) {
          this.scene.remove(p);
          p.geometry.dispose();
          p.material.dispose();
          this.particles.splice(i, 1);
        }
      }

      // Subtle pulse on selected piece
      if (this.selectedSquare && this.pieceGroups.has(this.selectedSquare)) {
        const selGrp = this.pieceGroups.get(this.selectedSquare);
        const isAnimating = this.animations.some((a) => a.grp === selGrp);
        if (!isAnimating) {
          selGrp.position.y = BOARD_TOP_Y + 0.11 + Math.sin(elapsed * 5) * 0.04;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this._afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this._resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this._onPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.envRT?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}

/**
 * Xush kelibsiz ekrani uchun orqa fondagi sokin 3D shaxmat taxtasi animatsiyasi
 */
export function mountWelcomeBackground3D(canvasEl) {
  const isSoft = detectSoftwareGl();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.position.set(0, 6.5, 8.5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: !isSoft, alpha: true });
  renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const light1 = new THREE.DirectionalLight(0xf2d06b, 1.4);
  light1.position.set(4, 8, 5);
  const light2 = new THREE.HemisphereLight(0x94a3b8, 0x0a0b0e, 0.8);
  scene.add(light1, light2);

  const group = new THREE.Group();
  const sqGeo = new THREE.BoxGeometry(0.96, 0.08, 0.96);
  const mLight = new THREE.MeshStandardMaterial({ color: 0x2b2f3c, roughness: 0.4, metalness: 0.3 });
  const mDark = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.4, metalness: 0.3 });

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const m = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? mLight : mDark);
      m.position.set(c - 3.5, 0, r - 3.5);
      group.add(m);
    }
  }

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd8, roughness: 0.25, metalness: 0.75 });
  const king = buildPieceGeometryGroup('k', 'w', goldMat, silverMat, false);
  king.position.set(0.5, 0.04, 0.5);
  const knight = buildPieceGeometryGroup('n', 'b', silverMat, goldMat, false);
  knight.position.set(-1.5, 0.04, -0.5);
  group.add(king, knight);
  scene.add(group);

  let disposed = false;
  let rafId = 0;
  const clock = new THREE.Clock();

  const onResize = () => {
    if (disposed) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const loop = () => {
    if (disposed) return;
    const t = clock.getElapsedTime();
    group.rotation.y = t * 0.12;
    renderer.render(scene, camera);
    if (isSoft) {
      rafId = window.setTimeout(loop, 120);
    } else {
      rafId = requestAnimationFrame(loop);
    }
  };
  loop();

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    window.clearTimeout(rafId);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  };
}
