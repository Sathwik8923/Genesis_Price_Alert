// Turns "₹12,999.00", "12,999.", "Rs. 1,29,999" etc. into a whole number (rupees).
// Takes the FIRST number in the text, so "₹999 ₹1,499 (33% off)" gives 999.
const parsePrice = (text) => {
  if (text === null || text === undefined) return null;
  const match = String(text).replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const value = Math.round(parseFloat(match[0]));
  return value > 0 ? value : null;
};

module.exports = { parsePrice };
