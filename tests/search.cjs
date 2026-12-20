// From the repo root, with a trusted generated pkg-data.js and an optional
// pre-change copy of search.js: node tests/search.cjs data.js [original.js]
// Set EXCLUDE_JAVA=1 to simulate the smaller index with a pre-change file.
// With no arguments, run just the regression fixture.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const {performance} = require("node:perf_hooks");
const data = process.argv[2] ? new Function(fs.readFileSync(process.argv[2], "utf8") + "\nreturn odin_pkg_data")() : {
	packages: {
		...Object.fromEntries(["abc", "xyz"].map(name => [name, {
			path: "/core/isa/" + name, collection: "core", name,
			entities: Array.from({length: 20}, (_, i) => ({kind: "p", name: "fill_" + name + i})),
		}])),
		...Object.fromEntries(Array.from({length: 8}, (_, i) => ["other" + i, {
			path: "/vendor/other" + i, collection: "vendor", name: "other" + i,
			entities: Array.from({length: 5}, (_, j) => ({kind: "p", name: "fill_with_other_" + j})),
		}])),
		xml: {path: "/core/encoding/xml", collection: "core", name: "xml",
			entities: [{kind: "p", name: "print"}, {kind: "p", name: "open_file"}]},
		ppc64: {path: "/core/rexcode/isa/ppc64", collection: "core", name: "ppc64",
			entities: [{kind: "p", name: "print"},
				...Array.from({length: 6}, (_, i) => ({kind: "p", name: "opcode_" + i}))]},
		ppc: {path: "/core/rexcode/isa/ppc", collection: "core", name: "ppc",
			entities: [{kind: "p", name: "print"},
				...Array.from({length: 6}, (_, i) => ({kind: "p", name: "opcode_" + i}))]},
		fmt: {path: "/core/fmt", collection: "core", name: "fmt",
			entities: [{kind: "p", name: "print"}, {kind: "p", name: "printf"}, {kind: "p", name: "println"},
				{kind: "p", name: "printfln"}, {kind: "p", name: "xml_of"}]},
		example: {
			path: "/core/example", collection: "core", name: "example",
			entities: [
				...Array.from({length: 80}, (_, i) => ({kind: "p", name: "read_" + i})),
				{kind: "p", name: "read_entire_file"},
				{kind: "p", name: "CreateWindow", c: "SDL_CreateWindow"},
				{kind: "t", name: "Buffer", objc: "MTLBuffer"},
				{kind: "p", name: "Buffer_length"},
				{kind: "t", name: "Café"},
			],
		},
	},
};
if (process.env.EXCLUDE_JAVA) {
	for (const pkg of Object.values(data.packages)) {
		if (pkg.path === "/vendor/android/java") pkg.entities = [];
	}
}

// Exercise the actual browser functions without initialising unrelated DOM handlers.
function load(path, global = true) {
	const src = fs.readFileSync(path, "utf8").replaceAll("\r", "");
	function section(start, end) {
		const i = src.indexOf(start);
		const j = src.indexOf(end, i + 1);
		assert(i >= 0 && j > i, start);
		return src.slice(i, j);
	}
	return new Function("odin_pkg_data", [
		section("function package_import(", "let odin_search ="),
		section("function strcmp(", "function get_key_string("),
		section("function is_sep(", "// Wrap the matched"),
		section("let entities = [];\n\t\tfunction add_entity", "if (IS_PACKAGE_PAGE)"),
		section("let all_packages = Object.entries", "\n\t\t}\n\n"),
		src.includes("function prepare_search") ? "prepare_search(entities, " + global + ");" : "",
		"return {entities, reset: reset_search_cache, search: (q, all) => fuzzy_entity_match(entities, q, all)}",
	].join("\n"))(data);
}

const start = performance.now();
const engine = load("resources/search.js");
console.log(engine.entities.length, "candidates,", Math.round(performance.now() - start), "ms setup");
const queries = ["a", "s", "x", "os", "io", "mem", "fmt", "strings", "math", "read_file",
	"append", "make", "fmt.print", "os.read", "ref", "sb", "rdfl", "strbld", "mem allocator",
	"SDL_CreateWindow", "zzzzzzzz", "print", "xml.print", "x86.print", "libc.printf", "println", "x86.println"];
const typing = ["r", "re", "rea", "read", "rea", "re", "r"];
if (!process.argv[2]) {
	const search = (q, all = false) => {
		engine.reset();
		return engine.search(q, all);
	};
	const top = search("read");
	assert.equal(top.total, 82); // CreateWindow also matches as a subsequence.
	assert.equal(top.length, 32);
	assert.deepEqual(top[0].indices, [8, 9, 10, 11]);
	assert.equal(engine.search("read_79")[0].entity.name, "read_79");
	assert.deepEqual(engine.search("read"), top);
	assert.equal(search("SDL_CreateWindow")[0].alt, true);
	assert.equal(search("MTLBuffer->length")[0].entity.name, "Buffer_length");
	assert.equal(search("café")[0].entity.name, "Café");
	assert.equal(search("ref")[0].entity.name, "read_entire_file");
	assert.equal(search("rrr").length, 0);
	const printed = search("print").map(r => r.entity.full);
	assert.deepEqual(printed.slice(0, 3), ["fmt.print", "fmt.printf", "fmt.println"]);
	assert(printed.indexOf("ppc.print") < printed.indexOf("fmt.printfln"));
	assert(printed.includes("ppc64.print"));
	assert(printed.indexOf("ppc64.print") > printed.indexOf("fmt.printfln"));
	assert.equal(search("ppc64.print")[0].entity.full, "ppc64.print");
	assert.equal(search("ppc.print")[0].entity.full, "ppc.print");
	assert.equal(search("xml.print")[0].entity.full, "xml.print");
	assert.equal(search("Xml.of")[0].entity.full, "xml.open_file");
	assert.equal(search("fmt.print")[0].entity.full, "fmt.print");
	const capped = search("opcode");
	assert.equal(capped.length, 4);
	assert.equal(capped.total, 12);
	assert.equal(engine.search("opcode_5").length, 2);
	assert.equal(search("opcode", true).length, 12);
	assert.equal(search("ppc.opcode").filter(r => r.entity.pkg === "ppc").length, 6);
	assert.equal(search("ppc").filter(r => r.entity.name.startsWith("opcode")).length, 12);
	const filled = search("fill");
	assert.equal(filled.length, 32);
	assert.equal(filled.total, 80);
	assert.equal(filled.filter(r => ["abc", "xyz"].includes(r.entity.pkg)).length, 4);
	assert.equal(engine.search("fill_with_other_4").length, 8);
	assert.deepEqual(engine.search("fill"), filled);
	console.log("Fixture passed");
}

const runs = process.argv[2] ? Number(process.env.RUNS || 10) : 0;
if (runs) {
	const times = new Map();
	for (let run = 0; run <= runs; run++) {
		for (const [index, q] of queries.concat(typing).entries()) {
			if (index <= queries.length) engine.reset();
			const t = performance.now();
			const results = engine.search(q);
			const ms = performance.now() - t;
			const key = index + " " + q + " " + (results.total ?? results.length);
			if (!times.has(key)) times.set(key, []);
			if (run) times.get(key).push(ms);
		}
	}
	console.log("index query hits median/p95/max (ms)");
	for (const [key, values] of times) {
		values.sort((a, b) => a - b);
		console.log(key, ...[.5, .95, 1].map(p => values[Math.ceil(runs * p) - 1].toFixed(2)));
	}
}

// Package filtering must retain every match. Cross-check the top 32
// against a full sort, including inherited ordering on incremental input.
// Reference implementation: split the fully sorted list into distinct
// literal hits, repeat literals and weaker matches, without early cutoffs.
function dropdown(all, query) {
	if (/[.\s]|->/.test(query)) return all.slice(0, 32);
	const seen = new Set();
	const first = [], repeats = [], weaker = [];
	for (const hit of all) {
		if (hit.score < 99850) {
			weaker.push(hit);
			continue;
		}
		const e = hit.entity;
		const family = data.packages[e.pkg].path.split("/").slice(0, 3).join("/");
		const key = family + "." + e.name;
		if (e.kind !== "pkg" && seen.has(key)) {
			repeats.push({...hit, score: hit.score - 30000});
		} else {
			if (e.kind !== "pkg") seen.add(key);
			first.push(hit);
			if (first.length === 32) break;
		}
	}
	const ranked = first.concat(repeats, weaker).slice(0, 32);
	if (Object.values(data.packages).some(pkg => pkg.import.toLowerCase() === query.toLowerCase())) return ranked;
	const familyOf = hit => data.packages[hit.entity.pkg].path.split("/").slice(0, 3).join("/");
	return ranked.filter(hit => {
		if (hit.entity.kind === "pkg") return true;
		const siblings = ranked.filter(r => r.entity.kind !== "pkg" && familyOf(r) === familyOf(hit));
		return siblings.every(r => r.entity.pkg === hit.entity.pkg) || siblings.indexOf(hit) < 4;
	});
}

const filter = load("resources/search.js");
const scores = r => [r.entity.pkg, r.entity.name, r.entity.kind, r.score];
for (const sequence of [["r", "re", "rea", "read"], ["p", "pr", "pri", "prin", "print"], ["xml", "xml.", "xml.print"],
	["println"], ["fill"], ["opcode", "opcode_5"], ["ppc"], ["x86", "x86.", "x86.print"], ["libc.printf"], ["fmt.print"], ["rdfl"], ["SDL_CreateWindow"]]) {
	engine.reset();
	filter.reset();
	for (const q of sequence) {
		const top = engine.search(q);
		const all = filter.search(q, true);
		assert.equal(top.total ?? top.length, all.length, q);
		const expected = dropdown(all, q);
		assert.deepEqual(top.slice(0, expected.length).map(scores), expected.map(scores), q);
		assert(top.length <= 32);
		assert.equal(new Set(top.map(hit => hit.id)).size, top.length);
		if (top.length > expected.length) {
			const matched = new Set(all.map(hit => hit.id));
			const additional = top.slice(expected.length);
			const family = hit => data.packages[hit.entity.pkg].path.split("/").slice(0, 3).join("/");
			for (const hit of additional) {
				assert(matched.has(hit.id) && hit.indices.length > 0, q);
				if (hit.entity.kind !== "pkg") {
					assert(top.filter(r => r.entity.kind !== "pkg" && family(r) === family(hit)).length <= 4, q);
				}
			}
		}
	}
}
console.log("Full-list comparisons passed");

if (process.argv[3]) {
	// Compare matching, highlighting and ties without the new global bonus.
	const neutral = load("resources/search.js", false);
	const old = load(process.argv[3], false);
	const snapshot = r => [r.entity.pkg, r.entity.name, r.entity.kind, r.score, r.alt, r.indices];
	for (const sequence of [...queries.map(q => [q]), typing, ["a", "ab", "abs"], ["f", "fm", "fmt", "fmt.", "fmt.p"],
		["Buffer-", "Buffer->", "Buffer->length"], ["MTLBuffer"], ["é"], ["."], ["image/png"]]) {
		neutral.reset();
		old.reset();
		for (const q of sequence) {
			const expected = old.search(q);
			const actual = neutral.search(q);
			assert.equal(actual.total ?? actual.length, expected.total ?? expected.length, q);
			assert.deepEqual(actual.slice(0, 32).map(snapshot), expected.slice(0, 32).map(snapshot), q);
		}
	}
	console.log("Reference comparisons passed");
}
