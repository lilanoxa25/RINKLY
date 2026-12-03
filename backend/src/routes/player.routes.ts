import { Router } from "express";
import * as controller from "../controllers/player.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  createPlayerSchema,
  idParamSchema,
  updatePlayerSchema,
} from "../validators/core.validators";
import { pageQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth);

router.get("/", validate({ query: pageQuerySchema }), asyncHandler(controller.list));
router.get("/:id", validate({ params: idParamSchema }), asyncHandler(controller.detail));
router.post(
  "/",
  requireRole("ADMIN", "COACH"),
  validate({ body: createPlayerSchema }),
  asyncHandler(controller.create),
);
router.patch(
  "/:id",
  requireRole("ADMIN", "COACH"),
  validate({ params: idParamSchema, body: updatePlayerSchema }),
  asyncHandler(controller.update),
);
router.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: idParamSchema }),
  asyncHandler(controller.remove),
);

export default router;
