import { Router } from "express";
import * as dashboardController from "../controllers/dashboard.controller";
import * as searchController from "../controllers/search.controller";
import { asyncHandler, requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.get("/dashboard", asyncHandler(dashboardController.dashboard));
router.get("/search", asyncHandler(searchController.search));

export default router;
