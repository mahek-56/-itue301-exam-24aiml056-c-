const errorHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  // Mongoose ValidationError
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.length > 0 ? messages.join(". ") : "Validation failed."
    });
  }

  // Mongoose CastError (invalid ObjectId, date, or number cast)
  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid format for field '${err.path || "parameter"}'.`
    });
  }

  // MongoDB Duplicate Key Error (11000)
  if (err.code === 11000) {
    const keyPattern = err.keyPattern || {};
    let message = "A record with the same unique identifier already exists.";

    if (keyPattern.email) {
      message = "An account with this email address already exists.";
    } else if (keyPattern.doctorId && keyPattern.date && keyPattern.timeSlot) {
      message =
        "This time slot is already booked for the selected doctor. Please choose another slot.";
    } else if (keyPattern.appointmentNo) {
      message = "Appointment number conflict. Please retry booking.";
    } else if (keyPattern.userId) {
      message = "This user account is already linked to a doctor profile.";
    }

    return res.status(409).json({
      success: false,
      message
    });
  }

  // JWT Errors
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return res.status(401).json({
      success: false,
      message: "Authentication token is invalid or has expired."
    });
  }

  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON in request body."
    });
  }

  // Explicit operational error
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message || "Request failed."
    });
  }

  console.error("Unhandled server error:", err.message);
  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred. Please try again later."
  });
};

module.exports = errorHandler;
