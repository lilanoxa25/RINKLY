import { Router } from "express";
import * as controller from "../controllers/training.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";
import {
  createTrainingSchema,
  updateTrainingSchema,
} from "../validators/ops.validators";
import { pageQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth);

router.get("/", validate({ query: pageQuerySchema }), asyncHandler(controller.list));
router.get("/:id", validate({ params: idParamSchema }), asyncHandler(controller.detail));
router.post(
  "/",
  requireRole("ADMIN", "COACH"),
  validate({ body: createTrainingSchema }),
  asyncHandler(controller.create),
);
router.patch(
  "/:id",
  requireRole("ADMIN", "COACH"),
  validate({ params: idParamSchema, body: updateTrainingSchema }),
  asyncHandler(controller.update),
);
router.post(
  "/:id/cancel",
  requireRole("ADMIN", "COACH"),
  validate({ params: idParamSchema }),
  asyncHandler(controller.cancel),
);
router.delete(
  "/:id",
  requireRole("ADMIN", "COACH"),
  validate({ params: idParamSchema }),
  asyncHandler(controller.remove),
);

export default router;
