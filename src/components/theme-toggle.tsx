'use client';

import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { flushSync } from 'react-dom';
import { useRef, useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const ref = useRef<HTMLButtonElement>(null);
  const circleRef = useRef<SVGCircleElement>(null);
  const dispMacroRef = useRef<SVGFEDisplacementMapElement>(null);
  const dispFineRef = useRef<SVGFEDisplacementMapElement>(null);
  const turbMacroRef = useRef<SVGFETurbulenceElement>(null);
  const turbFineRef = useRef<SVGFETurbulenceElement>(null);
  const maskBgRef = useRef<SVGRectElement>(null);
  const animatingRef = useRef(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  async function toggle() {
    if (animatingRef.current) return;
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!ref.current || !document.startViewTransition || reduce) {
      setTheme(next);
      return;
    }

    const { top, left, width, height } = ref.current.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxDist = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    const targetR = maxDist + 260;

    if (maskBgRef.current) {
      maskBgRef.current.setAttribute('x', '-200');
      maskBgRef.current.setAttribute('y', '-200');
      maskBgRef.current.setAttribute('width', String(vw + 400));
      maskBgRef.current.setAttribute('height', String(vh + 400));
    }
    if (circleRef.current) {
      circleRef.current.setAttribute('cx', String(x));
      circleRef.current.setAttribute('cy', String(y));
      circleRef.current.setAttribute('r', '0');
    }
    if (turbMacroRef.current) {
      turbMacroRef.current.setAttribute('seed', String(Math.floor(Math.random() * 80) + 1));
    }
    if (turbFineRef.current) {
      turbFineRef.current.setAttribute('seed', String(Math.floor(Math.random() * 80) + 1));
    }

    animatingRef.current = true;
    document.documentElement.classList.add('csc-ink-transitioning');

    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(next));
    });

    await transition.ready;

    // Drive the SVG mask alongside a matching view-transition pseudo-element hold animation
    const duration = 2200;
    const holdAnim = document.documentElement.animate(
      { opacity: [1, 1] },
      {
        duration,
        easing: 'linear',
        pseudoElement: '::view-transition-new(root)',
      }
    );

    const start = performance.now();
    await new Promise<void>((resolve) => {
      function frame(now: number) {
        const t = Math.min(1, (now - start) / duration);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const settle = Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28));

        if (circleRef.current) {
          circleRef.current.setAttribute('r', String(eased * targetR));
        }
        if (dispMacroRef.current) {
          dispMacroRef.current.setAttribute('scale', String(170 * settle));
        }
        if (dispFineRef.current) {
          dispFineRef.current.setAttribute('scale', String(64 * settle));
        }

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });

    holdAnim.cancel();
    transition.finished.finally(() => {
      document.documentElement.classList.remove('csc-ink-transitioning');
      animatingRef.current = false;
    });
  }

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <>
      <svg width="0" height="0" aria-hidden="true" className="pointer-events-none absolute">
        <defs>
          <filter
            id="csc-sumi-filter"
            x="-40%"
            y="-40%"
            width="180%"
            height="180%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              ref={turbMacroRef}
              type="fractalNoise"
              baseFrequency="0.007 0.009"
              numOctaves={5}
              seed={14}
              result="macroNoise"
            />
            <feTurbulence
              ref={turbFineRef}
              type="turbulence"
              baseFrequency="0.026 0.032"
              numOctaves={4}
              seed={27}
              result="fineNoise"
            />
            <feDisplacementMap
              ref={dispMacroRef}
              in="SourceGraphic"
              in2="macroNoise"
              scale={170}
              xChannelSelector="R"
              yChannelSelector="G"
              result="warped1"
            />
            <feDisplacementMap
              ref={dispFineRef}
              in="warped1"
              in2="fineNoise"
              scale={64}
              xChannelSelector="G"
              yChannelSelector="B"
              result="warped2"
            />
            <feComponentTransfer in="warped2" result="sharpInk">
              <feFuncA type="linear" slope={36} intercept={-16} />
            </feComponentTransfer>
          </filter>

          <mask
            id="csc-sumi-mask"
            maskUnits="objectBoundingBox"
            maskContentUnits="userSpaceOnUse"
            x={0}
            y={0}
            width={1}
            height={1}
          >
            <rect ref={maskBgRef} x={-200} y={-200} width={2400} height={1600} fill="black" />
            <circle ref={circleRef} cx={0} cy={0} r={0} fill="white" filter="url(#csc-sumi-filter)" />
          </mask>
        </defs>
      </svg>

      <button
        ref={ref}
        type="button"
        onClick={toggle}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-muted)] text-[var(--foreground)] transition-colors hover:bg-[var(--border-color)]/60 sm:h-8 sm:w-8 ${className}`}
      >
        {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      </button>
    </>
  );
}
