import {games, people, targetOf, tagCount, lobby, step, winner} from "./game.mjs";

const game = lobby();
const app = document.querySelector("#app");
const dialog = document.querySelector("dialog");
const paths = {
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  back:'<path d="M20 12H4m7 7-7-7 7-7"/>',
  location:'<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  camera:'<path d="M5 6h2l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  trophy:'<path d="M6 3h12v5a6 6 0 0 1-12 0V3Zm12 2h4q0 7-5 7M6 5H2q0 7 5 7m5 2v6m-5 1h10"/>',
  shield:'<path d="M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5Z M8.5 12l2.5 2.5 5-5"/>',
  check:'<path d="M4 12l5 5L20 6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6"/>',
  send:'<path d="m3 10 18-7-7 18-3-8-8-3Zm8 3L21 3"/>',
  walk:'<path d="m3 10 18-7-7 18-3-8Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>'
};
const icon = key => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+paths[key]+'</svg>';
const face = id => '<span aria-hidden="true" class="face p'+id+'"></span>';
const nameOf = id => people[id].name;
const who = id => id === 0 ? "You" : nameOf(id);
const btn = (key,label,css="",value="") =>
  '<button class="'+css+'" data-do="'+key+'" data-value="'+value+'">'+label+'</button>';
const arrow = icon("arrow");
const stack = ids => '<span class="stack">'+ids.map(face).join("")+'</span>';
const tag = (text,css="") => '<span class="badge '+css+'">'+text+'</span>';
const eyebrow = (symbol,text) => '<div class="eyebrow">'+icon(symbol)+text+'</div>';
const shot = id => '<div class="snapshot p'+id+'" role="img" aria-label="Simulated photo of a player in a '+people[id].clue.toLowerCase()+' at '+people[id].place+'"></div>';

document.querySelector("#help").innerHTML = icon("help")+'<span>How to play</span>';
document.querySelector("#privacy").insertAdjacentHTML("afterbegin",icon("shield"));

function guide() {
  return [
    ["target","Find your target","Everyone gets a secret target. Someone else is looking for you."],
    ["camera","Snap a photo","Follow the location clue, take a simulated photo and send your tag."],
    ["trophy","Be the last one in","Your target can confirm or dispute. If confirmed, they’re out and you get their target."]
  ].map(([key,title,copy])=>'<div class="rule"><i>'+icon(key)+'</i><div><h3>'+title+'</h3><p>'+copy+'</p></div></div>').join("");
}

function cover() {
  return `<div class="cover" aria-hidden="true">
    <svg viewBox="0 0 680 300" preserveAspectRatio="xMidYMid slice" class="city">
      <defs>
        <pattern id="blocks" width="143" height="109" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <rect width="143" height="109" fill="#353b3b"/>
          <path fill="#232928" d="M2 2h57v32H2zM63 2h34v68H63zM101 2h39v68h-39zM2 38h57v32H2zM2 74h93v32H2zM99 74h41v32H99z"/>
        </pattern>
      </defs>
      <rect width="680" height="300" fill="url(#blocks)"/>
      <path d="M560-20Q545 57 598 132T590 320" stroke="#243f46" stroke-width="65" fill="none"/>
      <g fill="none" stroke="#48514e" stroke-width="7"><path d="M-20 190 185 97 352 111 690-40M10-40 153 280 688 42M390 330 220-20"/></g>
      <path d="M-8 250Q170 226 71 138T202 38L495 220Q698 244 607 107T717 68" fill="none" stroke="#d2fa58" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 9"/>
      <g fill="#c5fd48" stroke="#202923" stroke-width="4"><circle cx="79" cy="200" r="9"/><circle cx="602" cy="99" r="9"/></g>
    </svg>
    <div class="prints">${[2,1,3].map(id=>'<div class="print p'+id+'"></div>').join("")}</div>
    <div class="crosshair"><b></b><b></b><b></b><b></b></div>
  </div>`;
}

function roster() {
  const ids = [0,1,2,3].sort((a,b)=>Number(game.out.includes(a))-Number(game.out.includes(b)));
  return `<section class="panel roster"><div class="row"><h2>Players</h2>
    ${tag(game.phase==="waiting"?"4 ready":game.ring.length+" left")}</div>
    ${ids.map(id=>{
      const out = game.out.includes(id);
      const label = winner(game)===id?"Winner":out?"Out":game.phase==="waiting"?
        game.host===id?"Host":"Ready":"Active";
      return '<div class="person '+(out?"gone":"")+'">'+face(id)+
        '<b>'+nameOf(id)+(id===0?" (you)":"")+'</b><small>'+label+'</small></div>';
    }).join("")}</section>`;
}

function history() {
  if (!game.log.length) return "";
  return '<section class="panel history"><h2>Activity</h2>'+game.log.map(t =>
    '<div class="entry">'+shot(t.subject)+'<div><b>'+who(t.from)+' → '+(t.to?nameOf(t.to):"you")+
    '</b><p>'+ (t.confirmed?"Confirmed":"Disputed")+' · '+people[t.location].place+'</p></div></div>'
  ).join("")+'</section>';
}

function home(waiting) {
  const host = game.host === 0;
  const cta = waiting ? btn("start",(host?"Start game":"Ready up")+arrow) : btn("join","Join game"+arrow);
  return `<div class="heading row"><h1>${waiting?"Ready to play?":"Game lobby"}</h1>
    ${waiting?btn("leave","Leave lobby","secondary"):btn("setup",icon("plus")+"Create game","secondary")}</div>
    <div class="layout"><section class="panel hero">${cover()}
      <div class="summary">
        <div class="row">${tag(waiting?"Full squad":"Open game","live")}
        <span class="place">${icon("location")}Riverside District</span></div>
        <h2>${game.title}</h2>
        <div class="row join"><div class="participants">${stack(waiting?[0,1,2,3]:[1,2,3])}
        ${waiting?host?"You’re the host":"Zoe starts when you’re ready":"3 of 4 players"}</div>${cta}</div>
      </div></section>
      ${waiting?roster():'<section class="panel guide"><h2>How to play</h2>'+guide()+'</section>'}
    </div>`;
}

function hunt() {
  const id = targetOf(game), p = people[id];
  return `<section class="panel mission">
    ${eyebrow("target","Your secret target")}
    <div class="target">${face(id)}<div><h2>${p.name}</h2><p>${p.clue}</p></div></div>
    <div class="clue">${icon("location")}<span>Last seen <strong>${p.hint}</strong>.</span></div>
    <h3>Where will you look?</h3>
    <p>Pick a spot to open the simulated camera.</p>
    <div class="spots">${[1,2,3].map(i=>btn("visit",icon("walk")+'<span>'+people[i].place+'</span>'+icon("camera"),"spot",i)).join("")}</div>
    <p class="here">${icon("location")} You’re at ${people[game.location].place}</p></section>`;
}

function camera() {
  const live = game.phase==="camera", pending = game.phase==="pending", id = targetOf(game);
  return `<section class="panel camera">
    <div class="lens">${shot(game.location)}
      <span class="overlay">${icon("location")}${people[game.location].place}</span>
      ${live?'<div class="brackets"></div>':""}
    </div>
    <div class="pad"><div class="line">${face(id)}
      <div><h3>${pending?"Waiting for "+nameOf(id):"Target · "+nameOf(id)}</h3>
      <p>${live?"Is this your target?":pending?"Your photo is under review.":"Check your shot before sending."}</p></div></div>
      <div class="actions">${pending?btn("reply","See response"+arrow):btn("back",live?"Change spot":"Retake","secondary")+
        (live?btn("capture",icon("camera")+"Take photo"):btn("send",icon("send")+"Send tag"))}</div>
    </div></section>`;
}

function incoming() {
  const t = game.photo;
  return `<section class="panel camera"><div class="lens">${shot(t.subject)}
    <span class="overlay">${icon("location")}${people[t.location].place}</span></div>
    <div class="pad">${eyebrow("camera","Incoming tag")}
      <h2>${nameOf(t.from)} tagged you</h2>
      <p>Is that you in the photo? You’re Alex in blue. Confirming takes you out of the game.</p>
      <div class="actions">${btn("confirm","Confirm tag","secondary")}${btn("dispute","Dispute tag")}</div>
    </div></section>`;
}

function result() {
  const t = game.log[0], sent = t.from===0;
  const title = t.confirmed?"Tag confirmed":sent?"Tag disputed":"You disputed the tag";
  const copy = !sent?"You’re still in. Your target hasn’t changed.":t.confirmed?
    nameOf(t.to)+" is out. You’ve inherited their target, "+nameOf(targetOf(game))+".":
    nameOf(t.to)+" didn’t recognize themselves in the shot. You photographed "+nameOf(t.subject)+". Try a different spot.";
  return `<section class="panel result">${shot(t.subject)}
    ${eyebrow(t.confirmed?"check":"shield",people[t.subject].place)}
    <h2>${title}</h2><p>${copy}</p>
    ${game.alert?'<div class="notice">Someone tagged you, too. Check their photo.</div>':""}
    ${btn("continue",(game.alert?"Review incoming tag":t.confirmed?"See new target":"Back to hunt")+arrow)}</section>`;
}

function endCard() {
  const win = winner(game), watching = game.phase==="spectate";
  const id = watching?0:win;
  const title = watching?"You’re out":win===0?"You win!":nameOf(win)+" wins!";
  const last = game.log[0];
  const count=tagCount(game,id);
  return `<section class="panel result">${face(id)}
    ${eyebrow(watching?"users":"trophy",watching?"Spectator mode":"Last player standing")}
    <h2>${title}</h2>
    <p>${who(last.from)} tagged ${last.to===0?"you":nameOf(last.to)} at ${people[last.location].place}.
    ${watching?"Watch the rest of the match unfold.":who(id)+" made "+count+" confirmed "+(count===1?"tag.":"tags.")}</p>
    ${watching?btn("next","Watch next tag"+arrow):btn("leave","Play again"+arrow)}
  </section>`;
}

function render() {
  const phase = game.phase;
  if (phase==="lobby" || phase==="waiting") app.innerHTML=home(phase==="waiting");
  else {
    const left = phase==="hunt"?hunt():phase==="incoming"?incoming():phase==="result"?result():
      ["camera","preview","pending"].includes(phase)?camera():endCard();
    app.innerHTML = '<div class="heading row"><h1>'+game.title+'</h1>'+
      btn("exit","Leave game","plain")+'</div><div class="layout">'+left+'<aside>'+roster()+history()+'</aside></div>';
  }
  const heading = app.querySelector("h1");
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  window.scrollTo(0,0);
}

function popup(key) {
  const title = key==="exit"?"Leave this match?":key==="setup"?"Create game":"How to play";
  const contents = key==="exit" ? '<p>Your current match will be lost.</p><div class="actions">'+
    btn("close","Stay","secondary")+btn("leave","Leave game")+'</div>':key==="setup"?
    '<p>Choose a game name. Three simulated friends will join your lobby.</p>'+
    games.map(title=>btn("create",title+arrow,"spot",title)).join(""):guide()+btn("close","Got it");
  dialog.innerHTML = '<div class="row"><h2 id="dialogTitle">'+title+'</h2><button aria-label="Close" class="plain" data-do="close">'+icon("close")+'</button></div>'+contents;
  dialog.showModal();
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button[data-do]");
  if (!b || !b.isConnected) return;
  const {do:key,value}=b.dataset;
  if (["setup","exit","help"].includes(key)) return popup(key);
  if (dialog.open) dialog.close();
  if (key!=="close" && step(game,key,key==="visit"?Number(value):value)) render();
});
render();
