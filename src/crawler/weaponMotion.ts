// Strike frames are authored in the player rig. Wind-ups use fixed simulation ticks.
export const ATTACK_CLIPS = {
  echo:{windup:17,strike:8,recover:.19},
  reed:{windup:0,strike:6,recover:.12},
  fan:{windup:8,strike:6,recover:.23},
  lance:{windup:0,strike:7,recover:.23},
  mortar:{windup:13,strike:7,recover:.32},
  chakram:{windup:9,strike:6,recover:.25},
} as const;

export const pikeChargeSeconds = (channelBeam:boolean, renewed?:boolean) => channelBeam ? .4 : renewed ? .63 : .75;
