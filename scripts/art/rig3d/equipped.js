import { THREE, glow, lerp, mesh, ramp } from './core.js';
import player, { bracePike } from './actors/player.js';
import { renderWeapon, slingPart, weapons } from '../renewed-3d/weapons.js';

// Yaw, pitch, grip from the weapon mesh origin, and scale in player units.
const fittings = { echo:[-8,0,0], reed:[11,0,8], fan:[6,0,14], lance:[18,0,6], mortar:[13,0,19], chakram:[-1.5,0,8] };
const carries = {
  echo:    { shoulder:-.44, elbow:-1.05, yaw:-.32, pitch:.42, grip:0, scale:.88 },
  reed:    { shoulder:-.56, elbow:-1.30, yaw:.16, pitch:.18, grip:-4, scale:.62 },
  fan:     { shoulder:-.28, elbow:-.95, yaw:-.68, pitch:.14, grip:-6, scale:.76 },
  lance:   { shoulder:-.50, elbow:-1.18, yaw:.48, pitch:.18, grip:-3, scale:.83 },
  mortar:  { shoulder:-.52, elbow:-1.35, yaw:.18, pitch:.45, grip:-5, scale:.72 },
  chakram: { shoulder:-.18, elbow:-.80, yaw:-.56, pitch:.08, grip:-6, scale:.74 },
};

export function equipped(id) {
  const weapon = id.slice('player-'.length);
  if (!weapons.includes(weapon)) throw new Error(`Unknown player rig ${id}`);
  const carry = carries[weapon], strike = { echo:8, mortar:7, chakram:6 }[weapon];
  const baseRows = ['idle','walk','dodge','hit','death',`attack_${weapon}`];
  const discRows = weapon === 'chakram' ? ['catch_chakram','idle_empty','walk_empty','dodge_empty','hit_empty'] : [];
  return {
    ...player, id, cell:weapon==='chakram'?[94,92]:[88,88], foot:weapon==='chakram'?[47,62]:[44,62], rows:[...baseRows,...discRows,'sprint',...(weapon==='chakram'?['sprint_empty']:[])], hand:undefined,
    build() {
      const m = player.build();
      const socket = new THREE.Group();
      socket.position.set(0,-9.6,.4);
      m.armR.elbow.add(socket);
      const tool = weapon === 'echo' ? slingPart('echo') : renderWeapon(weapon);
      const bell = weapon === 'echo' ? slingPart('echo-bell') : undefined;
      if (bell) tool.add(bell);
      // Use the actor baker's lighting on the shared weapon geometry.
      tool.traverse(part => {
        if (!part.isMesh) return;
        const rgb = part.material.color.getHexString().match(/../g).map(channel => Number.parseInt(channel,16));
        part.material = ramp([.48,.73,1,1.17].map(level => '#'+rgb.map(channel =>
          Math.min(255,Math.round(channel*level)).toString(16).padStart(2,'0')).join('')));
      });
      // This stock brass fitting has a reserved colour for runtime upgrade inlays.
      mesh(tool,new THREE.SphereGeometry(2.1,8,6),glow('#bb8957'),...fittings[weapon]);
      // The source meshes face +X. Centre the actual handle in the glove.
      tool.position.set(-carry.grip*1.5*carry.scale,0,weapon==='echo'?0:-2*carry.scale);
      tool.scale.setScalar(carry.scale);
      socket.add(tool);
      return { ...m, socket, tool, load:bell };
    },
    pose(m, row, t) {
      const action = row.startsWith('attack_') || row.startsWith('catch_');
      player.pose(m,row.replace(/_empty$/,''),t);
      if (!action) {
        const dash = row.startsWith('dodge'), walk = row.startsWith('walk');
        const sprint=row.startsWith('sprint'), empty=row.endsWith('_empty');
        const arm = m.armR;
        if (row !== 'death' && !(sprint&&empty)) {
          const stability=sprint ? weapon==='lance'||weapon==='mortar'?.95:.72 : .78;
          arm.shoulder.rotation.x = lerp(arm.shoulder.rotation.x,carry.shoulder,stability);
          arm.elbow.rotation.x = lerp(arm.elbow.rotation.x,carry.elbow,stability);
        }
        m.grip.set(carry.yaw,carry.pitch+(dash?.28:0)+(sprint?.075*Math.sin(t*Math.PI*4):0),1);
        if (weapon === 'lance' && !dash && row !== 'death') bracePike(m);
        if (weapon === 'mortar' && !walk && !dash && row !== 'death') bracePike(m,9);
      }
      if (weapon === 'mortar' && action && t < strike/11) bracePike(m,9);
      const direction = m.grip.clone().normalize();
      const wristRotation = m.armR.elbow.getWorldQuaternion(new THREE.Quaternion()).invert()
        .multiply(m.root.getWorldQuaternion(new THREE.Quaternion()));
      // The palm drives translation. The authored grip drives wrist aim and weapon roll.
      const aim = new THREE.Object3D();
      aim.rotation.set(0,Math.atan2(-direction.z,direction.x),0);
      aim.rotateZ(Math.asin(direction.y));
      if (weapon === 'fan' || weapon === 'chakram') aim.rotateX(action ? .28 : -.34);
      m.socket.quaternion.copy(wristRotation).multiply(aim.quaternion);
      const released = row.startsWith('attack_') && strike !== undefined && t >= strike/11;
      m.tool.visible = !row.endsWith('_empty') && !(released && weapon !== 'echo');
      if (m.load) m.load.visible = !released;
      if (row === 'death') m.grounded = [m.torso,m.legR.knee,m.legL.knee];
    },
  };
}
