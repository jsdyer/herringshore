import {elapsedDays, pairKey, recordKey, rulerMeasure} from "./model.mjs";

const $=id=>document.getElementById(id);
const format=n=>n.toLocaleString("en-CA",{maximumFractionDigits:1});
const day=date=>new Date(date+"T00:00:00Z").toLocaleDateString("en-CA",{
  month:"long",day:"numeric",timeZone:"UTC"
});
const axes={length:"along",width:"across",days:"elapsed"};

function takeaway(pair,axis) {
  if(axis==="length") return "How wide was each spawn? Choose Across shore to turn the ruler.";
  if(axis==="days") {
    const [a,b]=pair;
    if(pair.some(row=>elapsedDays(row)===null)) return "A missing end or one before its start leaves a gap. No interval is inferred.";
    return "From a "+day(a[3])+" start, the recorded ends were "+day(a[4])+" and "+day(b[4])+". A same-day end counts as zero days.";
  }
  const [narrow,wide]=[...pair].sort((a,b)=>a[6]-b[6]);
  if(narrow[6]===wide[6]) return "Even the widths match. Did both spawns end on the same calendar date?";
  const ratio=wide[6]/narrow[6];
  const comparison=ratio<1.05 ? format(wide[6]-narrow[6])+" m wider than"
    : format(ratio)+" times as wide as";
  return "The "+wide[3].slice(0,4)+" spawn was about "+comparison+" the "+narrow[3].slice(0,4)+" spawn.";
}

export function mountRuler(index,onChange) {
  if (!index.pairs?.length) return null;
  const place=row=>index.places[row[0]][0];
  const pairs=[...index.pairs].sort(([a],[b])=>place(a).localeCompare(place(b),"en-CA"));
  const first=pairs.find(pair=>pairKey(pair)===index.default_pair) || pairs[0];
  const ties=pairs.filter(([a,b])=>a[6]===b[6]);
  const tie=ties[0];
  const list=$("match-list");
  const lines=[0,1].map(()=>{
    const link=document.createElement("a");
    const year=document.createElement("strong"), track=document.createElement("span");
    const bar=document.createElement("i"), amount=document.createElement("span");
    track.setAttribute("aria-hidden","true");
    track.append(bar);
    link.append(year,track,amount);
    $("ruler-lines").append(link);
    return {link,year,bar,amount};
  });
  for(const pair of pairs) {
    const [a,b]=pair;
    const label=place(a)+" · "+a[3].slice(0,4)+" & "+b[3].slice(0,4)+" · "+day(a[3]);
    list.add(new Option(label+" · Spawns "+a[2]+" & "+b[2],pairKey(pair)));
  }
  const places=new Set(pairs.map(([a])=>a[0]));
  $("match-count").textContent="Explore "+pairs.length+" pairs at "+places.size+" locations";
  $("match-tie").hidden=!tie;
  $("match-next").hidden=pairs.length<2;
  let current=first,axis="length",active=false;
  function append(params) {
    if(active) {
      params.set("pair",pairKey(current));
      params.set("axis",axis);
    }
  }
  function render() {
    const [a,b]=current;
    const region=index.places[a[0]][1];
    list.value=pairKey(current);
    $("pair-region").textContent=index.regions[region]+" · Dive surveys";
    $("pair-name").textContent=place(a);
    $("pair-start").textContent="DFO recorded a "+day(a[3])+" start in both "+a[3].slice(0,4)+
      " and "+b[3].slice(0,4)+". Both spawns measured "+format(a[5])+" m along the shore.";
    $("pair-link").href="#pair="+pairKey(current)+"&axis="+axis;
    for(const [key,id] of Object.entries(axes)) $(id).setAttribute("aria-pressed",String(key===axis));
    const measures=rulerMeasure(current,axis);
    const keys=[];
    current.forEach((row,i)=>{
      const {value,percent}=measures[i];
      const {link,year,bar,amount}=lines[i];
      const params=new URLSearchParams({region,place:row[0],record:recordKey(row),pair:pairKey(current),axis});
      link.href="#"+params;
      year.textContent=row[3].slice(0,4);
      bar.style.width=percent+"%";
      amount.textContent=axis==="days"
        ? value===null ? "No valid end" : day(row[4])+" · "+value+(value===1?" day":" days")
        : format(value)+" m";
      link.setAttribute("aria-label","Inspect "+place(row)+", "+year.textContent+", "+$(axes[axis]).textContent+", "+amount.textContent);
      keys.push(row.slice(0,3).join(" / ")+" ("+row[3]+" to "+(row[4]||"unreported")+")");
    });
    $("ruler-lines").classList.toggle("days",axis==="days");
    $("pair-keys").textContent=keys.join(" and ")+".";
    $("pair-takeaway").textContent=axis==="width" && current===tie && ties.length===1 && pairs.length>1
      ? "Only this pair out of "+pairs.length+" matches on width too. Try End dates."
      : takeaway(current,axis);
    $("ruler").hidden=false;
  }
  function change(pair,measure) {
    current=pair;axis=measure;active=true;
    $("pair-missing").hidden=true;
    render();
    const params=new URLSearchParams(location.hash.slice(1));
    append(params);
    history.replaceState(null,"","#"+params);
    onChange();
  }
  for(const [key,id] of Object.entries(axes)) $(id).addEventListener("click",()=>change(current,key));
  list.addEventListener("change",()=>change(pairs[list.selectedIndex],axis));
  $("match-next").addEventListener("click",()=>change(pairs[(list.selectedIndex+1)%pairs.length],axis));
  if(tie) $("match-tie").addEventListener("click",()=>change(tie,"width"));
  return {
    append,
    contains(record) {
      return active && current.some(row=>recordKey(row)===recordKey(record));
    },
    restore(params) {
      const match=pairs.find(pair=>pairKey(pair)===params.get("pair"));
      active=Boolean(match);
      current=match || first;
      axis=match && Object.hasOwn(axes,params.get("axis")) ? params.get("axis") : "length";
      $("pair-missing").hidden=!params.has("pair") || active;
      render();
      return active && current.some(row=>recordKey(row)===params.get("record"));
    }
  };
}
