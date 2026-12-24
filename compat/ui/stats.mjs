/**
 * The page "Reading Stats" (docs/rewrite/phase-5-popups-and-stats.md), on a
 * day that stays the same: Sunday, 15 March 2026.
 */
import { key } from "./library.mjs";
import { measure } from "./looks.mjs";

const TODAY = "2026-03-15T12:00:00Z";
const day = (back) => new Date(Date.parse(TODAY) - back * 86400000).toISOString().slice(0, 10);
/** 420 days with gaps, twelve books, and one that is gone from the library. */
const STATS = Object.fromEntries(Array.from({ length: 420 }, (_, i) => i).filter((i) => i % 11 !== 10 && (i < 40 || i > 44)).map((i) => [day(i), [`${key(1 + (i % 12))}-${60 + ((i * 97) % 3600)}`, ...(i % 3 === 0 ? [`${key(9)}-600`] : []), ...(i % 50 === 0 ? ["gone-1-300"] : [])]]));

/** Without the book that is gone, which the fixes are about. */
const KNOWN = Object.fromEntries(Object.entries(STATS).map(([d, l]) => [d, l.filter((e) => !e.startsWith("gone"))]));

const same = (want) => (got) => (JSON.stringify(got) === JSON.stringify(want) ? "" : `expected ${JSON.stringify(want)}, got ${JSON.stringify(got)?.slice(0, 500)}`);
/** Runs on the made-up day, and leaves it again. */
const onTheDay = (run) => async (app) => {
  const page = app.page;
  try {
    if (page.url() === "about:blank") await app.load("manager/home");
    await page.evaluate((t) => sessionStorage.setItem("testToday", t), TODAY);
    await app.load("manager/home");
    return await run(app);
  } finally {
    await page.evaluate(() => sessionStorage.removeItem("testToday"));
    await page.goto("about:blank");
  }
};
const step = (name, run) => ({ name: `stats: ${name}`, run: onTheDay(run) });
const fix = (name, run, want) => ({ name: `fix: stats, ${name}`, run: onTheDay(run), check: same(want) });

/** In a browser of its own, eight hours behind. */
const inTheWest = (s) => ({ ...s, run: async (app) => { const west = await app.start("America/Los_Angeles"); try { return await s.run(west.app); } finally { await west.close(); } } });

const open = async (app, { config, ...more } = {}) => { await app.open("manager/stats", { ...more, config: { readingStats: STATS, ...config } }); await app.page.locator(".stats-card").first().waitFor(); await app.idle(300); };
const texts = async (app, selector) => (await app.page.locator(selector).allInnerTexts()).map((x) => x.trim().replace(/\s+/g, " "));
const button = (app, name) => name === "All books" || name === "Amber River" ? app.page.locator(".stats-book-trigger").filter({ hasText: name }) : app.page.locator(".stats-page").getByRole("button", { name, exact: true });
const press = async (app, name) => { await button(app, name).click(); await app.idle(250); };
const drawn = (app, selector) => app.page.locator(selector).evaluateAll((all) => all.map((e) => e.textContent.trim()));
const chart = async (app) => ({
  title: (await texts(app, ".stats-chart-wrapper .stats-section-title"))[0],
  under: await drawn(app, ".recharts-xAxis-tick-labels text, .recharts-xAxis .recharts-cartesian-axis-tick text"),
  beside: await drawn(app, ".recharts-yAxis-tick-labels text, .recharts-yAxis .recharts-cartesian-axis-tick text"),
  bars: await app.page.locator(".recharts-bar-rectangle").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().height))),
});
const calendar = (app) => app.page.locator(".stats-range-popover");
const picker = (app) => app.page.locator(".stats-book-popover");
const days = (app) => calendar(app).locator(".stats-calendar-day").evaluateAll((all) => { const on = all.filter((e) => !e.disabled).map((e) => e.innerText); return { free: [on[0], on.at(-1), on.length], start: all.filter((e) => e.matches(".is-start")).map((e) => e.innerText), end: all.filter((e) => e.matches(".is-end")).map((e) => e.innerText), between: all.filter((e) => e.matches(".is-in-range")).length }; });
/** The first month is left out: see "months that touch". */
const heat = (app) => app.page.evaluate(() => {
  const cells = [...document.querySelectorAll(".heatmap-cell")].filter((e) => getComputedStyle(e).visibility !== "hidden"), cols = [...document.querySelectorAll(".heatmap-col")];
  const count = {}; for (const e of cells) { const c = getComputedStyle(e).backgroundColor; count[c] = (count[c] ?? 0) + 1; }
  return { days: cells.length, weeks: cols.length, first: cells[0].title, last: cells.at(-1).title, colours: count, months: [...document.querySelectorAll(".heatmap-month-label")].map((e, i) => [i, e.innerText.trim()]).filter(([i, t]) => t && i), weekdays: [...document.querySelectorAll(".heatmap-weekday-label")].map((e) => e.innerText.trim()), legend: [...document.querySelectorAll(".heatmap-legend-cell")].map((e) => getComputedStyle(e).backgroundColor) };
});

const PARTS = [
  ["title", ".stats-title"], ["cards", ".stats-card", { first: 4, only: "area" }], ["values", ".stats-card-value", { first: 4 }], ["labels", ".stats-card-label", { first: 4 }],
  ["chart", ".stats-chart-wrapper", { only: "area" }], ["section titles", ".stats-section-title", { first: 3 }], ["pills", ".stats-range-pill", { first: 7 }], ["bar and line", ".stats-chart-tab", { first: 2, only: "area" }], ["drawing", ".recharts-surface", { only: "box" }],
  ["best books", ".stats-leaderboard-wrapper", { only: "area" }], ["covers", ".stats-leaderboard-cover", { first: 5, only: "box" }], ["names", ".stats-leaderboard-name", { first: 5 }], ["activity", ".stats-heatmap-wrapper", { only: "area" }],
];
const look = (name, more = {}, before) => ({ name: `look: stats${name}`, slack: 2, run: onTheDay(async (app) => { await open(app, { height: 1500, ...more, reader: { appSkin: "light", ...more.reader } }); await before?.(app); await app.page.mouse.move(2, 2); await app.page.evaluate(() => document.fonts.ready); await app.idle(200); return measure(app.page, [...PARTS, ...(more.parts ?? [])]); }) });

export const stats = [
  step("the four numbers", async (app) => { await open(app); return app.page.locator(".stats-card").evaluateAll((all) => all.map((e) => [e.querySelector(".stats-card-label").innerText, e.querySelector(".stats-card-value").innerText])); }),
  step("ranges", async (app) => { await open(app); const out = { first: await chart(app) }; for (const name of ["7 Days", "3 Months", "6 Months", "1 Year", "30 Days"]) { await press(app, name); out[name] = await chart(app); } return out; }),
  step("pointing at a bar", async (app) => { await open(app); const out = []; for (const name of ["7 Days", "6 Months"]) { await press(app, name); await app.page.locator(".recharts-bar-rectangle").nth(2).hover(); await app.idle(300); out.push(await texts(app, ".recharts-tooltip-wrapper")); } return out; }),
  step("bars and line", async (app) => { await open(app); const state = async () => [await button(app, "Bar Chart").getAttribute("aria-pressed"), await button(app, "Line Chart").getAttribute("aria-pressed"), await app.page.locator(".recharts-bar-rectangle").count(), await app.page.locator(".recharts-area-area").count()]; const out = [await state()]; await press(app, "Line Chart"); out.push(await state(), (await chart(app)).under); await press(app, "Bar Chart"); out.push(await state()); return out; }),
  step("a range of one's own", async (app) => {
    await open(app); await press(app, "Custom"); const month = async () => (await texts(app, ".stats-calendar-month"))[0], nav = (n) => calendar(app).getByRole("button", { name: n, exact: true });
    const out = { month: await month(), next: await nav("Next month").isDisabled(), days: await days(app), text: await texts(app, ".stats-range-popover-title, .stats-calendar-footer"), week: await texts(app, ".stats-calendar-weekday") };
    await nav("Previous month").click(); await app.idle(100); out.before = [await month(), await days(app)];
    const pick = (n) => calendar(app).locator(".stats-calendar-day").nth(n - 1);
    await pick(5).click(); await pick(9).hover(); await app.idle(100); out.pointing = [await days(app), await texts(app, ".stats-calendar-footer")];
    await pick(20).click(); await app.idle(300); out.chosen = [await calendar(app).count(), await chart(app)];
    await press(app, "Custom"); out.again = [await month(), await days(app)]; await pick(12).click(); await pick(3).click(); await app.idle(300); out.backwards = (await chart(app)).title; return out;
  }),
  step("the first month there is", async (app) => { await open(app); await press(app, "Custom"); const back = calendar(app).getByRole("button", { name: "Previous month", exact: true }); let n = 0; while (n < 30 && !(await back.isDisabled())) { await back.click(); n++; } await app.idle(100); return [n, await texts(app, ".stats-calendar-month"), await days(app)]; }),
  step("closing what opens", async (app) => { await open(app); const out = []; for (const [name, box] of [["Custom", calendar(app)], ["All books", picker(app)]]) for (const how of ["Escape", "outside", "button"]) { await press(app, name); const a = await box.count(); if (how === "Escape") await app.page.keyboard.press("Escape"); else if (how === "outside") await app.page.locator(".stats-title").click(); else await button(app, name).first().click(); await app.idle(150); out.push([name, how, a, await box.count()]); } return out; }),
  step("one book", async (app) => {
    await open(app, { config: { readingStats: KNOWN } }); await press(app, "All books"); const search = picker(app).locator("input"), names = () => texts(app, ".stats-book-popover .stats-book-option-name");
    const out = { text: await texts(app, ".stats-book-popover-title"), hint: await search.getAttribute("placeholder"), focus: await search.evaluate((e) => document.activeElement === e) };
    await search.fill("RIVER"); await app.idle(100); out.river = await names(); await search.fill("zzz"); await app.idle(100); out.none = [await names(), await texts(app, ".stats-book-empty")];
    await search.fill("river"); await app.idle(100); await picker(app).getByText("Amber River", { exact: true }).click(); await app.idle(300); out.chosen = [await picker(app).count(), await texts(app, ".stats-book-picker button"), await chart(app)];
    await press(app, "7 Days"); out.kept = (await chart(app)).bars; await press(app, "Amber River"); out.marked = await texts(app, ".stats-book-option.is-selected .stats-book-option-name"); await picker(app).getByText("All books", { exact: true }).click(); await app.idle(300); out.all = (await chart(app)).bars; return out;
  }),
  step("most read books", async (app) => { await open(app, { config: { readingStats: KNOWN } }); return app.page.locator(".stats-leaderboard-card").evaluateAll((all) => all.map((e) => ["rank", "name", "author", "time"].map((p) => e.querySelector(`.stats-leaderboard-${p}`).innerText))); }),
  step("reading days", async (app) => { await open(app); return heat(app); }),
  step("nothing read yet", async (app) => { await open(app, { config: { readingStats: {}, recordLocation: {} } }); return { numbers: await texts(app, ".stats-card-value"), chart: await chart(app), best: await app.page.locator(".stats-leaderboard-wrapper").count(), days: (await heat(app)).colours }; }),
  step("in German", async (app) => { await open(app, { reader: { lang: "de" } }); await app.load("manager/stats"); await app.idle(600); await app.page.locator(".stats-range-picker button").first().click(); await app.idle(200); return { chart: await chart(app), month: await texts(app, ".stats-calendar-month, .stats-calendar-weekday, .stats-calendar-footer"), heat: (({ months, weekdays }) => ({ months, weekdays }))(await heat(app)) }; }),
  step("searching leaves the page", async (app) => { await open(app); await app.search("Amber River"); return [await app.where(), await app.store("sidebar.mode"), await app.store("manager.isSearch")]; }),
  step("mode and titles", async (app) => { await open(app); return [await app.store("sidebar.mode"), await texts(app, ".stats-title, .stats-section-title")]; }),
  look(""), look(", night", { reader: { appSkin: "night" } }), look(", narrow", { width: 850 }), look(", phone", { width: 390 }),
  look(", calendar", { parts: [["calendar", ".stats-range-popover", { only: "area" }], ["days", ".stats-calendar-day", { first: 31, only: "area" }], ["month", ".stats-calendar-month"]] }, (app) => press(app, "Custom")),
  look(", books", { parts: [["books", ".stats-book-popover", { only: "area" }], ["field", ".stats-book-search", { only: "area" }], ["entries", ".stats-book-option", { first: 4, only: "area" }]] }, (app) => press(app, "All books")),

  fix("months that touch", async (app) => { await open(app); return app.page.locator(".heatmap-month-label").evaluateAll((all) => all.slice(0, 3).map((e) => e.innerText.trim())); }, ["", "Apr", ""]),
  inTheWest(fix("months west of Greenwich", async (app) => { await open(app); const { months, last } = await heat(app); return [months, last.slice(0, 10)]; }, [[[1, "Apr"], [5, "May"], [10, "Jun"], [14, "Jul"], [18, "Aug"], [23, "Sep"], [27, "Oct"], [31, "Nov"], [36, "Dec"], [40, "Jan"], [45, "Feb"], [49, "Mar"]], "2026-03-15"])),
  fix("a book that is gone isn't offered", async (app) => { await open(app); await press(app, "All books"); return [await picker(app).locator("input").getAttribute("placeholder"), (await texts(app, ".stats-book-popover .stats-book-option-name")).filter((n) => n.startsWith("gone")).length]; }, ["Search 12 books", 0]),
  fix("nine best books besides one that is gone", async (app) => { await open(app, { config: { readingStats: { ...KNOWN, [day(1)]: ["gone-1-999999"] } } }); return [await texts(app, ".stats-leaderboard-rank"), (await texts(app, ".stats-leaderboard-name"))[0]]; }, [["1", "2", "3", "4", "5", "6", "7", "8", "9"], "Quiet Garden"]),
  fix("Escape gives the focus back", async (app) => { await open(app); const out = []; for (const name of ["Custom", "All books"]) { await press(app, name); if (name === "Custom") await app.page.keyboard.press("Tab"); await app.page.keyboard.press("Escape"); await app.idle(150); out.push(await button(app, name).evaluate((e) => document.activeElement === e)); } return out; }, [true, true]),
];
