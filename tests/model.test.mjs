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
