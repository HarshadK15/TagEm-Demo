import test from "node:test";
import assert from "node:assert/strict";
import {games, hunter, lobby, step, targetOf, tagCount, winner} from "../docs/game.mjs";

function play(g, ...actions) {
  for(const action of actions) {
    const ok = typeof action==="number" ? step(g,"visit",action) : step(g,action);
    assert.ok(ok,"Unexpected "+action+" in "+g.phase);
  }
}
function start(random = ()=>0.9) {
  const g = lobby();
  play(g,"join");
  assert.equal(g.host,1);
  assert.ok(step(g,"start",null,random));
  return g;
}
function submit(g,place) {
  play(g,place,"capture","send","reply");
}
test("hosting uses a preset title, and leaving clears all state",()=>{
  const g=lobby();
  assert.ok(!step(g,"create","unknown"));
  assert.ok(step(g,"create",games[2]));
  assert.equal(g.title,games[2]);
  assert.equal(g.host,0);
  play(g,"start",2,"capture","send","leave");
  assert.deepEqual(g,lobby());
  assert.ok(!step(g,"reply"));
});
test("all six target rings allow victory and only confirmed tags transfer a target",()=>{
  const seen = new Set();
  for (const a of [0,0.4,0.9]) for (const b of [0,0.9]) {
    const seed=[a,b];
    const g=start(()=>seed.shift());
    seen.add(g.ring.join());
    const [me,first,second,last] = g.ring;
    assert.equal(me,0);
    assert.equal(targetOf(g,last),0);
    submit(g,first);
    assert.equal(targetOf(g),second);
    assert.equal(targetOf(g,first),null);
    play(g,"continue");
    assert.equal(g.phase,"incoming");
    assert.equal(g.photo.from,last);
    assert.notEqual(g.photo.subject,0);
    play(g,"dispute","continue");
    assert.equal(targetOf(g),second);
    submit(g,second);
    play(g,"continue");
    submit(g,last);
    assert.equal(winner(g),0);
    assert.equal(tagCount(g,0),3);
    assert.equal(targetOf(g),null);
    assert.equal(g.phase,"finished");
    assert.ok(!step(g,"reply"));
    play(g,"leave");
    assert.deepEqual(g,lobby());
  }
  assert.equal(seen.size,6);
});
test("retakes discard the photo and wrong subjects do not eliminate anyone",()=>{
  const g=start();
  play(g,2,"capture","back");
  assert.equal(g.photo,null);
  assert.ok(!step(g,"send"));
  submit(g,3);
  assert.deepEqual(g.ring,[0,1,2,3]);
  assert.equal(g.log[0].confirmed,false);
  assert.equal(tagCount(g,0),0);
  assert.equal(g.alert,false);
  play(g,"continue");
  submit(g,1);
  assert.equal(tagCount(g,0),1);
});
test("a hunter catches the visitor after two misses and the match finishes in spectator mode",()=>{
  const g=start();
  for (const place of [2,3]) {
    submit(g,place);
    play(g,"continue");
  }
  assert.equal(g.photo.subject,0);
  const from=hunter(g);
  play(g,"confirm");
  assert.equal(g.phase,"spectate");
  assert.equal(targetOf(g,from),1);
  assert.ok(!step(g,"confirm"));
  assert.ok(!step(g,"visit",1));
  play(g,"next","next");
  assert.equal(g.phase,"finished");
  assert.equal(winner(g),1);
  assert.equal(g.out.length,3);
});
test("no duplicate sends, wrong reviewer, or stale confirmation",()=>{
  const g=start();
  assert.ok(!step(g,"visit",4));
  play(g,1,"capture","send");
  for (const action of ["confirm","dispute","send","back","capture"]) assert.ok(!step(g,action));
  play(g,"reply");
  assert.ok(!step(g,"reply"));
  play(g,"continue","confirm","next");
  assert.equal(winner(g),2);
  assert.ok(!step(g,"next"));
});
