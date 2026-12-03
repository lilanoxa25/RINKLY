import { Router } from "express";
import * as controller from "../controllers/coach.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  coachTeamsSchema,
  createCoachSchema,
  idParamSchema,
  updateCoachSchema,
} from "../validators/core.validators";
import { pageQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth, requireRole("ADMIN", "COACH"));

router.get("/", validate({ query: pageQuerySchema }), asyncHandler(controller.list));
router.get("/:id", validate({ params: idParamSchema }), asyncHandler(controller.detail));
router.post("/", validate({ body: createCoachSchema }), asyncHandler(controller.create));
router.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateCoachSchema }),
  asyncHandler(controller.update),
);
router.put(
  "/:id/teams",
  validate({ params: idParamSchema, body: coachTeamsSchema }),
  asyncHandler(controller.assignTeams),
);
router.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: idParamSchema }),
  asyncHandler(controller.remove),
);

export default router;
