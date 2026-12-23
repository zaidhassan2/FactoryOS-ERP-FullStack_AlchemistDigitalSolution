import app from "./app";

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => {
  console.log(`FactoryOS backend listening on port ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
