import { Router } from "express";
import {
  getMe,
  loginUser,
  logoutUser,
  refreshToken,
  registerUser,
  revokeAccessToken,
  verifyOTP,
} from "../controllers/authController";
import { authMiddleware } from "../middlewares/authMiddleware";

const router = Router();

router.post("/register", registerUser);
router.post("/verify", verifyOTP);
router.post("/login", loginUser);
router.post("/refresh", refreshToken);
router.post("/revoke", authMiddleware, revokeAccessToken);
router.post("/logout", logoutUser);
router.get("/me", authMiddleware, getMe);

export default router;
