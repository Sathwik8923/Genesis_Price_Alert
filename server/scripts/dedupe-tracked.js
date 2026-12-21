// Run ONCE before deploying: removes duplicate (user, product) rows so the unique index can be built.
//   node scripts/dedupe-tracked.js
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const rows = mongoose.connection.collection('trackedproducts');
  const groups = await rows
    .aggregate([
      { $sort: { _id: -1 } },
      { $group: { _id: { uid: '$uid', pid: '$pid' }, ids: { $push: '$_id' } } },
      { $match: { 'ids.1': { $exists: true } } },
    ])
    .toArray();
  const extra = groups.flatMap((g) => g.ids.slice(1)); // keep the newest
  if (extra.length) await rows.deleteMany({ _id: { $in: extra } });
  console.log(`Removed ${extra.length} duplicate row(s)`);
  await mongoose.disconnect();
})();
