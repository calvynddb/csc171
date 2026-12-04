import { useCallback, useEffect, useState } from 'react';
import { P } from '../../engine/params';
import type { Session } from '../state';
import { MapCanvas, type HoverInfo } from '../components/MapCanvas';
import { PixelSpriteBadge } from '../components/PixelSpriteBadge';

interface SettleSceneProps {
  session: Session;
  onLock: () => void;
  onSay: (msg: string) => void;
  onRefresh: () => void;
}

export function SettleScene({ session, onLock, onSay, onRefresh }: SettleSceneProps) {
  const [hover, setHover] = useState<HoverInfo | null>(null);

  const countLabel = session.presetUsed
    ? `Preset: ${session.buildings.length} houses`
    : `${session.buildings.length} / ${P.game_house_count} houses placed`;

  const handleUsePreset = useCallback(() => {
    session.usePreset();
    onSay(`Preset loaded: ${session.buildings.length} houses`);
    onRefresh();
  }, [session, onSay, onRefresh]);

  const handleLock = useCallback(() => {
    if (!session.canLock()) return;
    session.locked = true;
    onLock();
  }, [session, onLock]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        onSay(`Saved ${session.save()}`);
      } else if (e.key === 'F9') {
        e.preventDefault();
        onSay(session.load() ? 'Layout loaded' : 'No saved layout for this map');
        onRefresh();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, onSay, onRefresh]);

  const hoverCheck = hover ? session.canPlace('house', hover.row, hover.col) : null;
  const hoverIdx = hover ? hover.row * session.base.grid.nx + hover.col : -1;

  return (
    <div className="scene-main-split">
      <div className="map-column">
        <MapCanvas
          world={session.base}
          buildings={session.buildings}
          defences={session.defences}
          animateIdle
          hoverCell={hover ? { row: hover.row, col: hover.col } : null}
          cursorOk={hoverCheck?.ok ?? true}
          onCellHover={setHover}
          onCellDown={(row, col, button) => {
            if (button === 0) {
              const res = session.place('house', row, col);
              if (res.msg) onSay(res.msg);
              onRefresh();
            } else if (button === 2) {
              session.removeHouse(row, col);
              session.presetUsed = false;
              onRefresh();
            }
          }}
        />
      </div>

      <div className="sidebar-column">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <PixelSpriteBadge kind="house" size={24} />
          <span>Click the map to place houses.</span>
        </div>
        <div>Right-click removes a house.</div>

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10, width: 300 }}>
          <button type="button" className="hg-btn" onClick={handleUsePreset}>
            Use preset settlement
          </button>
          <button
            type="button"
            className="hg-btn"
            disabled={!session.canLock()}
            onClick={handleLock}
          >
            Lock settlement
          </button>
        </div>

        <div className="hg-accent" style={{ marginTop: 12 }}>
          {countLabel}
        </div>
        <div className="hg-dim">Preset: the map&apos;s own buildings.</div>
        <div className="hg-dim" style={{ marginTop: 8 }}>
          Sandbox: houses only mark where damage is measured.
        </div>
        <div className="hg-dim">Sandbox earns no stars.</div>

        <div style={{ display: 'flex', gap: 10, width: 300, marginTop: 16 }}>
          <button
            type="button"
            className="hg-btn centered"
            style={{ flex: 1 }}
            onClick={() => onSay(`Saved ${session.save()}`)}
          >
            Save (F5)
          </button>
          <button
            type="button"
            className="hg-btn centered"
            style={{ flex: 1 }}
            onClick={() => {
              onSay(session.load() ? 'Layout loaded' : 'No saved layout for this map');
              onRefresh();
            }}
          >
            Load (F9)
          </button>
        </div>
      </div>

      {hover && (
        <div className="hg-tooltip" style={{ left: hover.clientX + 16, top: hover.clientY + 16 }}>
          <div>
            Tile {hover.row},{hover.col} {session.base.surface[hoverIdx]}
          </div>
          <div>Elevation {session.base.terrainZ[hoverIdx].toFixed(2)} m</div>
          {hoverCheck?.msg && <div>{hoverCheck.msg}</div>}
        </div>
      )}
    </div>
  );
}
