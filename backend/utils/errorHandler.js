// An error we expect, with the HTTP status to answer with. "details" is added
// to the JSON answer.
class ErrorHandler extends Error {
  constructor(message, statusCode, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ErrorHandler;
