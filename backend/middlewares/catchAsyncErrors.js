// Passes errors from async route functions to the error handler.
module.exports = (func) => (req, res, next) =>
  Promise.resolve()
    .then(() => func(req, res, next))
    .catch(next);
