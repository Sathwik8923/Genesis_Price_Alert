const schedule = require('node-schedule');
const runPriceCheck = require('./runPriceCheck');

// every 30 minutes (minute 0 and 30)
const startCron = () => schedule.scheduleJob('0,30 * * * *', runPriceCheck);

module.exports = startCron;
