// src/utils/logoutHelper.js
import { removeToken } from "../services/tokenService";

export const forceLogout = () => {
  try {
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    localStorage.removeItem("userRole");
    sessionStorage.removeItem("user_sub_cache");
    sessionStorage.removeItem("sub_checked");
    removeToken();
    window.location.href = "/";
  } catch (err) {
    console.error("Force logout error:", err);
  }
};
