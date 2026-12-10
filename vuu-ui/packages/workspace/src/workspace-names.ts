/**
 * A name for a new workspace that none of `names` has: Untitled, then
 * Untitled 2, Untitled 3 and so on.
 */
export const nextUntitledName = (names: Iterable<string>) => {
  const taken = new Set(names);
  let name = "Untitled";
  for (let suffix = 2; taken.has(name); suffix += 1) {
    name = `Untitled ${suffix}`;
  }
  return name;
};
