// Campo de pruebas en primera persona: un entorno real de 360° con dianas de acero en 3D.
// Solo dibuja cuando algo cambia, para no gastar gráfica con la ventana parada.
import * as T from '../vendor/three.js';

// Cada diana: ángulo en la foto, distancia en metros, tipo y, si se mueve, cuántos metros.
// Las distancias están medidas para que todas pisen suelo despejado.
export const MAPS = {
  nave: {
    label: 'Nave industrial', face: 142, shadow: 0.4, light: 1.2, exposure: 0.85,
    targets: [[142, 6.5, 'gong'], [125, 9, 'figure'], [162, 9, 'figure', 1.5], [-168, 8, 'gong'], [-140, 9, 'figure'], [-95, 6, 'gong'], [-52, 6, 'figure'], [-8, 5.5, 'gong'], [104, 9, 'figure']],
  },
  aerodromo: {
    label: 'Aeródromo', face: 0, shadow: 0.45, light: 2.2, exposure: 0.8,
    targets: [[0, 7, 'gong'], [-16, 10, 'figure'], [19, 12, 'figure', 2], [62, 8, 'gong'], [100, 10, 'figure'], [145, 8, 'gong'], [-155, 11, 'figure', 2], [-110, 8, 'gong'], [-62, 10, 'figure']],
  },
  desierto: {
    label: 'Desierto', face: 125, shadow: 0.55, light: 3, exposure: 0.75,
    targets: [[125, 7, 'gong'], [108, 8, 'figure'], [144, 9, 'figure', 1.6], [-172, 9, 'gong'], [-140, 10, 'figure', 2], [-100, 8, 'gong'], [-48, 8, 'figure'], [14, 6.5, 'gong'], [58, 6, 'figure']],
  },
  nieve: {
    label: 'Nieve', face: 50, shadow: 0.3, light: 1, exposure: 0.85, paint: '#d9552b',
    targets: [[50, 7, 'gong'], [33, 9, 'figure'], [66, 10, 'figure', 1.2], [105, 7, 'gong'], [-152, 8, 'figure'], [-132, 7, 'gong'], [-60, 9, 'figure'], [-25, 10, 'figure', 1.8], [-6, 7, 'gong']],
  },
  noche: {
    label: 'Noche', face: -54, shadow: 0.5, light: 0.5, exposure: 0.42, glow: '#ffc07a',
    targets: [[-54, 6, 'gong'], [-47, 9, 'figure'], [-63, 8, 'figure', 0.5], [66, 5.5, 'gong'], [160, 7, 'figure', 0.6], [172, 5, 'gong'], [98, 4.8, 'figure']],
  },
};

const EYE = 1.6;
const RAD = Math.PI / 180;

function paint(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function makeKit() {
  const worn = paint(512, (c, n) => {
    c.fillStyle = '#dedbd3';
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(${Math.random() < 0.5 ? '70,66,60' : '255,255,250'},${Math.random() * 0.07})`;
      c.beginPath();
      c.ellipse(Math.random() * n, Math.random() * n, Math.random() * 14, Math.random() * 3 + 0.5, Math.random() * 3, 0, 7);
      c.fill();
    }
  });
  const mark = paint(64, (c, n) => {
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(120,122,126,1)');
    g.addColorStop(0.28, 'rgba(52,53,56,1)');
    g.addColorStop(0.5, 'rgba(40,40,42,.5)');
    g.addColorStop(1, 'rgba(40,40,42,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
  });
  const soft = paint(128, (c, n) => {
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(0,0,0,.7)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
  });
  const figure = new T.Shape();
  [[-0.1, -0.4], [0.1, -0.4], [0.23, -0.2], [0.23, 0.14], [0.15, 0.25], [0.08, 0.25], [0.08, 0.4], [-0.08, 0.4], [-0.08, 0.25], [-0.15, 0.25], [-0.23, 0.14], [-0.23, -0.2]]
    .forEach(([x, y], i) => (i ? figure.lineTo(x, y) : figure.moveTo(x, y)));
  const extruded = new T.ExtrudeGeometry(figure, { depth: 0.012, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
  const round = new T.CylinderGeometry(0.2, 0.2, 0.016, 64);
  round.rotateX(Math.PI / 2);
  return {
    worn: new T.MeshStandardMaterial({ map: worn, roughness: 0.55, metalness: 0.15 }),
    steel: new T.MeshStandardMaterial({ color: '#4b4d50', roughness: 0.5, metalness: 0.85 }),
    mark: new T.MeshBasicMaterial({ map: mark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    soft: new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }),
    figure: extruded, round, dot: new T.PlaneGeometry(0.05, 0.05), box: new T.BoxGeometry(1, 1, 1),
  };
}

function bar(kit, parent, x, y, z, w, h, d, rz = 0) {
  const mesh = new T.Mesh(kit.box, kit.steel);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.rotation.z = rz;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

function makeTarget(kit, kind) {
  const root = new T.Group();
  const pivot = new T.Group();
  root.add(pivot);
  const plate = new T.Mesh(kind === 'gong' ? kit.round : kit.figure, kit.worn);
  plate.castShadow = plate.receiveShadow = true;
  if (kind === 'gong') {
    // Caballete con la placa colgada de dos varillas.
    for (const side of [-1, 1]) {
      bar(kit, root, side * 0.42, 0.79, 0.16, 0.035, 1.6, 0.035);
      bar(kit, root, side * 0.42, 0.79, -0.16, 0.035, 1.6, 0.035);
      bar(kit, root, side * 0.42, 0.02, 0, 0.05, 0.03, 0.6);
    }
    bar(kit, root, 0, 1.57, 0, 0.95, 0.04, 0.36);
    pivot.position.y = 1.56;
    for (const side of [-1, 1]) bar(kit, pivot, side * 0.12, -0.14, 0, 0.012, 0.28, 0.012);
    plate.position.y = -0.4;
  } else {
    bar(kit, root, 0, 0.02, 0, 0.5, 0.03, 0.42);
    bar(kit, root, 0, 0.36, -0.03, 0.05, 0.72, 0.03);
    pivot.position.y = 0.72;
    plate.position.set(0, 0.42, 0);
  }
  pivot.add(plate);
  const contact = new T.Mesh(new T.PlaneGeometry(1.3, 1), kit.soft);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.004;
  root.add(contact);
  return { root, pivot, plate, kind, angle: 0, speed: 0, down: 0, marks: [] };
}

// Busca en la foto el punto más luminoso: de ahí viene la luz de las dianas.
function findSun({ data, width, height }) {
  let best = -1, at = 0;
  for (let i = 0; i < (width * height) / 2; i++) {
    const l = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]; // el orden de los half-float se conserva
    if (l > best) { best = l; at = i; }
  }
  const phi = (((at % width) + 0.5) / width - 0.5) * Math.PI * 2;
  const y = Math.max(0.35, Math.sin((0.5 - (Math.floor(at / width) + 0.5) / height) * Math.PI));
  const flat = Math.sqrt(1 - y * y);
  return new T.Vector3(Math.cos(phi) * flat, y, Math.sin(phi) * flat);
}

export function createRange(canvas, { onHit, onReady }) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch { return null; }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.05, 200);
  camera.rotation.order = 'YXZ';
  const kit = makeKit();

  const sky = new T.Mesh(new T.SphereGeometry(100, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: null } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; varying vec3 d;
      void main(){ vec3 n = normalize(d);
        vec2 uv = vec2(atan(n.z, n.x) * 0.15915494 + 0.5, asin(clamp(n.y, -1., 1.)) * 0.31830989 + 0.5);
        gl_FragColor = vec4(texture2D(map, uv).rgb, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  sky.visible = false;
  scene.add(sky);

  const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.4 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -EYE;
  ground.receiveShadow = true;
  scene.add(ground);

  const sun = new T.DirectionalLight('#fff', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const course = new T.Group();
  scene.add(course);
  let targets = [];
  function placeTargets(list) {
    course.clear();
    targets = list.map(([deg, dist, kind, range = 0]) => {
      const t = makeTarget(kit, kind);
      const holder = new T.Group();
      holder.rotation.y = -deg * RAD;
      t.root.position.set(0, -EYE, -dist);
      holder.add(t.root);
      course.add(holder);
      return { ...t, range };
    });
  }

  let yaw = 0, pitch = -0.045, kick = 0, zoom = 1, aiming = false, active = false;
  let frame = 0, last = 0, clock = 0, token = 0, width = 1, height = 1;
  const ray = new T.Raycaster();
  const center = new T.Vector2();

  function step(dt) {
    let busy = active;
    if (active) clock += dt;
    for (const t of targets) {
      if (t.range) t.root.position.x = Math.sin(clock * 0.8) * t.range;
      if (t.kind === 'gong') {
        if (Math.abs(t.angle) + Math.abs(t.speed) > 0.002) {
          t.speed += (-24 * Math.sin(t.angle) - 1.1 * t.speed) * dt;
          t.angle += t.speed * dt;
          busy = true;
        } else t.angle = t.speed = 0;
      } else if (t.down > 0 || t.angle < -0.001) {
        t.down -= dt;
        t.angle += ((t.down > 0 ? -1.5 : 0) - t.angle) * Math.min(1, dt * (t.down > 0 ? 16 : 5));
        busy = true;
      }
      t.pivot.rotation.x = t.angle;
    }
    if (kick > 0.0001) { kick *= Math.exp(-dt * 12); busy = true; }
    const want = aiming ? 2.2 : 1;
    if (Math.abs(want - zoom) > 0.002) { zoom += (want - zoom) * Math.min(1, dt * 14); busy = true; } else zoom = want;
    return busy;
  }

  function draw(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    const busy = step(dt);
    const half = Math.tan(40 * RAD) / zoom; // 80° de campo horizontal, como en un shooter
    camera.aspect = width / height;
    camera.fov = (2 * Math.atan(half / Math.max(1, camera.aspect))) / RAD;
    camera.updateProjectionMatrix();
    camera.rotation.set(pitch + kick, yaw, 0);
    renderer.render(scene, camera);
    frame = busy ? requestAnimationFrame(draw) : 0;
  }
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };

  return {
    resize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      wake();
    },
    async load(name) {
      const mine = ++token;
      const map = MAPS[name];
      const base = new URL('../assets/maps/', import.meta.url);
      const photo = fetch(new URL(`${name}.jpg`, base)).then((r) => r.blob())
        .then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' }));
      const [bitmap, hdr] = await Promise.all([photo, new T.HDRLoader().loadAsync(new URL(`${name}.hdr`, base).href)]);
      if (mine !== token) { bitmap.close(); hdr.dispose(); return; }

      const texture = new T.Texture(bitmap);
      Object.assign(texture, { flipY: false, colorSpace: T.SRGBColorSpace, generateMipmaps: false, minFilter: T.LinearFilter, needsUpdate: true });
      texture.onUpdate = () => bitmap.close();
      sky.material.uniforms.map.value?.dispose();
      sky.material.uniforms.map.value = texture;
      sky.visible = true;

      const pmrem = new T.PMREMGenerator(renderer);
      scene.environment?.dispose();
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      pmrem.dispose();
      sun.position.copy(findSun(hdr.image)).multiplyScalar(30);
      hdr.dispose();
      sun.intensity = map.light;
      sun.color.set(map.glow ?? '#ffffff');
      kit.worn.color.set(map.paint ?? '#ffffff');
      ground.material.opacity = map.shadow;
      renderer.toneMappingExposure = map.exposure;

      yaw = -map.face * RAD;
      pitch = -0.045;
      placeTargets(map.targets);
      renderer.compile(scene, camera);
      wake();
      onReady(name);
    },
    look(dx, dy) {
      const k = 0.0018 / zoom;
      yaw -= dx * k;
      pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * k));
      wake();
    },
    aim(on) { aiming = on; wake(); },
    setActive(on) { active = on; if (!on) aiming = false; wake(); },
    angle: () => ({ yaw: yaw / RAD, pitch: pitch / RAD }),
    shoot() {
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      ray.setFromCamera(center, camera);
      const [hit] = ray.intersectObjects(targets.map((t) => t.plate), false);
      kick = Math.min(0.03, kick + 0.012);
      wake();
      const t = hit && targets.find((x) => x.plate === hit.object);
      if (!t || t.down > 0) return false;
      const mark = new T.Mesh(kit.dot, kit.mark);
      mark.position.copy(t.plate.worldToLocal(hit.point.clone()));
      mark.position.z = t.kind === 'gong' ? 0.0095 : 0.0165;
      t.plate.add(mark);
      t.marks.push(mark);
      if (t.marks.length > 14) t.marks.shift().removeFromParent();
      if (t.kind === 'gong') t.speed -= 3.2;
      else t.down = 1.3;
      onHit();
      return true;
    },
  };
}
