/**
 * Shared visualization lifecycle helpers:
 * - Lazy initialization via IntersectionObserver
 * - Automatic pause when offscreen
 * - Reduced motion awareness
 * - Automatic disposal on DOM removal
 */

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function getCappedDpr(maxDpr = 2): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, maxDpr);
}

export interface LazyMountController {
  destroy: () => void;
}

export function observeLazyMount(
  element: HTMLElement,
  callbacks: {
    onMount: () => void | Promise<void>;
    onVisibilityChange?: (visible: boolean) => void;
    onDispose?: () => void;
  },
  rootMargin = '180px'
): LazyMountController {
  let mounted = false;
  let disposed = false;

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && !mounted && !disposed) {
        mounted = true;
        Promise.resolve(callbacks.onMount()).catch(() => {});
      }
      if (mounted && !disposed) {
        callbacks.onVisibilityChange?.(visible);
      }
    },
    { rootMargin, threshold: 0.01 }
  );

  io.observe(element);

  const mo = new MutationObserver(() => {
    if (!document.contains(element) && !disposed) {
      destroy();
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });

  function destroy() {
    if (disposed) return;
    disposed = true;
    io.disconnect();
    mo.disconnect();
    callbacks.onDispose?.();
  }

  return { destroy };
}
