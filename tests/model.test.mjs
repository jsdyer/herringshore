import test from "node:test";
import assert from "node:assert/strict";
import {chartMarks, recordKey, recordsAtMark, compareRecords, dayInSeason, filterRecords, matchPlaces, monthRange} from "../web/model.mjs";
const places={1311:["Klaskish Inlt","A27"],17:["Another Inlt","HG"],18:["Yet Another Inlt","A27"]};
const rows=[[1311,1951,1,"1951-02-18",null,594,6,0],[1311,1951,2,"1951-02-18",null,20,2,0],[17,1960,1,null,null,null,null,2],[18,1961,1,"1961-03-01",null,100,9,1]];
test("new location codes, DFO abbreviations and method filtering",()=>{
  assert.deepEqual([...matchPlaces(places,"A27","inlet")].sort(),[1311,18].sort());
  assert.deepEqual([...matchPlaces(places,"all","17")],[17]);
  assert.deepEqual(filterRecords(rows,matchPlaces(places,"all",""),"2"),[rows[2]]);
});
test("marks preserve repeated spawns and undated records stay browsable",()=>{
  const marks=chartMarks(rows);assert.equal(marks.length,2);assert.equal(marks[0].count,2);
  assert.equal([...rows].sort(compareRecords).at(-1),rows[2]);
  assert.deepEqual(monthRange(marks),[7,9]);
});
test("calendar uses July through June with a leap day slot in all seasons",()=>{
  assert.equal(dayInSeason("2019-07-01"),0);assert.equal(dayInSeason("2020-06-30"),365);
  assert.equal(dayInSeason("2020-02-29")+1,dayInSeason("1961-03-01"));assert.equal(dayInSeason(null),null);
});

test("survey references and grouped starts preserve DFO spawn numbers",()=>{
  const sameDay=[17,1951,9,"1951-02-18",null,50,8,0];
  const anotherMethod=[17,1951,10,"1951-02-18",null,50,8,1];
  assert.equal(recordKey(rows[1]),"1311-1951-2");
  assert.deepEqual(recordsAtMark([...rows,sameDay,anotherMethod],rows[1]),[rows[0],rows[1],sameDay]);
  assert.deepEqual(recordsAtMark(rows,rows[2]),[]);
});

import {elapsedDays,pairKey,rulerMeasure} from "../web/model.mjs";
test("shared zero scales, full precision and exact pair identity",()=>{
  const a=[1400,2010,1,"2010-03-28","2010-04-06",350,5.125,1];
  const b=[1400,2011,2,"2011-03-28","2011-03-28",350,20.5,1];
  assert.equal(pairKey([a,b]),"1400-2010-1.1400-2011-2");
  assert.deepEqual(rulerMeasure([a,b],"width"),[{value:5.125,percent:25},{value:20.5,percent:100}]);
  assert.deepEqual(rulerMeasure([a,b],"length").map(m=>m.percent),[100,100]);
  assert.deepEqual(rulerMeasure([a,b],"days"),[{value:9,percent:100},{value:0,percent:0}]);
});
test("missing, reversed and same-day ends stay distinct",()=>{
  const row=[123,2016,1,"2016-02-28",null,50,15,1];
  const dated=end=>[...row.slice(0,4),end,...row.slice(5)];
  assert.equal(elapsedDays(row),null);
  assert.equal(elapsedDays(dated("2016-02-27")),null);
  assert.equal(elapsedDays(dated("2016-03-01")),2);
  assert.deepEqual(rulerMeasure([row,dated("2016-02-28")],"days"),[{value:null,percent:0},{value:0,percent:0}]);
});
