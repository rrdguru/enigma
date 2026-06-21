import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import participantsRouter from "./participants";
import roundsRouter from "./rounds";
import interventionsRouter from "./interventions";
import simulationRouter from "./simulation";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(participantsRouter);
router.use(roundsRouter);
router.use(interventionsRouter);
router.use(simulationRouter);
router.use(adminRouter);

export default router;
