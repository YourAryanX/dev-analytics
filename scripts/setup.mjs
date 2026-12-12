import { writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const password = () => randomBytes(24).toString("hex");
const db = password();
await writeFile(
  ".env",
  [
    "DB_PASSWORD=" + db,
    "DATABASE_URL=postgres://postgres:" + db + "@127.0.0.1:5439/postgres",
    "LOCAL_PASSWORD=" + password(),
    "APP_ORIGIN=http://localhost:3000",
    "",
  ].join("\n"),
  { flag: "wx", mode: 0o600 },
);
console.log("Created .env. Use LOCAL_PASSWORD for the local dashboard.");
