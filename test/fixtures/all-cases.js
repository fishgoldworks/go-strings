'use strict';

// Callable inventory; the frozen CASES object is checked separately.
module.exports = Object.assign({}, require('./public-cases.json'), require('./casing-cases.json'));
