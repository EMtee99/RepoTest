import "dotenv/config";
import express from "express";
import healthRoute from "./routes/health.js";

const app = express();
const port = process.env.PORT || 3001;

app.use("/api/health", healthRoute);

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
