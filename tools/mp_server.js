/* test server: short race lead-in, no minimum race time (so automated tests can finish a race in seconds) */
const { start } = require('../server/server.js');
start(+process.env.PORT || 8791, '127.0.0.1', { raceLead: 4000, minFin: 0, finGrace: 9000 }).then(() => console.log('test server up'));
