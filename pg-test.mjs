import { PGlite } from "@electric-sql/pglite";
import { postgresApp } from "./postgres.js";
import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const client = new PGlite();
client.connect = async () => client;
client.release = () => {};
process.env.OWNER_SETUP_CODE = randomUUID();
writeFileSync(
  join(process.env.DATA_DIR, "owner-setup.txt"),
  process.env.OWNER_SETUP_CODE,
);
const app = await postgresApp(client, false);
app.listen(+process.env.PORT, "localhost", () => console.log("Ready"));
