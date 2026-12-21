// With the generated site running (build.bat serve) and Playwright installed:
// node --test tests/scroll.cjs
// Set BROWSER_CHANNEL=msedge to use an installed Edge instead of bundled Chromium.
const assert = require("node:assert/strict");
const {test, before, after} = require("node:test");
const {chromium} = require("playwright");

const baseURL = process.env.SITE_URL || "http://127.0.0.1:8087";

let browser;
before(async () => {
	browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL});
});
after(() => browser?.close());

async function settle(page) {
	await page.evaluate(async () => {
		for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
	});
}

async function check_position(page, id) {
	await settle(page);
	const {actual, expected} = await page.evaluate(id => {
		const target = document.getElementById(id);
		return {
			actual: target.getBoundingClientRect().top,
			expected: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
			        + parseFloat(getComputedStyle(target).scrollMarginTop),
		};
	}, id);
	assert.ok(Math.abs(actual - expected) < 1, `${id} at ${actual}px, expected ${expected}px`);
}

for (const [from, query, path, id] of [
	["/", "sort", "/core/slice/", "sort_by_constant"],
	["/core/sys/windows/", "showwindow", "/core/sys/windows/", "ShowWindow"],
]) {
	test(`search link to ${id} survives late layout`, async t => {
		const page = await browser.newPage({baseURL});
		t.after(() => page.close());
		await page.goto(from);
		await page.locator("#odin-search").fill(query);
		await page.waitForURL(from + "?q=" + query);
		const href = path + "#" + id;
		await page.locator(`#odin-search-results a[href="${href}"]`).click();
		await page.waitForURL(href);
		await check_position(page, id);

		// Replace the off-screen estimates after the initial jump has settled.
		// Don't let the browser's own scroll anchoring mask the regression.
		await page.addStyleTag({content: "html { overflow-anchor: none }"});
		await page.addStyleTag({content: ".pkg-entity { content-visibility: visible }"});
		await check_position(page, id);

		// Once the reader scrolls, later changes must not pull them back.
		const start = await page.evaluate(() => scrollY);
		await page.mouse.move(600, 300);
		await page.mouse.wheel(0, 400);
		await settle(page);
		const y = await page.evaluate(() => scrollY);
		assert.ok(y > start);
		await page.addStyleTag({content: "body { padding-bottom: 300px }"});
		await settle(page);
		assert.equal(await page.evaluate(() => scrollY), y);
	});
}

test("a fragment change starts a new alignment, reload and Back restore the reader's position", async t => {
	const page = await browser.newPage({baseURL});
	t.after(() => page.close());
	await page.goto("/core/slice/");
	assert.equal(await page.evaluate(() => document.activeElement.id), "odin-search");
	await page.locator('#TableOfContents a[href="#sort_by_constant"]').click();
	await check_position(page, "sort_by_constant");

	await page.mouse.move(600, 300);
	await page.mouse.wheel(0, 400);
	await settle(page);
	const y = await page.evaluate(() => scrollY);
	await page.reload();
	await settle(page);
	assert.equal(await page.evaluate(() => scrollY), y);
	await page.goto("/core/");
	await page.goBack();
	await settle(page);
	assert.equal(await page.evaluate(() => scrollY), y);
});
