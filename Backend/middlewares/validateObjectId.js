// Rejects malformed MongoDB ids in route params (e.g. /api/leads/abc) with a
// safe 400 before any query runs, so no CastError (500) or internal detail
// leaks. Valid-but-missing ids still reach the handler and its 404.
import mongoose from "mongoose";

export const INVALID_ID = { success: false, message: "Invalid record ID" };

const validateObjectId = (req, res, next) => {
  for (const value of Object.values(req.params || {})) {
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return res.status(400).json(INVALID_ID);
    }
  }
  return next();
};

export default validateObjectId;
