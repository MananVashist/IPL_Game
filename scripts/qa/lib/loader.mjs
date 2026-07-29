// scripts/qa/lib/loader.mjs
// The app source uses Vite-style extensionless imports ("./EngineUtils"), which
// Node's ESM resolver rejects. This hook retries with the extensions Vite would
// have tried, so the QA checks can import the real modules with no build step
// and no duplicated copy of the logic.
const EXTENSIONS = [".js", ".mjs", ".jsx", "/index.js", "/index.mjs"];

export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    if (err.code !== "ERR_MODULE_NOT_FOUND" && err.code !== "ERR_UNSUPPORTED_DIR_IMPORT") throw err;
    if (!specifier.startsWith(".") && !specifier.startsWith("/")) throw err;
    for (const ext of EXTENSIONS) {
      try {
        return await next(specifier + ext, context);
      } catch { /* try the next extension */ }
    }
    throw err;
  }
}
