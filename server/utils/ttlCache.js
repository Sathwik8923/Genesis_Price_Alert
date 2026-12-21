// Small in-memory cache. Concurrent requests for the same key share one run.
const createCache = ({ ttlMs, max = 200, shouldCache = () => true }) => {
  const entries = new Map();
  return (key, load) => {
    const hit = entries.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const entry = { expires: Infinity };
    entry.value = Promise.resolve()
      .then(load)
      .then((result) => {
        if (shouldCache(result)) entry.expires = Date.now() + ttlMs;
        else entries.delete(key);
        return result;
      })
      .catch((err) => {
        entries.delete(key);
        throw err;
      });
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > max) entries.delete(entries.keys().next().value);
    return entry.value;
  };
};

module.exports = { createCache };
