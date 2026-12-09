import { Router } from "express";
import * as dashboardController from "../controllers/dashboard.controller";
import * as searchController from "../controllers/search.controller";
import * as pulseController from "../controllers/pulse.controller";
import { asyncHandler, requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.get("/dashboard", asyncHandler(dashboardController.dashboard));
router.get("/search", asyncHandler(searchController.search));
router.get("/pulse", asyncHandler(pulseController.pulse));
router.get("/pulse/weekly", asyncHandler(pulseController.weekly));

export default router;
