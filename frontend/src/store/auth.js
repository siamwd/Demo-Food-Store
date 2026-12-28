import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAuth = create(
  persist(
    (set) => ({
      user: null,
      access: null,
      refresh: null,
      login: ({ user, access, refresh }) => set({ user, access, refresh }),
      setTokens: (access, refresh) => set({ access, refresh }),
      setUser: (user) => set({ user }),
      logout: () => set({ user: null, access: null, refresh: null }),
    }),
    { name: "bhoj-auth" }
  )
);

export const homeFor = (role) =>
  ({ admin: "/admin", branch_manager: "/branch", rider: "/rider" })[role] || "/";
