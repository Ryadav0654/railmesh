import express, { type Express, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import { config } from "./config";
import { connectKafkaProducer } from "./config/kafka";
import logger from "./config/logger";
import { corsMiddleware } from "./middlewares/corsMiddleware";
import { errorHandler, notFoundMiddleware } from "./middlewares/errorMiddleware";
import { reqLogger } from "./middlewares/reqMiddleware";
import authRouter from "./routes/authRoute";

const app: Express = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(corsMiddleware);
app.use(reqLogger);

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({ message: "Hello from user-service!" });
});

app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/v1/auth", authRouter);

app.use(notFoundMiddleware);
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectKafkaProducer();
    app.listen(config.PORT, () => {
      logger.info(
        `${config.SERVICE_NAME} is running on http://localhost:${config.PORT}`,
      );
    });
  } catch (error) {
    console.error("Error starting server:", error);
    process.exit(1);
  }
};

void startServer();
