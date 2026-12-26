
const normalizePropertyData = (req, res, next) => {
  try {
    // Convert amenities string into an array
    if (typeof req.body.amenities === "string") {
      req.body.amenities = JSON.parse(req.body.amenities);
    }

    // Read coordinates from Postman form-data
    const longitude = req.body["location.coordinates[0]"];
    const latitude = req.body["location.coordinates[1]"];

    if (longitude !== undefined && latitude !== undefined) {
      req.body.location = {
        type: "Point",
        coordinates: [Number(longitude), Number(latitude)],
      };

      // Remove original form-data keys
      delete req.body["location.coordinates[0]"];
      delete req.body["location.coordinates[1]"];
    }

    next();
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid form-data format",
    });
  }
};

module.exports = normalizePropertyData;
