import type {Rect} from './planner.ts';
import type {RoomTheme} from './rooms.ts';

type Cell=[number,number,number,number];
interface Draft {name:string;goal:string;clearance:readonly [number,number][];walls:readonly Cell[]}
/** Sandbox floor plans. Not consumed by the live planner or its recorded replay path. */
export const abstractRoomDrafts:Record<RoomTheme,Draft>={
  market:{name:'Hourglass Exchange',goal:'Two short necks frame a broad central market square.', clearance:[[402,225],[402,105],[402,345]],walls:[
    [96,79,158,58],[254,96,74,41],[546,79,158,58],[472,96,74,41],
    [96,301,158,58],[254,301,74,41],[546,301,158,58],[472,301,74,41],
  ]},
  archive:{name:'Switchback Stacks',goal:'An S-shaped route links three roomy reading bays.', clearance:[[450,217],[570,97],[234,345]],walls:[
    [98,94,330,39],[396,133,32,39],[372,275,330,39],[372,236,32,39],
    [102,218,92,35],[608,189,92,35],
  ]},
  cistern:{name:'Octagonal Reservoir',goal:'A valve island divides a wide round fighting ring into two flanks.', clearance:[[258,217],[546,217],[402,113]],walls:[
    [95,69,159,46],[95,115,82,46],[546,69,159,46],[623,115,82,46],
    [95,332,159,46],[95,286,82,46],[546,332,159,46],[623,286,82,46],
    [354,192,92,64],[370,176,60,16],[370,256,60,16],
  ]},
  foundry:{name:'Horseshoe Casting Bay',goal:'An open U frames the casting floor, with flanks outside both arms.', clearance:[[402,233],[194,217],[602,217]],walls:[
    [267,112,79,40],[454,112,79,40],[267,152,45,136],[488,152,45,136],
    [267,288,266,38],[98,333,100,44],[602,333,100,44],
  ]},
  crypt:{name:'Diagonal Procession',goal:'Three offset terraces shape a broad diagonal route between tombs.', clearance:[[250,113],[410,217],[570,345]],walls:[
    [96,72,74,122],[96,194,151,42],[96,236,245,41],
    [630,72,75,45],[544,117,161,45],[462,162,243,41],
    [253,324,70,46],[475,67,70,37],
  ]},
  boiler:{name:'Double Pressure Chamber',goal:'A short three-way waist links two open machinery courts.', clearance:[[402,105],[402,345],[394,281]],walls:[
    [96,170,181,92],[277,187,33,58],[520,187,33,58],[553,170,151,92],
    [338,196,27,43],[435,196,27,43],[113,85,103,33],[584,329,104,33],
  ]},
};
export function abstractRoomWalls(theme:RoomTheme,height:number):Rect[] {
  const sy=height/448;
  return abstractRoomDrafts[theme].walls.map(([x,y,w,h])=>({
    x,y:Math.round(y*sy),w,h:Math.round((y+h)*sy)-Math.round(y*sy),
  }));
}
