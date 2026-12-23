import "dotenv/config";
import app from "./app";
import { getEnv } from "./env";
import { logger } from "./lib/logger";

getEnv();

const env = getEnv();
const port = env.PORT;
const server = app.listen(port, () => {
  logger.info({ port }, "FactoryOS backend listening");
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
