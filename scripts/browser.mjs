import assert from "node:assert/strict";
import { testHost, testBrowser } from "./harness.mjs";
import { devices } from "playwright";
const host = await testHost();
let browser;
try {
  browser = await testBrowser();
  const page = await browser.newPage({
      viewport: { width: 1600, height: 1500 },
      deviceScaleFactor: 1,
    }),
    errors = [];
  const dataRequests = [];
  page.on("request", (request) => {
    if (
      ["fetch", "xhr"].includes(request.resourceType()) ||
      request.method() !== "GET"
    )
      dataRequests.push(request.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(host.base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.xray?.analysis.lookThrough.total > 0);
  const go = async (id) => {
    await page
      .locator('a[href="#' + id + '"]')
      .first()
      .click();
    await page.waitForFunction(
      (id) => document.querySelector("#app").dataset.route === id,
      id,
    );
  };
  assert.equal(await page.locator(".metric").count(), 4);
  assert.ok(
    await page.evaluate(
      () =>
        Math.abs(
          xray.analysis.lookThrough.knownValue +
            xray.analysis.lookThrough.unreportedValue -
            xray.analysis.lookThrough.total,
        ) < 0.01,
    ),
  );
  await page.locator("[data-trace]").first().click();
  assert.equal(await page.locator("#trace-dialog").isVisible(), true);
  assert.ok((await page.locator(".trace-path").count()) > 1);
  await page.locator("#trace-close").click();
  await go("overlap");
  await page.locator(".overlap-matrix").waitFor({ state: "visible" });
  assert.ok(await page.locator(".overlap-matrix").isVisible());
  await page.locator("[data-pair]").first().click();
  assert.match(await page.locator(".pair-number").textContent(), /%/);
  await go("performance");
  await page.locator('[data-period="6m"]').click();
  assert.equal(await page.evaluate(() => xray.period), "6m");
  await page.locator('[data-mode="growth"]').click();
  assert.equal(await page.locator(".main-chart").count(), 1);
  await page.locator('[data-period="all"]').click();
  await page.locator("#scenario").selectOption("incomplete");
  assert.equal(await page.evaluate(() => xray.analysis.performance.twr), null);
  await go("quality");
  assert.match(
    await page.locator("#app").textContent(),
    /A flow date has no closing valuation/,
  );
  assert.match(
    await page.locator("#app").textContent(),
    /Positions and the closing valuation do not reconcile/,
  );
  await page.locator("#scenario").selectOption("balanced");
  assert.ok(
    await page.evaluate(() => xray.analysis.lookThrough.coverage > 0.9999),
  );
  await page.locator("#scenario").selectOption("overlap");
  // Invalid imports must preserve the current dataset. A successful local import never makes a request.
  await page.locator("#import-open").click();
  await page.locator("#file-positions").setInputFiles({
    name: "invalid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "positionId,instrumentId,name,kind,value,asOf\np,x,X,stock,-100,2026-11-30",
    ),
  });
  const before = await page.evaluate(() => xray.dataset.name);
  await page.locator("#import-submit").click();
  await page.waitForFunction(
    () => document.querySelector("#import-error").textContent.length > 0,
  );
  assert.ok((await page.locator("#import-error").textContent()).length);
  assert.equal(await page.evaluate(() => xray.dataset.name), before);
  await page.locator("#import-close").click();
  await page.locator("#import-open").click();
  const importData = await page.evaluate(() => ({
    ...xray.dataset,
    name: "Local import fixture",
    synthetic: false,
  }));
  await page.locator("#file-json").setInputFiles({
    name: "portfolio.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(importData)),
  });
  await page.locator("#import-submit").click();
  await page.waitForFunction(
    () => xray.dataset.name === "Local import fixture",
  );
  assert.equal(await page.locator("#data-badge").textContent(), "LOCAL INPUT");
  assert.deepEqual(dataRequests, []);
  // Privacy and injection fixture. Capture actual share-canvas strings as well as its data model.
  await page.evaluate(() => {
    const d = xray.dataset;
    d.name = "PRIVATE_OWNER_982";
    d.synthetic = false;
    d.positions[0].account = "PRIVATE_ACCOUNT_771";
    d.positions[0].name = '<img src=x onerror="window.INJECTED=true">';
    xray.loadDataset(d);
  });
  assert.equal(await page.evaluate(() => window.INJECTED), undefined);
  await page.locator("#share-open").click();
  const model = await page.evaluate(() => xray.shareCardModel());
  assert.equal("name" in model, false);
  assert.equal("total" in model, false);
  assert.equal("sectors" in model, false);
  const canvasText = await page.evaluate(() => {
    const proto = CanvasRenderingContext2D.prototype,
      old = proto.fillText,
      strings = [];
    proto.fillText = function (text, ...args) {
      strings.push(String(text));
      return old.call(this, text, ...args);
    };
    try {
      xray.renderShare();
    } finally {
      proto.fillText = old;
    }
    return strings.join("\n");
  });
  assert.equal(canvasText.includes("PRIVATE_OWNER"), false);
  assert.equal(canvasText.includes("PRIVATE_ACCOUNT"), false);
  assert.equal(canvasText.includes("₹"), false);
  const download = page.waitForEvent("download");
  await page.locator("#share-download").click();
  assert.equal(
    (await download).suggestedFilename(),
    "malkari-portfolio-xray-share.png",
  );
  await page.locator("#share-close").click();
  await page.locator("#scenario").selectOption("overlap");
  await go("exposure");
  await page.locator("#exposure-search").fill("HDFC");
  assert.equal(await page.locator("[data-trace]").count(), 1);
  await page.locator("#exposure-search").fill("");
  // Actual application screenshots for the repository. Public smoke checks do not rewrite artifacts.
  if (!process.env.DEMO_URL) {
    await go("overview");
    await page.evaluate(() =>
      document.querySelector("#toast").classList.remove("show"),
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: "demo/shots/overview-light.png" });
    await page.locator("#theme").click();
    await page.screenshot({ path: "demo/shots/overview-dark.png" });
    await page.locator("#theme").click();
    await go("overlap");
    await page.screenshot({ path: "demo/shots/fund-overlap.png" });
    await go("exposure");
    await page.locator("[data-trace]").first().click();
    await page.screenshot({ path: "demo/shots/source-trace.png" });
    await page.locator("#trace-close").click();
    await go("performance");
    await page.screenshot({ path: "demo/shots/performance.png" });
    await page.locator("#share-open").click();
    await page.screenshot({ path: "demo/shots/share-card.png" });
    await page.locator("#share-close").click();
    await page.locator("#import-open").click();
    await page.screenshot({ path: "demo/shots/local-import.png" });
    await page.locator("#import-close").click();
    await go("report");
    await page.screenshot({
      path: "demo/shots/research-report.png",
      fullPage: true,
    });
    if ((process.env.PLAYWRIGHT_BROWSER ?? "chromium") === "chromium")
      await page.pdf({
        path: "demo/shots/synthetic-research-report.pdf",
        format: "A4",
        printBackground: true,
      });
  }
  const guide = await page.goto(new URL("guide.html", host.base).href);
  assert.equal(guide.status(), 200);
  assert.ok(await page.locator("h1").count());
  assert.deepEqual(errors, []);
  for (const device of ["iPhone 13", "Pixel 7", "iPad Mini"]) {
    const context = await browser.newContext({ ...devices[device] }),
      p = await context.newPage(),
      mobileErrors = [];
    p.on("pageerror", (e) => mobileErrors.push(e.message));
    await p.goto(host.base, { waitUntil: "networkidle" });
    await p.waitForFunction(() => window.xray?.analysis.lookThrough.total > 0);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      device + " overflow",
    );
    if (device !== "iPad Mini") {
      await p.locator("#mobile-menu").tap();
    }
    await p.locator('a[href="#overlap"]').first().tap();
    await p.waitForFunction(
      () => document.querySelector("#app").dataset.route === "overlap",
    );
    assert.ok(await p.locator(".overlap-matrix").isVisible());
    if (device !== "iPad Mini") await p.locator("#mobile-menu").tap();
    await p.locator('a[href="#overview"]').first().tap();
    await p.waitForFunction(
      () => document.querySelector("#app").dataset.route === "overview",
    );
    if (device !== "iPad Mini") {
      await p.waitForFunction(
        () => !document.querySelector(".sidebar").classList.contains("open"),
      );
      await p.waitForTimeout(250); // Let the drawer finish its visible exit.
    }
    if (!process.env.DEMO_URL && device === "iPhone 13")
      await p.screenshot({ path: "demo/shots/mobile.png" });
    await p.locator("#share-open").tap();
    assert.equal(await p.locator("#share-dialog").isVisible(), true);
    await p.locator("#share-close").tap();
    await p.setViewportSize({
      width: devices[device].viewport.height,
      height: devices[device].viewport.width,
    });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(mobileErrors, []);
    await context.close();
    console.log(device + ": responsive navigation and analysis passed.");
  }
  console.log(
    "Browser checks passed: source traces, overlap, performance windows, incomplete data, local import rejection, private share card, escaping, downloads and mobile.",
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await host.close();
}
