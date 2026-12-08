const NodeCache = require("node-cache");

const cache = new NodeCache({
  stdTTL: 60
});

const CACHE_KEYS = {
  DOCTORS_ALL: "doctors:all"
};

module.exports = {
  cache,
  CACHE_KEYS
};
