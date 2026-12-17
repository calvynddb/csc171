import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';

const original = resolve('design/research/counter-benchmark-dev-v9');
const destination = resolve('design/research/counter-benchmark-dev-v9-weapons');
const originalSource = join(original, 'source');
const starters = ['echo', 'reed', 'fan', 'lance', 'mortar', 'chakram'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = path => readFileSync(path, 'utf8');
const archived = JSON.parse(read(join(original, 'manifest.json')));
const [action, weapon, shard] = process.argv.slice(2);
if (!['--lock','--run','--verify'].includes(action) || !starters.includes(weapon)) throw Error('Invalid action or starter');
if (archived.version !== 9 || archived.engine !== process.version ||
    archived.seeds.length !== 24 || archived.seeds.some((seed, i) => seed !== 1001 + i)) throw Error('Unexpected V9 archive');
for (const [file, digest] of Object.entries(archived.source)) {
  if (sha(readFileSync(join(originalSource, file))) !== digest) throw Error('Archive source drift: ' + file);
}

function replace(text, before, after) {
  if (text.split(before).length !== 2) throw Error('Unexpected archive text: ' + before);
  return text.replace(before, after);
}

const overlay = [
  ['scripts/counter-benchmark-core.mjs', [
    ['export function policy(name){', 'export function policy(name,weapon){'],
    ["driver('reed','sustain')", "driver(weapon,'sustain')"],
  ]],
  ['scripts/counter-benchmark.mjs', [
    ["const vectors=", "const starter="+JSON.stringify(weapon)+";\nconst vectors="],
    ["{seed,persona,ordinal:2*i+((i+j)%2)}", "{seed,persona,ordinal:2*i+((i+j)%2),weapon:"+JSON.stringify(weapon)+"}"],
    ["weapon:'reed',", "weapon:starter,"],
    ["weapon:'reed'}", "weapon:starter}"],
    ["drive=policy(persona)", "drive=policy(persona,starter)"],
    ["+1), 'reed', ordinal)", "+1), starter, ordinal)"],
    ["seed+'-'+persona", "starter+'-'+seed+'-'+persona"],
  ]],
];
const source = Object.fromEntries(overlay.map(([path, edits]) =>
  [path, edits.reduce((text, [before, after]) => replace(text,before,after), read(join(originalSource,path)))]));
const location = join(destination, weapon);
const lock = {
  revision: 1, weapon, engine: process.version,
  archivedManifest: sha(readFileSync(join(original,'manifest.json'))),
  launcher: sha(readFileSync(new URL(import.meta.url))),
  generated: Object.fromEntries(Object.entries(source).map(([path,code])=>[path,sha(code)])),
};
const lockFile = join(destination, weapon+'-lock.json');
const lockText = JSON.stringify(lock,null,2)+'\n';
let work;
if (action === '--lock') {
  if (existsSync(location)||existsSync(lockFile)) throw Error('Output already exists: '+location);
  work = mkdtempSync(join(destination,'.work-'+weapon+'-'));
  cpSync(originalSource,work,{recursive:true});
  for (const [path, code] of Object.entries(source)) writeFileSync(join(work,path),code);
} else {
  if (read(lockFile)!==lockText) throw Error('Wrapper lock changed');
  work = read(join(location,'workspace.txt')).trim();
  for (const [path,digest] of Object.entries(archived.source)) {
    const expected = lock.generated[path] ?? digest;
    if (sha(readFileSync(join(work,path))) !== expected) throw Error('Execution source drift: '+path);
  }
}
const args = ['scripts/counter-benchmark.mjs',action,location,...(shard?[shard]:[])];
const finished = spawnSync(process.execPath,args,{cwd:work,stdio:'inherit'});
if (finished.status !== 0) throw Error('V9 runner exit '+finished.status, {cause: finished.error});
if (action === '--lock') {
  writeFileSync(lockFile,lockText,{flag:'wx'});
  writeFileSync(join(location,'workspace.txt'),work+'\n',{flag:'wx'});
}
