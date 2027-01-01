import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function announceSceneReady(api) {
  try {
    if (api && api.sceneReady && api.active) api.sceneReady();
  } catch (err) {}
}

/* 启动画面的 3D 金属徽章场景（由 src/splash-control.js 调度帧并负责进度条/淡出）。
 * 造型来自根目录 icon.svg：圆角方形金属底座 + 青绿色六边形嵌线与三条中心连线。 */
function bootSplashScene() {
  const api = window.MCUSplash;
  const host = document.getElementById('mcu-splash');
  if (!api || !api.active || !host) return;
  const canvas = document.getElementById('mcu-splash-canvas');
  if (!canvas) {
    host.classList.add('no-webgl');
    announceSceneReady(api);
    return;
  }
  /* 系统要求减弱动态时不创建 WebGL 场景，直接用静态徽标，避免消耗 GPU/阻塞启动 */
  if (api.reduceMotion) {
    host.classList.add('no-webgl');
    announceSceneReady(api);
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    host.classList.add('no-webgl');
    announceSceneReady(api);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 12.8);
  camera.lookAt(0, -0.62, 0);

  // ---------- 程序化拉丝纹理 ----------
  function brushedTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#e6e6e6';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2200; i++) {
      const y = Math.random() * 1024;
      const a = Math.random() * 0.040;
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')';
      g.lineWidth = 0.6 + Math.random() * 1.1;
      g.beginPath();
      g.moveTo(-10, y);
      g.lineTo(1034, y + (Math.random() - 0.5) * 1.4);
      g.stroke();
    }
    // 几条极淡的宽拉丝光带
    for (let i = 0; i < 7; i++) {
      const y = Math.random() * 1024;
      const h = 18 + Math.random() * 42;
      const gr = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,' + (0.015 + Math.random() * 0.018) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, y - h / 2, 1024, h);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  // ---------- 冷调摄影棚环境（柔光箱） ----------
  function studioEnvironment() {
    const W = 1024;
    const H = 512;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#0a0d11');
    base.addColorStop(0.5, '#050709');
    base.addColorStop(1, '#070a0d');
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';

    function panel(cx, cy, w, h, alpha, rgb, angle) {
      const rot = angle || 0;
      g.save();
      g.translate(cx, cy);
      g.rotate(rot);
      const grad = g.createLinearGradient(-w / 2, 0, w / 2, 0);
      grad.addColorStop(0, 'rgba(' + rgb + ',0)');
      grad.addColorStop(0.28, 'rgba(' + rgb + ',' + (alpha * 0.55) + ')');
      grad.addColorStop(0.5, 'rgba(' + rgb + ',' + alpha + ')');
      grad.addColorStop(0.72, 'rgba(' + rgb + ',' + (alpha * 0.55) + ')');
      grad.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = grad;
      g.fillRect(-w / 2, -h / 2, w, h);
      g.restore();
    }

    // 正面的大面积柔光（在图标表面形成由左至右的柔和明暗过渡）
    g.filter = 'blur(34px)';
    panel(792, 158, 300, 280, 0.24, '232,242,248', -0.1);
    // 正面反射区：一条斜向玻璃高光带（映射到方形表面形成斜向光泽）
    g.filter = 'blur(11px)';
    const sheen = g.createLinearGradient(730, 296, 804, 206);
    sheen.addColorStop(0.0, 'rgba(8,16,22,0)');
    sheen.addColorStop(0.35, 'rgba(50,84,100,0.20)');
    sheen.addColorStop(0.62, 'rgba(178,224,238,0.44)');
    sheen.addColorStop(0.78, 'rgba(244,253,255,0.86)');
    sheen.addColorStop(0.9, 'rgba(150,190,205,0.24)');
    sheen.addColorStop(1.0, 'rgba(40,70,84,0)');
    g.fillStyle = sheen;
    g.fillRect(696, 176, 140, 152);
    // 正面右侧竖条高光
    g.filter = 'blur(7px)';
    panel(884, 226, 38, 300, 0.92, '246,253,255', 0.05);
    panel(744, 170, 16, 250, 0.45, '228,248,252', 0.02);
    // 左侧大柔光箱（勾亮左上倒角）
    g.filter = 'blur(24px)';
    panel(168, 150, 230, 295, 0.95, '240,247,250', -0.12);
    // 顶部横条
    panel(430, 52, 370, 52, 0.82, '236,248,252', 0);
    // 右后冷色轮廓光
    panel(612, 205, 86, 270, 0.42, '136,208,228', 0.08);
    // 底部微弱反弹
    g.filter = 'blur(40px)';
    const bounce = g.createRadialGradient(420, 480, 10, 420, 480, 340);
    bounce.addColorStop(0, 'rgba(54,96,112,0.28)');
    bounce.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bounce;
    g.fillRect(0, 0, W, H);

    g.filter = 'none';
    g.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    pmrem.dispose();
    return rt.texture;
  }
  const envTex = studioEnvironment();
  scene.environment = envTex;

  // ---------- 背景 ----------
  const bgMat = new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec2 vUv;',
      'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main() {',
      '  vec2 p = vUv - vec2(0.5, 0.59);',
      '  float d = length(p * vec2(1.55, 1.0));',
      '  vec3 base = vec3(0.0032, 0.0044, 0.0056);',
      '  vec3 glow = vec3(0.024, 0.032, 0.038);',
      '  float a = smoothstep(0.58, 0.0, d);',
      '  vec3 col = mix(base, glow, a * a * 0.9);',
      '  // 左上方的棚灯漫反射',
      '  float tl = smoothstep(1.0, 0.0, length((vUv - vec2(0.10, 0.98)) * vec2(1.0, 1.15)));',
      '  col += vec3(0.0085, 0.0105, 0.0125) * tl * 0.6;',
      '  // 底部的极弱反光',
      '  float bt = smoothstep(0.8, 0.0, length((vUv - vec2(0.5, -0.12)) * vec2(0.75, 1.5)));',
      '  col += vec3(0.0030, 0.0045, 0.0058) * bt * 0.75;',
      '  // 图标背后的极淡冷色环境光晕',
      '  float halo = smoothstep(0.5, 0.0, length((vUv - vec2(0.5, 0.592)) * vec2(1.85, 1.0)));',
      '  col += vec3(0.0030, 0.0105, 0.0125) * halo * 0.62;',
      '  // 轻微抖动，防止暗部出色带',
      '  col += (hash(gl_FragCoord.xy) - 0.5) * 0.0009;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  });
  const bgGeo = new THREE.PlaneGeometry(40, 25);
  const bgMesh = new THREE.Mesh(bgGeo, bgMat);
  bgMesh.position.z = -4;
  scene.add(bgMesh);

  // ---------- 灯光 ----------
  const key = new THREE.DirectionalLight(0xfff6ec, 2.4);
  key.position.set(-3.6, 4.8, 6.0);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xa9d3e2, 1.0);
  fill.position.set(4.4, 1.2, 5.0);
  scene.add(fill);
  const backRim = new THREE.DirectionalLight(0xbfe8f2, 0.85);
  backRim.position.set(3.0, -2.0, -4.0);
  scene.add(backRim);
  // 左前上方的点状棚灯：在金属表面留下柔和的高光过渡
  const specLight = new THREE.PointLight(0xd8f2ff, 26, 16, 2);
  specLight.position.set(-3.8, 3.6, 5.2);
  scene.add(specLight);
  scene.add(new THREE.AmbientLight(0x9fb4c0, 0.16));

  // ---------- 图标主体 ----------
  const root = new THREE.Group();
  scene.add(root);

  const S = 2.72;
  const K = S / 64;
  const BEVEL = 0.055;
  const DEPTH = 0.16;
  const FRONT_Z = DEPTH / 2 + BEVEL; // 0.135

  function addRoundedRect(p, w, h, r) {
    const x = -w / 2;
    const y = -h / 2;
    p.moveTo(x + r, y);
    p.lineTo(x + w - r, y);
    p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r);
    p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h);
    p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r);
    p.quadraticCurveTo(x, y, x + r, y);
    return p;
  }
  function roundedRectShape(w, h, r) {
    return addRoundedRect(new THREE.Shape(), w, h, r);
  }

  // 圆角方形金属底座：按 icon.svg 的 14/64 圆角比例建模
  const tileShape = roundedRectShape(S - BEVEL * 2, S - BEVEL * 2, 14 * K - BEVEL);
  let tileGeo = new THREE.ExtrudeGeometry(tileShape, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 10,
    curveSegments: 40
  });
  tileGeo.translate(0, 0, -DEPTH / 2);
  tileGeo.deleteAttribute('uv');
  tileGeo.deleteAttribute('normal');
  tileGeo = mergeVertices(tileGeo, 1e-4);
  tileGeo.computeVertexNormals();

  // 重新生成平面 UV，用于极淡的拉丝粗糙度纹理
  {
    const pos = tileGeo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / S + 0.5;
      uv[i * 2 + 1] = pos.getY(i) / S + 0.5;
    }
    tileGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  const brushTex = brushedTexture();
  const tileMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f3841,
    metalness: 0.56,
    roughness: 0.36,
    roughnessMap: brushTex,
    clearcoat: 0.72,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.68
  });
  const tile = new THREE.Mesh(tileGeo, tileMat);
  root.add(tile);

  // 图标几何：64×64 坐标系 → 世界坐标（y 轴翻转）
  const rawPts = [
    [32, 11.5], [49.4, 21.5], [49.4, 41.5],
    [32, 51.5], [14.6, 41.5], [14.6, 21.5]
  ];
  const pts2 = rawPts.map(function (pt) {
    return new THREE.Vector2((pt[0] - 32) * K, (32 - pt[1]) * K);
  });
  const center2 = new THREE.Vector2(0, (32 - 31.5) * K);

  const inlayMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a7684,
    emissive: 0x15c6d4,
    emissiveIntensity: 0.92,
    roughness: 0.075,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.022,
    envMapIntensity: 1.18,
    specularIntensity: 1.0
  });
  const grooveMat = new THREE.MeshStandardMaterial({
    color: 0x07090b, roughness: 0.52, metalness: 0.35, envMapIntensity: 0.5
  });

  const inlay = new THREE.Group();
  root.add(inlay);

  function addRod(group, a, b, radius, z, mat) {
    const dir = new THREE.Vector3(b.x - a.x, b.y - a.y, 0);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 24, 1, false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(mesh);
  }
  function addSphere(group, p, radius, z, mat) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), mat);
    mesh.position.set(p.x, p.y, z);
    group.add(mesh);
  }

  // 六边形轮廓 + 中心三条连线
  const segments = [];
  for (let i = 0; i < 6; i++) segments.push([pts2[i], pts2[(i + 1) % 6]]);
  segments.push([center2, pts2[0]]);
  segments.push([center2, pts2[4]]);
  segments.push([center2, pts2[2]]);

  const R_CYAN = 0.050;
  const R_GROOVE = 0.062;
  for (const seg of segments) {
    addRod(inlay, seg[0], seg[1], R_GROOVE, FRONT_Z - 0.068, grooveMat);
    addRod(inlay, seg[0], seg[1], R_CYAN, FRONT_Z - 0.002, inlayMat);
  }
  for (const p of pts2.concat([center2])) {
    addSphere(inlay, p, R_GROOVE, FRONT_Z - 0.068, grooveMat);
    addSphere(inlay, p, R_CYAN, FRONT_Z - 0.002, inlayMat);
  }

  // 表面柔光溢色贴花（让发光嵌入件在金属面上形成轻微光晕）
  function emblemGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    const toC = function (p) {
      return [(p.x / (S / 2)) * 256 + 256, 256 - (p.y / (S / 2)) * 256];
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    function drawPath() {
      g.beginPath();
      const q = pts2.map(toC);
      g.moveTo(q[0][0], q[0][1]);
      for (let i = 1; i < 6; i++) g.lineTo(q[i][0], q[i][1]);
      g.closePath();
      const c0 = toC(center2);
      g.moveTo(c0[0], c0[1]); g.lineTo(q[0][0], q[0][1]);
      g.moveTo(c0[0], c0[1]); g.lineTo(q[4][0], q[4][1]);
      g.moveTo(c0[0], c0[1]); g.lineTo(q[2][0], q[2][1]);
    }
    g.shadowColor = 'rgba(74, 226, 236, 0.85)';
    g.strokeStyle = 'rgba(86, 230, 238, 0.55)';
    g.lineWidth = 24;
    g.shadowBlur = 30;
    drawPath();
    g.stroke();
    g.shadowBlur = 14;
    g.strokeStyle = 'rgba(120, 240, 246, 0.42)';
    drawPath();
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const glowTex = emblemGlowTexture();
  const glowDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(S, S),
    new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.10,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    })
  );
  glowDecal.position.z = FRONT_Z + 0.001;
  root.add(glowDecal);

  // 嵌入件补光：让图标周围金属面沾染一点冷青色
  const inlayLight = new THREE.PointLight(0x63e8ee, 0.7, 3.0, 2.0);
  inlayLight.position.set(0, 0.0, 0.95);
  root.add(inlayLight);

  // 基准姿态：几乎正对镜头，仅留一点透视转角和立体感
  const baseRotX = 0.045;
  const baseRotY = -0.095;
  const baseRotZ = -0.008;
  root.rotation.set(baseRotX, baseRotY, baseRotZ);

  // ---------- 后期：只保留克制的辉光 ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.16, 0.42, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- 交互与渲染 ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  function onPointerMove(e) {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let disposed = false;
  let contextLost = false;
  let renderedStatic = false;
  let lastNow = 0;

  function onContextLost(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    contextLost = true;
    host.classList.add('no-webgl');
  }
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  function onResize() {
    if (disposed || contextLost) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  function renderFrame(state) {
    if (disposed || contextLost) return;
    if (state.reduceMotion) {
      if (renderedStatic) return;
      renderedStatic = true;
    }
    const now = performance.now();
    const dt = Math.min((now - (lastNow || now)) / 1000, 0.05);
    lastNow = now;
    const elapsed = state.reduceMotion ? 2.4 : state.elapsed;
    const intro = state.reduceMotion ? 1 : state.intro;

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3.5);

    // 入场：轻微推近 + 落定
    const bob = Math.sin(elapsed * 0.62) * 0.022;
    root.position.y = -0.10 * (1 - intro) + bob;
    root.position.z = 0;

    root.rotation.x = baseRotX + 0.11 * (1 - intro) + Math.sin(elapsed * 0.5 + 0.5) * 0.006 + pointer.y * 0.035;
    root.rotation.y = baseRotY + (1 - intro) * 0.12 + Math.sin(elapsed * 0.43) * 0.014 + pointer.x * 0.06;
    root.rotation.z = baseRotZ + (1 - intro) * 0.02;
    root.scale.setScalar(0.92 + 0.08 * intro);

    // 嵌入件呼吸辉光
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.25);
    inlayMat.emissiveIntensity = 0.88 + 0.07 * pulse + 0.3 * (1 - intro) * (1 - intro);
    bloom.strength = 0.14 + 0.025 * pulse + 0.2 * (1 - intro);
    glowDecal.material.opacity = 0.085 + 0.02 * pulse + 0.16 * (1 - intro);
    inlayLight.intensity = 0.62 + 0.12 * pulse;

    try {
      composer.render();
    } catch (err) {
      contextLost = true;
      host.classList.add('no-webgl');
    }
  }

  function disposeScene() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    try {
      root.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        for (let i = 0; i < mats.length; i++) {
          if (mats[i] && mats[i].dispose) mats[i].dispose();
        }
      });
      bgGeo.dispose();
      bgMat.dispose();
      envTex.dispose();
      brushTex.dispose();
      glowTex.dispose();
      if (composer.dispose) composer.dispose();
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
    } catch (err) { /* 释放失败不影响主程序 */ }
  }

  api.onFrame(renderFrame);
  api.onDone(disposeScene);
  announceSceneReady(api);
}

/* 让启动画面的静态底图先完成一帧绘制，再启动 WebGL，避免慢显卡上首帧被初始化卡住 */
function launchSplashScene() {
  window.requestAnimationFrame(function () {
    window.setTimeout(function () {
      try {
        bootSplashScene();
      } catch (err) {
        const splashHost = document.getElementById('mcu-splash');
        if (splashHost) splashHost.classList.add('no-webgl');
        announceSceneReady(window.MCUSplash);
      }
    }, 0);
  });
}

launchSplashScene();
