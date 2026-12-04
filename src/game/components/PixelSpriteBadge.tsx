import { useEffect, useState } from 'react';
import { getToolPixelDataUrl, type PixelToolKind } from '../pixelSprites';

export function PixelSpriteBadge({
  kind,
  size = 24,
  animate = true,
}: {
  kind: PixelToolKind;
  size?: number;
  animate?: boolean;
}) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!animate) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % 4);
    }, 340);
    return () => window.clearInterval(id);
  }, [animate]);

  return (
    <img
      src={getToolPixelDataUrl(kind, frame)}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="pixel-sprite-img"
      style={{ width: size, height: size, flexShrink: 0 }}
    />
  );
}
