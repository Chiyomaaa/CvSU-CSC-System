'use client';

import { useEffect, useRef } from 'react';

const GLYPHS =
  'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789'.split('');

export type MatrixAsciiProps = {
  src: string;
  cellSize?: number;
  contrast?: number;
  brightness?: number;
  density?: number;
  speed?: number;
  pulse?: number;
  invert?: boolean;
  className?: string;
};

type Drop = { y: number; v: number; len: number; on: boolean };

export function MatrixAscii({
  src,
  cellSize = 9,
  contrast = 158,
  brightness = 0,
  density = 20,
  speed = 100,
  pulse = 60,
  invert = false,
  className,
}: MatrixAsciiProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let last = 0;
    let t = 0;
    let visible = true;
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let lum = new Float32Array(0);
    let glyph = new Uint8Array(0);
    let drops: Drop[] = [];
    let img: HTMLImageElement | null = null;

    const newDrop = (initial: boolean): Drop => ({
      y: initial ? Math.random() * rows : -Math.random() * rows * 0.6,
      v: 0.25 + Math.random() * 0.75,
      len: 8 + Math.floor(Math.random() * 18),
      on: Math.random() < density / 100,
    });

    function sample() {
      if (!img || !w || !h || !canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / cellSize);
      rows = Math.ceil(h / cellSize);

      const small = document.createElement('canvas');
      small.width = cols;
      small.height = rows;
      const sctx = small.getContext('2d', { willReadFrequently: true });
      if (!sctx) return;
      sctx.imageSmoothingQuality = 'high';
      const s = Math.max(w / img.width, h / img.height);
      const sw = w / s;
      const sh = h / s;
      sctx.drawImage(
        img,
        (img.width - sw) / 2,
        (img.height - sh) / 2,
        sw,
        sh,
        0,
        0,
        cols,
        rows
      );
      const px = sctx.getImageData(0, 0, cols, rows).data;

      const cf = contrast / 100;
      lum = new Float32Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) {
        let l =
          (0.2126 * px[i * 4] +
            0.7152 * px[i * 4 + 1] +
            0.0722 * px[i * 4 + 2]) /
          255;
        l = (l - 0.5) * cf + 0.5 + brightness / 100;
        l = Math.min(1, Math.max(0, l));
        lum[i] = invert ? 1 - l : l;
      }
      glyph = Uint8Array.from(
        { length: cols * rows },
        () => (Math.random() * GLYPHS.length) | 0
      );
      drops = Array.from({ length: cols }, () => newDrop(true));
    }

    function draw(dtFrames: number, time: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `${cellSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textBaseline = 'top';

      const breathe =
        1 -
        (pulse / 100) *
          0.5 *
          (0.5 + 0.5 * Math.sin(time * Math.PI * (speed / 100)));

      for (let c = 0; c < cols; c++) {
        const d = drops[c];
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c;
          const dist = d.y - r;
          const trail =
            d.on && dist >= 0 && dist < d.len ? 1 - dist / d.len : 0;
          const l = lum[i];
          const a = Math.max(trail * (0.35 + 0.65 * l), l * 0.3) * breathe;
          if (a < 0.05) continue;

          const isHead = d.on && dist >= 0 && dist < 1;
          if (isHead || Math.random() < 0.01) {
            glyph[i] = (Math.random() * GLYPHS.length) | 0;
          }

          ctx.fillStyle = isHead
            ? `rgba(220,255,225,${Math.min(1, a + 0.3)})`
            : `rgba(0,255,70,${a})`;
          ctx.fillText(GLYPHS[glyph[i]], c * cellSize, r * cellSize);
        }
        d.y += d.v * dtFrames * (speed / 100);
        if (d.y - d.len > rows) drops[c] = newDrop(false);
      }
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!last) {
        last = now;
        return;
      }
      const dt = now - last;
      if (!visible || dt < 33) return;
      last = now;
      t += dt / 1000;
      draw(Math.min(dt / 33, 3), t);
    };

    const measure = () => {
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      sample();
      if (reduce && img) draw(0, 0);
    };

    const ro = new ResizeObserver(measure);
    ro.observe(wrap);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(wrap);

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      img = image;
      measure();
      if (!reduce) raf = requestAnimationFrame(loop);
    };
    image.src = src;

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      image.onload = null;
    };
  }, [src, cellSize, contrast, brightness, density, speed, pulse, invert]);

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ background: '#000', position: 'relative', overflow: 'hidden' }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </div>
  );
}
