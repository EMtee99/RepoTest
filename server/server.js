import "dotenv/config";
import { createApp } from "./app.js";
import { TaskModel } from "./models/taskModel.js";

const taskModel = new TaskModel();
const app = createApp(taskModel);
const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
