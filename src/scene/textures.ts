import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function loadEmblemTexture(
  url: string,
  maxAnisotropy: number,
): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSchoolSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich royal blue background with subtle gold border
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#0F295C');
  grad.addColorStop(0.5, '#1D4ED8');
  grad.addColorStop(1, '#0F295C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 968, 200);

  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 34px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('กรมส่งเสริมการเรียนรู้ · จังหวัดสมุทรสงคราม', 512, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText('ศูนย์ส่งเสริมการเรียนรู้ระดับอำเภอเมืองสมุทรสงคราม', 512, 152);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createOfficeSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 220;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 220);
  grad.addColorStop(0, '#4C1D95');
  grad.addColorStop(0.5, '#6D28D9');
  grad.addColorStop(1, '#4C1D95');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 220);

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 196);

  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 30px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('อาคารสำนักงานรวม · กรมส่งเสริมการเรียนรู้', 512, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText('ศูนย์ส่งเสริมการเรียนรู้ระดับอำเภอเมืองสมุทรสงคราม', 512, 138);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createTambonPlaqueTexture(
  num: number | null,
  label: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 150);

  if (num !== null) {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 130, 160);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 74px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 65, 84);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 34px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 154, 82);
  } else {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 42);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('โซนกลางสถานศึกษา', 256, 22);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 38px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText(label, 256, 102);
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createThaiFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const h = 320;
  // Thai flag ratio 1:1:2:1:1 (6 parts)
  const unit = h / 6;
  ctx.fillStyle = '#EF3340'; // Red
  ctx.fillRect(0, 0, 512, unit);
  ctx.fillStyle = '#FFFFFF'; // White
  ctx.fillRect(0, unit, 512, unit);
  ctx.fillStyle = '#00247D'; // Blue
  ctx.fillRect(0, unit * 2, 512, unit * 2);
  ctx.fillStyle = '#FFFFFF'; // White
  ctx.fillRect(0, unit * 4, 512, unit);
  ctx.fillStyle = '#EF3340'; // Red
  ctx.fillRect(0, unit * 5, 512, unit);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createBasketballCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Outer blue apron
  ctx.fillStyle = '#1E40AF';
  ctx.fillRect(0, 0, 1024, 512);

  // Inner vibrant terracotta orange court
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(48, 36, 928, 440);

  // White court markings
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 36, 928, 440);

  // Half-court line
  ctx.beginPath();
  ctx.moveTo(512, 36);
  ctx.lineTo(512, 476);
  ctx.stroke();

  // Center circle
  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.arc(512, 256, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left & Right paint keys
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(48, 176, 175, 160);
  ctx.strokeRect(48, 176, 175, 160);
  ctx.fillRect(801, 176, 175, 160);
  ctx.strokeRect(801, 176, 175, 160);

  // 3-point arcs
  ctx.beginPath();
  ctx.arc(110, 256, 170, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(914, 256, 170, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Asphalt
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(Math.random() * 1024, Math.random() * 256, 4, 2);
  }

  // Edge white lines
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 18, 1024, 8);
  ctx.fillRect(0, 230, 1024, 8);

  // Dashed yellow center line
  ctx.fillStyle = '#FACC15';
  for (let x = 20; x < 1024; x += 90) {
    ctx.fillRect(x, 123, 52, 10);
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLibrarySignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 768, 176);

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 748, 156);

  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 26px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(subtitle, 384, 56);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px "Prompt", "Noto Sans Thai", sans-serif';
  ctx.fillText(title, 384, 114);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

