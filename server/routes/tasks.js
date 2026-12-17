import { Router } from "express";
import { createTasksController } from "../controllers/tasksController.js";

export default function tasksRoute(taskModel) {
  const router = Router();
  const controller = createTasksController(taskModel);

  router.get("/", controller.list);
  router.post("/", controller.create);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.remove);

  return router;
}
