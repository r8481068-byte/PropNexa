const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const {
  getFavorites,
  addFavorite,
  removeFavorite,
} = require("../controllers/favoriteController");

const router = express.Router();

// All favorites endpoints require authentication
router.use(authenticateUser);

router.get("/", getFavorites);
router.post("/", addFavorite);
router.delete("/:propertyId", removeFavorite);

module.exports = router;
