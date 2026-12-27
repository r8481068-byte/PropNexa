const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const {
  previewComparison,
  saveComparison,
  getMyComparisons,
  getSavedComparisonById,
  updateComparison,
  deleteComparison,
} = require("../controllers/comparisonController");

const router = express.Router();

// Public preview endpoint (hydrates approved properties only)
router.post("/preview", previewComparison);

// Authenticated saved comparison endpoints (strictly owner-scoped)
router.get("/", authenticateUser, getMyComparisons);
router.post("/", authenticateUser, saveComparison);
router.get("/:id", authenticateUser, getSavedComparisonById);
router.patch("/:id", authenticateUser, updateComparison);
router.delete("/:id", authenticateUser, deleteComparison);

module.exports = router;
