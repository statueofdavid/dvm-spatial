import { BRAIN_REGIONS, PATH_DATA } from './regions';

export interface StickerSpec {
  id: string;
  title: string;
  emojiCode: string;
  render: (ctx: CanvasRenderingContext2D, size: number) => void;
}

function drawDieCutCircle(ctx: CanvasRenderingContext2D, size: number, fill = '#0b0e14') {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(4, size * 0.024);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();
}

export const STICKER_SPECS: StickerSpec[] = [
  {
    id: '01-declared-brain',
    title: 'Spatial Brain',
    emojiCode: ':declared_brain:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#090b10');

      ctx.save();
      const scale = (s * 0.72) / 860;
      ctx.translate(s * 0.5 - 525 * scale, s * 0.48 - 315 * scale);
      ctx.scale(scale, scale);

      BRAIN_REGIONS.forEach((region) => {
        const d = PATH_DATA[region.id as keyof typeof PATH_DATA];
        if (!d) return;
        const path = new Path2D(d);
        ctx.fillStyle = region.color;
        ctx.fill(path);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.stroke(path);
      });

      ctx.restore();
    },
  },
  {
    id: '02-megaphone',
    title: 'Loud & Clear',
    emojiCode: ':declared_megaphone:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#111827');

      ctx.save();
      const scale = s / 512;
      ctx.translate(s * 0.5, s * 0.48);
      ctx.rotate(-0.22);
      ctx.scale(scale, scale);

      // Bottom U-loop cheer handle
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, 34);
      ctx.lineTo(-42, 74);
      ctx.quadraticCurveTo(-40, 86, -26, 86);
      ctx.lineTo(36, 82);
      ctx.quadraticCurveTo(50, 80, 48, 66);
      ctx.lineTo(44, 42);
      ctx.stroke();

      // Main megaphone cone
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-114, -28);
      ctx.lineTo(106, -96);
      ctx.lineTo(106, 96);
      ctx.lineTo(-114, 28);
      ctx.closePath();
      ctx.fill();

      // Mouthpiece collar on the left
      ctx.fillStyle = '#ff810a';
      ctx.beginPath();
      ctx.roundRect(-138, -32, 18, 64, 8);
      ctx.fill();

      // Open oval bell on the right
      ctx.fillStyle = '#090b10';
      ctx.strokeStyle = '#ff810a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(106, 0, 24, 94, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    },
  },
  {
    id: '03-solved-cube',
    title: '6/6 Cube',
    emojiCode: ':declared_cube:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#0b0f17');

      const cx = s / 2;
      const cy = s / 2;
      const r = s * 0.28;

      // Top face
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.866, cy - r * 0.5);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx - r * 0.866, cy - r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff810a';
      ctx.lineWidth = Math.max(2, s * 0.012);
      ctx.stroke();

      // Left face
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.866, cy - r * 0.5);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.866, cy + r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right face
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.866, cy - r * 0.5);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx + r * 0.866, cy + r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },
  },
  {
    id: '04-local-first',
    title: 'Local-First',
    emojiCode: ':declared_local:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#0a0f14');

      ctx.save();
      const scale = s / 512;
      ctx.scale(scale, scale);

      // Outer Location Pin silhouette
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(256, 412);
      ctx.bezierCurveTo(256, 412, 134, 286, 134, 206);
      ctx.arc(256, 206, 122, Math.PI, 0, false);
      ctx.bezierCurveTo(378, 286, 256, 412, 256, 412);
      ctx.closePath();
      ctx.fill();

      // Inner dark circular cutout inside the pin head
      ctx.fillStyle = '#0a0f14';
      ctx.beginPath();
      ctx.arc(256, 204, 82, 0, Math.PI * 2);
      ctx.fill();

      // Cloud outline inside the pin cutout
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(222, 232);
      ctx.lineTo(294, 232);
      ctx.arc(292, 212, 20, Math.PI * 0.5, -Math.PI * 0.55, true);
      ctx.arc(254, 194, 28, -Math.PI * 0.15, -Math.PI * 0.85, true);
      ctx.arc(220, 212, 20, -Math.PI * 0.55, Math.PI * 0.5, true);
      ctx.closePath();
      ctx.stroke();

      // Diagonal "No Cloud" slash across the cloud
      ctx.strokeStyle = '#ff810a';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(206, 162);
      ctx.lineTo(306, 252);
      ctx.stroke();

      ctx.restore();
    },
  },
  {
    id: '05-space-helmet',
    title: 'Declared Space',
    emojiCode: ':declared_space:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#0c0f18');

      ctx.save();
      const scale = s / 512;
      ctx.scale(scale, scale);

      // Side ear pods
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(118, 214, 28, 76, 12);
      ctx.roundRect(366, 214, 28, 76, 12);
      ctx.fill();

      // Minimalist astronaut helmet shell
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(256, 246, 118, Math.PI * 0.88, Math.PI * 0.12, false);
      ctx.quadraticCurveTo(348, 358, 256, 366);
      ctx.quadraticCurveTo(164, 358, 146, 290);
      ctx.closePath();
      ctx.fill();

      // Deep space visor
      const visorGrad = ctx.createLinearGradient(170, 185, 340, 305);
      visorGrad.addColorStop(0, '#0284c7');
      visorGrad.addColorStop(0.55, '#0f172a');
      visorGrad.addColorStop(1, '#ff810a');

      ctx.fillStyle = visorGrad;
      ctx.beginPath();
      ctx.roundRect(172, 194, 168, 112, 48);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      // Crisp specular visor reflection arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(248, 244, 62, -Math.PI * 0.78, -Math.PI * 0.42);
      ctx.stroke();

      // Neck ring collar
      ctx.fillStyle = '#ff810a';
      ctx.beginPath();
      ctx.roundRect(182, 352, 148, 22, 11);
      ctx.fill();

      ctx.restore();
    },
  },
  {
    id: '06-panopticon',
    title: 'Panopticon',
    emojiCode: ':declared_panopticon:',
    render: (ctx, s) => {
      drawDieCutCircle(ctx, s, '#080c14');

      ctx.save();
      const scale = s / 512;
      ctx.scale(scale, scale);

      // Almond eye silhouette
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(116, 256);
      ctx.quadraticCurveTo(256, 134, 396, 256);
      ctx.quadraticCurveTo(256, 378, 116, 256);
      ctx.closePath();
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.clip();

      // Glowing cyan iris + dark pupil inside the eye
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(256, 256, 62, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(256, 256, 28, 0, Math.PI * 2);
      ctx.fill();

      // Subtle fracture / shatter cracks radiating across the sclera
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(176, 198);
      ctx.lineTo(206, 222);
      ctx.lineTo(194, 242);
      ctx.moveTo(334, 304);
      ctx.lineTo(304, 284);
      ctx.lineTo(318, 266);
      ctx.stroke();

      ctx.restore();

      // Bold eye outline
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(116, 256);
      ctx.quadraticCurveTo(256, 134, 396, 256);
      ctx.quadraticCurveTo(256, 378, 116, 256);
      ctx.closePath();
      ctx.stroke();

      // Angled amber blindfold band across the center of the eye
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate(-0.14);

      // Trailing blindfold ribbon tails on the right
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(132, 4);
      ctx.quadraticCurveTo(164, 28, 152, 62);
      ctx.moveTo(132, -6);
      ctx.quadraticCurveTo(172, 10, 174, 42);
      ctx.stroke();

      // Main blindfold strap
      ctx.fillStyle = '#ff810a';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-146, -26, 292, 52, 14);
      ctx.fill();
      ctx.stroke();

      // Subtle fold crease along the blindfold
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-124, -8);
      ctx.lineTo(124, -8);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    },
  },
];