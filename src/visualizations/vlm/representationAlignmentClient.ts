import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';
import { createThreeScene, type ThreeSceneHandle } from '@/visualizations/three/sceneManager';

// Purely synthetic illustrative 3D point cloud B (language space envelope)
const TARGET_PTS: Array<[number, number, number]> = [
  [-1.25, 0.85, -0.55],
  [-0.95, 0.62, -0.78],
  [-1.32, 1.15, -0.18],
  [0.72, -0.82, -0.45],
  [0.98, -1.04, -0.22],
  [0.52, -0.55, 0.18],
  [1.12, 0.25, 0.88],
  [1.34, 0.42, 1.05],
  [0.88, -0.05, 0.72],
  [-0.78, -0.35, -0.92],
  [-0.54, -0.52, -0.74],
  [-0.96, -0.12, -1.12],
  [0.12, 0.74, 0.56],
  [0.36, 0.92, 0.34],
  [-0.18, 0.58, 0.74],
  [-0.32, -0.88, 0.62],
];

function rotatePoint(p: [number, number, number], yaw: number, pitch: number, roll: number): [number, number, number] {
  let [x, y, z] = p;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  [x, y] = [x * cr - y * sr, x * sr + y * cr];
  return [x, y, z];
}

const RESIDUAL_NOISE: Array<[number, number, number]> = TARGET_PTS.map((_, i) => [
  Math.sin(i * 2.1) * 0.09,
  Math.cos(i * 1.7) * 0.09,
  Math.sin(i * 3.3) * 0.09,
]);

function renderWebGLFallback(container: HTMLElement, reason: string) {
  const lines = TARGET_PTS.map((b) => {
    const a = rotatePoint([b[0] * 0.62, b[1] * 1.25, b[2] * 0.7], 1.25, 0.72, -0.55);
    const bx = 260 + b[0] * 75;
    const by = 140 - b[1] * 75;
    const ax = 260 + a[0] * 75;
    const ay = 140 - a[1] * 75;
    return `
      <line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#D2CEC4" stroke-dasharray="3 2"/>
      <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="4" fill="#1D4E68"/>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="4" fill="#8B1E24"/>
    `;
  }).join('');

  container.innerHTML = `
    <div class="viz-fallback" style="height:100%; display:flex; flex-direction:column; justify-content:center;">
      <svg viewBox="0 0 520 270" role="img" aria-label="Static 2D fallback of synthetic representation spaces" style="width:100%; height:auto; background:#F8F7F3; border:1px solid #D2CEC4;">
        <text x="14" y="22" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#1D4E68">● Synthetic visual cloud A</text>
        <text x="225" y="22" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#8B1E24">● Synthetic language cloud B</text>
        ${lines}
      </svg>
      <p style="margin:0.5rem 0 0; font-family:var(--font-mono); font-size:0.74rem;">${reason}</p>
    </div>
  `;
}

export function initRepresentationAlignment(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageHost = root.querySelector<HTMLElement>('[data-ra-three]');
  const slider = root.querySelector<HTMLInputElement>('[data-ra-slider]');
  const sliderVal = root.querySelector<HTMLElement>('[data-ra-val]');
  const readout = root.querySelector<HTMLElement>('[data-ra-readout]');
  const pointCard = root.querySelector<HTMLElement>('[data-ra-point-card]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-ra-play]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-ra-reset]');
  const modeBtns = root.querySelectorAll<HTMLButtonElement>('[data-ra-mode]');
  const camBtns = root.querySelectorAll<HTMLButtonElement>('[data-ra-cam]');

  if (!stageHost) return;

  let sceneHandle: ThreeSceneHandle | null = null;
  let playing = !prefersReducedMotion();
  let t = 0.35;
  let dir = 1;
  let mode: 'envelope' | 'paired' = 'envelope';
  let applyTransformFn: ((alpha: number) => void) | null = null;
  let setCameraFn: ((preset: string) => void) | null = null;

  observeLazyMount(root, {
    async onMount() {
      sceneHandle = await createThreeScene({
        container: stageHost,
        background: 0xf8f7f3,
        cameraPosition: [3.9, 2.6, 4.5],
        onFallback() {
          renderWebGLFallback(
            stageHost,
            'WebGL is unavailable in this browser environment; showing the static 2D representation-space fallback.'
          );
        },
        onInit({ THREE, scene, camera, controls }) {
          const grid = new THREE.GridHelper(5, 10, 0xc7c2b7, 0xe2ded4);
          grid.position.y = -1.4;
          scene.add(grid);

          scene.add(new THREE.AmbientLight(0xffffff, 0.86));
          const light = new THREE.DirectionalLight(0xffffff, 0.72);
          light.position.set(4, 7, 5);
          scene.add(light);

          const n = TARGET_PTS.length;
          const geo = new THREE.SphereGeometry(0.088, 18, 14);
          const srcMat = new THREE.MeshStandardMaterial({ color: 0x1d4e68, roughness: 0.4 });
          const tgtMat = new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.4 });

          const srcMesh = new THREE.InstancedMesh(geo, srcMat, n);
          const tgtMesh = new THREE.InstancedMesh(geo, tgtMat, n);
          scene.add(srcMesh, tgtMesh);

          const dummy = new THREE.Object3D();
          for (let i = 0; i < n; i++) {
            dummy.position.set(...TARGET_PTS[i]);
            dummy.updateMatrix();
            tgtMesh.setMatrixAt(i, dummy.matrix);
          }
          tgtMesh.instanceMatrix.needsUpdate = true;

          const linePos = new Float32Array(n * 2 * 3);
          const lineGeo = new THREE.BufferGeometry();
          lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
          const lineMat = new THREE.LineBasicMaterial({ color: 0x6e6b64, transparent: true, opacity: 0.48 });
          scene.add(new THREE.LineSegments(lineGeo, lineMat));

          const applyTransform = (alpha: number) => {
            const ease = alpha * alpha * (3 - 2 * alpha);
            const rem = 1 - ease;
            const yaw = 1.25 * rem;
            const pitch = 0.72 * rem;
            const roll = -0.55 * rem;

            // In "envelope" mode, points match the target envelope/covariance but stay semantically permuted!
            const sxScale = 0.58 + 0.42 * ease;
            const syScale = 1.28 - 0.28 * ease;
            const szScale = 0.68 + 0.32 * ease;

            let sqSum = 0;
            let radSrc = 0;
            let radTgt = 0;
            const attr = lineGeo.getAttribute('position') as import('three').BufferAttribute;

            for (let i = 0; i < n; i++) {
              const b = TARGET_PTS[i];
              // Envelope-only mode maps point i to a semantically swapped target slot (n - 1 - i) inside the same distribution
              const anchor = mode === 'paired' ? b : TARGET_PTS[(i + 7) % n];
              const base: [number, number, number] = [
                (anchor[0] + RESIDUAL_NOISE[i][0]) * sxScale,
                (anchor[1] + RESIDUAL_NOISE[i][1]) * syScale,
                (anchor[2] + RESIDUAL_NOISE[i][2]) * szScale,
              ];
              const p = rotatePoint(base, yaw, pitch, roll);

              dummy.position.set(...p);
              dummy.updateMatrix();
              srcMesh.setMatrixAt(i, dummy.matrix);

              attr.setXYZ(i * 2, p[0], p[1], p[2]);
              attr.setXYZ(i * 2 + 1, b[0], b[1], b[2]);
              sqSum += (p[0] - b[0]) ** 2 + (p[1] - b[1]) ** 2 + (p[2] - b[2]) ** 2;
              radSrc += Math.hypot(p[0], p[1], p[2]);
              radTgt += Math.hypot(b[0], b[1], b[2]);
            }
            srcMesh.instanceMatrix.needsUpdate = true;
            attr.needsUpdate = true;

            const frob = Math.sqrt(sqSum);
            const meanRatio = radSrc / Math.max(radTgt, 1e-6);

            if (sliderVal) sliderVal.textContent = `${Math.round(alpha * 100)}%`;
            if (slider && document.activeElement !== slider) {
              slider.value = String(Math.round(alpha * 100));
            }
            if (readout) {
              readout.textContent =
                mode === 'envelope'
                  ? `Envelope-only projection (${Math.round(alpha * 100)}%): mean radius ratio = ${meanRatio.toFixed(2)}×, yet semantic pair discrepancy ‖A_proj − B‖_F = ${frob.toFixed(2)} stays high.`
                  : `Paired semantic alignment (${Math.round(alpha * 100)}%): mean radius ratio = ${meanRatio.toFixed(2)}× and paired discrepancy ‖A_proj − B‖_F drops to ${frob.toFixed(2)}.`;
            }
            if (pointCard) {
              pointCard.innerHTML =
                mode === 'envelope'
                  ? `<strong>Mode: Envelope Match Only</strong><br/>Spread &amp; axes converge (radius ratio ${meanRatio.toFixed(2)}×), but connecting lines stay long — illustrating why geometric matching alone is not semantic alignment.`
                  : `<strong>Mode: Paired Semantic Target</strong><br/>With multimodal supervision pairing concepts across spaces, connecting lines collapse (‖A_proj − B‖_F = ${frob.toFixed(2)}).`;
            }
          };

          applyTransformFn = applyTransform;
          applyTransform(t);

          setCameraFn = (preset: string) => {
            if (preset === 'iso') camera.position.set(3.9, 2.6, 4.5);
            else if (preset === 'front') camera.position.set(0, 0.35, 5.4);
            else if (preset === 'top') camera.position.set(0.01, 5.6, 0.01);
            controls.target.set(0, 0, 0);
            controls.update();
            sceneHandle?.renderOnce();
          };

          return {
            onFrame(dt) {
              if (dt > 0) {
                t += dt * 0.22 * dir;
                if (t >= 1) {
                  t = 1;
                  dir = -1;
                } else if (t <= 0) {
                  t = 0;
                  dir = 1;
                }
                applyTransform(t);
                scene.rotation.y += dt * 0.08;
              }
            },
          };
        },
      });

      if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      sceneHandle?.setPlaying(playing);
    },
    onVisibilityChange(v) {
      sceneHandle?.setVisible(v);
    },
    onDispose() {
      sceneHandle?.dispose();
      sceneHandle = null;
    },
  });

  const stopPlay = () => {
    playing = false;
    sceneHandle?.setPlaying(false);
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
  };

  slider?.addEventListener('input', () => {
    stopPlay();
    t = Number(slider.value) / 100;
    applyTransformFn?.(t);
    sceneHandle?.renderOnce();
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = (btn.dataset.raMode as 'envelope' | 'paired') || 'envelope';
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.raMode === mode)));
      applyTransformFn?.(t);
      sceneHandle?.renderOnce();
    });
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    sceneHandle?.setPlaying(playing);
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
  });

  resetBtn?.addEventListener('click', () => {
    stopPlay();
    mode = 'envelope';
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.raMode === mode)));
    t = 0.35;
    dir = 1;
    applyTransformFn?.(t);
    setCameraFn?.('iso');
    sceneHandle?.renderOnce();
  });

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => setCameraFn?.(btn.dataset.raCam || 'iso'));
  });
}
