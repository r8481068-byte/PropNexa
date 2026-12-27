import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";

import {
  loginUser as loginAPI,
  registerUser as registerAPI,
  logoutUser as logoutAPI,
  getUserProfile,
  refreshAccessToken,
} from "../services/authService";

import api from "../services/api";

// Create authentication context
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // Prevent duplicate initialization in development
  const initializationStarted = useRef(false);

  // Update Axios authorization header
  useEffect(() => {
    if (accessToken) {
      api.defaults.headers.common.Authorization =
        `Bearer ${accessToken}`;
    } else {
      delete api.defaults.headers.common.Authorization;
    }
  }, [accessToken]);

  // Login user
  const login = async (credentials) => {
    const data = await loginAPI(credentials);

    api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
    setAccessToken(data.accessToken);
    setUser(data.user);

    return data;
  };

  // Register user
  const register = async (userData) => {
    return await registerAPI(userData);
  };

  // Logout user
  const logout = async () => {
    try {
      await logoutAPI();
    } finally {
      setUser(null);
      setAccessToken(null);

      delete api.defaults.headers.common.Authorization;
    }
  };

  // Restore login after page refresh
  const initializeAuth = async () => {
    let nextToken = null;

    try {
      const refreshData = await refreshAccessToken();
      nextToken = refreshData.accessToken;

      // Set token before fetching profile
      api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
      setAccessToken(nextToken);
      setAuthError("");
    } catch (error) {
      const status = error.response?.status;

      // Only clear session when auth is genuinely invalid (401)
      if (status === 401) {
        setUser(null);
        setAccessToken(null);
        delete api.defaults.headers.common.Authorization;
      } else {
        setAuthError(
          error.response?.data?.message ||
            "Temporarily unable to verify your session. Please try again."
        );
      }

      setLoading(false);
      return;
    }

    try {
      const profileData = await getUserProfile();
      setUser(profileData.user);
      setAuthError("");
    } catch (error) {
      const status = error.response?.status;

      // Keep valid accessToken on transient 429/500/503/network errors and 403
      if (status === 401) {
        setUser(null);
        setAccessToken(null);
        delete api.defaults.headers.common.Authorization;
      } else {
        setAuthError(
          error.response?.data?.message ||
            "Unable to load profile details right now."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Initialize authentication once
  useEffect(() => {
    if (initializationStarted.current) return;

    initializationStarted.current = true;
    initializeAuth();
  }, []);

  // Share authentication data with components
  const value = {
    user,
    accessToken,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom authentication hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
};

export default AuthContext;
