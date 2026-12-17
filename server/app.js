import express from "express";
import groupsRoute from "./routes/groups.js";
import healthRoute from "./routes/health.js";
import tasksRoute from "./routes/tasks.js";

export function createApp(taskModel) {
  const app = express();

  app.use(express.json());
  app.use("/api/health", healthRoute);
  app.use("/api/groups", groupsRoute(taskModel));
  app.use("/api/tasks", tasksRoute(taskModel));
  app.use((error, _request, response, _next) => {
    const status = error.status || 500;
    const message = status < 500 ? error.message : "Internal server error";
    response.status(status).json({ error: message });
  });

  return app;
}
