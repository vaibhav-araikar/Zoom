import { User } from "../models/user.model.js";

// 5 minutes inactivity timeout
export const SESSION_TIMEOUT = 5 * 60 * 1000;

// Check whether token is still valid
export const findValidSession = async (token) => {
  if (typeof token !== "string" || !token.trim()) {
    return null;
  }

  return User.findOne({
    token,
    tokenExpiresAt: {
      $gt: new Date(),
    },
  }).select("_id tokenExpiresAt");
};

// Extend only a valid session
export const touchSession = async (token) => {
  if (typeof token !== "string" || !token.trim()) {
    return null;
  }

  const now = new Date();

  return User.findOneAndUpdate(
    {
      token,
      tokenExpiresAt: {
        $gt: now,
      },
    },
    {
      $max: {
        tokenExpiresAt: new Date(now.getTime() + SESSION_TIMEOUT),
      },
    },
    {
      new: true,
    },
  ).select("_id tokenExpiresAt");
};

// Protect authenticated API requests
export const requireLiveSession = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    const bearerToken =
      typeof authorization === "string" && authorization.startsWith("Bearer ")
        ? authorization.slice(7).trim()
        : undefined;

    // Support existing header, query and body token formats
    const tokens = [bearerToken, req.body?.token, req.query?.token].filter(
      (token) => token !== undefined,
    );

    if (
      !tokens.length ||
      tokens.some(
        (token) =>
          typeof token !== "string" || !token.trim() || token !== tokens[0],
      )
    ) {
      return res.status(401).json({
        message: "Invalid login session",
      });
    }

    const token = tokens[0];

    const session = await findValidSession(token);

    if (!session) {
      return res.status(401).json({
        message: "Session expired. Please sign in again.",
      });
    }

    req.sessionToken = token;
    req.sessionUser = session;

    next();
  } catch (error) {
    console.error("Session verification error:", error.message);

    return res.status(500).json({
      message: "Unable to verify session",
    });
  }
};
