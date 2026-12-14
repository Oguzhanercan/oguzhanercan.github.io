import { loadVisualizationData } from '@/visualizations/core/dataLoader';
import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';
import { createThreeScene, type ThreeSceneHandle } from '@/visualizations/three/sceneManager';

interface AlignmentV1Data {
  alignment_v1: {
    dev_pairs: number;
    fit_pairs: number[];
    r1_pct: number[];
    r5_pct: number[];
  };
}

// Toy illustrative centered 3D point cloud B (target language latent anchors)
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

// Rigid orthogonal rotation + slight residual noise produces initial unaligned vision set A
function rotatePoint(p: [number, number, number], yaw: number, pitch: number, roll: number): [number, number, number] {
  let [x, y, z] = p;
  // Yaw (Y)
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  // Pitch (X)
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  // Roll (Z)
  const cr = Math.cos(roll), sr = Math.sin(roll);
  [x, y] = [x * cr - y * sr, x * sr + y * cr];
  return [x, y, z];
}

const NOISE_OFFSETS: Array<[number, number, number]> = TARGET_PTS.map((_, i) => [
  Math.sin(i * 2.1) * 0.08,
  Math.cos(i * 1.7) * 0.08,
  Math.sin(i * 3.3) * 0.08,
]);

function renderWebGLFallback(container: HTMLElement, reason: string) {
  const lines = TARGET_PTS.map((b) => {
    const a = rotatePoint(b, 1.25, 0.72, -0.55);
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
      <svg viewBox="0 0 520 270" role="img" aria-label="Static 2D fallback of orthogonal Procrustes alignment" style="width:100%; height:auto; background:#F8F7F3; border:1px solid #D2CEC4;">
        <text x="14" y="22" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#1D4E68">● Source cluster A (rotated)</text>
        <text x="215" y="22" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#8B1E24">● Target cluster B (anchored)</text>
        ${lines}
      </svg>
      <p style="margin:0.5rem 0 0; font-family:var(--font-mono); font-size:0.74rem;">${reason}</p>
    </div>
  `;
}

function renderRetrievalPanel(host: HTMLElement, data: AlignmentV1Data['alignment_v1']) {
  const rows = data.fit_pairs
    .map((pairs, i) => {
      const r1 = data.r1_pct[i];
      const r5 = data.r5_pct[i];
      return `
        <div style="margin-bottom:0.85rem;">
          <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:0.75rem; margin-bottom:0.25rem;">
            <strong>${pairs.toLocaleString()} fit pairs</strong>
            <span style="color:var(--fg-muted);">R@1: <strong style="color:#8B1E24;">${r1}%</strong> · R@5: <strong style="color:#1D4E68;">${r5}%</strong></span>
          </div>
          <div style="background:#E8E5DD; height:8px; width:100%; margin-bottom:4px;">
            <div style="background:#8B1E24; height:100%; width:${r1}%;"></div>
          </div>
          <div style="background:#E8E5DD; height:6px; width:100%;">
            <div style="background:#1D4E68; height:100%; width:${r5}%;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  host.innerHTML = `
    <div style="font-family:var(--font-mono); font-size:0.7rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--accent); margin-bottom:0.45rem;">
      Reported Early Prototype (n=${data.dev_pairs} dev pairs)
    </div>
    <p style="font-size:0.82rem; color:var(--fg-muted); margin:0 0 0.85rem; line-height:1.48;">
      Analytic orthogonal alignment from frozen DINOv2 to text-derived latent space (measured retrieval):
    </p>
    ${rows}
    <div style="display:flex; gap:0.9rem; font-family:var(--font-mono); font-size:0.7rem; color:var(--fg-subtle); border-top:1px solid var(--border-subtle); padding-top:0.55rem;">
      <span><span style="display:inline-block;width:8px;height:8px;background:#8B1E24;margin-right:4px;"></span>Recall@1</span>
      <span><span style="display:inline-block;width:8px;height:8px;background:#1D4E68;margin-right:4px;"></span>Recall@5</span>
    </div>
  `;
}

export function initRepresentationAlignment(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const stageHost = root.querySelector<HTMLElement>('[data-ra-three]');
  const retrievalHost = root.querySelector<HTMLElement>('[data-ra-retrieval]');
  const slider = root.querySelector<HTMLInputElement>('[data-ra-slider]');
  const sliderVal = root.querySelector<HTMLElement>('[data-ra-val]');
  const readout = root.querySelector<HTMLElement>('[data-ra-readout]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-ra-play]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-ra-reset]');
  const camBtns = root.querySelectorAll<HTMLButtonElement>('[data-ra-cam]');
  const dataUrl = root.dataset.dataUrl || '/visualization-data/vlm-benchmarks.json';

  if (!stageHost) return;

  let sceneHandle: ThreeSceneHandle | null = null;
  let playing = !prefersReducedMotion();
  let t = 0.25;
  let dir = 1;
  let applyTransformFn: ((alpha: number) => void) | null = null;
  let setCameraFn: ((preset: string) => void) | null = null;

  observeLazyMount(root, {
    async onMount() {
      // Load reported early-prototype retrieval metrics separately from toy 3D geometry
      if (retrievalHost) {
        try {
          const json = await loadVisualizationData<AlignmentV1Data>(dataUrl);
          if (json?.alignment_v1) renderRetrievalPanel(retrievalHost, json.alignment_v1);
        } catch {
          retrievalHost.innerHTML =
            '<p style="font-family:var(--font-mono);font-size:0.75rem;">Reported prototype retrieval: 10 pairs → 4% R@1; 100 → 20.5%; 1,000 → 42%.</p>';
        }
      }

      sceneHandle = await createThreeScene({
        container: stageHost,
        background: 0xf8f7f3,
        cameraPosition: [3.9, 2.7, 4.4],
        onFallback() {
          renderWebGLFallback(
            stageHost,
            'WebGL is unavailable in this browser environment; showing static 2D Procrustes fallback.'
          );
        },
        onInit({ THREE, scene, camera, controls }) {
          const grid = new THREE.GridHelper(5, 10, 0xc7c2b7, 0xe2ded4);
          grid.position.y = -1.35;
          scene.add(grid);

          scene.add(new THREE.AmbientLight(0xffffff, 0.85));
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
          const lineMat = new THREE.LineBasicMaterial({ color: 0x6e6b64, transparent: true, opacity: 0.5 });
          scene.add(new THREE.LineSegments(lineGeo, lineMat));

          // Reference distance between pair (0, 3) remains constant under orthogonal rotation!
          const applyTransform = (alpha: number) => {
            const ease = alpha * alpha * (3 - 2 * alpha);
            const rem = 1 - ease;
            const yaw = 1.25 * rem;
            const pitch = 0.72 * rem;
            const roll = -0.55 * rem;

            let sqSum = 0;
            const attr = lineGeo.getAttribute('position') as import('three').BufferAttribute;
            const pts: Array<[number, number, number]> = [];

            for (let i = 0; i < n; i++) {
              const b = TARGET_PTS[i];
              const noisy: [number, number, number] = [
                b[0] + NOISE_OFFSETS[i][0],
                b[1] + NOISE_OFFSETS[i][1],
                b[2] + NOISE_OFFSETS[i][2],
              ];
              const p = rotatePoint(noisy, yaw, pitch, roll);
              pts.push(p);
              dummy.position.set(...p);
              dummy.updateMatrix();
              srcMesh.setMatrixAt(i, dummy.matrix);

              attr.setXYZ(i * 2, p[0], p[1], p[2]);
              attr.setXYZ(i * 2 + 1, b[0], b[1], b[2]);
              sqSum += Math.pow(p[0] - b[0], 2) + Math.pow(p[1] - b[1], 2) + Math.pow(p[2] - b[2], 2);
            }
            srcMesh.instanceMatrix.needsUpdate = true;
            attr.needsUpdate = true;

            const frob = Math.sqrt(sqSum);
            const d03 = Math.hypot(
              pts[0][0] - pts[3][0],
              pts[0][1] - pts[3][1],
              pts[0][2] - pts[3][2]
            );

            if (sliderVal) sliderVal.textContent = `${Math.round(alpha * 100)}%`;
            if (slider && document.activeElement !== slider) {
              slider.value = String(Math.round(alpha * 100));
            }
            if (readout) {
              readout.textContent = `Toy Procrustes rotation: ‖AR − B‖_F = ${frob.toFixed(2)}  |  Intra-set distance d(a₁, a₄) = ${d03.toFixed(2)} (preserved invariant)`;
            }
          };

          applyTransformFn = applyTransform;
          applyTransform(t);

          setCameraFn = (preset: string) => {
            if (preset === 'iso') camera.position.set(3.9, 2.7, 4.4);
            else if (preset === 'front') camera.position.set(0, 0.4, 5.4);
            else if (preset === 'top') camera.position.set(0.01, 5.6, 0.01);
            controls.target.set(0, 0, 0);
            controls.update();
            sceneHandle?.renderOnce();
          };

          return {
            onFrame(dt) {
              if (dt > 0) {
                t += dt * 0.25 * dir;
                if (t >= 1) { t = 1; dir = -1; }
                else if (t <= 0) { t = 0; dir = 1; }
                applyTransform(t);
                scene.rotation.y += dt * 0.09;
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

  slider?.addEventListener('input', () => {
    playing = false;
    sceneHandle?.setPlaying(false);
    if (playBtn) {
      playBtn.textContent = 'Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    t = Number(slider.value) / 100;
    applyTransformFn?.(t);
    sceneHandle?.renderOnce();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    sceneHandle?.setPlaying(playing);
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
  });

  resetBtn?.addEventListener('click', () => {
    t = 0;
    dir = 1;
    applyTransformFn?.(0);
    setCameraFn?.('iso');
    sceneHandle?.renderOnce();
  });

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => setCameraFn?.(btn.dataset.raCam || 'iso'));
  });
}
