// Decides what to do with one tracked item after a price check.
//   'alert' - send an email
//   'reset' - price went back above the target, so the next drop should alert again
//   'none'  - nothing to do
const decideAlert = ({ price, target, lastNotified }) => {
  if (price > target) return lastNotified == null ? 'none' : 'reset';
  return lastNotified == null || price < lastNotified ? 'alert' : 'none';
};

// The higher price this one dropped from, or null if we don't know one.
const previousPrice = (price, history = []) => {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].price !== price) return history[i].price > price ? history[i].price : null;
  }
  return null;
};

module.exports = { decideAlert, previousPrice };
