import { Router } from "express";
import * as controller from "../controllers/auth.controller";
import { asyncHandler } from "../middleware/auth";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { authLimiter, recoveryLimiter } from "../middleware/rate-limit";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "../validators/auth.validators";

const router = Router();

router.post("/register", authLimiter, validate({ body: registerSchema }), asyncHandler(controller.register));
router.post("/login", authLimiter, validate({ body: loginSchema }), asyncHandler(controller.login));
router.post("/logout", asyncHandler(controller.logout));
router.get("/me", requireAuth, asyncHandler(controller.me));
router.patch(
  "/profile",
  requireAuth,
  validate({ body: updateProfileSchema }),
  asyncHandler(controller.updateProfile),
);
router.post(
  "/change-password",
  requireAuth,
  validate({ body: changePasswordSchema }),
  asyncHandler(controller.changePassword),
);
router.post(
  "/forgot-password",
  recoveryLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(controller.forgotPassword),
);
router.post(
  "/reset-password",
  authLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(controller.resetPassword),
);

export default router;
