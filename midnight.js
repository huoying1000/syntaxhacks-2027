// Fictional rehearsal shared by the live demo and the command-line examples.
(function (root) {
  "use strict";
  function show(blocked = false) {
    const cues = [
      // name, owner, original minutes, minimum minutes, retention priority
      ["Doors", "House", 8, 4, 1],
      ["Opening band", "Audio", 12, 8, 2],
      ["Short film", "Projection", 15, 15, 3],
      ["Director Q&A", "Moderator", 10, 4, 3],
      ["Scene breakdown", "Stage", 9, 5, 1],
      ["Audience game", "Host", 8, 3, 1],
      ["Closing credits", "Projection", 6, 4, 2]
    ].map(([name, owner, length, min, priority], i) =>
      ({ name, owner, length, min, priority, locked: blocked && (i === 3 || i === 5) }));
    return {
      name: blocked ? "Two protected acts" : "Midnight screening",
      demo: true, start: 23 * 60 + 32, stop: 24 * 60 + 40, next: 2, delay: 10, cues
    };
  }
  const api = { show };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Midnight = api;
})(globalThis);
