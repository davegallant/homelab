// Decisions of the secret subway. Pure: no Minecraft imports. Times are in ticks.
// The platform button: bring a cart, or send off the one somebody sits in
export const press = ({ carts, now, last = -Infinity }) => (now - last < 20 ? "wait" : carts.some((c) => c.ridden) ? "launch" : carts.length ? "wait" : "spawn");
export const idle = ({ ridden, emptySince, now }) => !ridden && now - emptySince >= 200;
// The hatch opens for a press from above or a rider at the top of the lift, and never closes on anybody
export const hatch = ({ open, until, now, occupied, pressed, inLift }) => (pressed || inLift ? "open" : open && now >= until && !occupied ? "close" : "keep");
export const stalled = ({ still, atStop }) => !atStop && still >= 60;
// Animals wander into carts. They neither start one nor keep it.
export const sortRiders = (list) => ({ people: list.filter((e) => e?.typeId === "minecraft:player"), others: list.filter((e) => e && e.typeId !== "minecraft:player") });
