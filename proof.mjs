import { spawn, spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const home = dirname(fileURLToPath(import.meta.url));
const exe = pkg => join(home, 'node_modules', '@knolo', pkg, 'bin', pkg === 'cli' ? 'knolo.mjs' : 'knolo-' + pkg + '.mjs');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const safeEnv = root => ({
  HOME: root, USERPROFILE: root, GROK_HOME: join(root, 'empty'), TMPDIR: root, TEMP: root, TMP: root,
  ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
  PATH: dirname(process.execPath), TZ: 'UTC', LANG: 'C.UTF-8', NO_COLOR: '1'
});

async function mount(root, config, work) {
  const child = spawn(process.execPath, [exe('mcp'), '--config', config], {
    cwd: root, windowsHide: true, env: safeEnv(root), stdio: ['pipe','pipe','pipe']
  });
  const requests = new Map();
  let sequence = 0, diagnostic = '';
  const write = data => child.stdin.write(JSON.stringify({ jsonrpc:'2.0', ...data }) + '\n');
  const ask = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => {
      requests.delete(id);
      reject(new Error(method + ' timed out'));
    }, 25000);
    requests.set(id, {resolve, reject, timeout});
    write({id,method,params});
  });
  child.stderr.on('data', b => { diagnostic=(diagnostic + b.toString()).slice(-500); });
  function rejectAll(err) {
    for (const pending of requests.values()) { clearTimeout(pending.timeout); pending.reject(err); }
    requests.clear();
  }
  child.on('error',rejectAll);
  child.stdin.on('error',rejectAll);
  child.once('exit', () => rejectAll(new Error('MCP stopped: ' + diagnostic)));
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  lines.on('line', raw=>{
    let message;
    try { message=JSON.parse(raw); } catch { rejectAll(new Error('unexpected non-JSON MCP output')); return; }
    const pending=requests.get(message.id);
    if(!pending) return;
    clearTimeout(pending.timeout); requests.delete(message.id);
    if(message.error) pending.reject(new Error(message.error.message));
    else pending.resolve(message.result);
  });
  try {
    await ask('initialize', { protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'stencil-proof',version:'1.0.0'} });
    write({method:'notifications/initialized'});
    const tools=(await ask('tools/list')).tools;
    const call = async (name, args) => {
      const r = await ask('tools/call', {name,arguments:args});
      if (r.isError) throw new Error(name+' failed '+r.content?.[0]?.text?.slice(0,180));
      return r.structuredContent ?? JSON.parse(r.content[0].text);
    };
    return await work(call, tools);
  } finally {
    child.stdin.end();
    lines.close();
    if(child.exitCode === null) child.kill();
  }
}

import {orders, renderCard, filename} from './orders.mjs';
import {createHash} from 'node:crypto';
import {realpathSync} from 'node:fs';
import './geometry.js';

const {judge,master}=globalThis.r18;

// This is an application check AFTER replay with the official CLI. It is not a verifier.
function bindTicket(ticket,bundle,doc,pin) {
  const {receipt}=bundle;
  assert.equal(receipt.query,ticket,'ticket mismatch');
  const order=orders.find(c=>c.ticket===ticket);
  assert.ok(order,'unknown ticket');
  assert.deepEqual(bundle.pack,pin);
  assert.equal(receipt.imageId,'tickets');
  assert.equal(doc.imageId,'tickets');
  assert.equal(doc.stateRoot,pin.stateRoot); assert.equal(receipt.stateRoot,pin.stateRoot);
  assert.equal(doc.kind,'chunk');
  assert.equal(receipt.hitCount,1); assert.equal(receipt.returned.length,1);
  assert.deepEqual(receipt.queryResult.hits,[{objectId:doc.objectId,kind:'chunk'}]);
  assert.deepEqual(receipt.returned[0],{objectId:doc.objectId,start:doc.start,end:doc.end});
  assert.equal(doc.start,0);
  assert.equal(doc.end,Buffer.byteLength(doc.content,'utf8'));
  const lines=doc.content.split('\n');
  assert.equal(lines[0],'source: '+filename(order));
  assert.equal(lines[1],'locator: lines 5-12');
  assert.equal(lines[2],'');
  assert.equal(lines.slice(3).join('\n').trimEnd(),renderCard(order).split('\n').slice(4).join('\n').trimEnd());
  const specLines=lines.filter(s=>s.startsWith('SPEC '));
  assert.equal(specLines.length,1);
  const spec=JSON.parse(specLines[0].slice(5));
  assert.deepEqual(spec,order.spec);
  return spec;
}

const root=realpathSync(mkdtempSync(join(tmpdir(),'stencil-proof-')));
const config=join(root,'knolo-mcp.json');
const box=join(root,'box.json');
const out=join(root,'export');
const policy=join(root,'.knolo','box','policy.json');
const save = (path,content) => writeFileSync(path,content,{encoding:'utf8',flag:'wx'});
const record = (path,data) => save(path,JSON.stringify(data,null,2)+'\n');
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const execute = (pkg,...args) => {
  const r=spawnSync(process.execPath,[exe(pkg),...args],{
    cwd:root, encoding:'utf8', env:safeEnv(root), windowsHide:true, timeout:30000
  });
  if (r.error) throw r.error;
  if (r.status!==0) throw new Error([pkg,args[0],args[1],r.stderr,r.stdout].join(' ').slice(0,700));
  return r.stdout;
};

function build() {
  for (const dir of ['empty','paper','shared']) mkdirSync(join(root,dir));
  for (const card of orders) {
    const path=join(root,filename(card));
    mkdirSync(dirname(path)); save(path,renderCard(card));
    utimesSync(path,1704067200,1704067200);
  }
  execute('box','init','--config',box,'--root',join(root,'empty'),
          '--skills',join(root,'paper'),'--managed-skills',join(root,'shared'),'--agent','stencil');
  const scopes=read(box).scopes;
  assert.deepEqual(Object.keys(scopes).sort(),['files','memory','skills','transcripts']);
  for(const key of ['files','memory','transcripts']) assert.deepEqual(scopes[key].roots,[]);
  assert.deepEqual(scopes.skills.roots.map(p=>realpathSync(p)).sort(),['paper','shared'].map(d=>join(root,d)).sort());
  execute('box','build','--config',box);
  execute('box','export','--config',box,'--out',out,'--license','Apache-2.0');
  const pins=read(join(root,'.knolo','box','pins.json'));
  assert.deepEqual(Object.keys(pins.scopes),['skills']);
  const {sha256,stateRoot}=pins.scopes.skills;
  const image=join(out,'skills.v5');
  assert.equal(digest(image),sha256);
  return {image,pin:{byteSha256:sha256,stateRoot}};
}

function mountPack(image,pin) {
  execute('cli','mount','add','sha256:'+pin.byteSha256,
          '--config',config,'--agent','stencil-proof','--policy',policy,'--id','tickets',
          '--path',image,'--audit-dir',join(root,'audit'));
}

function replay(bundlePath,image,pin) {
  const run = op => JSON.parse(execute('cli','receipt',op,bundlePath,'--pack',image));
  const verify=run('verify'), cite=run('cite');
  assert.equal(verify.ok,true);
  assert.equal(verify.decision,'allow'); assert.equal(verify.redactedCaller,true);
  assert.equal(verify.integrity,'record-and-replay');
  assert.equal(verify.receiptId,read(bundlePath).receipt.receiptId);
  assert.equal(verify.byteSha256,pin.byteSha256); assert.equal(verify.stateRoot,pin.stateRoot);
  assert.equal(cite.version,'knolo-verified-answer-v1'); assert.deepEqual(cite.pack,pin);
  assert.equal(cite.bundleSha256,'sha256-'+digest(bundlePath));
  return {verify,cite};
}

function inspectRows(rows) {
  let accepted=0, refused=0;
  for(const order of orders) {
    for(const row of rows) {
      const bind=()=>bindTicket(order.ticket,row.bundle,row.doc,row.pin);
      if (row.ticket!==order.ticket) {
        assert.throws(bind,/ticket mismatch/); refused++; continue;
      }
      const terms=bind();
      assert.deepEqual(terms,order.spec); accepted++;
      const expected={INK472:'PASS',CUT815:'HOLD',REV204:'HOLD',ASK603:'ASK'};
      assert.equal(judge(terms,master()).state,expected[terms.ticket]);
    }
  }
  assert.equal(accepted,4); assert.equal(refused,12);
  console.log('Binding: 4 exact matches, 12 wrong-ticket pairs refused.');
}

async function run(target,mode) {
  const archive=read(join(home,'pack.json'));
  const saved=join(root,'archive'); mkdirSync(saved);
  const v5=join(saved,'orders.v5');
  save(v5,Buffer.from(archive.image.join(''),'base64'));
  assert.equal(digest(v5),archive.pin.byteSha256);
  for(const {ticket} of orders) record(join(saved,ticket+'.json'),archive.bundles[ticket]);
  console.log('Extracted image and receipts: '+saved);
  if(mode==='--extract') return;
  if(mode==='--shipped') target=saved;
  const {image,pin}=build();
  console.log('sha256 '+pin.byteSha256+'\nstateRoot '+pin.stateRoot);
  assert.deepEqual(pin,archive.pin,'rebuild differs from pinned image');
  const mounted=mode==='--shipped'?v5:image;
  mountPack(mounted,pin);
  const report={}, rows=[], desk=[];
  await mount(root,config,async(call,tools)=>{
    for (const name of ['knolo_search','knolo_get']) assert.ok(tools.some(t=>t.name===name));
    for (const card of orders) {
      const ticket=card.ticket;
      const search=await call('knolo_search',{query:ticket,imageIds:['tickets'],limit:3});
      assert.equal(search.hits.length,1);
      const {imageId,stateRoot,objectId,receiptId}=search.hits[0];
      assert.equal(stateRoot,pin.stateRoot);
      const doc=await call('knolo_get',{imageId,stateRoot,objectId});
      const file=join(target,ticket+'.json');
      if(mode!=='--shipped') execute('cli','receipt','export',receiptId,'--config',config,'--out',file,'--redact');
      const bundle=read(file);
      if(mode!=='--shipped') assert.equal(bundle.receipt.receiptId,receiptId);
      report[ticket]=replay(file,mounted,pin);
      const spec=bindTicket(ticket,bundle,doc,pin);
      rows.push({ticket,bundle,doc,pin});
      desk.push({spec,title:card.title,body:card.text,objectId,receipt:bundle.receipt.receiptId});
      console.log(ticket+'  '+report[ticket].verify.receiptId+'  verify + cite OK  '+judge(spec,master()).state);
    }
  });
  inspectRows(rows);
  const view='// Generated snapshot. Run npm run verify to replay the archived receipts.\n'+
    'globalThis.stencilDesk = '+JSON.stringify({pin,desk},null,2)+';\n';
  if(mode==='--shipped') {
    assert.deepEqual(read(join(home,'verification.json')),report);
    const page=readFileSync(join(home,'index.html'),'utf8').replace(/\r\n/g,'\n');
    assert.ok(page.includes('<script id="snapshot">\n'+view+'</script>'));
    console.log('Archived CLI report and offline desk match the mounted records.');
  } else {
    record(join(target,'verification.json'),report); save(join(target,'snapshot.js'),view);
    console.log('Fresh public output: '+target);
  }
}
const mode=process.argv[2]||'--fresh';
assert.ok(['--fresh','--shipped','--extract'].includes(mode));
await run(root,mode);
