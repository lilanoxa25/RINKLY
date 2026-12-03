import { Router } from "express";
import * as controller from "../controllers/notification.controller";
import { asyncHandler, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";

const router = Router();
router.use(requireAuth);

router.get("/", asyncHandler(controller.list));
router.post("/read-all", asyncHandler(controller.markAllRead));
router.post("/:id/read", validate({ params: idParamSchema }), asyncHandler(controller.markRead));
router.delete("/:id", validate({ params: idParamSchema }), asyncHandler(controller.remove));

export default router;
