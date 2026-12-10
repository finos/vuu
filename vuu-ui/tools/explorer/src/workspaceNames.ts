/**
 * A name for a copy of the workspace `name` that none of `names` has:
 * "Prices copy", then "Prices copy 2", "Prices copy 3" and so on.
 */
export const copyName = (name: string, names: Iterable<string>) => {
  const taken = new Set(names);
  let copy = `${name} copy`;
  for (let suffix = 2; taken.has(copy); suffix += 1) {
    copy = `${name} copy ${suffix}`;
  }
  return copy;
};
