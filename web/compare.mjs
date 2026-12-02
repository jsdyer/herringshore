import {chartMarks,compareRecords,monthRange,METHODS} from "./model.mjs";
import {draw,nearest} from "./chart.mjs";
const $=id=>document.getElementById(id);
const ends=["a","b"];
const count=n=>n.toLocaleString("en-CA");
const metres=n=>n==null ? "unreported" : n.toLocaleString("en-CA",{maximumFractionDigits:2})+" m";
const cache=new Map();
let index, revision=0, shown=[], selected=null, marks=[[],[]], hits=[[],[]];
async function get(key) {
  if(!cache.has(key)) {
    cache.set(key,fetch("../data/"+key+".json").then(r=>{
      if(!r.ok) throw new Error("Missing data");
      return r.json();
    }).catch(e=>{cache.delete(key);throw e;}));
  }
  return cache.get(key);
}
const key=r=>[r[0],r[1],r[2]].join("/");
const choose=i=>Number($("place-"+ends[i]).value);
function drawCharts() {
  const span=monthRange([...marks[0],...marks[1]]);
  for(const [i,side] of ends.entries()) {
    const active=shown.find(r=>r===selected && r[0]===choose(i));
    hits[i]=draw($("plot-"+side),marks[i],index,"",active,span);
  }
}
function inspect(r) {
  selected=r;
  const detail=$("compare-detail");
  if(!r) {
    detail.textContent="There are no records for this selection.";
  } else {
    const info=index.places[r[0]];
    $("compare-record").value=key(r);
    detail.textContent=info[0]+" · "+METHODS[r[7]]+" · "+(r[3]||"Start date unreported")+" · season ending "+r[1]+
      " · length along shore "+metres(r[5])+" · width across shore "+metres(r[6])+" · DFO "+key(r)+".";
  }
  drawCharts();
}
function months(rows) {
  const stats=new Map();
  for(const r of rows) if(r[3]) {
    const m=Number(r[3].slice(5,7))-1;stats.set(m,(stats.get(m)||0)+1);
  }
  if(!stats.size) return "No recorded start months.";
  const format=new Intl.DateTimeFormat("en-CA",{month:"long",timeZone:"UTC"});
  return "Most recorded starts: "+[...stats].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,3)
    .map(([m,n])=>format.format(new Date(Date.UTC(2000,m,1)))+" ("+count(n)+")").join(", ")+".";
}
async function render() {
  const request=++revision, codes=[choose(0),choose(1)], field=$("compare-record");
  for(const [i,side] of ends.entries()) {
    const other=codes[1-i];
    for(const opt of $("place-"+side).options) opt.disabled=Number(opt.value)===other;
  }
  const common=$("period").value==="both";
  const fragment=new URLSearchParams({a:String(codes[0]),b:String(codes[1])});
  if(common) fragment.set("seasons","both");
  history.replaceState(null,"",location.pathname+location.search+"#"+fragment);
  $("comparison-status").textContent="Loading the two locations…";
  try {
    const all=await Promise.all(codes.map(c=>get(index.places[c][1])));
    if(request!==revision) return;
    const rows=all.map((r,i)=>r.filter(v=>v[0]===codes[i]));
    const seasons=rows.map(group=>new Set(group.map(r=>r[1])));
    const shared=new Set([...seasons[0]].filter(y=>seasons[1].has(y)));
    const groups=rows.map(group=>common ? group.filter(r=>shared.has(r[1])) : group);
    marks=groups.map(chartMarks);
    shown=groups.flat().sort(compareRecords);
    field.replaceChildren();field.disabled=!shown.length;
    for(const r of shown) field.add(new Option(index.places[r[0]][0]+" · "+(r[3]||"undated")+" · "+METHODS[r[7]]+" · "+key(r),key(r)));
    $("comparison-status").textContent=count(shared.size)+" seasons have records at both places. "+count(shown.length)+" records in this view.";
    for(const [i,side] of ends.entries()) {
      const [name,region]=index.places[codes[i]];
      $("name-"+side).textContent=name;
      const dated=groups[i].filter(r=>r[3]).length;
      $("caption-"+side).textContent=index.regions[region]+" · "+count(dated)+" dated starts · "+count(groups[i].length-dated)+" undated";
      $("months-"+side).textContent=months(groups[i]);
    }
    inspect(shown[0] || null);
  } catch {
    if(request!==revision) return;
    shown=[];selected=null;marks=[[],[]];drawCharts();field.replaceChildren();field.disabled=true;
    $("comparison-status").textContent="The comparison could not load. Refresh to retry.";
    for(const side of ends) { $("name-"+side).textContent=index.places[Number($("place-"+side).value)][0];$("caption-"+side).textContent="";$("months-"+side).textContent=""; }
    $("compare-detail").textContent="";
  }
}
function restore() {
  const p=new URLSearchParams(location.hash.slice(1));
  const codes=ends.map((side,i)=>Object.hasOwn(index.places,p.get(side)) ? Number(p.get(side)) : index.comparison[i]);
  if(codes[0]===codes[1]) codes[1]=index.comparison.find(c=>c!==codes[0]);
  for(const [i,side] of ends.entries()) $("place-"+side).value=String(codes[i]);
  $("period").value=p.get("seasons")==="both" ? "both" : "all";
  render();
}
try {
  index=await get("index");
  const sorted=Object.entries(index.places).sort((a,b)=>a[1][0].localeCompare(b[1][0]) || Number(a[0])-Number(b[0]));
  for(const [i,side] of ends.entries()) {
    const select=$("place-"+side),plot=$("plot-"+side);
    for(const [code,[name,region]] of sorted) select.add(new Option(name+" · "+index.regions[region]+" · "+code,code));
    select.addEventListener("change",render);
    plot.addEventListener("click",event=>{
      const box=plot.getBoundingClientRect(), hit=nearest(hits[i],event.clientX-box.left,event.clientY-box.top);
      if(hit) inspect(hit.mark.record);
    });
    new ResizeObserver(()=>{if(shown.length) drawCharts();}).observe(plot);
  }
  $("period").addEventListener("change",render);
  $("compare-record").addEventListener("change",e=>inspect(shown.find(r=>key(r)===e.target.value)));
  window.addEventListener("hashchange",restore);
  restore();
} catch { $("comparison-status").textContent="The comparison could not load. Place histories are linked below."; }
