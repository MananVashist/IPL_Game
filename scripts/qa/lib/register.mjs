// scripts/qa/lib/register.mjs — preloaded via `node --import` so the
// extensionless-import resolver is active before run.mjs loads any app module.
import { register } from "node:module";
register("./loader.mjs", import.meta.url);
