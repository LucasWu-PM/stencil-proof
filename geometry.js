// Integer grid. Filled means ink for printing or a hole in the sheet when cut.
(() => {
  'use strict';
  const W=18, H=14, N=W*H;
  const pos=(x,y)=>y*W+x;
  const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  const frame=rect(2,2,16,12), centre=rect(5,5,13,9);
  const modes=['even','opposite','same'];
  function svgArt(mode) {
    if(!modes.includes(mode)) throw new Error('Unknown fill preset');
    const paths=[frame,mode==='opposite'?[...centre].reverse():centre];
    const rule=mode==='even'?'evenodd':'nonzero';
    const d=paths.map(ring=>'M'+ring.map(p=>p.join(' ')).join('L')+'Z').join('');
    return {d, rule, paths};
  }
  // A horizontal ray through a cell centre can cross only a vertical edge.
  function render(mode) {
    const {paths,rule}=svgArt(mode);
    return Array.from({length:N},(_,i)=>{
      const x=i%W+0.5, y=Math.floor(i/W)+0.5;
      let w=0;
      for(const contour of paths) {
        contour.forEach(([x0,y0],k)=>{
          const [x1,y1]=contour[(k+1)%contour.length];
          if(x0!==x1 || x0<x) return;
          if(y0<y&&y<y1) w++;
          if(y1<y&&y<y0) w--;
        });
      }
      return rule==='evenodd'?Math.abs(w)%2===1:w!==0;
    });
  }
  const master=()=>Array.from({length:N},(_,i)=>{
    const x=i%W,y=Math.floor(i/W);
    return x>=2 && x<16 && y>=2 && y<12 && !(x>=5&&x<13&&y>=5&&y<9);
  });
  function validate(mask) {
    if(!Array.isArray(mask)||mask.length!==N||Array.from(mask).some(v=>typeof v!=='boolean'))
      throw new Error('Expected 252 boolean cells');
  }
  function topology(mask) {
    validate(mask);
    const seen=new Uint8Array(N), queue=[];
    function add(i) { if(!mask[i]&&!seen[i]) { seen[i]=1; queue.push(i); } }
    for(let i=0;i<N;i++) {
      if(i<W || i>=N-W || i%W===0 || i%W===W-1) add(i);
    }
    for(let h=0;h<queue.length;h++) {
      const i=queue[h];
      if(i%W!==0) add(i-1);
      if(i%W!==W-1) add(i+1);
      if(i>=W) add(i-W);
      if(i<N-W) add(i+W);
    }
    const loose=[];
    mask.forEach((v,i)=>{ if(!v&&!seen[i]) loose.push(i); });
    return {loose,retained:queue.length+loose.length,anchored:queue.length};
  }
  const cellsWhere=f=>Array.from({length:N},(_,i)=>i).filter(i=>f(i%W,Math.floor(i/W)));
  const lanes={
    north:cellsWhere((x,y)=>x>=8&&x<10&&y>=2&&y<5),
    west: cellsWhere((x,y)=>x>=2&&x<5&&y>=6&&y<8)
  };
  const edits={
    none:[], ...lanes, thin:lanes.north.filter(i=>i%W===8),
    both:[...lanes.north,...lanes.west], corner:[pos(4,2),pos(4,3),pos(4,4)]
  };
  function remove(mask,indices) {
    validate(mask); const dst=mask.slice();
    for(const i of indices) {
      if(!Number.isInteger(i)||i<0||i>=N) throw new Error('Cell out of range');
      dst[i]=false;
    }
    return dst;
  }
  function apply(mask,edit) {
    if(!Object.hasOwn(edits,edit)) throw new Error('Unknown edit');
    return remove(mask,edits[edit]);
  }
  const reference=master();
  function judge(spec,mask) {
    const topo=topology(mask), added=[], missing=[];
    mask.forEach((v,i)=>{
      if(v&&!reference[i]) added.push(i);
      if(!v&&reference[i]) missing.push(i);
    });
    const result=(state,reason,approved=null)=>({state,reason,approved,added,missing,...topo});
    if(!spec || spec.use==='unknown') return result('ASK','need-use');
    if(spec.use!=='print'&&spec.use!=='cut') return result('ASK','need-use');
    if(added.length) return result('HOLD','extra-ink');
    if(spec.use==='print') return missing.length?result('HOLD','unapproved'):result('PASS','print');
    if(topo.loose.length) return result('HOLD','floating');
    if(spec.width===0) return result('HOLD','unapproved');
    if(spec.width!==2||!Array.isArray(spec.lanes)) return result('ASK','need-revision');
    const lane=spec.lanes.find(k=>Object.hasOwn(lanes,k) &&
      lanes[k].length===missing.length && lanes[k].every(i=>missing.includes(i)));
    return lane?result('PASS','bridge',lane):result('HOLD','wrong-bridge');
  }
  // A complete search in the small, explicitly permitted edit domain.
  function alternatives(spec,base=master()) {
    validate(base);
    if(!spec||spec.use!=='cut'||spec.width!==2||!Array.isArray(spec.lanes) ||
       base.some((v,i)=>v!==reference[i])) return {tried:0,best:null,choices:[]};
    const domain=[...new Set(spec.lanes.flatMap(k=>Object.hasOwn(lanes,k)?lanes[k]:[]))];
    let best=null,choices=[];
    const tried=2**domain.length;
    for(let bits=0;bits<tried;bits++) {
      const cut=domain.filter((_,j)=>bits & (1<<j));
      const r=judge(spec,remove(base,cut));
      if(r.state!=='PASS') continue;
      if(best===null||cut.length<best) { best=cut.length; choices=[]; }
      if(cut.length===best) choices.push({lane:r.approved,cells:cut});
    }
    return {tried,best,choices};
  }
  globalThis.r18=Object.freeze({W,H,N,pos,svgArt,render,master,topology,remove,apply,judge,alternatives});
})();
