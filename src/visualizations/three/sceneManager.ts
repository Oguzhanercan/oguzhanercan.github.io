import { getCappedDpr, prefersReducedMotion } from '@/visualizations/core/runtime';

export interface ThreeSceneContext {
  THREE: typeof import('three');
  scene: import('three').Scene;
  camera: import('three').PerspectiveCamera;
  renderer: import('three').WebGLRenderer;
  controls: import('three/examples/jsm/controls/OrbitControls.js').OrbitControls;
  container: HTMLElement;
}

export interface ThreeSceneOptions {
  container: HTMLElement;
  background?: number;
  fov?: number;
  cameraPosition?: [number, number, number];
  maxDpr?: number;
  onFallback?: (reason: string) => void;
  onInit: (ctx: ThreeSceneContext) => {
    onFrame?: (dt: number, elapsed: number) => void;
    onDispose?: () => void;
  };
}

export interface ThreeSceneHandle {
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: number) => void;
  setVisible: (visible: boolean) => void;
  renderOnce: () => void;
  dispose: () => void;
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Reusable Three.js scene lifecycle manager.
 * Dynamically imports `three` and `OrbitControls` only when invoked so non-3D pages pay 0 KB.
 */
export async function createThreeScene(options: ThreeSceneOptions): Promise<ThreeSceneHandle | null> {
  const {
    container,
    background = 0xf8f7f3,
    fov = 42,
    cameraPosition = [4.6, 3.1, 5.2],
    maxDpr = 2,
    onFallback,
    onInit,
  } = options;

  if (!isWebGLAvailable()) {
    onFallback?.('WebGL is unavailable in this browser environment; showing the static 2D fallback.');
    return null;
  }

  let THREE: typeof import('three');
  let OrbitControlsCtor: typeof import('three/examples/jsm/controls/OrbitControls.js').OrbitControls;
  try {
    THREE = await import('three');
    const mod = await import('three/examples/jsm/controls/OrbitControls.js');
    OrbitControlsCtor = mod.OrbitControls;
  } catch {
    onFallback?.('The Three.js module could not be loaded.');
    return null;
  }

  let renderer: import('three').WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
  } catch {
    onFallback?.('WebGL context could not be initialized; showing the static 2D fallback.');
    return null;
  }

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 340);

  renderer.setPixelRatio(getCappedDpr(maxDpr));
  renderer.setSize(width, height);
  renderer.setClearColor(background, 1);

  container.replaceChildren(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);
  camera.position.set(...cameraPosition);

  const controls = new OrbitControlsCtor(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.2;
  controls.maxDistance = 14;
  controls.enablePan = false;

  const hooks = onInit({ THREE, scene, camera, renderer, controls, container });

  let playing = !prefersReducedMotion();
  let visible = true;
  let speed = 1;
  let disposed = false;
  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  const renderOnce = () => {
    if (disposed) return;
    controls.update();
    renderer.render(scene, camera);
  };

  const loop = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05) * speed;
    lastTime = now;
    if (!visible) return;
    if (playing) {
      elapsed += dt;
      hooks.onFrame?.(dt, elapsed);
    }
    controls.update();
    renderer.render(scene, camera);
  };

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 240);
    const h = Math.max(container.clientHeight, 260);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getCappedDpr(maxDpr));
    renderer.setSize(w, h);
    renderOnce();
  });
  resizeObserver.observe(container);

  // Trigger initial render and start RAF
  hooks.onFrame?.(0, 0);
  renderOnce();
  rafId = requestAnimationFrame(loop);

  return {
    setPlaying(next: boolean) {
      playing = next;
      lastTime = performance.now();
    },
    setSpeed(next: number) {
      speed = next;
    },
    setVisible(next: boolean) {
      visible = next;
      if (visible) {
        lastTime = performance.now();
        renderOnce();
      }
    },
    renderOnce,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      hooks.onDispose?.();
      controls.dispose();
      scene.traverse((obj) => {
        const mesh = obj as import('three').Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
    },
  };
}
