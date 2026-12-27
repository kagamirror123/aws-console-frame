// ビルドした manifest を固定する。権限や対象ページが、気づかないうちに増えていないかを見る
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const manifest = JSON.parse(readFileSync(".output/chrome-mv3/manifest.json", "utf8"));

test("常に動くのは AWS コンソールのページだけで、ポータルは望む人だけの許可にする", () => {
  expect(manifest).toMatchObject({
    manifest_version: 3,
    permissions: ["storage", "activeTab", "scripting"],
    optional_host_permissions: ["https://*.awsapps.com/*", "https://*.app.aws/*"],
  });
  expect(manifest).not.toHaveProperty("host_permissions");
  expect(manifest).not.toHaveProperty("optional_permissions");
  expect(manifest).not.toHaveProperty("web_accessible_resources");
  expect(manifest.content_scripts).toHaveLength(1);
  expect(manifest.content_scripts[0].matches).toEqual(["https://*.console.aws.amazon.com/*"]);
});
