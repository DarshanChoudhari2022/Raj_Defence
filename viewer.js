import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// The scene is an exterior display miniature in arbitrary scene units.
function makeModel(design, shaded) {
  const model = new THREE.Group();
  const finish = (color, metallic = 0.15) => shaded
    ? new THREE.MeshStandardMaterial({ color, metalness: metallic, roughness: 0.34, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const pearl = finish(design === 'maritime' ? 0xd8e3e6 : 0xe1e4df, 0.4);
  const carbon = finish(0x282d2f, 0.45);
  const trim = finish(0x65706c, 0.5);
  const darkMetal = finish(0x3a4042, 0.7);
  const glass = finish(0x111518, 0.85);
  const navRed = finish(0xd93829, 0.2);
  const navGreen = finish(0x2fa84f, 0.2);
  const hiVis = finish(0xfa681c, 0.25);
  const accent = finish(design === 'underwater' ? 0xe39826 : design === 'maritime' ? 0x265d72 : 0x516141);
  function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    model.add(part);
    return part;
  }
  function oval(material, position, scale) {
    const part = mesh(new THREE.SphereGeometry(1, 32, 18), material, ...position);
    part.scale.set(...scale);
    return part;
  }
  function bar(from, to, radius, material) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const part = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 12), material);
    part.position.copy(a).lerp(b, 0.5);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return part;
  }
  // Rounded lofts convey the external silhouette without modelling internal hardware.
  function surface(left, right, rootWidth, tipWidth, material) {
    const a = new THREE.Vector3(...left), b = new THREE.Vector3(...right);
    const span = b.clone().sub(a).normalize(), chord = new THREE.Vector3(0, 0, 1);
    const normal = chord.clone().cross(span).normalize();
    const vertices = [], indices = [], rings = 15, sides = 24;
    for (let r = 0; r <= rings; r++) {
      const t = r / rings, center = a.clone().lerp(b, t);
      const tip = t > .87 ? Math.sqrt(Math.max(.004, 1 - Math.pow((t - .87) / .13, 2))) : 1;
      const width = THREE.MathUtils.lerp(rootWidth, tipWidth, t) * tip;
      for (let j = 0; j < sides; j++) {
        const angle = j / sides * Math.PI * 2;
        const point = center.clone().addScaledVector(chord, Math.cos(angle) * width)
          .addScaledVector(normal, Math.sin(angle) * Math.min(.105, width * .2) * tip);
        vertices.push(point.x, point.y, point.z);
        if (r < rings) {
          const p = r * sides + j, q = r * sides + (j + 1) % sides;
          indices.push(p, q, p + sides, q, q + sides, p + sides);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices); geo.computeVertexNormals(); return mesh(geo, material);
  }
  const cargo = design === 'cargo', marine = design === 'maritime', sub = design === 'underwater';
  const lift = ['vtol', 'cargo', 'maritime'].includes(design);
  const bodyWidth = sub ? .52 : cargo ? .55 : .36;
  const profile = [[0, -2.7], [.16, -2.45], [.32, -1.75], [.76, -.7], [1, .25], [1, .85], [.91, 1.4], [.65, 1.94], [.3, 2.3], [0, 2.43]];
  const curve = new THREE.SplineCurve(profile.map(([r, l]) => new THREE.Vector2(r * bodyWidth, l)));
  const fuselage = mesh(new THREE.LatheGeometry(curve.getPoints(72), 56), sub ? accent : pearl);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.z = cargo ? 1.04 : .87;
  if (shaded && !sub && design !== 'concept') {
    const paint = document.createElement('canvas');
    paint.width = 1024; paint.height = 2048;
    const brush = paint.getContext('2d');
    brush.fillStyle = '#e6e8e5'; brush.fillRect(0, 0, paint.width, paint.height);
    brush.strokeStyle = '#a1a9a6'; brush.lineWidth = 1.4;
    for (const seam of [.29, .49, .81]) {
      const y = Math.round(paint.height * seam);
      brush.beginPath(); brush.moveTo(0, y); brush.lineTo(paint.width, y); brush.stroke();
      brush.fillStyle = '#858c89';
      for (let x = 5; x < 1024; x += 43) { brush.fillRect(x, y + 4, 2, 2); }
    }
    // The lathe is laid on its side, so increasing U points up on one flank and down on the other.
    for (const [x, angle] of [[250, Math.PI / 2], [770, -Math.PI / 2]]) {
      brush.save(); brush.translate(x, 795); brush.rotate(angle);
      brush.fillStyle = marine ? '#426773' : '#4b5946'; brush.font = '600 44px Arial';
      brush.fillText('RAJ', -50, 0); brush.font = '20px Arial'; brush.fillText('H₂', 47, 0);
      brush.fillRect(-160, 12, 240, 3); brush.fillStyle = '#d0793b'; brush.fillRect(85, 12, 37, 3);
      brush.restore();
    }
    const map = new THREE.CanvasTexture(paint); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    fuselage.material = pearl.clone(); fuselage.material.map = map;
  }
  if (sub) {
    oval(carbon, [0, .08, 2.04], [.30, .25, .33]);
    oval(trim, [0, .44, .24], [.17, .15, .37]);
    for (const side of [-1, 1]) surface([0, 0, -1.55], [side * .97, .05, -2.16], .32, .14, carbon);
    surface([0, .02, -1.48], [.018, .77, -2.14], .32, .12, carbon);
    return { model, anchors: [[.43, 0, .65], [0, .44, .24]] };
  }
  const span = cargo ? 3.65 : design === 'survey' ? 4.05 : design === 'concept' ? 2.95 : 3.35;
  for (const side of [-1, 1]) {
    surface([side * .12, .12, .18], [side * span, .25, -.47], .58, .20, pearl);
    surface([side * (span - .31), .248, -.42], [side * (span - .10), .251, -.45], .183, .17, accent);
    surface([side * .065, .04, -1.89], [side * .96, .81, -2.5], .35, .105, pearl);
    // Wingtip fairing + navigation light + underwing flap actuator fairings
    oval(side < 0 ? navRed : navGreen, [side * span, .255, -.47], [.045, .032, .09]);
    if (design !== 'concept') {
      for (const frac of [.35, .65]) {
        const fx = side * THREE.MathUtils.lerp(.35, span - .3, frac);
        const fy = THREE.MathUtils.lerp(.12, .24, frac) - .05;
        const fz = THREE.MathUtils.lerp(.12, -.42, frac) - .18;
        oval(trim, [fx, fy, fz], [.03, .028, .16]);
      }
    }
    if (lift) {
      const x = side * 1.65;
      oval(carbon, [x, .12, -.02], [.073, .076, 1.36]);
      // Boom high-vis accent band
      bar([x, .12, -.88], [x, .12, -.74], .077, hiVis);
      for (const z of [-1.19, 1.16]) {
        const motor = mesh(new THREE.CylinderGeometry(.112, .094, .18, 22), carbon, x, .22, z);
        mesh(new THREE.CylinderGeometry(.116, .116, .028, 22), trim, x, .26, z);
        const hub = oval(trim, [x, .355, z], [.085, .065, .085]);
        const rotor = new THREE.Group(); rotor.position.set(x, hub.position.y, z); rotor.rotation.y = side * .43 + (z > 0 ? .61 : 0);
        for (const flip of [-1, 1]) {
          const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), carbon);
          blade.scale.set(.42, .015, .068); blade.position.set(flip * .38, 0, flip * .022); rotor.add(blade);
          const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), hiVis);
          tip.scale.set(.055, .016, .066); tip.position.set(flip * .75, 0, flip * .042); rotor.add(tip);
        }
        model.add(rotor);
        motor.rotation.y = .2;
      }
    }
    if (design !== 'concept') {
      // Main landing gear struts + wheels + wheel hubs
      bar([side * .18, -.18, -.42], [side * .46, -.64, -.48], .028, darkMetal);
      bar([side * .22, -.18, -.22], [side * .46, -.64, -.48], .020, trim);
      const wheel = mesh(new THREE.CylinderGeometry(.14, .14, .065, 20), carbon, side * .48, -.67, -.48);
      wheel.rotation.z = Math.PI / 2;
      const hub = mesh(new THREE.CylinderGeometry(.075, .075, .072, 16), trim, side * .48, -.67, -.48);
      hub.rotation.z = Math.PI / 2;
    }
  }
  // General exterior avionics & air-data hardware (no internal/proprietary parts)
  if (design !== 'concept') {
    // Nose pitot air-data probe
    bar([0, -.02, bodyWidth * 2.32], [0, -.02, bodyWidth * 2.32 + .52], .014, trim);
    bar([0, -.02, bodyWidth * 2.32 + .52], [0, -.02, bodyWidth * 2.32 + .64], .008, darkMetal);
    // Nose landing gear strut + fork + wheel
    bar([0, -.18, 1.32], [0, -.64, 1.42], .026, darkMetal);
    const noseWheel = mesh(new THREE.CylinderGeometry(.115, .115, .055, 20), carbon, 0, -.67, 1.42);
    noseWheel.rotation.z = Math.PI / 2;
    const noseHub = mesh(new THREE.CylinderGeometry(.06, .06, .06, 16), trim, 0, -.67, 1.42);
    noseHub.rotation.z = Math.PI / 2;
    // EO/IR stabilized gimbal turret under forward fuselage
    mesh(new THREE.CylinderGeometry(.14, .16, .11, 20), trim, 0, -.29, .95);
    oval(pearl, [0, -.41, .95], [.165, .155, .165]);
    oval(glass, [0, -.42, 1.06], [.08, .075, .06]);
    // Dorsal SATCOM dome + blade datalink antenna
    mesh(new THREE.CylinderGeometry(.15, .17, .06, 22), pearl, 0, bodyWidth * .88, .68);
    oval(pearl, [0, bodyWidth * .92, .68], [.15, .065, .15]);
    bar([0, bodyWidth * .82, -.25], [0, bodyWidth * .82 + .22, -.34], .014, trim);
    // Dorsal cooling intake scoop
    oval(darkMetal, [0, bodyWidth * .72, -1.18], [.14, .09, .36]);
  }
  oval(trim, [0, bodyWidth * .84, .48], [bodyWidth * .62, .036, .54]);
  oval(pearl, [0, bodyWidth * .87, .47], [bodyWidth * .56, .03, .49]);
  if (lift || design === 'survey') {
    // Aft pusher engine shroud + spinner + propeller
    mesh(new THREE.CylinderGeometry(.13, .17, .22, 20), darkMetal, 0, .02, -2.48).rotation.x = Math.PI / 2;
    oval(carbon, [0, .02, -2.62], [.095, .095, .14]);
    const propGroup = new THREE.Group(); propGroup.position.set(0, .02, -2.65);
    for (const a of [0, Math.PI / 2]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), carbon);
      p.scale.set(.055, .46, .024); p.rotation.z = a + .35; propGroup.add(p);
    }
    model.add(propGroup);
  }
  if (marine) oval(accent, [0, .32, 1.18], [.165, .035, .29]);
  if (cargo) oval(trim, [0, -.32, .37], [.35, .23, .82]);
  let anchors = [[bodyWidth * .72, .18, 1.15], [span * .70, .23, -.22], [1.65, .35, 1.16], [.77, .68, -2.4]];
  if (design === 'survey') anchors = [anchors[0], [0, .21, 1.81]];
  return { model, anchors };
}

export function mountViewer(stage, design, name) {
  let renderer, environment;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  let webgl = true;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .88;
    const room = new RoomEnvironment(), generator = new THREE.PMREMGenerator(renderer);
    environment = generator.fromScene(room, .035);
    scene.environment = environment.texture; room.dispose(); generator.dispose();
  } catch {
    renderer?.dispose(); renderer = new SVGRenderer(); webgl = false;
    renderer.setQuality('high'); renderer.setPrecision(2);
  }
  const surface = renderer.domElement;
  surface.classList.add('orbit-surface');
  surface.setAttribute('role', 'img'); surface.setAttribute('aria-label', name + ' rotatable exterior concept');
  stage.prepend(surface);
  const { model, anchors } = makeModel(design, webgl);
  scene.add(model, new THREE.HemisphereLight(0xfffdf5, 0x555c50, 1.1));
  const key = new THREE.DirectionalLight(0xfff2d6, 1.9); key.position.set(-2, 7, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd2e4ff, 1.5); rim.position.set(4, 3, -4); scene.add(rim);
  if (webgl) {
    const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(8,11,7,.55)'); grad.addColorStop(.5, 'rgba(8,11,7,.18)'); grad.addColorStop(1, 'rgba(8,11,7,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.74; scene.add(shadow);
  } else { scene.background = new THREE.Color(0x51523b); }
  const controls = new OrbitControls(camera, surface);
  controls.enablePan = false; controls.rotateSpeed = .75; controls.zoomSpeed = .75;
  controls.maxPolarAngle = Math.PI * .84;
  const dots = [...stage.querySelectorAll('[data-spot]')];
  function draw() {
    renderer.render(scene, camera);
    dots.forEach((dot, i) => {
      const pos = new THREE.Vector3(...anchors[i]).project(camera);
      dot.style.left = ((pos.x + 1) * 50) + '%'; dot.style.top = ((1 - pos.y) * 50) + '%';
      dot.style.visibility = Math.abs(pos.x) > .97 || Math.abs(pos.y) > .96 ? 'hidden' : 'visible';
    });
  }
  function reset() {
    const distance = Math.max(9.2, 13 / Math.max(.65, camera.aspect));
    camera.position.set(1, .78, 1.06).normalize().multiplyScalar(distance);
    controls.target.set(0, 0, 0); controls.minDistance = distance * .53; controls.maxDistance = distance * 1.75;
    camera.zoom = 1; camera.updateProjectionMatrix(); controls.update(); camera.updateMatrixWorld();
    const sample = new THREE.Vector3(); let extentX = .01, extentY = .01;
    model.updateMatrixWorld(true);
    model.traverse(part => {
      const vertices = part.geometry?.attributes.position;
      if (!vertices) return;
      for (let i = 0; i < vertices.count; i += 3) {
        sample.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld).project(camera);
        extentX = Math.max(extentX, Math.abs(sample.x)); extentY = Math.max(extentY, Math.abs(sample.y));
      }
    });
    camera.zoom = Math.min(.88 / extentX, .80 / extentY);
    camera.updateProjectionMatrix(); draw();
  }
  function resize() {
    const { width, height } = stage.getBoundingClientRect(); if (!width || !height) return;
    renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); reset();
  }
  function action(command) {
    if (command === 'reset') return reset();
    if (command === 'left' || command === 'right') {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), command === 'left' ? -.26 : .26);
      camera.position.copy(controls.target).add(offset);
    } else {
      const direction = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(direction.length() * (command === 'in' ? .82 : 1.22), controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(direction.setLength(distance));
    }
    controls.update(); draw();
  }
  function click(event) { const command = event.target.closest('[data-camera]')?.dataset.camera; if (command) action(command); }
  controls.addEventListener('change', draw); stage.addEventListener('click', click);
  const observer = new ResizeObserver(resize); observer.observe(stage); resize();
  stage.querySelector('.viewer-loading')?.remove();
  return () => {
    observer.disconnect(); stage.removeEventListener('click', click); controls.dispose(); surface.remove();
    const materials = new Set(), geometries = new Set();
    scene.traverse(obj => { if (obj.geometry) geometries.add(obj.geometry); if (obj.material) materials.add(obj.material); });
    materials.forEach(m => { m.map?.dispose(); m.dispose(); }); geometries.forEach(g => g.dispose());
    environment?.dispose(); renderer.dispose?.(); if (webgl) renderer.forceContextLoss();
  };
}

function previewSurface(stage, design, className) {
  const image = document.createElement('img');
  image.src = 'assets/previews/' + design + '.webp';
  image.alt = '';
  image.className = className;
  image.style.objectFit = 'contain';
  stage.prepend(image);
  return image;
}

export function mountCarousel(stage, items, onSelect) {
  let renderer, environment, raf = 0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  camera.position.set(0, 2.0, 9.2);
  camera.lookAt(0, -.1, 0);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
    const room = new RoomEnvironment(), gen = new THREE.PMREMGenerator(renderer);
    environment = gen.fromScene(room, .035); scene.environment = environment.texture; room.dispose(); gen.dispose();
  } catch {
    renderer?.dispose();
    renderer?.forceContextLoss();
    const preview = previewSurface(stage, items[0].design, 'showcase-gl');
    stage.querySelector('.drag-pill')?.remove();
    let index = 0;
    function select(offset) {
      index = (index + offset + items.length) % items.length;
      preview.src = 'assets/previews/' + items[index].design + '.webp';
      onSelect?.(index);
    }
    onSelect?.(index);
    return { prev: () => select(-1), next: () => select(1), destroy: () => preview.remove() };
  }
  const canvas = renderer.domElement;
  canvas.className = 'showcase-gl';
  stage.prepend(canvas);
  scene.add(new THREE.HemisphereLight(0xfffdf5, 0x3d412c, 1.2));
  const key = new THREE.DirectionalLight(0xfff2d6, 2.0); key.position.set(-3, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd2e4ff, 1.4); rim.position.set(5, 4, -5); scene.add(rim);

  const count = items.length;
  const slots = items.map((item, i) => {
    const { model } = makeModel(item.design, true);
    const baseScale = item.design === 'underwater' ? 1.05 : item.design === 'survey' ? .86 : .94;
    const group = new THREE.Group();
    group.add(model);
    scene.add(group);
    return { group, baseScale, x: 0, y: 0, z: 0, s: baseScale, ry: -.68 };
  });

  let active = 0, dragYaw = 0, dragPitch = 0, dragging = false, hovered = false, visibleInView = true, lastX = 0, lastY = 0, startTime = performance.now(), lastSwitch = performance.now();
  const io = new IntersectionObserver(e => { visibleInView = Boolean(e[0]?.isIntersecting); }, { threshold: .02 });
  io.observe(stage);
  function wrapOffset(i) {
    let d = i - active;
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    return d;
  }
  function setIndex(next) {
    active = ((next % count) + count) % count;
    dragYaw = 0; dragPitch = 0; lastSwitch = performance.now();
    onSelect?.(active);
  }
  let stageWidth = stage.getBoundingClientRect().width || 1000;
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    stageWidth = width;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = width < 700 ? 13.8 : 9.2;
    // Frame the selected model by stage width on phones so its wings stay in view.
    camera.zoom = width < 700 ? Math.min(camera.aspect, 2.5) : 1;
    camera.lookAt(0, -.1, 0);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage); resize();

  function onDown(e) {
    if (e.target.closest('button,a')) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    if (!dragging) return;
    dragYaw += (e.clientX - lastX) * .009;
    dragPitch = THREE.MathUtils.clamp(dragPitch + (e.clientY - lastY) * .005, -.38, .42);
    lastX = e.clientX; lastY = e.clientY;
  }
  function onUp() { dragging = false; lastSwitch = performance.now(); }
  function onEnter() { hovered = true; }
  function onLeave() { hovered = false; lastSwitch = performance.now(); }
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointerenter', onEnter);
  stage.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  let lastFrame = performance.now();
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!visibleInView) return;
    const dt = Math.min(.05, (now - lastFrame) / 1000); lastFrame = now;
    const still = reducedMotion.matches;
    if (!still && !dragging && !hovered && now - lastSwitch > 4200) setIndex(active + 1);
    const damp = still ? 1 : 1 - Math.exp(-7.5 * dt);
    const elapsed = still ? 0 : now - startTime;
    const bob = Math.sin(elapsed * .0015) * .09;
    const idleYaw = dragging ? 0 : Math.sin(elapsed * .0007) * .14;
    slots.forEach((slot, i) => {
      const off = wrapOffset(i);
      const visible = Math.abs(off) <= 1;
      const mobile = stageWidth < 700;
      const tx = off === 0 ? 0 : (off < 0 ? -1 : 1) * (mobile ? 6.0 : 7.4);
      const ty = off === 0 ? bob : .55;
      const tz = off === 0 ? .9 : -5.6;
      const ts = (off === 0 ? (mobile ? 1.05 : 1.38) : (mobile ? .55 : .72)) * slot.baseScale;
      const tryRot = off === 0 ? (-.68 + dragYaw + idleYaw) : (off < 0 ? -.35 : -1.05);
      const trx = off === 0 ? (.16 + dragPitch) : .22;
      slot.x = THREE.MathUtils.lerp(slot.x, tx, damp);
      slot.y = THREE.MathUtils.lerp(slot.y, ty, damp);
      slot.z = THREE.MathUtils.lerp(slot.z, tz, damp);
      slot.s = THREE.MathUtils.lerp(slot.s, ts, damp);
      slot.ry = THREE.MathUtils.lerp(slot.ry, tryRot, damp);
      slot.group.position.set(slot.x, slot.y, slot.z);
      slot.group.scale.setScalar(slot.s);
      slot.group.rotation.set(trx, slot.ry, off === 0 ? Math.sin(elapsed * .0011) * .03 : 0);
      slot.group.visible = visible;
    });
    renderer.render(scene, camera);
  }
  onSelect?.(0);
  raf = requestAnimationFrame(tick);

  return {
    prev: () => setIndex(active - 1),
    next: () => setIndex(active + 1),
    destroy: () => {
      cancelAnimationFrame(raf); io.disconnect(); observer.disconnect();
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerenter', onEnter);
      stage.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.remove();
      const mats = new Set(), geos = new Set();
      scene.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); });
      mats.forEach(m => { m.map?.dispose(); m.dispose(); }); geos.forEach(g => g.dispose());
      environment?.dispose(); renderer.dispose(); renderer.forceContextLoss();
    }
  };
}

export function mountGasSchematic(stage) {
  let renderer, raf = 0, visible = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 100);
  camera.position.set(0, 1.35, 11.4);
  camera.lookAt(0, .05, 0);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
  } catch {
    renderer = new SVGRenderer();
    renderer.setPrecision(1);
    renderer.setClearColor(new THREE.Color(0x343624));
  }
  const canvas = renderer.domElement;
  canvas.classList.add('schematic-gl');
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);

  const wireMat = new THREE.LineBasicMaterial({ color: 0xe2e5ce, transparent: true, opacity: .72 });
  const hiMat = new THREE.LineBasicMaterial({ color: 0xfa681c, transparent: true, opacity: 1 });
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x595d3e, transparent: true, opacity: .36, side: THREE.DoubleSide });
  const craftFill = new THREE.MeshBasicMaterial({ color: 0x6e734e, transparent: true, opacity: .48, side: THREE.DoubleSide });

  function wireGroup(geo, mat = wireMat, edgeAngle = 5) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, fillMat));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeAngle), mat));
    return g;
  }

  // 1. High-pressure Hydrogen Vessel (left)
  const vessel = new THREE.Group();
  vessel.position.set(-3.05, .2, 0);
  const tankCyl = wireGroup(new THREE.CylinderGeometry(.68, .68, 2.1, 20, 3, true), wireMat, 4);
  tankCyl.rotation.z = Math.PI / 2; vessel.add(tankCyl);
  for (const sx of [-1, 1]) {
    const cap = wireGroup(new THREE.SphereGeometry(.68, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), wireMat, 4);
    cap.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2; cap.position.x = sx * 1.05; vessel.add(cap);
    const leg = wireGroup(new THREE.BoxGeometry(.22, .44, .56), wireMat, 15);
    leg.position.set(sx * .65, -.72, 0); vessel.add(leg);
    const band = wireGroup(new THREE.CylinderGeometry(.71, .71, .06, 20, 1, true), wireMat, 4);
    band.rotation.z = Math.PI / 2; band.position.x = sx * .65; vessel.add(band);
  }
  const neck = wireGroup(new THREE.CylinderGeometry(.13, .15, .34, 12), wireMat, 10);
  neck.rotation.z = Math.PI / 2; neck.position.x = 1.82; vessel.add(neck);
  scene.add(vessel);

  // 2. Regulator / Purification Manifold (center)
  const regulator = new THREE.Group();
  regulator.position.set(-.62, -.24, 0);
  regulator.add(wireGroup(new THREE.BoxGeometry(.44, .5, .36), wireMat, 15));
  const dome = wireGroup(new THREE.CylinderGeometry(.12, .14, .2, 12), wireMat, 10);
  dome.position.y = .35; regulator.add(dome);
  scene.add(regulator);

  // 3. Curved High-Pressure Pipeline + Flow Particles
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.22, .2, 0),
    new THREE.Vector3(-.94, .2, 0),
    new THREE.Vector3(-.86, -.24, 0),
    new THREE.Vector3(-.40, -.24, 0),
    new THREE.Vector3(-.20, .14, 0),
    new THREE.Vector3(.42, .14, 0)
  ]);
  const pipeGeo = new THREE.TubeGeometry(pipeCurve, 48, .04, 10, false);
  const pipeLines = new THREE.LineSegments(new THREE.EdgesGeometry(pipeGeo, 8), wireMat.clone());
  scene.add(pipeLines);

  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xfa681c });
  const pulses = Array.from({ length: 7 }, (_, i) => ({
    mesh: new THREE.Mesh(new THREE.SphereGeometry(.065, 10, 10), pulseMat),
    t: i / 7
  }));
  pulses.forEach(p => scene.add(p.mesh));

  // 4. RAJAS RJS-H1 Wireframe Platform (right)
  const craft = new THREE.Group();
  craft.position.set(2.45, .18, 0);
  craft.scale.setScalar(.62);
  craft.rotation.set(.2, -Math.PI / 2 + .18, 0);
  const { model: rawCraft } = makeModel('vtol', false);
  const craftMeshes = [];
  rawCraft.traverse(o => { if (o.isMesh) craftMeshes.push(o); });
  const craftEdges = [];
  for (const o of craftMeshes) {
    o.material = craftFill;
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 8), wireMat.clone());
    o.add(line);
    craftEdges.push(line);
  }
  craft.add(rawCraft);
  scene.add(craft);

  function setStage(key) {
    const setGroup = (grp, on) => grp.traverse(o => { if (o.isLineSegments) o.material = on ? hiMat : wireMat; });
    setGroup(vessel, key === 'pressure' || key === 'interlocks');
    setGroup(regulator, key === 'purity' || key === 'interlocks');
    pipeLines.material = (key === 'leak' || key === 'interlocks') ? hiMat : wireMat;
    craftEdges.forEach(l => l.material = key === 'interlocks' ? hiMat : wireMat);
    requestDraw();
  }
  setStage('pressure');

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.z = width < 680 ? 15.8 : 11.4;
    camera.zoom = width < 680 ? Math.min(1.6, camera.aspect * .85) : 1;
    camera.updateProjectionMatrix();
    requestDraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage); resize();

  const start = performance.now();
  function requestDraw() {
    if (visible && !raf) raf = requestAnimationFrame(tick);
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestDraw();
    else { cancelAnimationFrame(raf); raf = 0; }
  });
  intersection.observe(stage);
  reducedMotion.addEventListener('change', requestDraw);
  function tick(now) {
    raf = 0;
    const animate = renderer.isWebGLRenderer && !reducedMotion.matches;
    const elapsed = !animate ? 0 : Math.max(0, (now - start) * .001);
    pulses.forEach(p => {
      const u = ((p.t + elapsed * .32) % 1 + 1) % 1;
      p.mesh.position.copy(pipeCurve.getPointAt(u));
    });
    craft.position.y = .15 + Math.sin(elapsed * 1.4) * .05;
    craft.rotation.y = -Math.PI / 2 + .16 + Math.sin(elapsed * .65) * .08;
    renderer.render(scene, camera);
    if (animate) requestDraw();
  }

  return {
    setStage,
    destroy: () => {
      reducedMotion.removeEventListener('change', requestDraw);
      cancelAnimationFrame(raf); intersection.disconnect(); observer.disconnect(); canvas.remove();
      const geos = new Set(), mats = new Set();
      scene.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); });
      geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose());
      renderer.dispose?.(); renderer.forceContextLoss?.();
    }
  };
}

// Section and length lines for one part, following its own surface (no triangle diagonals).
function wireLines(geometry) {
  const points = [], position = geometry.attributes.position, p = geometry.parameters;
  const edge = (a, b) => points.push(position.getX(a), position.getY(a), position.getZ(a), position.getX(b), position.getY(b), position.getZ(b));
  // columns x rows of vertices; draws every nth line in each direction, always including the last
  const grid = (columns, rows, at, columnStep, rowStep) => {
    for (let c = 0; c < columns; c++) if (c % columnStep === 0) for (let r = 0; r < rows - 1; r++) edge(at(c, r), at(c, r + 1));
    for (let r = 0; r < rows; r++) if (r % rowStep === 0 || r === rows - 1) for (let c = 0; c < columns - 1; c++) edge(at(c, r), at(c + 1, r));
  };
  if (geometry.type === 'LatheGeometry') {
    const rows = p.points.length;
    grid(p.segments + 1, rows, (c, r) => c * rows + r, 4, 4);
  } else if (geometry.type === 'SphereGeometry') {
    const w = p.widthSegments, h = p.heightSegments;
    // small parts such as rotor blades get fewer lines so they do not turn solid
    const fine = w >= 32;
    grid(w + 1, h + 1, (c, r) => r * (w + 1) + c, Math.round(w / (fine ? 10 : 4)), Math.round(h / (fine ? 6 : 2)));
  } else if (geometry.type === 'CylinderGeometry') {
    const around = p.radialSegments;
    const ring = (radius, y) => {
      for (let i = 0; i < around; i++) {
        const a = i / around * Math.PI * 2, b = (i + 1) / around * Math.PI * 2;
        points.push(Math.sin(a) * radius, y, Math.cos(a) * radius, Math.sin(b) * radius, y, Math.cos(b) * radius);
      }
    };
    const top = p.height / 2;
    ring(p.radiusTop, top); ring(p.radiusBottom, -top);
    if (p.radiusTop > .05) { ring(p.radiusTop * .55, top); ring((p.radiusTop + p.radiusBottom) / 2, 0); }
    for (let i = 0; i < around; i += Math.max(1, Math.round(around / 8))) {
      const a = i / around * Math.PI * 2;
      points.push(Math.sin(a) * p.radiusTop, top, Math.cos(a) * p.radiusTop, Math.sin(a) * p.radiusBottom, -top, Math.cos(a) * p.radiusBottom);
    }
  } else {
    // wings and tail: 24 points around each cross-section
    const around = 24, sections = position.count / around;
    grid(around + 1, sections, (c, r) => r * around + c % around, 3, 2);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
}
// Technical drawing look: hidden lines show faintly through a glassy skin, near lines are crisper.
function drawAsWireframe(model) {
  const ink = 0xeeeee4, orange = 0xfa681c;
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const skin = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
    // brightest where the surface turns away, which draws a soft true silhouette
    fragmentShader: 'varying vec3 n, v; void main(){ float rim = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(.93, .93, .89, .035 + .55 * pow(rim, 3.)); }'
  });
  const line = (color, opacity, depthTest) => new THREE.LineBasicMaterial({ color, opacity, depthTest, transparent: true, depthWrite: false });
  const hidden = line(ink, .11, false), near = line(ink, .5, true), accent = line(orange, .9, true);
  const parts = [], originals = new Set();
  model.traverse(item => { if (item.isMesh) parts.push(item); });
  parts.forEach(part => {
    const orangePart = part.material.color.getHex() === orange;
    originals.add(part.material);
    part.material = depthOnly;
    const lines = wireLines(part.geometry);
    [[new THREE.LineSegments(lines, hidden), 1], [new THREE.Mesh(part.geometry, skin), 2], [new THREE.LineSegments(lines, orangePart ? accent : near), 3]]
      .forEach(([layer, order]) => { layer.renderOrder = order; part.add(layer); });
  });
  originals.forEach(material => material.dispose());
}

export function mountRajasShowcase(stage) {
  let renderer, raf = 0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  camera.position.set(0, 1.8, 9.6);
  camera.lookAt(0, -.05, 0);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(2); // always drawn at 2x so the fine lines stay smooth
    renderer.setClearColor(0x000000, 0);
  } catch {
    renderer?.dispose();
    renderer?.forceContextLoss();
    const preview = previewSurface(stage, 'vtol', 'rajas-gl');
    return { focus: () => {}, destroy: () => preview.remove() };
  }
  const canvas = renderer.domElement;
  canvas.className = 'rajas-gl';
  stage.prepend(canvas);
  const { model } = makeModel('vtol', false);
  drawAsWireframe(model);
  const rig = new THREE.Group();
  rig.add(model);
  rig.scale.setScalar(1.08);
  scene.add(rig);
  // centre the airframe on the pivot and measure its widest reach, so the camera can frame it at any size
  const bounds = new THREE.Box3().setFromObject(rig);
  const size = bounds.getSize(new THREE.Vector3());
  model.position.sub(bounds.getCenter(new THREE.Vector3()).divideScalar(rig.scale.x));
  const reach = Math.max(size.x, size.z) / 2;

  let targetYaw = -Math.PI / 2 + .22, targetPitch = .16;
  function focus(index) {
    const angles = [-.85, -.42, .35, .78, -.95, -.25, .48, .92];
    const pitches = [.22, .14, .18, .26, .12, .2, .15, .24];
    targetYaw = angles[index % angles.length];
    targetPitch = pitches[index % pitches.length];
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = reach / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) * 1.16;
    camera.position.set(0, distance * .19, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas); resize();

  let curYaw = targetYaw, curPitch = targetPitch, start = performance.now(), rajasVisible = true;
  const rajasIo = new IntersectionObserver(e => { rajasVisible = Boolean(e[0]?.isIntersecting); }, { threshold: .02 });
  rajasIo.observe(stage);
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!rajasVisible) return;
    const t = reducedMotion.matches ? 0 : Math.max(0, (now - start) * .001);
    const blend = reducedMotion.matches ? 1 : .05;
    curYaw = THREE.MathUtils.lerp(curYaw, targetYaw + Math.sin(t * .45) * .12, blend);
    curPitch = THREE.MathUtils.lerp(curPitch, targetPitch + Math.cos(t * .38) * .04, blend);
    rig.rotation.set(curPitch, curYaw, Math.sin(t * .8) * .025);
    rig.position.y = Math.sin(t * 1.2) * .08;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);

  return {
    focus,
    destroy: () => {
      cancelAnimationFrame(raf); rajasIo.disconnect(); observer.disconnect(); canvas.remove();
      const geos = new Set(), mats = new Set();
      scene.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); });
      mats.forEach(m => { m.map?.dispose(); m.dispose(); }); geos.forEach(g => g.dispose());
      renderer.dispose(); renderer.forceContextLoss();
    }
  };
}

export function mountSideSpotlight(stage) {
  let renderer, environment, raf = 0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 100);
  camera.position.set(1.2, 1.05, 8.8);
  camera.lookAt(0, -.15, 0);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .96;
    const room = new RoomEnvironment(), gen = new THREE.PMREMGenerator(renderer);
    environment = gen.fromScene(room, .035); scene.environment = environment.texture; room.dispose(); gen.dispose();
  } catch {
    renderer?.dispose();
    renderer?.forceContextLoss();
    const preview = previewSurface(stage, 'cargo', 'spotlight-gl');
    return () => preview.remove();
  }
  const canvas = renderer.domElement;
  canvas.className = 'spotlight-gl';
  stage.prepend(canvas);
  scene.add(new THREE.HemisphereLight(0xfffdf5, 0x343825, 1.25));
  const key = new THREE.DirectionalLight(0xfff0d0, 2.2); key.position.set(-2, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd2e4ff, 1.5); rim.position.set(5, 3, -4); scene.add(rim);

  const { model } = makeModel('cargo', true);
  const rig = new THREE.Group();
  rig.add(model);
  rig.scale.setScalar(1.12);
  rig.rotation.set(.08, Math.PI / 2 - .28, 0);
  rig.position.set(-4.5, -.1, 0);
  scene.add(rig);

  // Subtle orange fuselage strobe
  const strobe = new THREE.Mesh(
    new THREE.SphereGeometry(.055, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfa681c })
  );
  strobe.position.set(.38, .05, .6);
  model.add(strobe);

  let inView = window.innerWidth < 900, spotVisible = true, pointerX = 0, pointerY = 0;
  const io = new IntersectionObserver(entries => {
    spotVisible = Boolean(entries[0]?.isIntersecting);
    if (spotVisible) inView = true;
  }, { threshold: .02 });
  io.observe(stage);

  function onMove(e) {
    const r = stage.getBoundingClientRect();
    pointerX = ((e.clientX - r.left) / r.width - .5);
    pointerY = ((e.clientY - r.top) / r.height - .5);
  }
  stage.addEventListener('pointermove', onMove);

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.z = width < 680 ? 11.2 : 8.8;
    camera.zoom = width < 680 ? Math.min(1.8, camera.aspect * .83) : 1;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage); resize();

  let start = performance.now();
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!spotVisible) return;
    const still = reducedMotion.matches;
    const t = still ? 0 : Math.max(0, (now - start) * .001);
    const tx = inView ? (-.35 + pointerX * .55) : -4.5;
    rig.position.x = still ? -.35 : THREE.MathUtils.lerp(rig.position.x, tx, .045);
    rig.position.y = -.1 + Math.sin(t * 1.2) * .07;
    rig.rotation.y = still ? Math.PI / 2 - .28 : THREE.MathUtils.lerp(rig.rotation.y, Math.PI / 2 - .28 + pointerX * .22 + Math.sin(t * .45) * .08, .05);
    rig.rotation.x = still ? .08 : THREE.MathUtils.lerp(rig.rotation.x, .08 + pointerY * .08, .05);
    strobe.visible = Math.sin(t * 5.5) > 0;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    stage.removeEventListener('pointermove', onMove); canvas.remove();
    const geos = new Set(), mats = new Set();
    scene.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); });
    mats.forEach(m => { m.map?.dispose(); m.dispose(); }); geos.forEach(g => g.dispose());
    environment?.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };
}

// Exploded RJS-H1. Geometry, explode offsets, time windows, camera path, lighting and labels follow the
// RJS-H1 exploded-view reference; the page passes the pin progress (0..1) in place of the reference's page progress.
const XV_MODEL = 'assets/models/rjs-h1.glb';
const xvClamp = (x, a, b) => Math.min(b, Math.max(a, x));
const xvSm = (a, b, x) => { const t = xvClamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const xvEase = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const xvLerp = (a, b, t) => a + (b - a) * t;
// [progress, azimuth°, elevation°, distance, target y]
const XV_CAM = [[0, -38, 14, 5.0, .04], [.12, -55, 20, 5.4, .06], [.30, -95, 30, 6.1, .06], [.46, -135, 34, 6.9, .02], [.64, -40, 40, 8.3, -.1], [.74, -25, 36, 8.1, -.1], [.86, 30, 18, 5.7, .04], [1, -28, 9, 4.8, .04]];
function xvCam(p) {
  let i = 0; while (i < XV_CAM.length - 2 && p > XV_CAM[i + 1][0]) i++;
  const a = XV_CAM[i], b = XV_CAM[i + 1], t = xvEase(xvClamp((p - a[0]) / (b[0] - a[0]), 0, 1));
  return a.map((v, k) => xvLerp(v, b[k], t));
}
// explodes over 0.10–0.62, holds to 0.74, re-assembles by 0.95
const xvExplode = p => p < .66 ? xvSm(.10, .62, p) : 1 - xvSm(.74, .95, p);
const XV_HI = [[], ['prop', 'pprop', 'shell', 'hatch'], ['skin', 'aileron', 'wing', 'tail', 'gear', 'boom', 'motor', 'pmotor', 'gimbal', 'payload'], ['h2', 'power', 'rail', 'battery'], [], [], []];
const XV_CATS = ['shell', 'door', 'hatch', 'pprop', 'prop', 'gear', 'tail', 'payload', 'tether', 'gimbal', 'pmotor', 'tailcore', 'skin', 'aileron', 'motor', 'boom', 'wing', 'spar', 'former', 'inner', 'battery', 'h2', 'power', 'rail'];
const XV_NAMES = { shell: 'Fuselage shell', door: 'Refuelling hatch', gimbal: 'EO/IR gimbal camera', payload: 'Payload winch', prop: 'Lift propeller', motor: 'Lift motor', pprop: 'Pusher propeller', skin: 'Wing skin', tail: 'V-tail', gear: 'Landing gear', h2: 'Hydrogen tank', power: 'Hydrogen fuel cell', battery: 'Lift battery', aileron: 'Aileron' };
const XV_MAJOR = ['shell', 'h2', 'power', 'battery', 'prop', 'pprop', 'gimbal', 'payload'];
function xvPartOff(p, E, out) {
  const raw = xvClamp((E - p.t[0]) / (p.t[1] - p.t[0]), 0, 1), e = xvEase(raw);
  return out.set(p.off[0] * e, p.off[1] * e + Math.sin(raw * Math.PI) * .05, p.off[2] * e);
}

const XV_OFFSET = /* glsl */`
in vec3 aOff; in vec3 aTC;
uniform float uE;
vec3 xvOffset(){ float raw=clamp((uE-aTC.x)/(aTC.y-aTC.x),0.,1.);
  float e=raw<.5?4.*raw*raw*raw:1.-pow(-2.*raw+2.,3.)/2.;
  return vec3(aOff.x*e,aOff.y*e+sin(raw*3.14159265)*.05,aOff.z*e); }`;
const XV_SHADOW = /* glsl */`
uniform highp sampler2DShadow uSh; uniform float uShT;
float shadow(vec4 s,float bias){ vec3 p=s.xyz/s.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
  float r=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) r+=texture(uSh,vec3(p.xy+vec2(i,j)*uShT*1.25,p.z-bias));
  return r/25.;}`;
const XV_PART_VS = /* glsl */`${XV_OFFSET}
uniform mat4 uLVP;
out vec3 vW; out vec3 vN; out vec4 vS; out vec3 vL; flat out int vCat;
void main(){ vec4 m=modelMatrix*vec4(position,1.); vL=m.xyz;
  vec3 w=m.xyz+xvOffset(); vW=w; vN=normalize(mat3(modelMatrix)*normal); vS=uLVP*vec4(w,1.); vCat=int(aTC.z+.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const XV_PART_FS = /* glsl */`
in vec3 vW; in vec3 vN; in vec4 vS; in vec3 vL; flat in int vCat;
uniform vec3 uCol; uniform vec4 uM; uniform float uEm,uT; uniform float uHiA[24]; uniform sampler2D uLogo;
${XV_SHADOW}
const vec3 L1=normalize(vec3(-.45,.85,.35));
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 env(vec3 R){
  vec3 c=mix(vec3(.025,.028,.034),vec3(.32,.36,.42),smoothstep(-.15,.6,R.y));
  c+=vec3(2.4)*smoothstep(.86,.93,R.y)*smoothstep(.55,.35,abs(R.x));
  c+=vec3(1.3,1.38,1.5)*smoothstep(.93,.975,abs(R.z))*smoothstep(-.05,.15,R.y)*smoothstep(.55,.35,R.y);
  c+=vec3(.5,.75,1.3)*smoothstep(.95,.99,-R.x)*smoothstep(-.1,.2,R.y)*.8;
  c+=vec3(.06,.07,.08)*smoothstep(.02,-.06,R.y);
  return c;}
void main(){
  vec3 uEye=cameraPosition;
  vec3 V=normalize(uEye-vW);
  vec3 nf=normalize(cross(dFdx(vW),dFdy(vW)));
  vec3 ns=normalize(vN); if(dot(ns,nf)<0.) ns=-ns;
  vec3 n=dot(ns,nf)>.8?ns:nf; if(dot(n,V)<0.) n=-n;
  float r=uM.x,m=uM.y,coat=uM.z;
  vec3 base=uCol;
  if(uM.w>.5){
    vec3 a=abs(nf); vec2 uv=a.x>a.y&&a.x>a.z?vW.yz:(a.y>a.z?vW.xz:vW.xy); uv*=220.;
    float tw=step(.5,fract((floor(uv.x)+floor(uv.y))*.5));
    vec2 f=fract(uv); float bump=tw>.5?sin(f.x*3.1416):sin(f.y*3.1416);
    base*=.75+.55*bump; r=mix(r,.22,bump*.5);
  }
  int uDec=vCat<=1?1:(vCat==12?2:0);
  if(uDec>0){
    vec3 lp=vL; vec2 uv=vec2(-1.); float face=0.;
    if(uDec==1){ face=step(.35,abs(nf.z))*step(0.,(uEye.z-vW.z)*lp.z); float sd=sign(lp.z); uv=vec2(.5+sd*(lp.x-.25)/.50,.5-(lp.y-.012)/.141); }
    else { face=step(.45,nf.y)*step(0.,uEye.y-vW.y); float cz=sign(lp.z)*1.13; uv=vec2(.5-(cz-lp.z)/.52,.5-(lp.x+.31)/.147); }
    if(face>0.&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
      vec3 lg=texture(uLogo,uv).rgb; float a=clamp((1.-min(min(lg.r,lg.g),lg.b))*1.15,0.,1.);
      base=mix(base,pow(lg,vec3(2.2)),a); r=mix(r,.45,a*.5);
    }
  }
  float sh=shadow(vS,.0009+.0025*(1.-max(dot(n,L1),0.)));
  float NV=max(dot(n,V),1e-3);
  vec3 F0=mix(vec3(.04),base,m);
  vec3 kd=base*(1.-m);
  float hemi=n.y*.5+.5;
  vec3 amb=mix(vec3(.05,.045,.045),vec3(.30,.34,.40),hemi)*(.55+.45*sh);
  float NL=max(dot(n,L1),0.);
  vec3 H=normalize(L1+V); float a2=max(r*r,.002); a2*=a2;
  float NH=max(dot(n,H),0.); float D=a2/(3.1416*pow(NH*NH*(a2-1.)+1.,2.));
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
  float k=(r+1.)*(r+1.)/8.; float G=NL/(NL*(1.-k)+k)*NV/(NV*(1.-k)+k);
  vec3 spec=D*F*G/max(4.*NL*NV,1e-3);
  vec3 key=vec3(1.,.97,.93)*3.0*sh;
  vec3 L2=normalize(vec3(.7,.25,-.65)); vec3 fill=vec3(.45,.58,.85)*.5*max(dot(n,L2),0.);
  vec3 c=kd*(amb+key*NL+fill)+spec*key*NL;
  vec3 R=reflect(-V,n);
  vec3 Fe=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-NV,5.);
  vec3 e=env(R); float blur=r*r; e=mix(e,mix(vec3(.08),vec3(.28,.31,.36),hemi),blur);
  c+=e*Fe*(m>.5?1.:.55)*(.5+.5*sh);
  if(coat>0.){ float fc=.04+.96*pow(1.-NV,5.); vec3 Hc=normalize(L1+V);
    c+=coat*(env(R)*fc*.9+pow(max(dot(n,Hc),0.),900.)*vec3(6.)*sh); }
  c+=vec3(1.,.3,.05)*uEm*(.9+.1*sin(uT*2.));
  c+=vec3(1.,.36,.08)*pow(1.-NV,4.)*(.04+uHiA[vCat]*1.1);
  gl_FragColor=vec4(pow(aces(c*.95),vec3(1./2.2)),1.);
}`;
const XV_DEPTH_VS = /* glsl */`${XV_OFFSET}
void main(){ vec4 m=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*vec4(m.xyz+xvOffset(),1.); }`;
const XV_FLOOR_VS = /* glsl */`
uniform mat4 uLVP; uniform float uFy; out vec2 vP; out vec4 vS;
void main(){ vP=position.xy*34.; vec4 w=vec4(vP.x,uFy,vP.y,1.); vS=uLVP*w; gl_Position=projectionMatrix*viewMatrix*w; }`;
const XV_FLOOR_FS = /* glsl */`
in vec2 vP; in vec4 vS; uniform float uE,uFs;
${XV_SHADOW}
void main(){
  float d=length(vP);
  vec2 g=abs(fract(vP*2.)-.5)/fwidth(vP*2.); float l1=1.-min(min(g.x,g.y),1.);
  vec2 g2=abs(fract(vP*.5)-.5)/fwidth(vP*.5); float l2=1.-min(min(g2.x,g2.y),1.);
  float fade=smoothstep(uFs,1.,d);
  float a=(l1*.07+l2*.15)*fade;
  float s=1.-shadow(vS,.002);
  float ao=smoothstep(2.2,0.,length(vP*vec2(.55,.38)))*.22*(1.-uE);
  float dark=clamp(s*.78+ao,0.,.9)*smoothstep(uFs*.9,1.,d);
  gl_FragColor=vec4(vec3(.82,.83,.66)*a*(1.-dark),max(a,dark));
}`;
const XV_DISC_VS = /* glsl */`
uniform vec3 uC; uniform int uAx; uniform float uR; out vec2 vQ;
void main(){ vQ=position.xy; vec3 w=uAx==1?uC+vec3(position.x,0.,position.y)*uR:uC+vec3(0.,position.x,position.y)*uR;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const XV_DISC_FS = /* glsl */`
in vec2 vQ; uniform float uAng,uS,uDir;
void main(){ float r=length(vQ); if(r>1.)discard;
  float th=atan(vQ.y,vQ.x);
  float d=mod(uDir*(uAng-th)+31.4159,3.14159);
  float trail=exp(-d*2.2);
  float band=smoothstep(.12,.2,r)*smoothstep(1.,.93,r);
  float a=uS*band*(.07+.30*trail)*(.6+.4*r);
  float rim=smoothstep(.9,.985,r)*smoothstep(1.,.985,r)*uS*.35;
  gl_FragColor=vec4(vec3(.62,.68,.78)*(a*.6+rim*1.4),a+rim);
}`;

// The site logo is light type for dark backgrounds; the decal needs dark type on white, as on the aircraft.
function xvLogoTexture(onReady) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false; texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 8;
  const image = new Image();
  image.onload = () => {
    const ink = document.createElement('canvas'); ink.width = 1024; ink.height = 288;
    const ic = ink.getContext('2d'); ic.drawImage(image, 0, 0, 1024, 288);
    const data = ic.getImageData(0, 0, 1024, 288), px = data.data;
    for (let y = 0; y < 288; y++) for (let x = 300; x < 1024; x++) {
      const i = (y * 1024 + x) * 4;
      if (px[i] > 200 && px[i + 1] > 200 && px[i + 2] > 190) { px[i] = 46; px[i + 1] = 58; px[i + 2] = 16; }
    }
    ic.putImageData(data, 0, 0);
    ctx.drawImage(ink, 0, 0);
    texture.needsUpdate = true; onReady();
  };
  image.src = 'assets/raj-logo.png';
  return texture;
}

export function mountExploded(stage, { panel } = {}) {
  let renderer;
  const loading = stage.querySelector('.viewer-loading');
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    loading?.remove();
    const preview = previewSurface(stage, 'vtol', 'xv-gl');
    return { set() {}, resize() {}, destroy: () => preview.remove() };
  }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'xv-gl'; canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const labelBox = document.createElement('div');
  labelBox.className = 'xv-labels';
  labelBox.setAttribute('role', 'group');
  labelBox.setAttribute('aria-label', 'Aircraft parts');
  const leaderSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leaderSvg.setAttribute('class', 'xv-leaders');
  leaderSvg.setAttribute('aria-hidden', 'true');
  labelBox.append(leaderSvg);
  stage.append(labelBox);
  const hud = document.createElement('div');
  hud.className = 'xv-hud';
  hud.innerHTML = '<span class="xv-hint">Drag to rotate · Click any part</span><button type="button" class="xv-reset" hidden>Reset view</button>';
  const resetBtn = hud.querySelector('.xv-reset');
  stage.append(hud);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 60);
  camera.layers.enable(1);
  // shadow map from the key light; 1024² on phones
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const SM = small ? 1024 : 2048;
  const shadowTarget = new THREE.WebGLRenderTarget(SM, SM);
  const depth = new THREE.DepthTexture(SM, SM);
  depth.type = THREE.UnsignedIntType; depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  shadowTarget.depthTexture = depth;
  const lightCam = new THREE.OrthographicCamera(-3.3, 3.3, 3.3, -3.3, 1, 24);
  lightCam.position.set(-.45, .85, .35).normalize().multiplyScalar(12); lightCam.lookAt(0, 0, 0);
  lightCam.updateMatrixWorld(); lightCam.layers.set(0);
  const LVP = new THREE.Matrix4().multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse);

  let disposed = false, ready = false;
  const shared = {
    uE: { value: 0 }, uT: { value: 0 }, uLVP: { value: LVP }, uSh: { value: depth }, uShT: { value: 1 / SM },
    uHiA: { value: new Float32Array(24) }, uLogo: { value: xvLogoTexture(() => request()) }
  };
  const depthMat = new THREE.ShaderMaterial({
    vertexShader: XV_DEPTH_VS, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    uniforms: { uE: shared.uE }, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3
  });
  const premultiplied = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
  const quad = new THREE.PlaneGeometry(2, 2);
  const floor = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    vertexShader: XV_FLOOR_VS, fragmentShader: XV_FLOOR_FS, ...premultiplied,
    uniforms: { uE: shared.uE, uLVP: shared.uLVP, uSh: shared.uSh, uShT: shared.uShT, uFy: { value: -.343 }, uFs: { value: 7 } }
  }));
  floor.frustumCulled = false; floor.renderOrder = 1; floor.layers.set(1); scene.add(floor);

  const parts = [], holders = [], discs = [], labels = [], materials = new Map();
  function partMaterial(source) {
    if (materials.has(source.name)) return materials.get(source.name);
    const x = source.userData || {}, c = source.color;
    const material = new THREE.ShaderMaterial({
      vertexShader: XV_PART_VS, fragmentShader: XV_PART_FS, side: THREE.DoubleSide,
      uniforms: {
        ...shared,
        uCol: { value: new THREE.Vector3(c.r, c.g, c.b) },
        uM: { value: new THREE.Vector4(source.roughness, source.metalness, x.clearcoat ?? source.clearcoat ?? 0, x.carbonWeave || 0) },
        uEm: { value: x.emissive || 0 }
      }
    });
    materials.set(source.name, material);
    return material;
  }
  // Bake every part into root space and merge per material (and per pivot for turning parts); the explode
  // offset and time window ride along as vertex attributes, so 411 parts draw in about 40 calls.
  function build(gltf) {
    const root = gltf.scene.getObjectByName('RJS-H1') || gltf.scene;
    gltf.scene.updateMatrixWorld(true);
    const toRoot = root.matrixWorld.clone().invert();
    const meshes = [];
    root.traverse(o => { if (o.isMesh) meshes.push(o); });
    meshes.sort((a, b) => (a.userData.index ?? 0) - (b.userData.index ?? 0));
    const buckets = new Map(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = new THREE.Vector3();
    for (const o of meshes) {
      const d = o.userData;
      const part = {
        cat: d.cat, off: d.offMM.map(n => n / 1000), t: d.t, c: d.centerMM, nf: o.geometry.index.count / 3,
        min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity)
      };
      parts.push(part);
      M.multiplyMatrices(toRoot, o.matrixWorld);
      const pivot = d.pivotMM ? new THREE.Vector3(...d.pivotMM).multiplyScalar(.001) : null;
      const hkey = pivot ? d.pivotMM.join() : '';
      let holder = null;
      if (pivot) {
        holder = holders.find(h => h.key === hkey);
        if (!holder) {
          holder = { key: hkey, group: new THREE.Group(), pivot, axis: d.axis, spin: d.spinDir || 1, cat: d.cat, ang: Math.random() * 6, blade: null };
          holder.group.position.copy(pivot); scene.add(holder.group); holders.push(holder);
        }
        if (d.mat === 'blade') holder.blade = part;
      }
      const bkey = hkey + '|' + o.material.name;
      if (!buckets.has(bkey)) buckets.set(bkey, { material: o.material, holder, items: [], verts: 0, indices: 0 });
      const bucket = buckets.get(bkey);
      bucket.items.push({ o, part, M: M.clone(), pivot });
      bucket.verts += o.geometry.attributes.position.count; bucket.indices += o.geometry.index.count;
    }
    for (const bucket of buckets.values()) {
      const pos = new Float32Array(bucket.verts * 3), nor = new Int8Array(bucket.verts * 3);
      const off = new Float32Array(bucket.verts * 3), tc = new Float32Array(bucket.verts * 3), index = new Uint32Array(bucket.indices);
      let vi = 0, ii = 0;
      for (const { o, part, M: m, pivot } of bucket.items) {
        const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index;
        NM.getNormalMatrix(m);
        const cat = Math.max(0, XV_CATS.indexOf(part.cat));
        for (let i = 0; i < I.count; i++) index[ii++] = I.getX(i) + vi;
        for (let i = 0; i < P.count; i++, vi++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m);
          part.min.min(v); part.max.max(v);
          if (pivot) v.sub(pivot);
          pos[vi * 3] = v.x; pos[vi * 3 + 1] = v.y; pos[vi * 3 + 2] = v.z;
          v.fromBufferAttribute(N, i).applyMatrix3(NM).normalize();
          nor[vi * 3] = Math.round(v.x * 127); nor[vi * 3 + 1] = Math.round(v.y * 127); nor[vi * 3 + 2] = Math.round(v.z * 127);
          off[vi * 3] = part.off[0]; off[vi * 3 + 1] = part.off[1]; off[vi * 3 + 2] = part.off[2];
          tc[vi * 3] = part.t[0]; tc[vi * 3 + 1] = part.t[1]; tc[vi * 3 + 2] = cat;
        }
        g.dispose();
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
      geometry.setAttribute('aOff', new THREE.BufferAttribute(off, 3));
      geometry.setAttribute('aTC', new THREE.BufferAttribute(tc, 3));
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      const mesh = new THREE.Mesh(geometry, partMaterial(bucket.material));
      mesh.frustumCulled = false;
      (bucket.holder ? bucket.holder.group : scene).add(mesh);
    }
    gltf.scene.traverse(o => { if (o.material) o.material.dispose(); });
    // propeller blur discs, one per blade set
    for (const h of holders) {
      if (!h.blade) continue;
      const disc = new THREE.Mesh(quad, new THREE.ShaderMaterial({
        vertexShader: XV_DISC_VS, fragmentShader: XV_DISC_FS, ...premultiplied, side: THREE.DoubleSide,
        uniforms: { uC: { value: new THREE.Vector3() }, uAx: { value: h.axis === 'y' ? 1 : 0 }, uR: { value: h.axis === 'y' ? .292 : .202 }, uAng: { value: 0 }, uS: { value: 0 }, uDir: { value: h.spin } }
      }));
      disc.frustumCulled = false; disc.renderOrder = 2; disc.layers.set(1); disc.visible = false;
      scene.add(disc); discs.push({ disc, holder: h });
    }
    buildLabels();
  }
  let selectedCat = null;
  function selectPart(cat) {
    selectedCat = selectedCat === cat ? null : cat;
    labelBox.classList.toggle('has-selection', Boolean(selectedCat));
    for (const l of labels) {
      const active = l.cat === selectedCat;
      l.el.setAttribute('aria-pressed', String(active));
      l.el.classList.toggle('selected', active);
      l.line.classList.toggle('selected', active);
      l.dot.classList.toggle('selected', active);
    }
    updateReset();
    request(true);
  }
  function buildLabels() {
    for (const [cat, name] of Object.entries(XV_NAMES)) {
      let ps = parts.filter(p => p.cat === cat && (p.c[2] >= -5 || ['h2', 'power', 'shell', 'pprop', 'battery', 'gimbal', 'payload'].includes(cat)));
      if (!ps.length) continue;
      if (cat === 'prop' || cat === 'motor') ps = ps.filter(p => p.c[0] > 0).slice(0, 1);
      let w = 0, c = [0, 0, 0], off = [0, 0, 0];
      for (const p of ps) { const k = p.nf; w += k; for (let i = 0; i < 3; i++) { c[i] += p.c[i] * k; off[i] += p.off[i] * 1000 * k; } }
      c = c.map(n => n / w / 1000); off = off.map(n => n / w / 1000);
      if (cat === 'skin' || cat === 'aileron') c[2] = cat === 'aileron' ? 1.18 : 1.25;
      if (cat === 'prop') c[0] += .2;
      if (cat === 'gear') { c[1] -= .05; c[0] += .42; }
      if (cat === 'payload') { c[1] -= .16; c[0] += .12; }
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.cat = cat;
      el.setAttribute('aria-pressed', 'false');
      el.className = 'xv-lab' + (XV_MAJOR.includes(cat) ? '' : ' minor');
      el.innerHTML = '<span></span>'; el.firstChild.textContent = name;
      el.addEventListener('click', e => { e.stopPropagation(); selectPart(cat); });
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('class', 'xv-leader' + (XV_MAJOR.includes(cat) ? '' : ' minor'));
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('class', 'xv-dot' + (XV_MAJOR.includes(cat) ? '' : ' minor'));
      dot.setAttribute('r', '4');
      const setHover = on => { line.classList.toggle('hovered', on); dot.classList.toggle('hovered', on); };
      el.addEventListener('pointerenter', () => setHover(true));
      el.addEventListener('pointerleave', () => setHover(false));
      el.addEventListener('focus', () => setHover(true));
      el.addEventListener('blur', () => setHover(false));
      leaderSvg.append(line, dot);
      labelBox.append(el);
      labels.push({ cat, el, line, dot, c, off, w: 0, h: 0, x: NaN, y: NaN, o: -1 });
    }
  }

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(XV_MODEL, gltf => {
    if (disposed) return;
    build(gltf); ready = true; loading?.remove(); resize();
  }, e => {
    if (loading && e.total) loading.textContent = 'Loading 3D view… ' + Math.round(e.loaded / e.total * 100) + '%';
  }, () => {
    if (loading) loading.textContent = 'The 3D model could not load. Please reload the page.';
  });

  // Page state: target progress, chapter for the rim highlight, user orbit offsets, and whether motion is allowed.
  let tp = .7, sp = -1, chap = -1, still = true, T = 0, raf = 0, last = 0, visible = false;
  let userAz = 0, userEl = 0, targetAz = 0, targetEl = 0;
  let dragging = false, dragMoved = false, dragX = 0, dragY = 0, dragPid = null;
  const updateReset = () => { resetBtn.hidden = !(selectedCat || Math.abs(targetAz) > 1 || Math.abs(targetEl) > 1); };
  const onPointerDown = e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true; dragMoved = false; dragX = e.clientX; dragY = e.clientY; dragPid = e.pointerId;
    canvas.classList.add('dragging');
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = e => {
    if (!dragging || e.pointerId !== dragPid) return;
    const dx = e.clientX - dragX, dy = e.clientY - dragY;
    if (Math.hypot(dx, dy) > 4) dragMoved = true;
    dragX = e.clientX; dragY = e.clientY;
    targetAz -= dx * .38;
    targetEl = xvClamp(targetEl + dy * .28, -32, 48);
    updateReset();
    request(true);
  };
  const onPointerUp = e => {
    if (!dragging || e.pointerId !== dragPid) return;
    dragging = false; dragPid = null;
    canvas.classList.remove('dragging');
    if (!dragMoved && selectedCat) selectPart(null);
  };
  const onReset = () => {
    targetAz = 0; targetEl = 0;
    if (selectedCat) selectPart(null);
    updateReset();
    request(true);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  resetBtn.addEventListener('click', onReset);
  let W = 1, H = 1, free = { x: 0, y: 0, w: 1, h: 1 };
  const DEG = Math.PI / 180, tanV = Math.tan(15 * DEG);
  const b = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Vector3(), o3 = new THREE.Vector3(), tgt = new THREE.Vector3();
  function resize() {
    const s = stage.getBoundingClientRect();
    if (!s.width || !s.height) return;
    W = s.width; H = s.height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
    renderer.setSize(W, H, false);
    // the area of the stage not covered by the caption panel, which the aircraft and labels must stay inside
    free = { x: 0, y: 34, w: W, h: H - 34 };
    const p = panel?.getBoundingClientRect();
    if (p && p.width && p.right > s.left && p.left < s.right && p.bottom > s.top && p.top < s.bottom) {
      if (p.top > s.top + s.height * .55 || p.width >= s.width * .6) free.h = p.top - s.top - free.y - 6;
      else { free.x = p.right - s.left + 12; free.w = W - free.x - 8; }
    }
    camera.aspect = W / H;
    camera.setViewOffset(W, H, W / 2 - (free.x + free.w / 2), H / 2 - (free.y + free.h / 2), W, H);
    camera.updateProjectionMatrix();
    leaderSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    // minor labels only where there is room for all fourteen
    labelBox.classList.toggle('compact', free.w < 600);
    for (const l of labels) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    request(true);
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now;
    if (sp < 0 || still) sp = tp;
    else { sp += (tp - sp) * (1 - Math.pow(.0009, dt)); if (Math.abs(tp - sp) < 1e-4) sp = tp; }
    const E = xvExplode(sp);
    // propellers and the gimbal only move while the aircraft is (nearly) assembled
    const live = !still && E < .3;
    if (live) T += dt;
    shared.uE.value = E; shared.uT.value = T;
    let glowing = false;
    const hi = shared.uHiA.value, set = selectedCat ? [selectedCat] : (XV_HI[chap] || []);
    XV_CATS.forEach((cat, i) => {
      const target = set.includes(cat) ? 1 : 0;
      hi[i] = still ? target : hi[i] + (target - hi[i]) * Math.min(1, dt * (selectedCat ? 8 : 5));
      if (Math.abs(target - hi[i]) < .002) hi[i] = target; else glowing = true;
    });
    const orbitLerp = still ? 1 : Math.min(1, dt * 10);
    const orbiting = Math.abs(targetAz - userAz) > .05 || Math.abs(targetEl - userEl) > .05;
    userAz += (targetAz - userAz) * orbitLerp;
    userEl += (targetEl - userEl) * orbitLerp;
    if (!orbiting) { userAz = targetAz; userEl = targetEl; }
    const S = still ? 0 : Math.pow(1 - xvSm(0, .07, E), 2);
    for (const h of holders) {
      if (h.blade && !still) h.ang += dt * h.spin * (34 * S + .8 * (1 - xvSm(.05, .3, E)));
      if (h.cat === 'gimbal') h.ang = still ? 0 : Math.sin(T * .45) * .85;
      if (h.cat !== 'door') h.group.rotation[h.axis] = h.ang;
    }
    for (const { disc, holder } of discs) {
      disc.visible = S > .02;
      if (!disc.visible) continue;
      const un = disc.material.uniforms;
      xvPartOff(holder.blade, E, o3);
      un.uC.value.copy(holder.pivot).add(o3); if (holder.axis === 'y') un.uC.value.y += .002;
      un.uS.value = S; un.uAng.value = holder.ang;
    }
    floor.material.uniforms.uFy.value = -.343 - .6 * xvSm(0, .5, E);
    // camera: the reference keyframes, pulled back only as far as needed to keep every part inside the free area
    const k = xvCam(sp);
    const idle = still || Math.abs(targetAz) > .5 || Math.abs(targetEl) > .5 ? 0 : Math.sin(T * .25) * 4 * (1 - xvSm(0, .1, sp) + xvSm(.92, 1, sp));
    const az = (k[1] + idle + userAz) * DEG, el = xvClamp(k[2] + userEl, -12, 78) * DEG;
    tgt.set(0, k[4], 0);
    b.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    r.set(b.z, 0, -b.x).normalize(); u.crossVectors(b, r);
    const mX = Math.max(.1, (free.w / 2 - 10) / (W / 2)), mY = Math.max(.1, (free.h / 2 - 10) / (H / 2));
    const tanH = tanV * W / H;
    let d = k[3];
    for (const p of parts) {
      xvPartOff(p, E, o3);
      for (let c = 0; c < 8; c++) {
        q.set(c & 1 ? p.max.x : p.min.x, c & 2 ? p.max.y : p.min.y, c & 4 ? p.max.z : p.min.z).add(o3).sub(tgt);
        const need = q.dot(b) + Math.max(Math.abs(q.dot(r)) / (mX * tanH), Math.abs(q.dot(u)) / (mY * tanV));
        if (need > d) d = need;
      }
    }
    camera.position.copy(tgt).addScaledVector(b, d);
    camera.lookAt(tgt); camera.updateMatrixWorld();
    renderer.setRenderTarget(shadowTarget);
    scene.overrideMaterial = depthMat;
    renderer.render(scene, lightCam);
    scene.overrideMaterial = null;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    // labels show around full explode with crisp left/right leader lines when wide
    const show = +(xvSm(.6, .65, sp) * (1 - xvSm(.74, .78, sp))).toFixed(3);
    const wideLabels = free.w >= 640;
    const cx = free.x + free.w / 2;
    const leftCol = [], rightCol = [], placed = [];
    for (const l of labels) {
      if (l.o !== show) {
        l.el.style.opacity = show;
        l.el.style.pointerEvents = show > .25 ? 'auto' : 'none';
        l.o = show;
      }
      labelBox.classList.toggle('labels-ready', show > .25);
      if (!show || !l.w) continue;
      q.set(l.c[0] + l.off[0] * E, l.c[1] + l.off[1] * E, l.c[2] + l.off[2] * E).project(camera);
      l.ax = xvClamp((q.x * .5 + .5) * W, free.x + 8, free.x + free.w - 8);
      l.ay = xvClamp((-q.y * .5 + .5) * H, free.y + 8, free.y + free.h - 8);
      if (wideLabels) {
        if (l.ax < cx) leftCol.push(l); else rightCol.push(l);
      } else {
        l.px = xvClamp(l.ax - l.w / 2, free.x + 6, free.x + free.w - l.w - 6);
        l.py = xvClamp(l.ay - l.h / 2, free.y, free.y + free.h - l.h - 6);
        placed.push(l);
      }
    }
    const arrangeColumn = (col, isLeft) => {
      col.sort((m, n) => m.ay - n.ay);
      const top = free.y + 10, bottom = free.y + free.h - 10, gap = 6;
      for (let i = 0; i < col.length; i++) {
        const l = col[i];
        l.py = Math.max(top, l.ay - l.h / 2);
        if (i > 0) l.py = Math.max(l.py, col[i - 1].py + col[i - 1].h + gap);
      }
      for (let i = col.length - 1; i >= 0; i--) {
        const l = col[i];
        const maxY = i === col.length - 1 ? bottom - l.h : col[i + 1].py - l.h - gap;
        l.py = Math.max(top, Math.min(l.py, maxY));
        l.px = isLeft ? free.x + 8 : free.x + free.w - l.w - 8;
        const x = Math.round(l.px), y = Math.round(l.py);
        if (x !== l.x || y !== l.y) { l.el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; l.x = x; l.y = y; }
        const lx = isLeft ? x + l.w : x, ly = y + l.h / 2;
        l.line.setAttribute('x1', l.ax.toFixed(1)); l.line.setAttribute('y1', l.ay.toFixed(1));
        l.line.setAttribute('x2', lx.toFixed(1)); l.line.setAttribute('y2', ly.toFixed(1));
        l.dot.setAttribute('cx', l.ax.toFixed(1)); l.dot.setAttribute('cy', l.ay.toFixed(1));
      }
    };
    if (wideLabels) {
      arrangeColumn(leftCol, true);
      arrangeColumn(rightCol, false);
    } else {
      placed.sort((m, n) => m.py - n.py);
      placed.forEach((l, i) => {
        for (let j = 0; j < i; j++) {
          const m = placed[j];
          if (l.px < m.px + m.w + 4 && m.px < l.px + l.w + 4 && l.py < m.py + m.h + 3) l.py = m.py + m.h + 3;
        }
      });
      for (let i = placed.length - 1, floorY = free.y + free.h - 6; i >= 0; i--) {
        const l = placed[i];
        for (let j = i + 1; j < placed.length; j++) {
          const m = placed[j];
          if (l.px < m.px + m.w + 4 && m.px < l.px + l.w + 4) l.py = Math.min(l.py, m.py - l.h - 3);
        }
        l.py = Math.max(free.y, Math.min(l.py, floorY - l.h));
        const x = Math.round(l.px), y = Math.round(l.py);
        if (x !== l.x || y !== l.y) { l.el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; l.x = x; l.y = y; }
        l.line.setAttribute('x1', l.ax.toFixed(1)); l.line.setAttribute('y1', l.ay.toFixed(1));
        l.line.setAttribute('x2', (x + l.w / 2).toFixed(1)); l.line.setAttribute('y2', (y + l.h / 2).toFixed(1));
        l.dot.setAttribute('cx', l.ax.toFixed(1)); l.dot.setAttribute('cy', l.ay.toFixed(1));
      }
    }
    hud.classList.toggle('show', show > .1 || Math.abs(targetAz) > 1 || Math.abs(targetEl) > 1 || Boolean(selectedCat));
    if (visible && (sp !== tp || live || glowing || orbiting)) raf = requestAnimationFrame(frame); else last = 0;
  }
  function request(force) {
    if (!ready || raf || (!visible && !force)) return;
    raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) request(); });
  io.observe(stage);
  const ro = new ResizeObserver(() => resize());
  ro.observe(stage); if (panel) ro.observe(panel);

  return {
    // p: pin progress 0..1, c: chapter for the highlight (-1 for none), isStill: no smoothing, spin or sway
    set(p, c, isStill) {
      tp = xvClamp(p, 0, 1); chap = c; if (isStill !== still) { still = isStill; sp = -1; }
      request();
    },
    resize,
    destroy() {
      disposed = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      resetBtn.removeEventListener('click', onReset);
      canvas.remove(); labelBox.remove(); hud.remove(); loading?.remove();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      materials.forEach(m => m.dispose()); depthMat.dispose(); quad.dispose();
      shared.uLogo.value.dispose(); depth.dispose(); shadowTarget.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
  };
}
