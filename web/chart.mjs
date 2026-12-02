import {COLORS, MONTHS, MONTH_STARTS, monthRange} from "./model.mjs";

export function draw(canvas, marks, range, activeYear, selected, sharedMonths=null) {
  const width = Math.max(1,canvas.clientWidth), height=canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width*dpr);
  canvas.height = Math.round(height*dpr);
  const ctx=canvas.getContext("2d");
  ctx.scale(dpr,dpr);
  const l=34, r=16, t=13, b=25;
  const w=width-l-r, h=height-t-b;
  const [first,last]=sharedMonths ?? monthRange(marks);
  const lo=MONTH_STARTS[first], hi=MONTH_STARTS[last] ?? 366;
  const x=year=>l+(year-range.first)/Math.max(1,range.last-range.first)*w;
  const y=day=>t+(day-lo)/(hi-lo)*h;
  ctx.font="11px ui-monospace, monospace";
  ctx.textBaseline="middle";
  function line(x1,y1,x2,y2,stroke) {
    ctx.beginPath(); ctx.strokeStyle=stroke; ctx.lineWidth=1;
    ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  for (let m=first;m<=last;m++) {
    const yy=y(MONTH_STARTS[m] ?? 366);
    line(l,yy,width-r,yy,"#326067");
    if (m<last) { ctx.fillStyle="#c1d9cf";ctx.fillText(MONTHS[m],0,yy+1); }
  }
  const step=width<520 ? 20 : 10;
  const labelled=[range.first];
  for(let yr=Math.ceil(range.first/step)*step;yr<range.last;yr+=step) {
    if (x(yr)-x(range.first)>35 && x(range.last)-x(yr)>35) labelled.push(yr);
  }
  labelled.push(range.last);
  for (const year of labelled) {
    const xx=x(year);
    line(xx,t,xx,height-b,"#264c52");
    ctx.textAlign=year===range.first?"left":year===range.last?"right":"center";
    ctx.fillStyle="#c1d9cf";ctx.fillText(year,xx,height-10);
  }
  ctx.textAlign="left";
  if(activeYear) {
    const xx=x(Number(activeYear));
    ctx.fillStyle="#b2d8cc22";
    ctx.fillRect(xx-Math.max(w/(range.last-range.first)/2,4),t,Math.max(w/(range.last-range.first),8),h);
    line(xx,t,xx,height-b,"#c5dcca");
  }
  const hits=[];
  for (const mark of marks) {
    const xx=x(mark.year), yy=y(mark.day);
    const size=Math.min(5,1.5+Math.log2(mark.count)*.58);
    ctx.fillStyle=COLORS[mark.method];
    ctx.globalAlpha=.87;
    ctx.beginPath();
    if(mark.method===0) ctx.roundRect(xx-size*1.4,yy-.9,size*2.8,1.8,.9);
    else if(mark.method===1) ctx.arc(xx,yy,size,0,2*Math.PI);
    else if(mark.method===2) {ctx.moveTo(xx,yy-size);ctx.lineTo(xx+size,yy);ctx.lineTo(xx,yy+size);ctx.lineTo(xx-size,yy);ctx.closePath();}
    else ctx.rect(xx-size,yy-size,size*2,size*2);
    ctx.fill();
    hits.push({x:xx,y:yy,mark});
  }
  ctx.globalAlpha=1;
  const current=selected && hits.find(h=>h.mark.year===selected[1]&&h.mark.method===selected[7]&&h.mark.record[3]===selected[3]);
  if(current) {
    ctx.beginPath();ctx.strokeStyle="#fffbe1";ctx.lineWidth=1.5;ctx.arc(current.x,current.y,7,0,2*Math.PI);ctx.stroke();
  }
  if(!marks.length) {ctx.fillStyle="#d6e0cf";ctx.textAlign="center";ctx.fillText("No matching dated starts",width/2,height/2);}
  return hits;
}

export function nearest(points,x,y) {
  let best=null, radius=13;
  for(const p of points) {
    const distance=Math.hypot(x-p.x,y-p.y);
    if(distance<radius) {best=p;radius=distance;}
  }
  return best;
}
