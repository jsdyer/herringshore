import {METHODS, chartMarks, compareRecords, filterRecords, matchPlaces, recordKey, recordsAtMark} from "./model.mjs";
import {mountRuler} from "./ruler.mjs";
import {draw,nearest} from "./chart.mjs";
const $=id=>document.getElementById(id);
const region=$("region"), place=$("place"), method=$("method"), season=$("season"), plot=$("plot");
const count=n=>n.toLocaleString("en-CA");
const formatDate=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
const date=s=>s ? formatDate.format(new Date(s+"T12:00:00Z")) : "Unreported";
const metres=n=>n==null ? "Unreported" : n.toLocaleString("en-CA",{maximumFractionDigits:2})+" m";
const make=(tag,text)=>{const el=document.createElement(tag);if(text!=null) el.textContent=text;return el;};
const addOption=(node,text,value)=>node.add(new Option(text,value));
const batchSize=7;
let index, ruler, filtered=[], rows=[], marks=[], hits=[], selected=null,page=0,version=0,regionRows=[];
const cache=new Map();
async function get(path) {
  const response=await fetch("./data/"+path+".json");
  if(!response.ok) throw new Error("Could not load "+path);
  return response.json();
}
function load(code) {
  if(!cache.has(code)) cache.set(code,get(code).catch(e=>{cache.delete(code);throw e;}));
  return cache.get(code);
}
function address(target) {
  const params=new URLSearchParams();
  if(region.value!==index.default_region) params.set("region",region.value);
  if(place.value.trim()) params.set("place",place.value.trim());
  if(method.value!=="") params.set("method",method.value);
  if(season.value) params.set("season",season.value);
  if(target) params.set("record",recordKey(target));
  ruler?.append(params);
  const fragment=params.toString();
  return location.pathname+location.search+(fragment?"#"+fragment:"");
}
function save(target=null) {
  history.replaceState(null,"",address(target));
}
function drawPlot() {
  if(index) hits=draw(plot,marks,index,season.value,selected);
}
function showSelection() {
  const list=$("at-mark");
  list.replaceChildren();
  $("selection").hidden=$("record-actions").hidden=!selected;
  if(!selected) {
    $("record-link").removeAttribute("href");
    return;
  }
  $("record-link").href=address(selected);
  $("back-pair").hidden=!ruler?.contains(selected);
  const [code,year,num,from]=selected;
  $("selected-start").textContent=index.places[code][0]+" · "+(from?date(from):"Start unreported")+
    " · "+METHODS[selected[7]]+" · DFO "+code+" / "+year+" / "+num;
  const group=recordsAtMark(rows,selected);
  $("multiple").hidden=group.length<2;
  if(group.length>1) {
    $("group-size").textContent=count(group.length)+" records at this mark";
    for(const r of group) addOption(list,index.places[r[0]][0]+" · "+r[0]+" / "+r[2],recordKey(r));
    list.value=recordKey(selected);
  }
}
function inspect() {
  $("detail-name").focus({preventScroll:true});
  document.querySelector(".detail").scrollIntoView({block:"nearest"});
}
function recordDescription() {
  showSelection();
  const detail=$("detail-values");
  detail.replaceChildren();
  $("detail-name").textContent=selected ? index.places[selected[0]][0] : "No matching record";
  $("record-id").textContent="";
  $("detail-date").textContent="";
  $("detail-fine").textContent="";
  if(!selected) return;
  const [code,year,num,from,to,length,width,m]=selected;
  const [,area,stat,section,lat,lon]=index.places[code];
  $("record-id").textContent="DFO "+code+" / "+year+" / "+num;
  $("detail-date").textContent=date(from)+" · "+METHODS[m]+" survey";
  for(const [k,v] of [["Start",date(from)],["End",date(to)],["Length along shore",metres(length)],["Width across shore",metres(width)],["Season ending",year],["Area / section",stat+" / "+section]]) {
    const entry=make("div");entry.append(make("dt",k),make("dd",v));detail.append(entry);
  }
  $("detail-fine").textContent=index.regions[area]+(lat!=null && lon!=null ? " · Location point "+lat.toFixed(3)+"°, "+lon.toFixed(3)+"°." : " · Location coordinates unreported.");
}
function displayPage() {
  const tbody=$("rows");
  tbody.replaceChildren();
  const start=page*batchSize,end=Math.min(rows.length,start+batchSize);
  for(const record of rows.slice(start,end)) {
    const tr=make("tr"),cell=make("td"),button=make("button",date(record[3]));
    button.type="button";
    button.setAttribute("aria-label","Inspect "+index.places[record[0]][0]+", "+date(record[3])+", spawn "+record[2]);
    button.setAttribute("aria-pressed",String(record===selected));
    if(record===selected) tr.className="selected";
    button.addEventListener("click",()=>{
      selected=record;displayPage();drawPlot();save(record);
      if(matchMedia("(max-width:700px)").matches) inspect();
      else tbody.querySelector('button[aria-pressed=true]')?.focus({preventScroll:true});
    });
    cell.append(button);tr.append(cell,make("td",index.places[record[0]][0]),make("td",METHODS[record[7]]));tbody.append(tr);
  }
  if(!rows.length) {
    const tr=make("tr"),td=make("td","No records match these filters.");td.colSpan=3;tr.append(td);tbody.append(tr);
  }
  $("page-label").textContent=rows.length ? count(start+1)+"–"+count(end)+" of "+count(rows.length) : "0 records";
  $("prev").disabled=page===0;
  $("next").disabled=end>=rows.length;
  recordDescription();
}
function chooseSeason(target=null) {
  rows=season.value ? filtered.filter(r=>r[1]===Number(season.value)) : filtered;
  selected=target && rows.includes(target) ? target : rows[0] || null;
  page=selected ? Math.floor(rows.indexOf(selected)/batchSize) : 0;
  displayPage(); drawPlot();save(target===selected ? target : null);
}
function updateRecords(wantedYear="",wantedRecord="") {
  const codes=matchPlaces(index.places,region.value,place.value.trim());
  const outside=place.value.trim() && !codes.size && region.value!=="all"
    ? matchPlaces(index.places,"all",place.value.trim()).size : 0;
  $("widen").hidden=!outside;
  if(outside) $("elsewhere").textContent=count(outside)+" matching location"+(outside===1?"":"s")+" outside this region.";
  filtered=filterRecords(regionRows,codes,method.value).sort(compareRecords);
  marks=chartMarks(filtered);
  const years=[...new Set(filtered.map(r=>r[1]))].sort((a,b)=>b-a);
  season.replaceChildren(); addOption(season,"All seasons","");
  for(const year of years) addOption(season,String(year),String(year));
  season.value=years.includes(Number(wantedYear)) ? wantedYear : "";
  const missing=filtered.reduce((n,r)=>n+Number(!r[3]),0);
  const label=index.regions[region.value] || "All BC regions";
  const placeLabel=codes.size===1 ? index.places[[...codes][0]][0] : place.value.trim();
  $("scope").textContent=(placeLabel ? placeLabel+" · " : "")+label+" · seasons ending "+index.first+"–"+index.last;
  $("feedback").textContent=count(filtered.length)+" matching records · "+count(filtered.length-missing)+" dated starts · "+count(missing)+" with unreported start dates.";
  const target=wantedRecord && filtered.find(r=>recordKey(r)===wantedRecord&&(!season.value||r[1]===Number(season.value)));
  chooseSeason(target||null);
  if(wantedRecord&&!target) $("feedback").textContent+=" The linked survey was not found in this selection.";
}
async function changeRegion(wantedYear="",wantedRecord="") {
  const request=++version;
  regionRows=[];
  const regions=region.value==="all" ? Object.keys(index.regions) : [region.value];
  const list=$("places");
  list.replaceChildren();
  const names=new Set(Object.values(index.places).filter(p=>regions.includes(p[1])).map(p=>p[0]));
  for(const name of [...names].sort()) {const o=make("option");o.value=name;list.append(o);}
  $("feedback").textContent="Loading survey records…";
  try {
    const chunks=await Promise.all(regions.map(load));
    if(request!==version) return;
    regionRows=chunks.flat();updateRecords(wantedYear,wantedRecord);
  } catch {
    if(request!==version) return;
    updateRecords();$("feedback").textContent="Survey data could not load. Refresh the page to retry, or open the place histories below.";
  }
}
async function applyLink() {
  const params=new URLSearchParams(location.hash.slice(1));
  const r=params.get("region");
  region.value=r==="all" || Object.hasOwn(index.regions,r) ? r : index.default_region;
  place.value=params.get("place")||"";
  method.value=["0","1","2","3"].includes(params.get("method")) ? params.get("method") : "";
  const inspectPair=ruler?.restore(params);
  await changeRegion(params.get("season") || "",params.get("record") || "");
  if(inspectPair && selected && recordKey(selected)===params.get("record")) inspect();
}
try {
  index=await get("index");
  ruler=mountRuler(index,showSelection);
  applyLink();
  $("find-surveys").addEventListener("click",event=>{
    event.preventDefault();
    place.focus({preventScroll:true});
    $("filters").scrollIntoView({block:"start"});
  });
  $("ruler-lines").addEventListener("click",event=>{
    const link=event.target.closest("a");
    if(link?.hash===location.hash && selected && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      inspect();
    }
  });
  $("all-regions").addEventListener("click",()=>{
    region.value="all";changeRegion();place.focus();
  });
  $("at-mark").addEventListener("change",event=>{
    const target=rows.find(r=>recordKey(r)===event.target.value);
    if(target) chooseSeason(target);
  });
  $("open-record").addEventListener("click",inspect);
  $("back-pair").addEventListener("click",()=>{
    $("ruler").scrollIntoView({block:"start"});
    $("ruler-lines").querySelector('a[href*="record='+recordKey(selected)+'&"]')?.focus({preventScroll:true});
  });
  $("back-row").addEventListener("click",()=>$("rows").querySelector('button[aria-pressed=true]')?.focus());
  region.addEventListener("change",()=>{place.value="";changeRegion();});
  place.addEventListener("input",()=>updateRecords());
  method.addEventListener("change",()=>updateRecords(season.value));
  season.addEventListener("change",()=>chooseSeason());
  $("reset").addEventListener("click",()=>{region.value=index.default_region;place.value="";method.value="";changeRegion();});
  for(const [id,step] of [["prev",-1],["next",1]]) $(id).addEventListener("click",()=>{
    page+=step;selected=rows[page*batchSize];displayPage();drawPlot();save(selected);
  });
  plot.addEventListener("click",event=>{
    const box=plot.getBoundingClientRect(),hit=nearest(hits,event.clientX-box.left,event.clientY-box.top);
    if(hit) {season.value=String(hit.mark.year);chooseSeason(hit.mark.record);}
  });
  plot.addEventListener("pointermove",event=>{
    const box=plot.getBoundingClientRect(),hit=nearest(hits,event.clientX-box.left,event.clientY-box.top);
    plot.style.cursor=hit?"pointer":"default";
    plot.title=hit ? date(hit.mark.record[3])+" · "+METHODS[hit.mark.method]+" · "+count(hit.mark.count)+" record(s)" : "";
  });
  new ResizeObserver(drawPlot).observe(plot);
  window.addEventListener("hashchange",()=>{if(!["#main","#source"].includes(location.hash))applyLink();});
} catch {
  $("feedback").textContent="Survey data could not load. Read the place histories below or download the DFO CSV.";
}
