const express = require("express");
const {
  getEstimationForProperty,
  estimateCustomProperty,
} = require("../controllers/estimationController");

const router = express.Router();

router.get("/property/:propertyId", getEstimationForProperty);
router.post("/estimate", estimateCustomProperty);

module.exports = router;
