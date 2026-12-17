import { useEffect } from 'react';
import { PixelSpriteBadge } from '../components/PixelSpriteBadge';

interface TitleSceneProps {
  onStartSiege: () => void;
  onStartClassic: () => void;
  onOpenDiorama: () => void;
}

export function TitleScene({ onStartSiege, onStartClassic, onOpenDiorama }: TitleSceneProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onStartSiege();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartSiege]);

  return (
    <div className="title-screen" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}sprites/title-scene.png")` }}>
      <div className="title-sprite-strip" aria-hidden="true">
        <PixelSpriteBadge kind="house" size={36} />
        <PixelSpriteBadge kind="barrier" size={36} />
        <PixelSpriteBadge kind="drain" size={36} animate />
        <PixelSpriteBadge kind="pond" size={36} animate />
      </div>
      <h1 className="title-heading">High Ground</h1>
      <p className="title-tagline">
        Fortify the 3D diorama. Watch the storm-hunting swarm probe every gap.
      </p>
      <div className="title-actions">
        <button
          type="button"
          className="hg-btn centered"
          style={{
            width: 280,
            height: 44,
            fontSize: 15,
            background: '#465a82',
            borderColor: '#7088b8',
            fontWeight: 600,
          }}
          onClick={onStartSiege}
        >
          Play Swarm Siege (3D)
        </button>
        <button
          type="button"
          className="hg-btn centered"
          style={{ width: 280, height: 40, fontSize: 14 }}
          onClick={onOpenDiorama}
        >
          3D Diorama A/B Compare
        </button>
        <button
          type="button"
          className="hg-btn centered"
          style={{ width: 280, height: 38, fontSize: 13 }}
          onClick={onStartClassic}
        >
          Classic 2D Mode &amp; Sandbox
        </button>
      </div>
    </div>
  );
}
