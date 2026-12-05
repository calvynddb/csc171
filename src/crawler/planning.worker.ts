import { planStretch } from './planner.ts';
import type { PlanRequest } from './planner.ts';

self.onmessage = ({data}:MessageEvent<{req:PlanRequest}>) => {
  const plan=planStretch(data.req);
  self.postMessage({key:plan.key,plan});
};
