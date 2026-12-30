import { useEffect, useRef } from 'react';
import { LAYOUTS } from '../data/layouts.jsx';

function formatDate(d) {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function loadVideoFrame(src) {
  return new Promise((res, rej) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.src = src;
    vid.onloadedmetadata = () => {
      vid.currentTime = Math.min(1, vid.duration / 2);
      vid.onseeked = () => res(vid);
    };
    vid.onerror = rej;
  });
}

function drawCover(ctx, media, x, y, w, h) {
  const scale = Math.max(w / media.width, h / media.height);
  const sw = media.width * scale;
  const sh = media.height * scale;
  ctx.drawImage(media, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh);
}

export default function CollageCanvas({ layout, title, date, media }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const info = LAYOUTS[layout];

    // Ukuran kanvas spesifik per layout (tidak pakai rasio otomatis)
    const SIZES = {
      video2:  { w: 1536, h: 2048 }, // 3:4
      photo4:  { w: 1628, h: 2048 }, // ~4:5
      photo6:  { w: 1279, h: 2048 },
    };

    const size = SIZES[layout] || { w: 1080, h: 1440 };
    const CANVAS_W = size.w;
    const CANVAS_H = size.h;

    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');

    // Background penuh warna putih agar area di luar template tidak hitam
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Muat gambar desain template
    const designImg = new Image();
    designImg.crossOrigin = 'anonymous';
    designImg.src = info.design;

    designImg.onload = async () => {
      // --- FIT PENUH TANPA TERPOTONG (contain) ---
      const scale = Math.min(CANVAS_W / designImg.width, CANVAS_H / designImg.height);
      const sw = designImg.width * scale;
      const sh = designImg.height * scale;
      const dx = (CANVAS_W - sw) / 2;
      const dy = (CANVAS_H - sh) / 2;

      ctx.drawImage(designImg, dx, dy, sw, sh);

      const gap = 14;
      const pad = 44;
      const topArea = CANVAS_H * 0.18; // area judul di atas template
      const usableW = CANVAS_W - pad * 2;
      const usableH = CANVAS_H - topArea - pad * 2;
      const cellW = (usableW - (info.cols - 1) * gap) / info.cols;
      const cellH = (usableH - (info.rows - 1) * gap) / info.rows;

      // Panel judul semi-transparan di atas template
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, CANVAS_W, topArea);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, CANVAS_W / 2, topArea * 0.45);

      ctx.font = '24px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(formatDate(date), CANVAS_W / 2, topArea * 0.80);

      // Render tiap media di atas template
      for (let i = 0; i < media.length; i++) {
        const m = media[i];
        if (!m) continue;

        const col = i % info.cols;
        const row = Math.floor(i / info.cols);
        const x = pad + col * (cellW + gap);
        const y = topArea + pad + row * (cellH + gap);

        const img = m.type === 'image' ? await loadImage(m.url) : await loadVideoFrame(m.url);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellW, cellH, 14);
        ctx.clip();
        drawCover(ctx, img, x, y, cellW, cellH);
        ctx.restore();

        ctx.strokeStyle = m.type === 'image' ? '#ffffff' : '#818cf8';
        ctx.lineWidth = 4;
        ctx.strokeRoundRect(x, y, cellW, cellH, 14);

        if (m.type === 'video') {
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(x, y, cellW, 30);
          ctx.fillStyle = '#fff';
          ctx.font = '14px system-ui';
          ctx.textAlign = 'start';
          ctx.textBaseline = 'middle';
          ctx.fillText('VIDEO', x + 10, y + 15);
        }
      }
    };

    designImg.onerror = () => {
      // Jika template gagal load, tetap render kanvas kosong putih
    };
  }, [layout, title, date, media]);

  return (
    <div className="flex items-center justify-center bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-w-full max-h-[80vh]">
      <canvas ref={canvasRef} className="max-w-full max-h-full" />
    </div>
  );
}

// Polyfill roundRect
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    this.beginPath();
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
  };
}
if (!CanvasRenderingContext2D.prototype.strokeRoundRect) {
  CanvasRenderingContext2D.prototype.strokeRoundRect = function (x, y, w, h, r) {
    this.beginPath();
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
    this.stroke();
  };
}
