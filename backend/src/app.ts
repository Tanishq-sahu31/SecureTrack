import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRouter from "./modules/auth/auth.routes";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/v1/auth", authRouter);

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SecureTrack API is running"
  });
});

export default app;