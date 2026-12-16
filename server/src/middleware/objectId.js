const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function validateObjectId(...paramNames) {
  const names = paramNames.length > 0 ? paramNames : ['id'];
  return (req, res, next) => {
    for (const name of names) {
      const value = req.params[name];
      if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return next(
          ApiError.badRequest(`Invalid ${name}`, [
            { field: name, message: `Malformed ObjectId for parameter "${name}"` },
          ])
        );
      }
    }
    return next();
  };
}

module.exports = validateObjectId;
