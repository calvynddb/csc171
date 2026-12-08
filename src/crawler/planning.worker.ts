import { planInWorker, prepareStripOpening } from './stripPlanning.ts';
import type { OpeningJob, OpeningReply } from './stripPlanning.ts';

self.onmessage = ({data}:MessageEvent<Parameters<typeof planInWorker>[0]|OpeningJob>) => {
  if('opening' in data) {
    const {seed,options,ticket}=data.opening;
    const reply:OpeningReply={opening:prepareStripOpening(seed,options),ticket};
    self.postMessage(reply);
    return;
  }
  self.postMessage(planInWorker(data));
};
