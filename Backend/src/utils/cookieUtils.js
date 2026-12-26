const getRefreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/api/auth",
    maxAge:
      Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7) *
      24 *
      60 *
      60 *
      1000,
  };
};

module.exports = { getRefreshCookieOptions };