const tau = 2 * Math.PI;

function circle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
}

function glaze(ctx, top, bottom, ...colors) {
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}

function rim(ctx) {
  circle(ctx, 0, 5, 197, '#5733bb');
  circle(ctx, 0, 0, 197, glaze(ctx, -197, 197, '#bdacff', '#8966fa', '#6640d9'));
  circle(ctx, 0, 1, 194, glaze(ctx, -193, 193, '#9875ff', '#8155f1', '#7852ed'));
  circle(ctx, 0, 0, 181, '#6541ce');
  circle(ctx, 0, 1, 179, '#fff');
  for (let i = 0; i < 24; i++) {
    const x = 188 * Math.cos(i * tau / 24);
    const y = 188 * Math.sin(i * tau / 24);
    circle(ctx, x, y + 1, 3.7, '#5931bb');
    circle(ctx, x, y, 3.6, '#fffbea');
  }
}

function pointer(ctx) {
  ctx.save();
  ctx.translate(220, 25);
  ctx.beginPath();
  ctx.moveTo(-20, 9);
  ctx.arc(0, 0, 22, Math.PI - .42, tau + .42);
  ctx.lineTo(4, 42);
  ctx.quadraticCurveTo(0, 49, -4, 42);
  ctx.closePath();
  ctx.shadowColor = '#45195855';
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 4;
  ctx.fillStyle = glaze(ctx, -22, 45, '#ff919d', '#ff537d', '#e92760');
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  circle(ctx, 0, 1, 9, '#db325e');
  circle(ctx, 0, 0, 8, '#fff');
  ctx.restore();
}

function hub(ctx) {
  circle(ctx, 0, 3, 30, '#46256e35');
  circle(ctx, 0, 0, 30, '#fff');
  circle(ctx, 0, 0, 26, glaze(ctx, -26, 26, '#a88bff', '#7145e8'));
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 8 : 15;
    ctx.lineTo(Math.sin(i * tau / 10) * r, -Math.cos(i * tau / 10) * r);
  }
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = glaze(ctx, -15, 15, '#fff4a3', '#ffbf33');
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function fitText(ctx, value, width) {
  if (ctx.measureText(value).width <= width) return value;
  const chars = Array.from(value);
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.join('') + '…';
}

// Use a second line for longer presets. Keep short labels at full size.
function labelLines(ctx, text, width) {
  if (ctx.measureText(text).width <= width * 1.32) return [text];
  const chars = Array.from(text);
  let split = Math.ceil(chars.length / 2);
  const spaces = chars.flatMap((c, i) => c === ' ' ? [i] : []);
  if (spaces.length) split = spaces.reduce((a,b) => Math.abs(a - split) < Math.abs(b - split) ? a : b);
  return [chars.slice(0, split).join('').trim(), chars.slice(split).join('').trim()]
    .map(line => fitText(ctx, line, width * 1.32));
}

export function drawWheel(canvas, entries, rotation = 0) {
  const width = canvas.clientWidth;
  if (!width) return;
  const pixels = Math.round(width * Math.min(3, Math.max(1.5, window.devicePixelRatio)));
  if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(pixels / 440, 0, 0, pixels / 440, 0, 0);
  ctx.clearRect(0, 0, 440, 440);
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(220, 229);
  rim(ctx);
  ctx.rotate(rotation);
  const count = entries.length;
  const step = tau / Math.max(1, count);
  const center = i => -Math.PI / 2 + i * step;
  entries.forEach((entry, i) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 175, center(i) - step / 2, center(i) + step / 2);
    ctx.closePath();
    ctx.fillStyle = entry.color;
    ctx.fill();
    if (count > 1 && count <= 64) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = count > 20 ? .7 : 2.6;
      ctx.stroke();
    }
  });
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 175);
  light.addColorStop(0,'#ffffff66');
  light.addColorStop(.82,'#ffffff14');
  light.addColorStop(1,'#52365b0a');
  circle(ctx, 0, 0, 175, light);
  if (count <= 60) {
    const compact = count > 8;
    const radius = count === 1 ? 0 : count === 2 ? 94 : 111;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = compact ? Math.max(9, Math.min(17, 480 / count)) : count > 6 ? 15 : 17;
    ctx.font = '700 ' + size + 'px "Pretendard", "Segoe UI", "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#2d2444';
    entries.forEach((entry, i) => {
      const angle = center(i);
      ctx.save();
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      if (compact) ctx.rotate(angle + (Math.cos(angle + rotation) < 0 ? Math.PI : 0));
      else ctx.rotate(-rotation);
      const hasArt = !compact && entry.image?.naturalWidth > 0;
      const width = count <= 2 ? 116 : count > 6 ? 58 : 84;
      const lines = compact ? [fitText(ctx, entry.label, 93)] : labelLines(ctx, entry.label, width);
      const double = lines.length === 2;
      const side = count <= 2 ? 78 : count <= 6 ? (double ? 49 : 62) : 40;
      if (hasArt) ctx.drawImage(entry.image, -side / 2, -side / 2 - (double ? 18 : 10), side, side);
      const top = hasArt ? side / 2 + (double ? -3 : 4) : double ? -size / 2 : 0;
      lines.forEach((line, j) => ctx.fillText(line, 0, top + j * size, compact ? 93 : width));
      ctx.restore();
    });
  }
  ctx.rotate(-rotation);
  if (count !== 1) hub(ctx);
  ctx.restore();
  pointer(ctx);
}
