import cors from "cors";
import dotenv from "dotenv";
import express, { Request, Response } from "express";
import chatRouter from "./routes/chat";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(cors({ origin: "*" }));
app.use(express.json());

app.use(chatRouter);

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "Nazarick Backend Online" });
});

app.listen(PORT, () => {
  console.log(`Nazarick backend listening on port ${PORT}`);
});
