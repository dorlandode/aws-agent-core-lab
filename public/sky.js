const NIGHT = '#242336';
const MINT = '#d8f4b2';

export class NightSky {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resizeObserver = new ResizeObserver(() => {
      if (this.lastFrame) this.draw(...this.lastFrame);
    });
    this.resizeObserver.observe(canvas);
  }
  draw(position, now, playing, finished = false, sent = false) {
    this.lastFrame = [position, now, playing, finished, sent];
    const c = this.context;
    const w = 900;
    const h = 480;
    c.clearRect(0, 0, w, h);
    c.fillStyle = NIGHT;
    c.fillRect(0, 0, w, h);
    const center = playing ? w / 2 : w * .76;
    const y = playing ? 265 : 235;
    // Etched celestial chart, drawn in source rather than loaded as an image.
    c.strokeStyle = '#3c384e';
    c.lineWidth = 1;
    for (const radius of [95, 158, 230, 320]) {
      c.beginPath();
      c.arc(center, y, radius, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 45; i++) {
      const x = (i * 137.508 + 32) % w;
      const sy = (i * i * 13.1 + 31) % h;
      c.fillStyle = i % 4 ? '#777087' : '#c1b6be';
      if (i % 7 === 0) {
        c.fillRect(x - 3, sy, 7, 1);
        c.fillRect(x, sy - 3, 1, 7);
      } else c.fillRect(x, sy, i % 3 ? 1.5 : 2.5, i % 3 ? 1.5 : 2.5);
    }
    // The broad glow is the scoring window; the thin line is the perfect target.
    const beam = c.createLinearGradient(center - 95, 0, center + 95, 0);
    beam.addColorStop(0, '#d8f4b200');
    beam.addColorStop(.5, playing ? '#d8f4b21f' : '#d8f4b20c');
    beam.addColorStop(1, '#d8f4b200');
    c.fillStyle = beam;
    c.fillRect(center - 95, 90, 190, 330);
    c.strokeStyle = '#d8f4b26b';
    c.setLineDash([3, 7]);
    c.beginPath();
    c.moveTo(center, 130);
    c.lineTo(center, 394);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#858971';
    for (const dx of [-94, 94]) {
      c.beginPath();
      c.moveTo(center + dx, y - 13);
      c.lineTo(center + dx, y + 13);
      c.stroke();
    }
    c.fillStyle = '#b3bb9d';
    c.font = '9px monospace';
    c.textAlign = 'center';
    if (this.canvas.clientWidth >= 500) c.fillText('THE SWEET SPOT', center, 409);
    this.lantern(center, 362);
    // Ground-level plants give this observatory a small, inhabited world.
    c.strokeStyle = '#51485c';
    c.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x = i * 73 + 10;
      const height = 16 + (i * 17) % 35;
      c.beginPath();
      c.moveTo(x, 480);
      c.quadraticCurveTo(x + 6, 480 - height, x - 3, 480 - height - 10);
      c.moveTo(x + 2, 470);
      c.lineTo(x - 11, 455);
      c.moveTo(x + 3, 460);
      c.lineTo(x + 17, 447);
      c.stroke();
    }
    const mothX = playing ? 55 + position * 790 : center;
    const flap = playing && !this.reducedMotion ? Math.sin(now / 85) * .1 : .03;
    const narrow = this.canvas.clientWidth < 500;
    this.moth(mothX, !playing && narrow ? 295 : y, playing ? .72 : narrow ? 1.2 : 1.6, flap, sent || finished);
    if (!playing) {
      c.fillStyle = '#f08d67';
      c.beginPath();
      c.arc(center + 90, 106, 18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = NIGHT;
      c.beginPath();
      c.arc(center + 98, 99, 17, 0, Math.PI * 2);
      c.fill();
    }
  }
  lantern(x, y) {
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.fillStyle = '#d8f4b21f';
    c.beginPath();
    c.arc(0, 0, 24, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = MINT;
    c.lineWidth = 1.4;
    c.strokeRect(-9, -13, 18, 25);
    c.beginPath();
    c.moveTo(-13, -13); c.lineTo(0, -23); c.lineTo(13, -13);
    c.moveTo(-12, 13); c.lineTo(12, 13);
    c.moveTo(0, -13); c.lineTo(0, 12);
    c.stroke();
    c.fillStyle = MINT;
    c.fillRect(-5, -8, 10, 16);
    c.restore();
  }
  moth(x, y, scale, flap, muted) {
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    // Keep the moth's proportions intact when the canvas fits a narrow screen.
    const bounds = this.canvas.getBoundingClientRect();
    if (bounds.height) c.scale(1, (bounds.width / 900) / (bounds.height / 480));
    c.globalAlpha = muted ? .55 : 1;
    for (const direction of [-1, 1]) {
      c.save();
      c.scale(direction, 1);
      c.rotate(flap);
      c.fillStyle = MINT;
      c.beginPath();
      c.moveTo(0, 4);
      c.bezierCurveTo(15, -24, 52, -56, 67, -46);
      c.bezierCurveTo(79, -32, 65, 1, 35, 11);
      c.bezierCurveTo(62, 16, 57, 39, 40, 44);
      c.bezierCurveTo(20, 46, 5, 29, 0, 4);
      c.fill();
      c.strokeStyle = '#8eae7b';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(4, 1); c.quadraticCurveTo(40, -23, 60, -41);
      c.moveTo(8, 10); c.lineTo(44, 32);
      c.stroke();
      c.fillStyle = '#5e7767';
      c.beginPath();
      c.ellipse(42, -17, 9, 11, .5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f08d67';
      c.beginPath();
      c.ellipse(42, -17, 4, 5, .5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#f2dfb4';
    c.beginPath();
    c.ellipse(0, 10, 6, 25, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f2dfb4';
    c.lineWidth = 1.5;
    for (const direction of [-1, 1]) {
      c.beginPath();
      c.moveTo(direction * 2, -11);
      c.quadraticCurveTo(direction * 5, -27, direction * 16, -30);
      c.stroke();
    }
    c.restore();
  }
}
