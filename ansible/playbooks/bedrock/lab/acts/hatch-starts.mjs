// Where to let the player join to test each hidden exit with acts/hatches.mjs
import { FLOOR, HATCHES } from "../../pack/scripts/hatches.js";
for (const [id, h] of Object.entries(HATCHES)) console.log(id, h.lift.x + 0.5, FLOOR + 1, h.lift.z + 2 * h.side + 0.5);
