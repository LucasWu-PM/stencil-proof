import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orders} from './orders.mjs';
import './geometry.js';
const archived=JSON.parse(readFileSync(new URL('pack.json',import.meta.url),'utf8'));
const page=readFileSync(new URL('index.html',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const begin='globalThis.stencilDesk = ';
const at=page.indexOf(begin);
assert.ok(at>0);
const snapshot=JSON.parse(page.slice(at+begin.length,page.indexOf(';\n</script>',at)));

const {W,pos,master,judge,topology,render,apply,remove,alternatives}=globalThis.r18;
const [ink,cut,rev,ask]=orders.map(x=>x.spec);
const original=master();

test('the desk shows the four published tickets in order',()=>{
  assert.deepEqual(snapshot.desk.map(x=>x.spec),orders.map(x=>x.spec));
  const pin=archived.pin;
  assert.deepEqual(snapshot.pin,pin);
});
test('three fill presets compared cell-by-cell with the rectangle oracle',()=>{
  assert.deepEqual(render('even'),original);
  assert.deepEqual(render('opposite'),original);
  assert.equal(original.filter(Boolean).length,108);
  assert.equal(render('same').filter(Boolean).length,140);
  for(const terms of [ink,cut,rev]) assert.equal(judge(terms,render('same')).reason,'extra-ink');
});
test('same clean shape, four order outcomes',()=>{
  assert.deepEqual([ink,cut,rev,ask].map(s=>judge(s,original).state),['PASS','HOLD','HOLD','ASK']);
  const {loose,retained,anchored}=topology(original);
  assert.deepEqual([loose.length,retained,anchored],[32,144,112]);
  for(const p of loose) assert.ok(p%18>=5 && p%18<=12 && p>=90 && p<162);
});
test('the tip of a corner touches only diagonally',()=>{
  const corner=apply(original,'corner');
  assert.equal(corner[pos(4,4)],false);
  assert.equal(corner[pos(5,5)],false);
  assert.equal(topology(corner).loose.length,32);
  assert.equal(judge(rev,corner).reason,'floating');
});
test('the sheet is whole with a thin gap, but the revision is stricter',()=>{
  assert.equal(topology(apply(original,'thin')).loose.length,0);
  for(const option of ['thin','both']) assert.equal(judge(rev,apply(original,option)).reason,'wrong-bridge');
  for(const option of ['north','west']) {
    const mask=apply(original,option);
    assert.equal(mask.filter(Boolean).length,102);
    assert.equal(judge(rev,mask).approved,option);
    assert.equal(judge(rev,mask).state,'PASS');
    assert.equal(judge(ink,mask).state,'HOLD');
    assert.equal(judge(cut,mask).state,'HOLD');
    assert.equal(judge(ask,mask).state,'ASK');
  }
});
test('editing an unapproved cell cannot be hidden inside a valid repair',()=>{
  const bridge=apply(original,'west');
  for(let p=0;p<252;p++) {
    const extra=bridge.slice(); extra[p]=!extra[p];
    assert.equal(judge(rev,extra).state,'HOLD');
  }
  assert.deepEqual(original,master());
});
test('all cheapest choices, no default choice and no speculative fix',()=>{
  const {tried,best,choices}=alternatives(rev);
  assert.deepEqual([tried,best,choices.map(x=>x.lane)],[4096,6,['north','west']]);
  for(const terms of [ink,cut,ask]) assert.equal(alternatives(terms).choices.length,0);
  assert.equal(alternatives(rev,render('same')).tried,0);
});
// Independent union-find connectivity oracle. No flood fill, no use of the production lane arrays.
function components(mask) {
  const parent=Array.from({length:253},(_,i)=>i);
  function root(i) { while(parent[i]!==i) i=parent[i]; return i; }
  function link(a,b) { parent[root(a)]=root(b); }
  for(let y=0;y<14;y++) for(let x=0;x<18;x++) {
    const i=y*18+x;
    if(mask[i]) continue;
    if(!x||!y||x===17||y===13) link(i,252);
    if(x>0&&!mask[i-1]) link(i,i-1);
    if(y>0&&!mask[i-18]) link(i,i-18);
  }
  const stray=[];
  for(let i=0;i<252;i++) if(!mask[i]&&root(i)!==root(252)) stray.push(i);
  return stray;
}
test('4,096 candidate bridges against a second topology and policy implementation',()=>{
  const domain=[44,45,62,63,80,81,110,111,112,128,129,130];
  let approved=0, connected=0;
  for(let k=0;k<4096;k++) {
    const cells=domain.filter((_,j)=>k & (2**j));
    const edited=remove(original,cells);
    const result=judge(rev,edited);
    assert.deepEqual(result.loose,components(edited));
    if(!result.loose.length) connected++;
    const ok=k===63||k===4032;
    assert.equal(result.state==='PASS',ok);
    if(ok) approved++;
  }
  assert.equal(approved,2);
  assert.ok(connected>2);
});
test('malformed inputs fail closed and missing orders request clarification',()=>{
  for(const m of [null,[],new Array(252),new Array(252).fill(1)]) assert.throws(()=>topology(m));
  assert.throws(()=>remove(original,[252]));
  assert.throws(()=>apply(original,'constructor'));
  assert.throws(()=>render('bad'));
  assert.equal(judge(null,original).state,'ASK');
  assert.equal(judge({use:'other'},original).state,'ASK');
  assert.equal(judge(rev,apply(original,'north')).missing.length,6);
});
// Deterministic, self-contained README figure derived from the same four decisions.
function diagram() {
  const examples=[[0,'none','Print'],[1,'none','Cut'],[2,'thin','One cell'],[2,'west','Two cells']];
  const groups=examples.map(([i,edit,label],n)=>{
    const {spec}=orders[i], mask=apply(master(),edit), result=judge(spec,mask);
    const colour=result.state==='PASS'?'#14604b':'#963609';
    const loose=new Set(result.loose);
    const blocks=mask.map((v,j)=>{
      const fill=v?'#162b30':spec.use==='cut'&&loose.has(j)?'url(#h)':master()[j]?'#83d6bb':'';
      return fill?'<rect x="'+j%W+'" y="'+Math.floor(j/W)+'" width="1" height="1" fill="'+fill+'"/>':'';
    }).join('');
    return '<g transform="translate('+(20+n*235)+' 30)"><text font-size="14">'+spec.ticket+' / '+label+'</text>'+
      '<g transform="translate(0 15) scale(11)" shape-rendering="crispEdges"><rect width="18" height="14" fill="#fffef8"/>'+
      blocks+'</g><text y="197" fill="'+colour+'" font-weight="bold" font-size="17">'+result.state+'</text></g>';
  }).join('\n');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="945" height="246" viewBox="0 0 945 246" font-family="monospace" fill="#162b30">\n'+
    '<title>Same ring printed or cut, with two bridge widths compared</title>'+
    '<defs><pattern id="h" width=".6" height=".6" patternUnits="userSpaceOnUse"><rect width=".6" height=".6" fill="#ffbe98"/>'+
    '<path d="M0 .6L.6 0" stroke="#b8582c" stroke-width=".09"/></pattern></defs>'+
    '<rect width="945" height="246" fill="#e6ebe1"/>\n'+groups+'\n</svg>\n';
}
test('README example is the actual four-way comparison',()=>{
  const actual=readFileSync(new URL('comparison.svg',import.meta.url),'utf8').replace(/\r\n/g,'\n');
  assert.equal(actual,diagram());
});
