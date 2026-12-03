import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface DigitalDisplayProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  height: number;
  mainText: string;
  subText: string;
  accentColor?: string;
}

export function DigitalDisplay({
  position,
  rotation = [0, 0, 0],
  width,
  height,
  mainText,
  subText,
  accentColor = '#34d399',
}: DigitalDisplayProps) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dark LCD background
    ctx.fillStyle = '#091913';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle bezel border
    ctx.strokeStyle = '#183a2c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    // Subtle scanline sheen
    ctx.fillStyle = 'rgba(52, 211, 153, 0.04)';
    for (let y = 16; y < canvas.height - 16; y += 12) {
      ctx.fillRect(14, y, canvas.width - 28, 3);
    }

    // Main readout
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 88px "JetBrains Mono", "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 14;
    ctx.fillText(mainText, canvas.width / 2, canvas.height * 0.44);

    // Sub label
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 34px "Inter", system-ui, sans-serif';
    ctx.fillText(subText, canvas.width / 2, canvas.height * 0.78);

    texture.needsUpdate = true;
  }, [canvas, texture, mainText, subText, accentColor]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}
