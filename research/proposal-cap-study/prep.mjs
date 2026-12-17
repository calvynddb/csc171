import fs from 'node:fs';
const src=fs.readFileSync('research/encounter-diagnostic/fast.mjs','utf8');
const code=src.slice(0,src.indexOf("if(phase==='pilot')")).replace(" e('cap=planner.budgetFor'",` e('cap=planner.budgetFor','globalThis.collect(q,sharedSeed,signal);cap=planner.budgetFor');
 e('return mode===', 'return mode===');
 e('cap=planner.budgetFor'`.replace(" e('return mode===', 'return mode===');","")).replace("const arms=id===1666?['variant','rule']:['variant','rule','depth'];","const arms=['variant'];");
fs.writeFileSync('research/proposal-cap-study/capture.mjs',code+fs.readFileSync('research/proposal-cap-study/end.txt','utf8'));
