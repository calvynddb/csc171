import { planInWorker } from './stripPlanning.ts';

self.onmessage = ({data}:MessageEvent<Parameters<typeof planInWorker>[0]>) => {
  self.postMessage(planInWorker(data));
};
