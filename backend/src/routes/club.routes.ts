import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/club.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";
import { updateClubSchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth);

router.get("/", asyncHandler(controller.get));
router.patch(
  "/",
  requireRole("ADMIN"),
  validate({ body: updateClubSchema }),
  asyncHandler(controller.update),
);
router.get("/members", requireRole("ADMIN"), asyncHandler(controller.members));
router.patch(
  "/members/:id",
  requireRole("ADMIN"),
  validate({
    params: idParamSchema,
    body: z.object({ role: z.enum(["OWNER", "ADMIN", "COACH", "PLAYER"]) }),
  }),
  asyncHandler(controller.updateMemberRole),
);

export default router;
