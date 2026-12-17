import { Router } from "express";
import { createGroupsController } from "../controllers/groupsController.js";

export default function groupsRoute(taskModel) {
  const router = Router();
  const controller = createGroupsController(taskModel);

  router.get("/", controller.list);
  router.post("/", controller.create);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.remove);

  return router;
}
