# Millie's Adventures

An original dinosaur game for the iPad, for ages 5–8. Lead your dinosaur around, collect eggs that hatch into a line of babies, and bump into smaller packs to win their babies. Grow from a baby dino to a raptor, a T. rex and finally a dragon across twelve levels in the jungle, the desert, the volcano and the snowy mountains. Each level is a little harder than the last.

- Play: open the GitHub Pages address in Safari on the iPad, then Share → Add to Home Screen. After the first visit it works offline.
- Steer: hold a finger on the screen and the dinosaur runs toward it (arrow keys on a computer).
- Grown-ups: press and hold the top-left corner of the title screen for 3 seconds to unlock levels or reset progress.

No ads, purchases, accounts or tracking. Progress is saved only on the device.

Everything is drawn and played in code (`game.js`): there are no image or sound files besides the Home Screen icon, which the game draws too (`index.html#icon`).

When you change a file, bump `CACHE` in `sw.js` so Home Screen copies pick up the new version.
