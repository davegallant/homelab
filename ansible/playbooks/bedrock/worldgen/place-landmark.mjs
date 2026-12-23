// Prints the console commands that build a landmark: node place-landmark.mjs torii (see README.md)
import { LANDMARKS, boxes, bounds } from "./landmarks.mjs";
const l = LANDMARKS[process.argv[2]]; if (!l) throw new Error(`pick one of ${Object.keys(LANDMARKS)}`);
const block = (b) => { const [id, st] = b.split("|"); return st ? `${id} [${st.split(",").map((kv) => { const [k, v] = kv.split("="); return `"${k}"=${/^(true|false|\d+)$/.test(v) ? v : `"${v}"`}`; }).join(",")}]` : id; };
const { min, max } = bounds(l.cells);
console.log(`tickingarea add ${min.join(" ")} ${max.join(" ")} landmark`);
for (const [x1, y1, z1, x2, y2, z2, b] of boxes(l.cells)) console.log(`fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${block(b)}`);
console.log("tickingarea remove landmark");
