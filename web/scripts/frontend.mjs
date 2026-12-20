import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { learnerLessons } from "./web-lessons.mjs";

const liveSlugs = [
  "struts2-s2-045",
  "log4j-cve-2021-44228",
  "nextjs-cve-2025-29927",
  "spring-cve-2022-22965",
  "spring-cve-2022-22947",
];

export async function liveLessons() {
  return Promise.all(
    liveSlugs.map(async (slug) => {
      const source = new URL("../../lessons/live-" + slug + ".json", import.meta.url);
      const lesson = JSON.parse(await readFile(source, "utf8"));
      if (
        lesson.metadata.id !== "web-live/" + slug ||
        lesson.spec.labs.length !== 1 ||
        lesson.spec.labs[0].labId !== "reprokit/" + slug
      )
        throw new Error("対象製品LessonとLabの対応が不正です " + slug);
      // 講師用の回答例と評価基準は受講者向けのバンドルへ含めない。
      return {
        apiVersion: lesson.apiVersion,
        kind: lesson.kind,
        metadata: lesson.metadata,
        spec: {
          ...lesson.spec,
          steps: lesson.spec.steps.map(({ hints, ...step }) => ({
            ...step,
            hintCount: hints.length,
          })),
          assessment: lesson.spec.assessment.map(({ id, question }) => ({ id, question })),
        },
      };
    }),
  );
}

export async function buildFrontend({ write = true, logLevel } = {}) {
  await build({
    entryPoints: {
      app: new URL("../src/learner/main.tsx", import.meta.url).pathname,
      runner: new URL("../src/runner/main.ts", import.meta.url).pathname,
      admin: new URL("../src/admin/main.ts", import.meta.url).pathname,
    },
    outdir: new URL("../generated/", import.meta.url).pathname,
    write,
    logLevel,
    bundle: true,
    minify: true,
    format: "esm",
    jsx: "automatic",
    loader: { ".woff": "file", ".woff2": "file" },
    define: {
      "process.env.NODE_ENV": '"production"',
      __REPROKIT_WEB_LESSONS__: JSON.stringify(await learnerLessons()),
      __REPROKIT_LIVE_LESSONS__: JSON.stringify(await liveLessons()),
    },
    plugins: [
      {
        name: "tailwindcss",
        setup(builder) {
          // 開発配信・静的ビルド・lintで同じCSS変換を使う。
          builder.onLoad({ filter: /\/src\/.*\.css$/ }, async ({ path }) => {
            const source = await readFile(path, "utf8");
            const result = await postcss([tailwindcss({ optimize: false })]).process(source, {
              from: path,
            });
            return { contents: result.css, loader: "css", resolveDir: dirname(path) };
          });
        },
      },
    ],
  });
}
