export const PRIORITY_TRIAL_CONTENT='strip-64+btb-trial-10';
export const COORDINATED_TRIAL_CONTENT='strip-63+btb-trial-9';
export const KEEPER_POLICY_TRIAL_CONTENT='strip-62+btb-trial-8';
export const REPOSITION_TRIAL_CONTENT='strip-61+btb-trial-7';
export const PACE_TRIAL_CONTENT='strip-60+btb-trial-6';
export const ESCAPE_TRIAL_CONTENT='strip-59+btb-trial-5';
export const AREA_TRIAL_CONTENT='strip-58+btb-trial-4';
export const BIRTH_TRIAL_CONTENT='strip-57+btb-trial-3';
export const TOLL_TRIAL_CONTENT='strip-56+btb-trial-2';
export const TRIAL_CONTENT='strip-55+btb-trial-1';
export function assertTrialSeed(seed:number){
  if(!Number.isInteger(seed)||seed<1001||seed>1024)throw new Error('Development seeds 1001 through 1024 only.');
}
