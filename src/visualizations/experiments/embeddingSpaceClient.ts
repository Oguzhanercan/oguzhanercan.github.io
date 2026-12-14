import { loadVisualizationData } from '@/visualizations/core/dataLoader';
import { observeLazyMount, prefersReducedMotion } from '@/visualizations/core/runtime';
import { createThreeScene, type ThreeSceneHandle } from '@/visualizations/three/sceneManager';

interface EmbeddingPair {
  label: string;
  vision: [number, number, number];
  language: [number, number, number];
  aligned: [number, number, number];
}

interface EmbeddingDataset {
  pairs: EmbeddingPair[];
}

function renderFallbackSvg(container: HTMLElement, pairs: EmbeddingPair[], reason: string) {
  const dots = pairs
    .map((p) => {
      const vx = 180 + p.vision[0] * 60;
      const vy = 150 - p.vision[1] * 60;
      const lx = 380 + p.language[0] * 60;
      const ly = 150 - p.language[1] * 60;
      return `
        <line x1="${vx}" y1="${vy}" x2="${lx}" y2="${ly}" stroke="#D2CEC4" stroke-dasharray="3 2"/>
        <circle cx="${vx}" cy="${vy}" r="4.5" fill="#1D4E68"/>
        <circle cx="${lx}" cy="${ly}" r="4.5" fill="#8B1E24"/>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="viz-fallback">
      <svg viewBox="0 0 640 280" role="img" aria-label="2D fallback of cross-modal embedding clusters" style="width:100%;height:auto;background:#F8F7F3;border:1px solid #D2CEC4;">
        <text x="16" y="24" font-family="IBM Plex Mono, monospace" font-size="11" fill="#1D4E68">● Görsel Temsil Kümesi (z_v)</text>
        <text x="230" y="24" font-family="IBM Plex Mono, monospace" font-size="11" fill="#8B1E24">● Dilsel Temsil Kümesi (z_t)</text>
        ${dots}
      </svg>
      <p style="margin:0.6rem 0 0; font-family:var(--font-mono); font-size:0.75rem;">${reason}</p>
    </div>
  `;
}

export function initEmbeddingSpace(root: HTMLElement) {
  if (root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const canvasHost = root.querySelector<HTMLElement>('[data-three-stage]');
  const slider = root.querySelector<HTMLInputElement>('[data-align-slider]');
  const sliderVal = root.querySelector<HTMLElement>('[data-align-value]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-play-btn]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-reset-btn]');
  const speedSelect = root.querySelector<HTMLSelectElement>('[data-speed-select]');
  const cameraBtns = root.querySelectorAll<HTMLButtonElement>('[data-cam-preset]');
  const legendEl = root.querySelector<HTMLElement>('[data-cluster-readout]');
  const dataUrl = root.dataset.dataUrl || '/visualization-data/embedding-clusters-demo.json';

  if (!canvasHost) return;

  let sceneHandle: ThreeSceneHandle | null = null;
  let playing = !prefersReducedMotion();
  let alignment = Number(root.dataset.initialAlign ?? '0.25');
  let direction = 1;
  let setCameraPresetFn: ((preset: string) => void) | null = null;
  let applyAlignmentFn: ((t: number) => void) | null = null;

  const updateReadout = (t: number) => {
    if (sliderVal) sliderVal.textContent = `${Math.round(t * 100)}%`;
    if (slider && document.activeElement !== slider) {
      slider.value = String(Math.round(t * 100));
    }
    if (legendEl) {
      const avgDist = (3.15 * (1 - t) + 0.14 * t).toFixed(2);
      const cosSim = (0.12 + 0.84 * (1 - Math.pow(1 - t, 1.8))).toFixed(2);
      legendEl.textContent = `Hizalama α = ${t.toFixed(2)}  |  Ort. L2 uzaklık ≈ ${avgDist}  |  Ort. kosinüs benzerliği ≈ ${cosSim} (örnek sentetik veri)`;
    }
  };

  observeLazyMount(root, {
    async onMount() {
      let pairs: EmbeddingPair[] = [];
      try {
        const dataset = await loadVisualizationData<EmbeddingDataset>(dataUrl);
        pairs = dataset.pairs ?? [];
      } catch {
        pairs = [
          { label: 'a', vision: [-1.6, 0.7, -0.5], language: [1.5, 0.6, 0.7], aligned: [-0.2, 0.65, 0.1] },
          { label: 'b', vision: [-1.4, -0.6, 0.4], language: [1.6, -0.5, -0.4], aligned: [0.1, -0.55, 0.0] },
        ];
      }

      sceneHandle = await createThreeScene({
        container: canvasHost,
        background: 0xf8f7f3,
        cameraPosition: [4.5, 3.0, 5.2],
        onFallback(reason) {
          renderFallbackSvg(canvasHost, pairs, reason);
        },
        onInit({ THREE, scene, camera, controls }) {
          // Subtle archival grid & coordinate axes
          const grid = new THREE.GridHelper(6, 12, 0xc7c2b7, 0xe2ded4);
          grid.position.y = -1.55;
          scene.add(grid);

          const axisMat = new THREE.LineBasicMaterial({ color: 0x6e6b64, transparent: true, opacity: 0.45 });
          const makeAxis = (a: [number, number, number], b: [number, number, number]) => {
            const g = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(...a),
              new THREE.Vector3(...b),
            ]);
            return new THREE.Line(g, axisMat);
          };
          scene.add(makeAxis([-2.6, 0, 0], [2.6, 0, 0]));
          scene.add(makeAxis([0, -1.55, 0], [0, 1.8, 0]));
          scene.add(makeAxis([0, 0, -2.4], [0, 0, 2.4]));

          // Lights
          scene.add(new THREE.AmbientLight(0xffffff, 0.85));
          const dir = new THREE.DirectionalLight(0xffffff, 0.75);
          dir.position.set(5, 8, 6);
          scene.add(dir);

          const n = pairs.length;
          const sphereGeo = new THREE.SphereGeometry(0.095, 20, 16);
          const visionMat = new THREE.MeshStandardMaterial({ color: 0x1d4e68, roughness: 0.4, metalness: 0.05 });
          const langMat = new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.4, metalness: 0.05 });

          const visionMesh = new THREE.InstancedMesh(sphereGeo, visionMat, n);
          const langMesh = new THREE.InstancedMesh(sphereGeo, langMat, n);
          scene.add(visionMesh, langMesh);

          // Connecting alignment rays between paired vision & language embeddings
          const linePositions = new Float32Array(n * 2 * 3);
          const lineGeo = new THREE.BufferGeometry();
          lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
          const lineMat = new THREE.LineBasicMaterial({
            color: 0x6e6b64,
            transparent: true,
            opacity: 0.42,
          });
          const pairLines = new THREE.LineSegments(lineGeo, lineMat);
          scene.add(pairLines);

          // Translucent projection plane representing W_proj
          const planeGeo = new THREE.PlaneGeometry(3.2, 3.2);
          const planeMat = new THREE.MeshBasicMaterial({
            color: 0x8b1e24,
            transparent: true,
            opacity: 0.05,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const plane = new THREE.Mesh(planeGeo, planeMat);
          plane.rotation.y = Math.PI / 2;
          scene.add(plane);

          const dummy = new THREE.Object3D();
          const vPos = new THREE.Vector3();
          const lPos = new THREE.Vector3();
          const targetV = new THREE.Vector3();
          const targetL = new THREE.Vector3();

          const applyAlignment = (t: number) => {
            const ease = t * t * (3 - 2 * t);
            const posAttr = lineGeo.getAttribute('position') as import('three').BufferAttribute;

            for (let i = 0; i < n; i++) {
              const p = pairs[i];
              // Vision cluster transforms via projection towards aligned semantic anchor
              targetV.set(p.aligned[0] - 0.06, p.aligned[1] + 0.04, p.aligned[2]);
              vPos.set(...p.vision).lerp(targetV, ease);
              dummy.position.copy(vPos);
              dummy.updateMatrix();
              visionMesh.setMatrixAt(i, dummy.matrix);

              // Language cluster moves slightly into shared latent space
              targetL.set(p.aligned[0] + 0.06, p.aligned[1] - 0.04, p.aligned[2]);
              lPos.set(...p.language).lerp(targetL, ease * 0.85);
              dummy.position.copy(lPos);
              dummy.updateMatrix();
              langMesh.setMatrixAt(i, dummy.matrix);

              posAttr.setXYZ(i * 2, vPos.x, vPos.y, vPos.z);
              posAttr.setXYZ(i * 2 + 1, lPos.x, lPos.y, lPos.z);
            }

            visionMesh.instanceMatrix.needsUpdate = true;
            langMesh.instanceMatrix.needsUpdate = true;
            posAttr.needsUpdate = true;
            planeMat.opacity = 0.03 + 0.08 * Math.sin(ease * Math.PI);
            updateReadout(t);
          };

          applyAlignmentFn = applyAlignment;
          applyAlignment(alignment);

          setCameraPresetFn = (preset: string) => {
            if (preset === 'iso') camera.position.set(4.5, 3.0, 5.2);
            else if (preset === 'top') camera.position.set(0.01, 6.4, 0.01);
            else if (preset === 'front') camera.position.set(0, 0.6, 6.4);
            controls.target.set(0, 0, 0);
            controls.update();
            sceneHandle?.renderOnce();
          };

          return {
            onFrame(dt) {
              if (dt > 0) {
                alignment += dt * 0.24 * direction;
                if (alignment >= 1) {
                  alignment = 1;
                  direction = -1;
                } else if (alignment <= 0) {
                  alignment = 0;
                  direction = 1;
                }
                applyAlignment(alignment);
                scene.rotation.y += dt * 0.08;
              }
            },
          };
        },
      });

      if (playBtn) {
        playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
        playBtn.setAttribute('aria-pressed', String(playing));
      }
      sceneHandle?.setPlaying(playing);
    },
    onVisibilityChange(visible) {
      sceneHandle?.setVisible(visible);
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
      playBtn.textContent = 'Oynat';
      playBtn.setAttribute('aria-pressed', 'false');
    }
    alignment = Number(slider.value) / 100;
    applyAlignmentFn?.(alignment);
    sceneHandle?.renderOnce();
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    sceneHandle?.setPlaying(playing);
    playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
    playBtn.setAttribute('aria-pressed', String(playing));
  });

  resetBtn?.addEventListener('click', () => {
    alignment = 0;
    direction = 1;
    applyAlignmentFn?.(0);
    setCameraPresetFn?.('iso');
    sceneHandle?.renderOnce();
  });

  speedSelect?.addEventListener('change', () => {
    sceneHandle?.setSpeed(Number(speedSelect.value));
  });

  cameraBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setCameraPresetFn?.(btn.dataset.camPreset || 'iso');
    });
  });
}
