import { palette } from './palette.js';

const tau = 2 * Math.PI;
const paper = '#fffcf4';

function circle(ctx, x, y, radius, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function stand(ctx) {
  ctx.save();
  ctx.translate(220, 402);
  ctx.scale(1, .095);
  const shadow = ctx.createRadialGradient(0, 0, 6, 0, 0, 100);
  shadow.addColorStop(0, '#60523f45');
  shadow.addColorStop(1, '#60523f00');
  circle(ctx, 0, 0, 100, shadow);
  ctx.restore();

  const enamel = ctx.createLinearGradient(183, 358, 255, 398);
  enamel.addColorStop(0, '#708f89');
  enamel.addColorStop(.46, '#d1dfce');
  enamel.addColorStop(1, '#7c9d92');
  ctx.beginPath();
  ctx.moveTo(197, 350);
  ctx.lineTo(243, 350);
  ctx.quadraticCurveTo(239, 378, 257, 388);
  ctx.lineTo(183, 388);
  ctx.quadraticCurveTo(201, 377, 197, 350);
  ctx.fillStyle = enamel;
  ctx.fill();

  const foot = ctx.createLinearGradient(0, 383, 0, 401);
  foot.addColorStop(0, '#e3ebd9');
  foot.addColorStop(.32, '#b9cec1');
  foot.addColorStop(.75, '#97b4a6');
  foot.addColorStop(1, '#749487');
  ctx.beginPath();
  ctx.roundRect(152, 384, 136, 16, 8);
  ctx.fillStyle = foot;
  ctx.fill();
}

function rim(ctx) {
  const edge = ctx.createLinearGradient(-90, -140, 80, 185);
  edge.addColorStop(0, '#f9e7c6');
  edge.addColorStop(1, '#b79d7e');
  circle(ctx, 0, 4, 185, edge);
  const glaze = ctx.createLinearGradient(-94, -150, 72, 183);
  glaze.addColorStop(0, '#fffcf2');
  glaze.addColorStop(.53, '#fff2d9');
  glaze.addColorStop(1, '#e3cba7');
  circle(ctx, 0, 0, 184, glaze, '#e1cdae', 1);
  circle(ctx, 0, 0, 169, '#cdb99d');
  circle(ctx, 0, 0, 167, paper);

  // Recessed brass markers sit in the stationary enamel surround.
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate(i * tau / 24);
    ctx.beginPath();
    ctx.roundRect(-1.4, -179.7, 2.8, i % 3 === 0 ? 7 : 4.4, 1.4);
    ctx.fillStyle = i % 3 === 0 ? '#bd9670' : '#d8bf9c';
    ctx.fill();
    ctx.restore();
  }
}

function pointer(ctx) {
  // The rounded nose stays on the selection line at three o'clock.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(371, 197);
  ctx.quadraticCurveTo(371, 195, 376, 192);
  ctx.lineTo(401, 179);
  ctx.bezierCurveTo(415, 172, 426, 182, 426, 197);
  ctx.bezierCurveTo(426, 212, 415, 221, 401, 215);
  ctx.lineTo(376, 202);
  ctx.quadraticCurveTo(371, 199, 371, 197);
  const glaze = ctx.createLinearGradient(394, 178, 406, 217);
  glaze.addColorStop(0, '#ffa987');
  glaze.addColorStop(.48, '#ed876b');
  glaze.addColorStop(1, '#c86256');
  ctx.fillStyle = glaze;
  ctx.shadowColor = '#805b4544';
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#ffefda';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(386, 192);
  ctx.lineTo(401, 185);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffe1c3';
  ctx.stroke();
  circle(ctx, 411, 197, 5.2, '#bd6759');
  circle(ctx, 410.6, 196, 3.8, '#ffe6b8');
  ctx.restore();
}

function fitText(ctx, value, width) {
  if (ctx.measureText(value).width <= width) return value;
  const chars = Array.from(value);
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.join('') + '…';
}

export function drawWheel(canvas, entries, rotation = 0) {
  const width = canvas.clientWidth;
  if (!width) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const pixels = Math.round(width * ratio);
  if (canvas.width !== pixels) {
    canvas.width = pixels;
    canvas.height = Math.round(pixels * 418 / 440);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / 440, 0, 0, canvas.height / 418, 0, 0);
  ctx.clearRect(0, 0, 440, 418);
  ctx.lineJoin = 'round';
  stand(ctx);
  ctx.save();
  ctx.translate(220, 197);
  rim(ctx);
  ctx.rotate(rotation);
  const step = tau / Math.max(1, entries.length);
  entries.forEach((entry, index) => {
    const start = -Math.PI / 2 + index * step;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 165.5, start, start + step);
    ctx.closePath();
    ctx.fillStyle = entry.color;
    ctx.fill();
    if (entries.length > 1 && entries.length <= 64) {
      ctx.strokeStyle = '#fffaeefa';
      ctx.lineWidth = entries.length > 20 ? .6 : 1.7;
      ctx.stroke();
    }
  });
  const light = ctx.createRadialGradient(-16,-22,0,0,0,166);
  light.addColorStop(0,'#fff7eaa6');
  light.addColorStop(.77,'#fff9ed4d');
  light.addColorStop(.97,'#fff7e92e');
  light.addColorStop(1,'#9a778118');
  circle(ctx, 0, 0, 165.5, light);
  if (entries.length <= 60) {
    entries.forEach((entry, index) => {
      const angle = -Math.PI / 2 + step * (index + .5);
      const radius = entries.length === 1 ? 0 : entries.length === 2 ? 83 : entries.length <= 8 ? 105 : 115;
      ctx.save();
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      const compact = entries.length > 8;
      if (compact) ctx.rotate(angle + (Math.cos(angle) < 0 ? Math.PI : 0));
      else ctx.rotate(-rotation);
      const hasArt = !compact && entry.image?.complete && entry.image.naturalWidth > 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const side = entries.length <= 2 ? 86 : entries.length <= 6 ? 56 : 43;
      if (hasArt) ctx.drawImage(entry.image, -side / 2, -side / 2 - 10, side, side);
      const size = compact ? Math.max(9, Math.min(17, 480 / entries.length)) : 16;
      ctx.font = '700 ' + size + 'px "Pretendard", "Malgun Gothic", sans-serif';
      const label = fitText(ctx, entry.label, compact ? 84 : entries.length <= 2 ? 109 : 72);
      const labelY = hasArt ? side / 2 + 4 : 1;
      if (entries.length <= 6) {
        const pillWidth = ctx.measureText(label).width + 16;
        ctx.beginPath();
        ctx.roundRect(-pillWidth / 2, labelY - 11, pillWidth, 22, 11);
        ctx.fillStyle = '#fffbefc9';
        ctx.fill();
      }
      ctx.fillStyle = '#3c4748';
      ctx.fillText(label, 0, labelY + .5);
      ctx.restore();
    });
  }
  ctx.restore();
  pointer(ctx);
}
