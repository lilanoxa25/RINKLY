import { Router } from "express";
import authRoutes from "./auth.routes";
import teamRoutes from "./team.routes";
import playerRoutes from "./player.routes";
import coachRoutes from "./coach.routes";
import trainingRoutes from "./training.routes";
import matchRoutes from "./match.routes";
import attendanceRoutes from "./attendance.routes";
import statsRoutes from "./stats.routes";
import financeRoutes from "./finance.routes";
import reportRoutes from "./report.routes";
import notificationRoutes from "./notification.routes";
import clubRoutes from "./club.routes";
import miscRoutes from "./misc.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/", miscRoutes);
router.use("/teams", teamRoutes);
router.use("/players", playerRoutes);
router.use("/coaches", coachRoutes);
router.use("/trainings", trainingRoutes);
router.use("/matches", matchRoutes);
router.use("/attendance", attendanceRoutes);
router.use("/stats", statsRoutes);
router.use("/finance", financeRoutes);
router.use("/reports", reportRoutes);
router.use("/notifications", notificationRoutes);
router.use("/club", clubRoutes);

export default router;
