import { Router } from "express";
import * as controller from "../controllers/stats.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";
import { createStatRecordSchema } from "../validators/ops.validators";
import { statsQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth);

router.get("/", validate({ query: statsQuerySchema }), asyncHandler(controller.leaderboard));
router.get("/standings", asyncHandler(controller.standings));
router.post(
  "/records",
  requireRole("ADMIN", "COACH"),
  validate({ body: createStatRecordSchema }),
  asyncHandler(controller.saveRecord),
);
router.get(
  "/players/:id/history",
  validate({ params: idParamSchema }),
  asyncHandler(controller.playerHistory),
);

export default router;
