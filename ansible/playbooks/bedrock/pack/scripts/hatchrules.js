// When a hidden hatch opens and closes. Pure: no Minecraft imports. Times are in ticks.
// The hatch opens for a press from above or a rider at the top of the lift, and never closes on anybody
export const hatch = ({ open, until, now, occupied, pressed, inLift }) => (pressed || inLift ? "open" : open && now >= until && !occupied ? "close" : "keep");
