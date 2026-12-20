import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config();

const url = process.env.DB_URL;
if (!url) {
  throw new Error("DB_URL is not set. Copy .env.example to .env first.");
}

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: { url },
});
