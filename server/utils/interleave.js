// [[a1,a2,a3],[b1],[c1,c2]] -> [a1,b1,c1,a2,c2,a3]
// Takes the best match of every store first, then the 2nd best of every store, and so on.
const interleave = (lists) => {
  const out = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i += 1) {
    for (const list of lists) {
      if (list[i]) out.push(list[i]);
    }
  }
  return out;
};

module.exports = { interleave };
