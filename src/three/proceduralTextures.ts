import * as THREE from 'three';

export function createScorchedPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Charred dark turf base
  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 620);
  grad.addColorStop(0, '#1e2c1a');
  grad.addColorStop(0.55, '#141c13');
  grad.addColorStop(1, '#0b0807');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Mowed pitch stripes + soot texture
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 44, 24, 0.25)' : 'rgba(10, 12, 10, 0.24)';
    ctx.fillRect(0, i * 64, 1024, 64);
  }

  // Scorch & ash patches
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = 18 + Math.random() * 68;
    const burn = ctx.createRadialGradient(x, y, 2, x, y, r);
    burn.addColorStop(0, 'rgba(18, 8, 5, 0.74)');
    burn.addColorStop(0.6, 'rgba(72, 24, 8, 0.24)');
    burn.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = burn;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing fire cracks scattered across the turf & sidelines
  ctx.strokeStyle = 'rgba(255, 100, 22, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    const r0 = 330 + Math.random() * 70;
    const r1 = r0 + 45 + Math.random() * 70;
    ctx.beginPath();
    ctx.moveTo(512 + Math.cos(angle) * r0, 512 + Math.sin(angle) * r0);
    ctx.lineTo(512 + Math.cos(angle + 0.05) * r1, 512 + Math.sin(angle + 0.05) * r1);
    ctx.stroke();
  }

  // Weathered chalk lines
  ctx.strokeStyle = 'rgba(235, 224, 205, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(90, 90, 844, 844);

  // Center line & center circle
  ctx.beginPath();
  ctx.moveTo(90, 512);
  ctx.lineTo(934, 512);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 512, 110, 0, Math.PI * 2);
  ctx.stroke();

  // Center spot
  ctx.fillStyle = 'rgba(235, 224, 205, 0.88)';
  ctx.beginPath();
  ctx.arc(512, 512, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStrikerJerseyBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dirty weathered off-white jersey cloth
  ctx.fillStyle = '#d4cdc0';
  ctx.fillRect(0, 0, 512, 512);

  // Grime, mud & scorch stains
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 14 + Math.random() * 52;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(58, 42, 30, 0.34)');
    g.addColorStop(1, 'rgba(58, 42, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Number "1" positioned on the back face of the cylinder UV (around x = 256 or x = 384 depending on rotation)
  ctx.fillStyle = '#1b1714';
  ctx.font = '700 210px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1', 256, 255);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFootballTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dfd6c8';
  ctx.fillRect(0, 0, 512, 256);

  // Pentagon pattern grid
  ctx.fillStyle = '#181414';
  const cols = 8;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2 === 0) {
        const cx = (c + 0.5) * (512 / cols);
        const cy = (r + 0.5) * (256 / rows);
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(a) * 20;
          const py = cy + Math.sin(a) * 20;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Soot & glowing ember seams
  ctx.strokeStyle = 'rgba(255, 102, 24, 0.42)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createScoreboardPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  // Aged weathered iron scoreboard backing
  const bg = ctx.createLinearGradient(0, 0, 0, 340);
  bg.addColorStop(0, '#17110e');
  bg.addColorStop(0.5, '#0f0b09');
  bg.addColorStop(1, '#1a110c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 340);

  // Rusted mottled patina
  for (let i = 0; i < 60; i++) {
    const rx = Math.random() * 1024;
    const ry = Math.random() * 340;
    const rr = 20 + Math.random() * 55;
    const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
    rg.addColorStop(0, 'rgba(110, 48, 18, 0.16)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steel frame + center vertical divider
  ctx.strokeStyle = '#5c3824';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 320);

  ctx.strokeStyle = 'rgba(180, 110, 60, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(512, 22);
  ctx.lineTo(512, 92);
  ctx.stroke();

  // Team headers matching MY TEAM | DEMON FC
  ctx.fillStyle = '#f5d0a9';
  ctx.font = '700 40px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MY TEAM', 260, 74);
  ctx.fillText('DEMON FC', 764, 74);

  // Glowing bulb-studded "4" and "4"
  ctx.shadowColor = '#ff8c24';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#ffcf70';
  ctx.font = '700 190px Oswald, sans-serif';
  ctx.fillText('4', 240, 275);
  ctx.fillText('4', 784, 275);

  // Center "0" ring around the 3D football
  ctx.shadowBlur = 20;
  ctx.strokeStyle = 'rgba(255, 165, 65, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(512, 195, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 200, 130, 0.78)';
  ctx.font = '600 18px JetBrains Mono, monospace';
  ctx.fillText('404 · BALL AS 0', 512, 308);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGoalSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#100c0b';
  ctx.fillRect(0, 0, 512, 144);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 132);

  ctx.fillStyle = '#f8f2ec';
  ctx.font = '700 38px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 66);

  ctx.fillStyle = accentHex;
  ctx.font = '600 20px Plus Jakarta Sans, sans-serif';
  ctx.fillText(subtitle, 256, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRunnerTrackTexture(
  variant: 'crypt' | 'inferno',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = variant === 'crypt' ? '#131917' : '#190f0c';
  ctx.fillRect(0, 0, 512, 512);

  // Ancient cracked graveyard flagstones with bone/ash dust
  const tileW = 128;
  const tileH = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const shade = 18 + Math.floor(Math.random() * 14);
      ctx.fillStyle =
        variant === 'crypt'
          ? `rgb(${shade}, ${shade + 6}, ${shade + 4})`
          : `rgb(${shade + 10}, ${shade - 2}, ${shade - 4})`;
      ctx.fillRect(x * tileW + 3, y * tileH + 3, tileW - 6, tileH - 6);
    }
  }

  // Dark blood / scorched cracks on flagstones
  ctx.strokeStyle = variant === 'crypt' ? 'rgba(52, 211, 153, 0.2)' : 'rgba(234, 88, 12, 0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 70, sy + (Math.random() - 0.5) * 70);
    ctx.stroke();
  }

  // Lane seam dividers (3 lanes)
  ctx.strokeStyle = variant === 'crypt' ? 'rgba(110, 231, 183, 0.28)' : 'rgba(249, 115, 22, 0.35)';
  ctx.lineWidth = 4;
  [170, 342].forEach((lx) => {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 512);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
