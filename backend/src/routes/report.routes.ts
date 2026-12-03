import { Router } from "express";
import * as controller from "../controllers/report.controller";
import { asyncHandler, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { reportQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth);

router.get("/export", validate({ query: reportQuerySchema }), asyncHandler(controller.download));

export default router;
