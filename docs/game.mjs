// Standalone simulation. Player zero is the visitor. A live player's successor
// in the shuffled ring is their only valid target.
export const people = [
  { name: "Alex", clue: "Blue jacket", place: "Harbor Walk", hint: "by the water" },
  { name: "Zoe", clue: "Yellow jacket", place: "Corner Café", hint: "under a red awning" },
  { name: "Kai", clue: "Red beanie", place: "Brick Arcade", hint: "near a brick arch" },
  { name: "Jules", clue: "Pink jacket", place: "Mural Lane", hint: "by a painted wall" }
];
export const games = ["Riverside Run", "Sunset Chase", "Weekend Detectives"];
export const lobby = () => ({
  phase:"lobby", title:games[0], host:1, ring:[], out:[], log:[], photo:null,
  location:0, alert:false, reviewed:false, mistakes:0
});
export function targetOf(g, player = 0) {
  const i = g.ring.indexOf(player);
  return i < 0 || g.ring.length < 2 ? null : g.ring[(i+1)%g.ring.length];
}
export const hunter = g => g.ring.at(-1);
export const winner = g => g.ring.length === 1 ? g.ring[0] : null;
export const tagCount = (g, id) => g.log.filter(t => t.from === id && t.confirmed).length;

function shuffle(random) {
  const ids = [0,1,2,3];
  for (let i=3; i>1; i--) {
    const j = 1 + Math.floor(random()*i);
    [ids[i],ids[j]] = [ids[j],ids[i]];
  }
  return ids;
}

function pending(g, from, subject) {
  return {from, to:targetOf(g,from), subject, location:subject};
}

function resolve(g, tag, reviewer, confirmed) {
  if (!tag || reviewer !== tag.to || targetOf(g,tag.from) !== tag.to) return false;
  g.log.unshift({...tag,confirmed});
  if (confirmed) {
    g.out.push(tag.to);
    g.ring.splice(g.ring.indexOf(tag.to),1);
  }
  g.photo=null;
  g.phase = winner(g) !== null ? "finished" : g.out.includes(0) ? "spectate" : "result";
  return true;
}

// Only actions from the current screen may change the match. No timers or
// background jobs can apply a decision twice, including after a restart.
export function step(g, action, value, random = Math.random) {
  if (action === "leave") {
    Object.assign(g,lobby());
    return true;
  }
  if (g.phase === "lobby" && (action === "join" || action === "create")) {
    if (action === "create" && !games.includes(value)) return false;
    g.host = action === "join" ? 1 : 0;
    g.title = g.host === 1 ? games[0] : value;
    g.phase = "waiting";
  } else if (g.phase === "waiting" && action === "start") {
    g.ring = shuffle(random);
    g.phase = "hunt";
  } else if (g.phase === "hunt" && action === "visit" && [1,2,3].includes(value)) {
    g.location = value;
    g.phase = "camera";
  } else if (g.phase === "camera" && action === "capture") {
    g.photo = pending(g,0,g.location);
    g.phase = "preview";
  } else if (["camera","preview"].includes(g.phase) && action === "back") {
    g.photo = null;
    g.phase = "hunt";
  } else if (g.phase === "preview" && action === "send") {
    g.phase = "pending";
  } else if (g.phase === "pending" && action === "reply") {
    const hit = g.photo.subject === g.photo.to;
    if (!resolve(g,g.photo,g.photo.to,hit)) return false;
    if (!hit) g.mistakes++;
    // One mistaken incoming claim teaches review. Repeated failed attempts
    // can also let the hunter obtain an accurate picture.
    g.alert = g.phase !== "finished" && ((!g.reviewed && hit) || g.mistakes >= 2);
  } else if (g.phase === "result" && action === "continue") {
    if (g.alert) {
      g.photo = pending(g,hunter(g),g.mistakes >= 2 ? 0 : targetOf(g));
      g.phase = "incoming";
      g.alert = false;
    } else g.phase = "hunt";
  } else if (g.phase === "incoming" && ["confirm","dispute"].includes(action)) {
    if (!resolve(g,g.photo,0,action === "confirm")) return false;
    g.reviewed = true;
    g.mistakes = 0;
  } else if (g.phase === "spectate" && action === "next") {
    const from = g.ring[0], to = targetOf(g,from);
    return resolve(g,pending(g,from,to),to,true);
  } else return false;
  return true;
}
