export const METHODS = ["Surface", "Dive", "Incomplete", "Unspecified"];
export const COLORS = ["#9de8d1", "#ffc46d", "#efa4c7", "#bcbfce"];
export const MONTHS = ["Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar","Apr","May","Jun"];
const start = Date.UTC(1999,6,1);
const dayMs = 86400000;
export const MONTH_STARTS = MONTHS.map((_,i) => (Date.UTC(1999,6+i,1)-start)/dayMs);

export function dayInSeason(date) {
  if (!date) return null;
  const month = Number(date.slice(5,7))-1;
  return (Date.UTC(month>=6 ? 1999 : 2000,month,Number(date.slice(8,10)))-start)/dayMs;
}

const expansions = {inlt:"inlet",hrbr:"harbour",snd:"sound",pt:"point",chnl:"channel",cv:"cove",str:"strait",is:"island",cr:"creek",anch:"anchorage",pass:"pass"};
function normalized(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/\b[a-z]+\b/g, word => expansions[word] || word).trim();
}

export function matchPlaces(places, region, query) {
  const q = normalized(query);
  const exact = /^\d+$/.test(q);
  const codes = new Set();
  for (const [code,[name,area]] of Object.entries(places)) {
    if (region !== "all" && region !== area) continue;
    if (!q || (exact ? code === q : normalized(name).includes(q))) codes.add(Number(code));
  }
  return codes;
}

export function filterRecords(rows, codes, method) {
  return rows.filter(r => codes.has(r[0]) && (method === "" || r[7] === Number(method)));
}

export function compareRecords(a,b) {
  if (a[3] && !b[3]) return -1;
  if (!a[3] && b[3]) return 1;
  return (b[3] || "").localeCompare(a[3] || "") || b[1]-a[1] || a[0]-b[0] || a[2]-b[2];
}

// DFO identifies a spawn by location code, published season and spawn number.
export const recordKey=r=>r.slice(0,3).join("-");
function markKey(r) {
  return [r[1],dayInSeason(r[3]),r[7]].join("-");
}
export function recordsAtMark(records,selected) {
  if (!selected?.[3]) return [];
  const key=markKey(selected);
  return records.filter(r=>r[3] && r[1]===selected[1] && r[7]===selected[7] && markKey(r)===key);
}

export function chartMarks(records) {
  const groups = new Map();
  for (const r of records) {
    if (!r[3]) continue;
    const day = dayInSeason(r[3]);
    const key = markKey(r);
    const saved = groups.get(key);
    if (saved) saved.count++;
    else groups.set(key,{year:r[1],day,method:r[7],count:1,record:r});
  }
  return [...groups.values()];
}

export function monthRange(marks) {
  if (!marks.length) return [5,11];
  let lo=365, hi=0;
  for (const mark of marks) { lo=Math.min(lo,mark.day); hi=Math.max(hi,mark.day); }
  const index = day => MONTH_STARTS.findLastIndex(first => first <= day);
  const first=index(lo), last=index(hi);
  return [first, Math.min(12,last+1)];
}

export const pairKey=pair=>pair.map(recordKey).join(".");
export function elapsedDays(row) {
  if (!row[3] || !row[4]) return null;
  const days=(Date.parse(row[4])-Date.parse(row[3]))/dayMs;
  return days>=0 ? days : null;
}
export function rulerMeasure(pair,axis) {
  const values=pair.map(r=>axis==="days" ? elapsedDays(r) : r[axis==="width" ? 6 : 5]);
  const max=Math.max(...values.filter(v=>v!==null),0);
  return values.map(value=>({value,percent:value && max ? 100*value/max : 0}));
}
