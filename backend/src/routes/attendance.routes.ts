import { Router } from "express";
import * as controller from "../controllers/attendance.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";
import { markAttendanceSchema } from "../validators/ops.validators";

const router = Router();
router.use(requireAuth, requireRole("ADMIN", "COACH"));

router.get("/summary", asyncHandler(controller.summary));
router.get("/sessions", asyncHandler(controller.sessions));
router.get("/:id", validate({ params: idParamSchema }), asyncHandler(controller.sheet));
router.put(
  "/:id",
  validate({ params: idParamSchema, body: markAttendanceSchema }),
  asyncHandler(controller.mark),
);

export default router;
