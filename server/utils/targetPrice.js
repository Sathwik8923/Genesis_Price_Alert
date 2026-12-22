// A target only makes sense below today's price: at or above it the alert would fire straight away.
const targetError = (target, current) => {
  if (!Number.isFinite(target) || target <= 0) return 'Enter a valid target price';
  if (Number.isFinite(current) && target >= current) {
    return `Target price must be lower than the current price (₹${current.toLocaleString('en-IN')})`;
  }
  return null;
};

module.exports = { targetError };
