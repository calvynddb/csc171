import { useEffect, useMemo } from 'react';
import { loadBestSiegeWave } from '../siege/siegeEngine';
import { MAP_DESCRIPTIONS, MAP_ORDER, Session, type MapName } from '../state';
import { StarRow, TerrainThumb } from '../components/Charts';

interface MapSelectSceneProps {
  stars: Partial<Record<MapName, number>>;
  onStartSiege: (name: MapName) => void;
  onOpenMap: (name: MapName, sandbox: boolean) => void;
  onOpenDiorama: () => void;
  onBack: () => void;
}

export function MapSelectScene({
  stars,
  onStartSiege,
  onOpenMap,
  onOpenDiorama,
  onBack,
}: MapSelectSceneProps) {
  const previews = useMemo(() => {
    return MAP_ORDER.map((name) => ({
      name,
      session: new Session(name),
      bestWave: loadBestSiegeWave(name),
    }));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <div className="map-select-screen">
      <div className="map-cards-grid">
        {previews.map(({ name, session, bestWave }) => {
          const bestStars = stars[name] ?? 0;
          return (
            <div key={name} className="map-card">
              <TerrainThumb world={session.base} size={238} />
              <div className="map-card-title">{name.charAt(0).toUpperCase() + name.slice(1)}</div>
              <div className="map-card-desc">{MAP_DESCRIPTIONS[name]}</div>
              <div className="map-card-stars tabular-nums">
                <span className="hg-dim">Siege Best</span>
                <span className="hg-accent">
                  {bestWave > 0 ? `Wave ${bestWave}/5` : 'Not played'}
                </span>
              </div>
              <div className="map-card-stars" style={{ marginTop: 0 }}>
                <span className="hg-dim">Classic Stars</span>
                <StarRow count={bestStars} size={18} />
              </div>
              <button
                type="button"
                className="hg-btn centered"
                style={{
                  background: '#465a82',
                  borderColor: '#7088b8',
                  fontWeight: 600,
                }}
                onClick={() => onStartSiege(name)}
              >
                Swarm Siege (3D)
              </button>
              <div className="map-card-actions">
                <button
                  type="button"
                  className="hg-btn centered"
                  onClick={() => onOpenMap(name, false)}
                >
                  2D Classic
                </button>
                <button
                  type="button"
                  className="hg-btn centered"
                  onClick={() => onOpenMap(name, true)}
                >
                  2D Sandbox
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <button type="button" className="hg-btn centered" style={{ width: 160 }} onClick={onBack}>
          Back
        </button>
        <button
          type="button"
          className="hg-btn centered"
          style={{ width: 240 }}
          onClick={onOpenDiorama}
        >
          3D Diorama A/B Compare
        </button>
      </div>
    </div>
  );
}
