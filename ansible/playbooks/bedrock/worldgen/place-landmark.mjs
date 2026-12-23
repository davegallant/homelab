// Prints the console commands that build a landmark: node place-landmark.mjs torii (see README.md)
import { design } from "./designs.mjs";
const { boxes, areas } = design(process.argv[2]);
const block = (b) => { const [id, st] = b.split("|"); return st ? `${id} [${st.split(",").map((kv) => { const [k, v] = kv.split("="); return `"${k}"=${/^(true|false|\d+)$/.test(v) ? v : `"${v}"`}`; }).join(",")}]` : id; };
areas.forEach(([x1, z1, x2, z2], i) => console.log(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} landmark${i} true`));
for (const [x1, y1, z1, x2, y2, z2, b] of boxes) console.log(`fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${block(b)}`);
areas.forEach((_, i) => console.log(`tickingarea remove landmark${i}`));
