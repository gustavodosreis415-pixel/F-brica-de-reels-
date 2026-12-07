import type { NextConfig } from "next";

// SPACE_EXPORT=1 → web estática para el Space Gradio/ZeroGPU (scripts/build-space.sh).
const spaceExport = process.env.SPACE_EXPORT === "1";

const nextConfig: NextConfig = {
  output: spaceExport ? "export" : "standalone",
  outputFileTracingRoot: import.meta.dirname,
  // El motor TTS usa binarios nativos (onnxruntime-node): no se empaquetan.
  // onnxruntime-node carga su binario nativo en ejecución: hay que copiarlo a mano al standalone.
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/onnxruntime-node/**", "./node_modules/onnxruntime-common/**"],
  },
  outputFileTracingExcludes: {
    "/**": ["./.models/**", "./tests/**", "./scripts/**"],
  },
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
