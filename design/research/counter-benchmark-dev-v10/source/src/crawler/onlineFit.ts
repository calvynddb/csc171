/** The only predictor parameters fitted during a live run. */
export interface OnlineFit { scale:number; bias:number }

const clamp = (value:number, low:number, high:number) => Math.max(low,Math.min(high,value));

/** Applies the player's correction before the planner clamps the loss fraction. */
export function applyFit(base:number, fit:OnlineFit):number { return base*fit.scale+fit.bias; }

/** Smooths the observed/base ratio in log space, then the remaining additive error. */
export function updateFit(fit:OnlineFit, predictedBase:number, observed:number|null,
  scaleClamp:readonly [number,number]=[0.5,2],logGain=0.3,ratioFloor=Number.MIN_VALUE):OnlineFit {
  if (!Number.isFinite(predictedBase) || predictedBase<0 || observed===null || !Number.isFinite(observed) || observed<0) return fit;
  const ratio=predictedBase>0 ? Math.max(ratioFloor,observed/predictedBase) : fit.scale;
  const scale=clamp(Math.exp((1-logGain)*Math.log(fit.scale)+logGain*Math.log(ratio)),...scaleClamp);
  const bias=clamp(0.8*fit.bias+0.2*(observed-predictedBase*scale),-0.1,0.1);
  return {scale,bias};
}
