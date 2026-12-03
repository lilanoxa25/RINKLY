import { Router } from "express";
import * as controller from "../controllers/finance.controller";
import { asyncHandler, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../validators/core.validators";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "../validators/ops.validators";
import { financeQuerySchema } from "../validators/query.validators";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", validate({ query: financeQuerySchema }), asyncHandler(controller.list));
router.get("/overview", asyncHandler(controller.overview));
router.post("/", validate({ body: createTransactionSchema }), asyncHandler(controller.create));
router.patch(
  "/:id",
  validate({ params: idParamSchema, body: updateTransactionSchema }),
  asyncHandler(controller.update),
);
router.delete(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(controller.remove),
);

export default router;
