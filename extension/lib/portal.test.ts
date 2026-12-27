import { expect, test } from "vitest";
import { isPortal, isPortalOrigin, portalOrigin } from "./portal";

test.each([
  ["https://d-1234567890.awsapps.com/start", true],
  ["https://example.awsapps.com/start/#/?tab=accounts", true],
  ["https://ssoins-1234567890abcdef.portal.us-east-1.app.aws/", true],
  ["https://example.awsapps.com/mail", false],
  ["https://example.awsapps.com/started", false],
  ["https://other.us-east-1.app.aws/", false],
  ["https://us-west-2.console.aws.amazon.com/lambda/home", false],
  ["https://awsapps.com.example.com/start", false],
  ["http://example.awsapps.com/start", false],
  ["chrome://extensions/", false],
  [undefined, false],
])("%s はポータルか: %s", (url, expected) => {
  expect(isPortal(url)).toBe(expected);
});

test("許可は、そのポータル1つだけを求め、コンソールの許可とは区別する", () => {
  const origin = portalOrigin("https://example.awsapps.com/start/#/");
  expect(origin).toBe("https://example.awsapps.com/*");
  expect(isPortalOrigin(origin)).toBe(true);
  expect(isPortalOrigin("https://*.app.aws/*")).toBe(true);
  expect(isPortalOrigin("https://*.console.aws.amazon.com/*")).toBe(false);
});
