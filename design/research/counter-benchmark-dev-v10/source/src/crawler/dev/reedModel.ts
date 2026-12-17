import { AnimationMixer, Box3, Group, Mesh, OrthographicCamera, Scene, SkinnedMesh, WebGLRenderer } from 'three';
import type { AnimationClip } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLAYER_WALK_SPEED } from '../simulation.ts';
import reedUrl from './Reed.glb?url';

const FADE=.1, TILE=88, FRUSTUM=1.65;

export function loadReed(onStatus:(status:'ready'|'fallback')=>void) {
  let renderer:WebGLRenderer;
  try {
    renderer=new WebGLRenderer({alpha:true,antialias:true});
  } catch {
    onStatus('fallback');
    return;
  }
  renderer.setSize(TILE*2,TILE*2,false);
  renderer.setClearColor(0,0);
  const camera=new OrthographicCamera(-FRUSTUM,FRUSTUM,FRUSTUM,-FRUSTUM,.1,20);
  camera.position.set(0,3.8,5.5);
  camera.lookAt(0,0,0);
  const scene=new Scene(), facing=new Group(), ground=new Group(), bounds=new Box3();
  scene.add(facing);
  facing.add(ground);
  let disposed=false, lost=false, moving=false, hasHeading=false, blendLeft=0;
  let pose:'idle'|'run'='idle';
  let animation:ReturnType<typeof bindAnimation>|undefined;

  const onContextLost=()=>{
    lost=true;
    onStatus('fallback');
  };
  renderer.domElement.addEventListener('webglcontextlost',onContextLost);
  void new GLTFLoader().loadAsync(reedUrl).then(({scene:model,animations})=>{
    if(disposed||lost) { releaseModel(model); return; }
    const idle=animations.find(clip=>clip.name==='Idle'), run=animations.find(clip=>clip.name==='Run');
    const skin=model.getObjectsByProperty('isSkinnedMesh',true)[0];
    if(!idle||!run||!(skin instanceof SkinnedMesh)) {
      releaseModel(model);
      onStatus('fallback');
      return;
    }
    ground.add(model);
    animation=bindAnimation(model,idle,run,skin);
    onStatus('ready');
  }).catch(()=>{ if(!disposed) onStatus('fallback'); });

  function bindAnimation(model:Group,idleClip:AnimationClip,runClip:AnimationClip,skin:SkinnedMesh) {
    const mixer=new AnimationMixer(model),idle=mixer.clipAction(idleClip).play(),run=mixer.clipAction(runClip);
    return {mixer,idle,run,bones:skin.skeleton.bones};
  }
  return {
    update(vx:number,vy:number,dt:number) {
      if(!animation||lost||dt===0) return;
      const speed=Math.hypot(vx,vy), walks=speed>1;
      const {mixer,idle,run}=animation;
      if(walks!==moving) {
        if(walks) idle.crossFadeTo(run.reset().play(),FADE,false);
        else run.crossFadeTo(idle.reset().play(),FADE,false);
        moving=walks;
        pose=walks?'run':'idle';
        blendLeft=FADE;
      }
      if(walks) {
        run.timeScale=speed/PLAYER_WALK_SPEED;
        // The mesh faces -X. Screen down corresponds to +Z in the model camera.
        const yaw=Math.atan2(vy,-vx), delta=yaw-facing.rotation.y;
        facing.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(hasHeading ? Math.min(1,dt*18) : 1);
        hasHeading=true;
      }
      mixer.update(dt);
      ground.position.y=0;
      if(blendLeft>0) {
        // A blended stride can dip below the floor between the contact poses.
        scene.updateMatrixWorld(true);
        bounds.setFromObject(ground,true);
        ground.position.y=Math.max(0,-bounds.min.y);
        blendLeft-=dt;
      }
    },
    paint(context:CanvasRenderingContext2D,x:number,footY:number) {
      if(!animation||lost||renderer.getContext().isContextLost()) return false;
      renderer.render(scene,camera);
      context.drawImage(renderer.domElement,Math.round(x-TILE/2),Math.round(footY-TILE/2),TILE,TILE);
      return true;
    },
    get state() {
      if(!animation||lost) return undefined;
      return {pose,yaw:facing.rotation.y,bones:animation.bones.length,
        joints:animation.bones.map(bone=>bone.quaternion.toArray())};
    },
    dispose() {
      disposed=true;
      animation?.mixer.stopAllAction();
      releaseModel(ground);
      renderer.domElement.removeEventListener('webglcontextlost',onContextLost);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

function releaseModel(root:Group) {
  root.traverse(node=>{
    if(!(node instanceof Mesh)) return;
    node.geometry.dispose();
    if(node instanceof SkinnedMesh) node.skeleton.dispose();
    for(const material of Array.isArray(node.material)?node.material:[node.material]) {
      material.map?.dispose();
      material.dispose();
    }
  });
}
