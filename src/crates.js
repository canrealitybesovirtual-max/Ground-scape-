// Loot containers, placed by hand. One line each:
//   { kind: 'crate', x: 0, z: 0, ry: 0 },
// kind: crate · bag · cabinet · medbox · milbox · safe · armory (what it holds comes from items.js BOXES / POOLS)
// y: only for crates below the forest floor (bunkers); F8 adds it there
// pool: optional loot table instead of the kind's own (low, mid, med, mil, high)
// items: optional fixed items in its first fill, e.g. ['keyGen'] (the yard generator shed key)
// In game press F8 where a crate should go: the line for that spot (facing your way) is copied and shown.
export const CRATES = [
];
