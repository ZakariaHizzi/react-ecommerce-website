import { createContext, useCallback, useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { updateMyProfile } from "../services/profile";

export const authContext = createContext();

const PROFILE_COLUMNS =
  "id, email, first_name, last_name, role, created_at, updated_at";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function getAuthErrorMessage(error) {
  const message = error?.message || "";

  if (/invalid login credentials/i.test(message)) {
    return "Incorrect email or password. Please try again.";
  }
  if (/email not confirmed/i.test(message)) {
    return "Please confirm your email address before signing in. Check your inbox for the confirmation link.";
  }
  if (/user already registered/i.test(message)) {
    return "An account with this email already exists. Try signing in.";
  }
  if (/password should be at least/i.test(message)) {
    return "Password must be at least 6 characters long.";
  }
  if (/unable to validate email address|invalid email/i.test(message)) {
    return "Please enter a valid email address.";
  }
  if (/rate limit|too many requests/i.test(message)) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  return message || "Something went wrong. Please try again.";
}

async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loadedProfileUserId, setLoadedProfileUserId] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    // Load the persisted session on first mount.
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setSessionLoading(false);
    });

    // Keep the UI in sync with sign in, sign out, token refresh, etc.
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        setUser(session?.user ?? null);
        setSessionLoading(false);
      },
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Load the profile (including role) whenever the signed-in user changes.
  const userId = user?.id ?? null;

  useEffect(() => {
    let active = true;

    if (!userId) {
      setProfile(null);
      setLoadedProfileUserId(null);
      return;
    }

    // Clear stale profile data when switching accounts, but keep the UI
    // mounted during a manual refresh for the same account.
    setProfile((current) => (loadedProfileUserId === userId ? current : null));

    fetchProfile(userId)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((error) => {
        console.error("Failed to load user profile:", error);
        // Keep an already-loaded profile if a background refresh fails.
        if (active) {
          setProfile((current) => (current?.id === userId ? current : null));
        }
      })
      .finally(() => {
        if (active) setLoadedProfileUserId(userId);
      });

    return () => {
      active = false;
    };
  }, [userId, profileRefreshKey]);

  // Pick up role changes made manually in Supabase when the tab regains focus.
  useEffect(() => {
    if (!userId) return undefined;
    const handleFocus = () => setProfileRefreshKey((key) => key + 1);
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [userId]);

  const refreshProfile = useCallback(() => {
    setProfileRefreshKey((key) => key + 1);
  }, []);

  const updateProfile = useCallback(
    async (updates) => {
      const updated = await updateMyProfile(user?.id, updates);
      setProfile(updated);
      return updated;
    },
    [user?.id],
  );

  const signup = async (email, password, userData = {}) => {
    try {
      const normalizedEmail = normalizeEmail(email);
      const firstName = String(userData.firstName || "").trim();
      const lastName = String(userData.lastName || "").trim();

      if (
        !normalizedEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ) {
        return { success: false, error: "Please enter a valid email address." };
      }
      if (!password || password.length < 6) {
        return {
          success: false,
          error: "Password must be at least 6 characters long.",
        };
      }

      // New accounts are always created as regular users. The database
      // trigger creates their profile with role = 'user'; roles can only be
      // changed manually in Supabase or by an admin on the /admin page.
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
          },
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        return { success: false, error: getAuthErrorMessage(error) };
      }

      // When email confirmation is enabled, Supabase returns an obfuscated
      // user with an empty identities list for an email that already exists.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          success: false,
          error: "An account with this email already exists. Try signing in.",
        };
      }

      // No session means the project requires email confirmation first.
      if (!data.session) {
        return {
          success: false,
          needsEmailConfirmation: true,
          error:
            "We sent a confirmation link to your email. Please confirm it, then sign in.",
        };
      }

      setUser(data.user);
      return { success: true, user: data.user };
    } catch {
      return {
        success: false,
        error:
          "Something went wrong while creating your account. Please try again.",
      };
    }
  };

  const login = async (email, password) => {
    try {
      const normalizedEmail = normalizeEmail(email);

      if (!normalizedEmail || !password) {
        return { success: false, error: "Please enter your email and password." };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        return { success: false, error: getAuthErrorMessage(error) };
      }

      // Fetch the profile before returning so the caller immediately knows
      // the user's role (e.g. to choose the post-login landing page).
      let profile = null;
      try {
        profile = await fetchProfile(data.user.id);
      } catch (profileError) {
        console.error("Failed to load user profile:", profileError);
      }

      setUser(data.user);
      setProfile(profile);
      if (profile) setLoadedProfileUserId(data.user.id);

      return { success: true, user: data.user, profile };
    } catch {
      return {
        success: false,
        error: "Something went wrong while signing in. Please try again.",
      };
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  const isAuthenticated = user !== null;
  const role = profile?.role ?? "user";
  const isAdmin = isAuthenticated && role === "admin";
  // A signed-in user is not "ready" until their profile (role) has loaded.
  const loading =
    sessionLoading || (isAuthenticated && loadedProfileUserId !== userId);

  const value = {
    user,
    profile,
    role,
    isAdmin,
    login,
    signup,
    logout,
    refreshProfile,
    updateProfile,
    isAuthenticated,
    loading,
    profileLoading: loading,
  };

  return (
    <authContext.Provider value={value}>{children}</authContext.Provider>
  );
}
