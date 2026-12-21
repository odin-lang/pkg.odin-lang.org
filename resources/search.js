"use strict";

// The sidebars' collapsing, their `[` and `]` shortcuts, the code blocks' copy buttons, and the
// `os-windows`, `os-macos`, etc. classes on the <html> are odin-lang.org's js/docs.js, shared with
// its documentation pages

function text_at_point(x, y) {
	let node = null, offset = 0;
	if (document.caretPositionFromPoint) {
		const pos = document.caretPositionFromPoint(x, y);
		if (pos) {
			[node, offset] = [pos.offsetNode, pos.offset];
		}
	} else if (document.caretRangeFromPoint) {
		const range = document.caretRangeFromPoint(x, y);
		if (range) {
			[node, offset] = [range.startContainer, range.startOffset];
		}
	}
	return node && node.nodeType === Node.TEXT_NODE ? [node, offset] : null;
}

async function copy_text(text) {
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		const area = document.createElement("textarea");
		area.value = text;
		area.style.position = "fixed";
		area.style.opacity = "0";
		document.body.appendChild(area);
		area.select();
		try {
			document.execCommand("copy");
		} catch {
		}
		area.remove();
	}
}

function flash_copied(btn) {
	const label = btn.dataset.label || btn.textContent;
	btn.dataset.label = label;
	btn.textContent = "copied";
	btn.classList.add("copied");
	clearTimeout(btn.copied_timer);
	btn.copied_timer = setTimeout(() => {
		btn.textContent = label;
		btn.classList.remove("copied");
	}, 1200);
}

// where j and k bring a declaration to: below the navbar and the section label
const READING_LINE = 100;

// the declaration across that line, else the first in view below it
// a declaration with a block of its own, or a row in a package listing its procedures one per row
const DECLARATIONS = ".documentation .pkg-entity, .documentation .doc-dense tr[id]";

function declaration_being_read() {
	for (const entity of document.querySelectorAll(DECLARATIONS)) {
		if (entity.offsetParent === null) {
			continue;
		}
		const r = entity.getBoundingClientRect();
		// rows touch, so the one above ends a fraction past the line
		if (r.bottom > READING_LINE + 2) {
			return r.top < window.innerHeight ? entity : null;
		}
	}
	return null;
}

function is_typing(ev) {
	return ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]");
}

document.addEventListener("click", async (ev) => {
	const btn = ev.target.closest(".copy-import");
	if (!btn) {
		return;
	}
	await copy_text(btn.dataset.copy);
	flash_copied(btn);
});

{
	const btn = document.createElement("button");
	btn.type        = "button";
	btn.className   = "copy-link";
	btn.textContent = "copy link";
	btn.title       = "Copy a link to this declaration";

	const report = document.createElement("a");
	report.className = "doc-report";
	report.target    = "_blank";
	report.rel       = "noopener";
	report.title     = "Report a problem with these docs";
	report.setAttribute("aria-label", report.title);
	report.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.75 15 14.25H1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.25v3.75M8 12.1v.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

	const issue_url = (h3, source) => {
		const repo = source.href.match(/^https:\/\/github\.com\/[^/]+\/[^/]+/);
		if (!repo) {
			return null;
		}
		const import_path = document.querySelector(".odin-import .string");
		const pkg = import_path ? import_path.textContent.replace(/"/g, "") : document.title.replace(/^package\s+|\s+-.*$/g, "");
		const title = `Docs: ${pkg}.${h3.id}`;
		const body = `${location.origin}${location.pathname}#${h3.id}\n${source.href}\n\n`;
		return `${repo[0]}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
	};

	const place = (h3) => {
		if (h3 && btn.parentElement !== h3.firstElementChild) {
			h3.firstElementChild.appendChild(btn);
			const links = h3.querySelectorAll(".doc-source > a");
			const source = links[links.length - 1];
			const url = source && issue_url(h3, source);
			if (url) {
				report.href = url;
				source.parentElement.appendChild(report);
			} else {
				report.remove();
			}
		}
	};
	document.addEventListener("mouseover", ev => place(ev.target.closest && ev.target.closest(".pkg-entity > h3")));
	document.addEventListener("focusin", ev => {
		if (ev.target !== btn && ev.target !== report) {
			place(ev.target.closest(".pkg-entity > h3"));
		}
	});
	btn.addEventListener("click", async () => {
		await copy_text(location.origin + location.pathname + "#" + btn.closest("h3").id);
		flash_copied(btn);
	});

	// l copies a link to the declaration being read
	window.addEventListener("keydown", async ev => {
		if (ev.key !== "l" || ev.ctrlKey || ev.metaKey || ev.altKey || is_typing(ev)) {
			return;
		}
		const entity = declaration_being_read();
		if (entity && entity.matches("tr")) {
			ev.preventDefault();
			await copy_text(location.origin + location.pathname + "#" + entity.id);
			entity.classList.add("doc-dense-copied");
			setTimeout(() => entity.classList.remove("doc-dense-copied"), 1200);
			return;
		}
		const h3 = entity && entity.querySelector(":scope > h3");
		if (!h3) {
			return;
		}
		ev.preventDefault();
		place(h3);
		await copy_text(location.origin + location.pathname + "#" + h3.id);
		flash_copied(btn);
	});
}

// A dense row's Source link shows when it's hovered, built from the table's source directory and the row's file and line
{
	const link = document.createElement("a");
	link.className = "doc-dense-source";
	link.textContent = "Source";
	// and, where there is one, its page in the upstream documentation, e.g. Microsoft Learn's
	const upstream = document.createElement("a");
	upstream.className = "doc-upstream doc-dense-upstream";
	document.addEventListener("mouseover", ev => {
		const row = ev.target.closest && ev.target.closest(".doc-dense tr[data-src]");
		if (row && link.parentElement !== row.lastElementChild) {
			const table = row.closest(".doc-dense");
			link.href = table.dataset.source + row.dataset.src;
			row.lastElementChild.prepend(link);
			if (table.dataset.upstream && row.dataset.up !== "") {
				upstream.href = table.dataset.upstream.replace("{name}", encodeURIComponent(row.dataset.up || row.id));
				upstream.textContent = table.dataset.upstreamTitle;
				link.after(upstream);
			} else {
				upstream.remove();
			}
		}
	});
}

// A declaration's examples from odin-lang/examples: excerpts of the first few, and links to the rest,
// from the package's examples.json, fetched when the first of them is opened
{
	let loading = null;
	const escape = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
	document.addEventListener("toggle", async ev => {
		const details = ev.target;
		if (!details.open || !details.classList || !details.classList.contains("doc-examples") || details.dataset.loaded) {
			return;
		}
		details.dataset.loaded = "1";
		const body = details.querySelector(".doc-examples-body");
		body.textContent = "Loading…";
		loading = loading || fetch("examples.json").then(r => r.ok ? r.json() : null).catch(() => null);
		const examples = await loading;
		const uses = examples && examples.decls[details.dataset.name];
		if (!uses) {
			body.textContent = "The examples couldn't be loaded.";
			delete details.dataset.loaded;
			return;
		}
		// each example's page, and the line using it there
		const at = path => `${examples.repo}/blob/${examples.commit}/${path}`;
		const shown = uses.filter(u => u.html);
		const rest = uses.filter(u => !u.html);
		body.innerHTML = shown.map(u => `
			<div class="doc-example">
				<div class="doc-example-head">
					<a href="${escape(u.u)}">${escape(u.p)}</a>
					<span class="doc-example-at">· <a href="${escape(u.at)}">${escape(u.f)}:${u.l}</a></span>
					${u.license ? `<span class="doc-example-license">· <a href="${escape(at(u.license_path))}" title="${escape(u.license)}">its own licence</a></span>` : ""}
				</div>
				<pre class="doc-example-code"><code class="hljs nohighlight">${u.html}</code></pre>
			</div>`).join("") +
			(rest.length ? `<p class="doc-example-more">${shown.length ? "Also in" : "In"} ${rest.map(u => `<a href="${escape(u.at)}">${escape(u.p)}</a>`).join(", ")}</p>` : "");
	}, true);
}

// A range of an example's lines, like `#main.odin-L12-L20`: shift-click a second line number to make one,
// as an excerpt's link to its example makes one of the lines it shows
if (document.querySelector("pre.example-code")) {
	const RANGE = /^(.+)-L(\d+)-L(\d+)$/;
	const LINE = /^(.+)-L(\d+)$/;
	const selected = [];
	const show_range = scroll => {
		for (const line of selected) {
			line.classList.remove("example-line-selected");
		}
		selected.length = 0;
		const m = decodeURIComponent(location.hash.slice(1)).match(RANGE);
		if (!m) {
			return;
		}
		const [from, to] = [+m[2], +m[3]].sort((a, b) => a - b);
		for (let n = from; n <= to; n++) {
			const line = document.getElementById(`${m[1]}-L${n}`);
			if (line) {
				line.classList.add("example-line-selected");
				selected.push(line);
			}
		}
		if (scroll && selected.length) {
			selected[0].scrollIntoView({block: "start"});
		}
	};
	show_range(true);
	window.addEventListener("hashchange", () => show_range(true));
	document.addEventListener("click", ev => {
		const ln = ev.target.closest && ev.target.closest("pre.example-code a.ln");
		if (!ln || !ev.shiftKey) {
			return;
		}
		// from the line or range already chosen in the same file; otherwise an ordinary link
		const here = ln.closest(".line").id.match(LINE);
		const hash = decodeURIComponent(location.hash.slice(1));
		const start = hash.match(RANGE) || hash.match(LINE);
		if (!here || !start || start[1] !== here[1]) {
			return;
		}
		ev.preventDefault();
		window.getSelection().removeAllRanges();
		const [from, to] = [+start[2], +here[2]].sort((a, b) => a - b);
		history.replaceState(null, "", `#${here[1]}-L${from}-L${to}`);
		show_range(false);
	});
}

// An example's screenshot, when its name is hovered in a list of examples
{
	let preview = null;
	let current = null;
	let timer = 0;
	const hide = () => {
		clearTimeout(timer);
		current = null;
		if (preview) {
			preview.hidden = true;
		}
	};
	const show = link => {
		if (!preview) {
			preview = document.createElement("div");
			preview.className = "example-screenshot-preview";
			preview.setAttribute("role", "tooltip");
			preview.appendChild(document.createElement("img")).alt = "";
			preview.appendChild(document.createElement("div"));
			document.body.appendChild(preview);
		}
		const [img, caption] = preview.children;
		caption.textContent = link.dataset.caption || "";
		caption.hidden = !link.dataset.caption;
		// once it's loaded, so it's placed by its real size: beside the name if there's room, otherwise below it
		const place = () => {
			if (current !== link) {
				return;
			}
			preview.hidden = false;
			const r = link.getBoundingClientRect();
			const width = document.documentElement.clientWidth;
			const navbar = document.querySelector(".odin-menu");
			const top = Math.max(0, navbar ? navbar.getBoundingClientRect().bottom : 0) + 8;
			let x = r.right + 12, y = r.top - 8;
			if (x + preview.offsetWidth > width - 8) {
				x = r.left;
				y = r.bottom + 6;
			}
			x = Math.max(8, Math.min(x, width - preview.offsetWidth - 8));
			y = Math.max(top, Math.min(y, window.innerHeight - preview.offsetHeight - 8));
			preview.style.left = (window.scrollX + x) + "px";
			preview.style.top = (window.scrollY + y) + "px";
		};
		img.onload = place;
		if (img.getAttribute("src") === link.dataset.screenshot && img.complete && img.naturalWidth) {
			place();
		} else {
			preview.hidden = true;
			img.src = link.dataset.screenshot;
		}
	};
	document.addEventListener("mouseover", ev => {
		const link = ev.target.closest && ev.target.closest("a[data-screenshot]");
		if (link && link !== current) {
			current = link;
			clearTimeout(timer);
			timer = setTimeout(() => show(link), 250);
		}
	});
	document.addEventListener("mouseout", ev => {
		const link = ev.target.closest && ev.target.closest("a[data-screenshot]");
		if (link && !link.contains(ev.relatedTarget)) {
			hide();
		}
	});
	document.addEventListener("keydown", ev => {
		if (ev.key === "Escape") {
			hide();
		}
	});
	document.addEventListener("scroll", hide, {passive: true, capture: true});
}

// Long Related lists arrive as names, and become links when first opened
document.addEventListener("toggle", ev => {
	const details = ev.target;
	if (!details.open || !details.classList || !details.classList.contains("doc-related-lazy")) {
		return;
	}
	const ul = details.querySelector(":scope > ul");
	if (ul && ul.childElementCount === 0) {
		ul.innerHTML = details.dataset.names.split(" ").map(token => {
			const [name, kind] = token.split(":");
			return `<li><a href="#${name}">${name}</a>${kind === "g" ? "&nbsp;<em>(procedure groups)</em>" : ""}</li>`;
		}).join("");
	}
}, true);

document.addEventListener("click", ev => {
	const btn = ev.target.closest(".doc-code-expand");
	if (!btn) {
		return;
	}
	const label = btn.dataset.label || btn.textContent;
	btn.dataset.label = label;
	const expanded = btn.previousElementSibling.classList.toggle("expanded");
	btn.setAttribute("aria-expanded", expanded);
	btn.textContent = expanded ? "Show fewer lines" : label;
});

document.addEventListener("DOMContentLoaded", () => {
	const section = document.querySelector("section.documentation");
	const headers = section ? [...section.querySelectorAll(":scope > h2.pkg-header")] : [];
	if (headers.length === 0) {
		return;
	}
	const label = document.createElement("div");
	label.className = "odin-section-label";
	label.setAttribute("aria-hidden", "true");
	label.appendChild(document.createElement("span"));
	section.prepend(label);

	let scheduled = false;
	const update = () => {
		scheduled = false;
		const top = label.getBoundingClientRect().top + label.firstElementChild.offsetHeight;
		let current = null;
		for (const h of headers) {
			if (h.offsetParent !== null && h.getBoundingClientRect().bottom < top) {
				current = h;
			}
		}
		label.classList.toggle("visible", current !== null);
		if (current !== null) {
			label.firstElementChild.textContent = current.textContent;
		}
	};
	window.addEventListener("scroll", () => {
		if (!scheduled) {
			scheduled = true;
			requestAnimationFrame(update);
		}
	}, {passive: true});
	update();
});

// A class in the Contents panel shows its methods when toggled, and while you are reading it
document.addEventListener("DOMContentLoaded", () => {
	const toc = document.getElementById("TableOfContents");
	if (!toc || !toc.querySelector("li.toc-class")) {
		return;
	}
	const set_open = (li, open) => {
		li.classList.toggle("open", open);
		li.firstElementChild.setAttribute("aria-expanded", open);
	};

	let opened_by_reading = null;
	toc.addEventListener("click", ev => {
		const button = ev.target.closest(".toc-class-toggle");
		if (button) {
			const li = button.parentElement;
			set_open(li, !li.classList.contains("open"));
			if (li === opened_by_reading) {
				opened_by_reading = null; // it stays as the reader leaves it
			}
		}
	});

	// odin-lang.org's script.js marks the entry of what you are reading as active
	new MutationObserver(() => {
		const active = toc.querySelector("li.active");
		const li = active && active.closest("li.toc-class");
		if (opened_by_reading && opened_by_reading !== li) {
			set_open(opened_by_reading, false);
			opened_by_reading = null;
		}
		if (li && !li.classList.contains("open")) {
			set_open(li, true);
			opened_by_reading = li;
			active.querySelector(":scope > a").scrollIntoView({block: "nearest"});
		}
	}).observe(toc, {attributes: true, attributeFilter: ["class"], subtree: true});
});

// j and k move to the next and previous declaration
window.addEventListener("keydown", ev => {
	if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.key !== "j" && ev.key !== "k")) {
		return;
	}
	if (ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]")) {
		return;
	}
	const entities = [...document.querySelectorAll(DECLARATIONS)]
		.filter(e => e.offsetParent !== null)
		.map(e => e.getBoundingClientRect().top)
		.sort((a, b) => a - b);
	if (entities.length === 0) {
		return;
	}
	ev.preventDefault();
	const line = READING_LINE;
	const target = ev.key === "j" ? entities.find(top => top > line + 2) : entities.findLast(top => top < line - 2);
	if (target !== undefined) {
		window.scrollBy(0, target - line);
	}
});

window.addEventListener("keydown", ev => {
	if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.key !== "s" && ev.key !== "d") || is_typing(ev)) {
		return;
	}
	if (ev.key === "s") {
		const entity = declaration_being_read();
		if (entity && entity.matches("tr") && entity.dataset.src) {
			ev.preventDefault();
			location.href = entity.closest(".doc-dense").dataset.source + entity.dataset.src;
			return;
		}
		const links = entity ? [...entity.querySelectorAll(":scope > h3 .doc-source > a")] : [];
		const source = links.find(a => a.textContent.startsWith("Source"));
		if (source) {
			ev.preventDefault();
			source.click();
		}
		return;
	}
	const descriptions = [...document.querySelectorAll(".documentation .pkg-entity details.odin-doc-toggle")]
		.filter(d => d.querySelector(":scope > summary > span"));
	if (descriptions.length === 0) {
		return;
	}
	ev.preventDefault();
	// the declaration being read stays where it is, however much everything above it changes height
	const anchor = declaration_being_read();
	const before = anchor && anchor.getBoundingClientRect().top;
	const open = !descriptions.some(d => d.open);
	for (const d of descriptions) {
		d.open = open;
	}
	if (anchor) {
		window.scrollBy(0, anchor.getBoundingClientRect().top - before);
	}
});

const fresh_navigation = performance.getEntriesByType("navigation")[0]?.type === "navigate";

// A link to something past the preview of a huge overview, like a section in the Contents, shows it in full first
{
	const target_of = hash => hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
	const show_full = target => {
		const clip = target && target.closest(".pkg-overview-clip");
		const full = clip && clip.closest(".pkg-overview-preview").querySelector(":scope > .pkg-overview-full");
		if (!full || full.checked) {
			return false;
		}
		full.checked = true;
		return true;
	};
	document.addEventListener("click", ev => {
		const link = ev.target.closest && ev.target.closest('a[href^="#"]');
		if (link) {
			show_full(target_of(link.hash));
		}
	});
	const reveal = () => {
		const target = target_of(location.hash);
		if (show_full(target)) {
			target.scrollIntoView();
		}
	};
	reveal();
	window.addEventListener("hashchange", reveal);

	// Off-screen declarations use estimated heights. Even a dense row can
	// move when declarations above it are laid out, long after page load.
	let alignment;
	function stop_aligning() {
		alignment?.disconnect();
		alignment = null;
	}
	function align_declaration() {
		stop_aligning();
		const target = target_of(location.hash);
		if (!target?.matches(".pkg-entity > h3, .doc-dense tr[id]")) return;

		// ResizeObserver runs once on registration and again when the page
		// changes size. The target itself can move without changing size.
		alignment = new ResizeObserver(() => {
			target.scrollIntoView({block: "start", behavior: "instant"});
		});
		alignment.observe(document.body);
	}

	// Leave restored scroll positions alone and yield to the reader.
	if (fresh_navigation) {
		align_declaration();
	}
	window.addEventListener("hashchange", align_declaration);
	for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "pagehide"]) {
		window.addEventListener(event, stop_aligning, {passive: true});
	}

	// Finding text past the preview, or tabbing to a link there, scrolls the preview to it, so it's shown in full
	// with what was found kept where it was on the screen
	for (const clip of document.querySelectorAll(".pkg-overview-clip")) {
		clip.addEventListener("scroll", () => {
			const by = clip.scrollTop;
			if (by > 0 && show_full(clip.firstElementChild)) {
				clip.scrollTop = 0;
				window.scrollBy(0, by);
			}
		});
	}
}

// Hovering a parameter in a signature highlights its description in the Inputs list, and the other way around
{
	const can_highlight = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
	let active = null;

	const clear = () => {
		if (active) {
			active.classList.remove("doc-param-active");
			active = null;
		}
		if (can_highlight) {
			CSS.highlights.delete("odin-param");
		}
	};
	const names_of = li => li.querySelector(".doc-param-name").textContent.split(",").map(name => name.trim());
	const signature_of = entity => entity.querySelector(":scope > div > pre.doc-code");
	const entity_of = el => el.closest(".pkg-entity");
	const rows_of = entity => entity.querySelectorAll("ul.doc-params > li");

	// where a signature declares `name`: followed by `:` or `,`, as in `(a, b: int, c := 0)`
	const ranges_of = (pre, names) => {
		const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
		const nodes = [];
		let text = "";
		for (let node; (node = walker.nextNode()); ) {
			if (!node.parentElement.closest(".copy-code")) {
				nodes.push([node, text.length]);
				text += node.data;
			}
		}
		const at = offset => {
			let i = nodes.length - 1;
			while (i > 0 && nodes[i][1] > offset) {
				i -= 1;
			}
			return [nodes[i][0], offset - nodes[i][1]];
		};
		const ranges = [];
		for (const name of names) {
			const re = new RegExp(`(^|[^\\w.])(${name.replace(/[^\w]/g, "")})(?=\\s*[:,])`, "g");
			for (let m; (m = re.exec(text)); ) {
				const start = m.index + m[1].length;
				const range = new Range();
				range.setStart(...at(start));
				range.setEnd(...at(start + m[2].length));
				ranges.push(range);
			}
		}
		return ranges;
	};
	const light = (li, ranges) => {
		if (active !== li) {
			clear();
			active = li;
			li.classList.add("doc-param-active");
		}
		if (can_highlight && ranges.length > 0) {
			CSS.highlights.set("odin-param", new Highlight(...ranges));
		}
	};

	// the word under the mouse in a signature
	const word_at = (x, y) => {
		const at = text_at_point(x, y);
		if (!at) {
			return null;
		}
		const [node, offset] = at;
		const text = node.data;
		let start = offset, end = offset;
		while (start > 0 && /\w/.test(text[start - 1])) {
			start -= 1;
		}
		while (end < text.length && /\w/.test(text[end])) {
			end += 1;
		}
		if (start === end || text[start - 1] === "." || !/^\s*[:,]/.test(text.slice(end))) {
			return null;
		}
		const range = new Range();
		range.setStart(node, start);
		range.setEnd(node, end);
		return [text.slice(start, end), range];
	};

	document.addEventListener("mouseover", ev => {
		const li = ev.target.closest && ev.target.closest("ul.doc-params > li");
		if (!li) {
			return;
		}
		const pre = signature_of(entity_of(li));
		light(li, pre ? ranges_of(pre, names_of(li)) : []);
	});
	document.addEventListener("mouseout", ev => {
		const li = ev.target.closest && ev.target.closest("ul.doc-params > li");
		if (li && li === active && !li.contains(ev.relatedTarget)) {
			clear();
		}
	});

	let scheduled = false;
	document.addEventListener("mousemove", ev => {
		const pre = ev.target.closest && ev.target.closest(".pkg-entity > div > pre.doc-code:first-child");
		if (!pre || scheduled) {
			if (!pre && active && !active.matches(":hover")) {
				clear();
			}
			return;
		}
		scheduled = true;
		requestAnimationFrame(() => {
			scheduled = false;
			const found = word_at(ev.clientX, ev.clientY);
			const li = found && [...rows_of(entity_of(pre))].find(row => names_of(row).includes(found[0]));
			if (li) {
				light(li, [found[1]]);
			} else if (active) {
				clear();
			}
		});
	});
}

// ? lists the keyboard shortcuts
{
	let sheet = null;
	let opener = null;

	const close = () => {
		sheet.hidden = true;
		if (opener) {
			opener.focus();
		}
	};
	const open = () => {
		if (!sheet) {
			const mac = document.documentElement.classList.contains("os-macos");
			const rows = [
				[[mac ? "\u2318K" : "Ctrl+K", "/"], "Search"],
				[["\u2191", "\u2193", "Enter"], "Choose a search result"],
				[[mac ? "\u2318Enter" : "Ctrl+Enter"], "Open a search result in a new tab"],
				[["Esc"], "Clear the search, then leave it"],
			];
			if (document.querySelector(".documentation .pkg-entity")) {
				rows.push([["j", "k"], "Next or previous declaration"]);
				rows.push([["s"], "Open the source of the declaration at the top"]);
				rows.push([["l"], "Copy a link to the declaration at the top"]);
				if (document.querySelector(".documentation .pkg-entity details.odin-doc-toggle > summary > span")) {
					rows.push([["d"], "Collapse or expand every description"]);
				}
				rows.push([[":Type"], "Search for what mentions a type"]);
			}
			if (document.querySelector(".odin-sidebar-toggle")) {
				rows.push([["[", "]"], "Collapse or expand the sidebars"]);
			}
			rows.push([["?"], "Show these shortcuts"]);

			sheet = document.createElement("div");
			sheet.className = "odin-shortcuts";
			sheet.hidden = true;
			sheet.innerHTML = `<div class="odin-shortcuts-box" role="dialog" aria-modal="true" aria-labelledby="odin-shortcuts-title" tabindex="-1">
				<h2 id="odin-shortcuts-title">Keyboard shortcuts</h2>
				<dl>${rows.map(([keys, what]) => `<dt>${keys.map(k => `<kbd>${k}</kbd>`).join(" ")}</dt><dd>${what}</dd>`).join("")}</dl>
			</div>`;
			sheet.addEventListener("click", ev => {
				if (ev.target === sheet) {
					close();
				}
			});
			document.body.appendChild(sheet);
		}
		opener = document.activeElement;
		sheet.hidden = false;
		sheet.firstElementChild.focus();
	};

	window.addEventListener("keydown", ev => {
		if (sheet && !sheet.hidden && (ev.key === "Escape" || ev.key === "?")) {
			ev.preventDefault();
			ev.stopPropagation();
			close();
			return;
		}
		if (ev.key !== "?" || ev.ctrlKey || ev.metaKey || ev.altKey) {
			return;
		}
		if (ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]")) {
			return;
		}
		ev.preventDefault();
		open();
	}, true);

	document.addEventListener("click", ev => {
		if (ev.target.closest && ev.target.closest(".odin-shortcuts-button")) {
			ev.preventDefault();
			open();
		}
	});
}

{
	const types_of = new Map();
	let popover = null;
	let current = null;
	let timer   = 0;

	const dense_definition = row => {
		const table = row.closest(".doc-dense");
		if (row.classList.contains("doc-dense-group")) {
			const members = [...row.parentElement.querySelectorAll(":scope > tr:not(.doc-dense-group) > td:first-child > a")].map(a => a.textContent);
			const shown = members.slice(0, 24).map(name => `\t${name},`);
			if (members.length > shown.length) {
				shown.push(`\t<span class="comment">// and ${members.length - shown.length} more</span>`);
			}
			return `${row.id} :: <span class="keyword-type">proc</span>{\n${shown.join("\n")}\n}`;
		}
		const code = row.querySelector("td > code");
		if (!code) {
			return null;
		}
		let head = `<span class="keyword-type">proc</span>`;
		if (table.dataset.cc) {
			head += ` <span class="string">"${table.dataset.cc}"</span>`;
		}
		const sig = code.innerHTML;
		return `${row.id} :: ${sig.startsWith('<span class="keyword-type">proc') ? sig : `${head} ${sig}`}`;
	};

	const definition_of = async (href) => {
		const url = new URL(href, location.href);
		const id = decodeURIComponent(url.hash.slice(1));
		const dir = url.pathname.replace(/\/?$/, "/");
		if (dir === location.pathname.replace(/\/?$/, "/")) {
			const h3 = document.getElementById(id);
			if (h3 && h3.matches(".doc-dense tr")) {
				return dense_definition(h3);
			}
			const preview = h3 && h3.parentElement.querySelector(":scope > div > template.doc-type-preview");
			if (preview) {
				return preview.innerHTML;
			}
			const pre = h3 && h3.parentElement.querySelector(":scope > div > pre.doc-code");
			if (!pre) {
				return null;
			}
			const definition = pre.cloneNode(true);
			definition.querySelectorAll(".copy-code").forEach(btn => btn.remove());
			return definition.innerHTML;
		}
		const json = dir + "types.json";
		if (!types_of.has(json)) {
			types_of.set(json, fetch(json).then(r => r.ok ? r.json() : null).catch(() => null));
		}
		const types = await types_of.get(json);
		// links to declarations of its own package are just `#name`, so are made whole for this page
		return (types && types[id]) ? types[id].replace(/href="#/g, `href="${dir}#`) : null;
	};

	// another package's declarations, from the search data beside its page
	const packages = new Map();
		const families = [null];
	const package_at = dir => {
		if (!packages.has(dir)) {
			packages.set(dir, fetch(dir + "pkg-data.js")
				.then(r => r.ok ? r.text() : null)
				.then(text => {
					if (!text) {
						return null;
					}
					const pkg = Object.values(new Function(text + "\nreturn odin_pkg_data;")().packages)[0];
					return {name: package_import(pkg).import, entities: new Map(pkg.entities.map(e => [e.name, e]))};
				})
				.catch(() => null));
		}
		return packages.get(dir);
	};

	const KINDS = {c: "constant", v: "variable", t: "type", p: "procedure", g: "procedure group", b: "built-in"};
	const escape = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

	// a type's definition; for anything else in another package, what it is and its first sentence
	const preview_of = async href => {
		const url = new URL(href, location.href);
		const dir = url.pathname.replace(/\/?$/, "/");
		if (dir === location.pathname.replace(/\/?$/, "/")) {
			return definition_of(href);
		}
		const pkg = await package_at(dir);
		const entity = pkg && pkg.entities.get(decodeURIComponent(url.hash.slice(1)));
		if (!entity) {
			return null;
		}
		const definition = entity.kind === "t" ? await definition_of(href) : null;
		return definition || `${escape(pkg.name)}.${escape(entity.name)}  <span class="comment">// ${KINDS[entity.kind] || ""}</span>` +
			(entity.d ? `\n<span class="comment doc-value-wrap">// ${escape(entity.d)}</span>` : "");
	};

	const hide = () => {
		clearTimeout(timer);
		current = null;
		if (popover) {
			popover.hidden = true;
		}
	};

	const show = async (key, rect_of, html_of, beside = false) => {
		const html = await html_of();
		if (!html || current !== key) {
			return;
		}
		if (!popover) {
			popover = document.createElement("div");
			popover.className = "odin-type-preview";
			popover.setAttribute("role", "tooltip");
			popover.appendChild(document.createElement("pre")).className = "doc-code";
			document.body.appendChild(popover);
		}
		const pre = popover.firstElementChild;
		pre.innerHTML = html;
		pre.style.maxHeight = "";
		popover.hidden = false;

		// always wholly in view: below the navbar, within the window, and no taller than it
		const navbar = document.querySelector(".odin-menu");
		const top = Math.max(0, navbar ? navbar.getBoundingClientRect().bottom : 0) + 8;
		const bottom = window.innerHeight - 8;
		if (popover.offsetHeight > bottom - top) {
			pre.style.maxHeight = (bottom - top) + "px";
		}
		pre.classList.toggle("cut-off", pre.scrollHeight > pre.clientHeight);

		const r = rect_of();
		const width = document.documentElement.clientWidth;
		let x, y;
		if (beside && r.left - popover.offsetWidth - 12 >= 8) {
			// to the left of the Contents panel, rather than over the list being read
			x = r.left - popover.offsetWidth - 12;
			y = r.top - 8;
		} else {
			x = r.left;
			y = r.bottom + 6;
			if (y + popover.offsetHeight > bottom) {
				y = r.top - 6 - popover.offsetHeight;
			}
		}
		x = Math.max(8, Math.min(x, width - popover.offsetWidth - 8));
		y = Math.max(top, Math.min(y, bottom - popover.offsetHeight));
		popover.style.left = (window.scrollX + x) + "px";
		popover.style.top  = (window.scrollY + y) + "px";
	};

	// types in signatures, links to any declaration on this page from the docs, the Contents and the Index,
	// and links from the docs to other packages' declarations
	const in_list = link => link.closest("#TableOfContents, #pkg-index");
	const link_of = ev => {
		const link = ev.target.closest && ev.target.closest("a[href]");
		// builtins in examples, like `int` and `nil`, are everywhere, so they're only links
		if (!link || link.closest(".odin-type-preview") || link.classList.contains("example-builtin")) {
			return null;
		}
		if (link.matches("pre.doc-code a.code-typename")) {
			return link;
		}
		if (!in_list(link) && (!link.closest(".documentation") || link.closest("h3"))) {
			return null;
		}
		const url = new URL(link.href, location.href);
		if (!url.hash) {
			return null;
		}
		const dir = url.pathname.replace(/\/?$/, "/");
		if (dir !== location.pathname.replace(/\/?$/, "/")) {
			// a package's page, not a collection's or the home page
			return url.origin === location.origin && dir.split("/").length > 3 ? link : null;
		}
		const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
		if (target && target.matches(".doc-dense tr")) {
			return link.closest("tr") === target ? null : link;
		}
		if (!target || !target.matches(".pkg-entity > h3") || link.closest(".pkg-entity") === target.parentElement) {
			return null;
		}
		return link;
	};
	const show_link = link => show(link, () => link.getBoundingClientRect(), () => preview_of(link.getAttribute("href")), !!link.closest("#TableOfContents"));
	document.addEventListener("mouseover", ev => {
		const link = link_of(ev);
		if (link && link !== current && !link.closest(".odin-type-preview")) {
			current = link;
			clearTimeout(timer);
			// longer in the lists, so running the mouse down one doesn't flash a preview for each
			timer = setTimeout(() => show_link(link), in_list(link) ? 450 : 250);
		}
	});
	document.addEventListener("mouseout", ev => {
		const link = link_of(ev);
		if (link && !link.contains(ev.relatedTarget)) {
			hide();
		}
	});
	document.addEventListener("focusin", ev => {
		const link = link_of(ev);
		if (link) {
			current = link;
			show_link(link);
		}
	});
	document.addEventListener("focusout", ev => {
		if (link_of(ev)) {
			hide();
		}
	});
	document.addEventListener("keydown", ev => {
		if (ev.key === "Escape") {
			hide();
		}
	});
	// any scroll, the Contents panel's included
	document.addEventListener("scroll", hide, {passive: true, capture: true});

	// Names in examples, e.g. `strings.split`, look as they did, but hovering one shows what it is,
	// and Ctrl+click (Cmd+click) goes to it; a plain click still selects text
	const here = location.pathname.replace(/\/?$/, "/");
	const mac = document.documentElement.classList.contains("os-macos");

	// `import "core:strings"` and `import str "core:strings"` in the example name its packages
	const imports = new WeakMap();
	const imports_of = code => {
		if (!imports.has(code)) {
			const found = new Map();
			for (const m of code.textContent.matchAll(/^\s*import\s+(?:(\w+)\s+)?"(\w+):([^"]+)"/gm)) {
				found.set(m[1] || m[3].split("/").pop(), `/${m[2]}/${m[3]}/`);
			}
			imports.set(code, found);
		}
		return imports.get(code);
	};

	const name_at = (x, y) => {
		const at = text_at_point(x, y);
		if (!at) {
			return null;
		}
		const [node, offset] = at;
		const code = node.parentElement && node.parentElement.closest("pre > code");
		if (!code || !code.closest(".documentation") || node.parentElement.closest(".hljs-comment, .hljs-string")) {
			return null;
		}
		const text = node.data;
		let start = offset, end = offset;
		while (start > 0 && /[\w.]/.test(text[start - 1])) {
			start -= 1;
		}
		while (end < text.length && /[\w.]/.test(text[end])) {
			end += 1;
		}
		const parts = text.slice(start, end).split(".");
		if (parts.length < 2 || !/^[A-Za-z_]\w*$/.test(parts[0]) || !/^[A-Za-z_]\w*$/.test(parts[1])) {
			return null;
		}
		const range = new Range();
		range.setStart(node, start);
		range.setEnd(node, start + parts[0].length + 1 + parts[1].length);
		return {code, alias: parts[0], name: parts[1], range, key: `${parts[0]}.${parts[1]}`};
	};

	const resolve = async found => {
		let dir = imports_of(found.code).get(found.alias) || (found.alias === window.odin_pkg_name ? here : null);
		if (!dir) {
			// otherwise a core package, unless the example declares it, as in `sb := strings.builder_make()`
			if (new RegExp(`\\b${found.alias}\\s*(:=|:|,)`).test(found.code.textContent)) {
				return null;
			}
			dir = `/core/${found.alias}/`;
		}
		if (dir === here) {
			const h3 = document.getElementById(found.name);
			if (!h3 || !h3.matches(".pkg-entity > h3")) {
				return null;
			}
			return {href: `#${found.name}`, html: () => definition_of(`#${found.name}`)};
		}
		const pkg = await package_at(dir);
		if (!pkg || !pkg.entities.has(found.name)) {
			return null;
		}
		const href = `${dir}#${found.name}`;
		return {href, html: () => preview_of(href)};
	};

	let hovered = null;
	let scheduled = false;
	document.addEventListener("mousemove", ev => {
		const in_code = ev.target.closest && ev.target.closest(".documentation pre > code");
		if (scheduled || (!in_code && !hovered)) {
			return;
		}
		scheduled = true;
		requestAnimationFrame(() => {
			scheduled = false;
			const found = in_code ? name_at(ev.clientX, ev.clientY) : null;
			if (found && hovered && found.key === hovered.key) {
				return;
			}
			if (hovered && current === hovered) {
				hide();
			}
			hovered = found;
			if (!found) {
				return;
			}
			current = found;
			clearTimeout(timer);
			timer = setTimeout(async () => {
				const target = await resolve(found);
				if (target && current === found) {
					const hint = `\n<span class="comment">// ${mac ? "\u2318" : "Ctrl"}+click to go to it</span>`;
					show(found, () => found.range.getBoundingClientRect(), async () => (await target.html()) + hint);
				}
			}, 250);
		});
	});
	// a value too long to show at the end of its line, where the box would cut it off, shows here instead
	const measure = document.createElement("canvas").getContext("2d");
	document.addEventListener("mouseover", ev => {
		const span = ev.target.closest && ev.target.closest("pre.doc-code .doc-value, table.doc-dense .doc-value");
		if (!span || span === current || span.closest(".odin-type-preview")) {
			return;
		}
		const pre = span.closest("pre, td");
		const style = getComputedStyle(pre);
		measure.font = `${style.fontSize} ${style.fontFamily}`;
		const room = pre.getBoundingClientRect().right - parseFloat(style.paddingRight) - span.getBoundingClientRect().right;
		const long = measure.measureText(` // ${span.dataset.value}`).width > room;
		span.classList.toggle("doc-value-long", long);
		if (long) {
			current = span;
			clearTimeout(timer);
			show(span, () => span.getBoundingClientRect(), () => `<span class="comment doc-value-wrap">// ${escape(span.dataset.value)}</span>`);
		}
	});
	document.addEventListener("mouseout", ev => {
		const span = ev.target.closest && ev.target.closest("pre.doc-code .doc-value, table.doc-dense .doc-value");
		if (span && span === current && !span.contains(ev.relatedTarget)) {
			hide();
		}
	});

	document.addEventListener("click", async ev => {
		if (!(ev.ctrlKey || ev.metaKey)) {
			return;
		}
		const found = name_at(ev.clientX, ev.clientY);
		if (!found) {
			return;
		}
		ev.preventDefault();
		const target = await resolve(found);
		if (target) {
			location.href = new URL(target.href, location.href).href;
		}
	});
}

var odin_pkg_name;

function package_import(pkg) {
	// what code calls a package, `posix` for "core:sys/posix", rather than what it calls itself, `sys_posix`;
	// a path ending in something that isn't a name, as "vendor:lua/5.4" does, has to be imported as one, so its own is the likeliest
	if (pkg.import === undefined) {
		const parts = pkg.path.split("/");
		const last = parts[parts.length - 1];
		pkg.import = /^[A-Za-z_]\w*$/.test(last) ? last : pkg.name;
		pkg.import_path = `${pkg.collection}:${parts.slice(parts.indexOf(pkg.collection) + 1).join("/")}`;
	}
	return pkg;
}

let odin_search = document.getElementById("odin-search");
if (odin_search) {
	// Native autofocus can scroll back to the search box on reload or Back.
	if (fresh_navigation && !location.hash && document.activeElement === document.body) {
		odin_search.focus({preventScroll: true});
	}

	function getElementsByClassNameArray(x) {
		return Array.from(document.getElementsByClassName(x));
	}

	function escape_html(text) {
		return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}

	function strcmp(a, b) {
		return ((a == b) ? 0 : ((a > b) ? 1 : -1));
	}
	function get_key_string(ev) {
		let name;
		let ignore_shift = false;
		switch (ev.which) {
		case 13:
			name = "Enter";
			break;
		case 27:
			name = "Esc";
			break;
		case 38:
			name = "Up";
			break;
		case 40:
			name = "Down";
			break;
		default:
			ignore_shift = true;
			name = ev.key != null ? ev.key : String.fromCharCode(ev.charCode || ev.keyCode);
		}
		if (!ignore_shift && ev.shiftKey) name = "Shift+" + name;
		if (ev.altKey) name = "Alt+" + name;
		if (ev.ctrlKey) name = "Ctrl+" + name;
		return name;
	}
	function clamp(x, lo, hi) {
		if (x < lo) {
			return lo;
		} else if (x > hi) {
			return hi;
		}
		return x;
	}

	// ---------------------------------------------------------------------
	// Matching
	//
	// A query is split into whitespace/dot separated tokens ("os read" and
	// "os.read" both become ["os", "read"]). Every token must match an entity
	// for it to appear, and each token is scored by the best of three
	// strategies, strongest signal first:
	//
	//   1. substring  - the token appears verbatim; graded by where/how well
	//   2. acronym    - the token maps onto the initials of the words / camel
	//                    humps of the name (e.g. "rai" -> resource_acquisition_is)
	//   3. fuzzy      - the token is a scattered subsequence (typo tolerant)
	//
	// Score first. Only collect character positions for the visible results.
	// ---------------------------------------------------------------------

	function is_sep(c)   { return c === '_' || c === ' ' || c === '.' || c === '/' || c === ':'; }
	function is_lower(c) { return c >= 'a' && c <= 'z'; }
	function is_upper(c) { return c >= 'A' && c <= 'Z'; }
	function is_digit(c) { return c >= '0' && c <= '9'; }

	// Index in `full` where the declaration name begins, i.e. just past the
	// single dot that separates the package from the name ("pkg.name"). For
	// built-ins (no dot) the whole string is the name.
	function name_start_of(full) {
		let dot = full.indexOf('.');
		return dot < 0 ? 0 : dot + 1;
	}

	// Graded verbatim-substring match. Rather than giving every hit the same
	// flat score (which forced the sort onto an alphabetical tiebreak and
	// buried the obvious matches), grade it by *where* and *how well* it lands.
	const EXACT_NAME_BONUS = 10000;
	const COVERAGE_WEIGHT = 3000;

	function substring_match(str, token, lc_str, lc_tok, indices) {
		let first = lc_str.indexOf(lc_tok);
		if (first < 0) {
			return null;
		}

		const dot_idx    = str.indexOf('.');
		const name_start = dot_idx < 0 ? 0 : dot_idx + 1;
		const name_len   = str.length - name_start;
		const pkg_len    = dot_idx < 0 ? 0 : dot_idx;

		const BASE              = 100000; // keep every substring hit above any acronym/fuzzy hit
		const NAME_BONUS        =   4000; // match falls in the declaration name, not the package
		const WORD_START_BONUS  =   2000; // match begins at a word boundary ( _ . space or start )
		const NAME_PREFIX_BONUS =   2000; // match is the very start of the name
		const CAMEL_BONUS_S     =   1000; // match begins on a camelCase hump
		const CASE_BONUS        =    250; // matched with the exact case the user typed

		let best_score = -Infinity;
		let best_idx   = first;

		// The first occurrence is not always the most relevant (a hit in the
		// package name loses to one in the declaration name), so score every
		// occurrence and keep the best.
		for (let i = first; i >= 0; i = lc_str.indexOf(lc_tok, i + 1)) {
			const end         = i + token.length;
			const in_name     = i >= name_start;
			const char_before = i > 0 ? str.charAt(i - 1) : '.';
			const word_start  = i === name_start || is_sep(char_before);
			const camel       = i > 0 && (is_lower(str.charAt(i - 1)) || is_digit(str.charAt(i - 1))) && is_upper(str.charAt(i));
			const exact_name  = in_name && i === name_start && end === str.length;

			let s = BASE;
			if (in_name)                     s += NAME_BONUS;
			if (word_start)                  s += WORD_START_BONUS;
			if (in_name && i === name_start) s += NAME_PREFIX_BONUS;
			if (camel)                       s += CAMEL_BONUS_S;
			if (exact_name)                  s += EXACT_NAME_BONUS;
			if (str.startsWith(token, i)) s += CASE_BONUS;

			// Coverage: how much of the segment it lands in the match fills
			// (clamped to 1 for tokens that straddle a boundary).
			const seg = in_name ? name_len : (pkg_len || str.length);
			s += Math.round(Math.min(token.length / Math.max(seg, 1), 1) * COVERAGE_WEIGHT);

			// Gently prefer shorter identifiers and earlier match positions.
			s -= Math.min(str.length, 100);
			s -= Math.min(Math.max(i - name_start, 0), 50);

			if (s > best_score) {
				best_score = s;
				best_idx   = i;
			}
		}

		if (indices) {
			for (let k = 0; k < token.length; k++) indices.push(best_idx + k);
		}
		return best_score;
	}

	// Acronym / initialism match: the token letters map, in order, onto the
	// starts of words (after a separator or on a camelCase / digit hump).
	function acronym_match(str, token, lc_tok, indices, lower) {
		if (token.length < 2) {
			return null; // a single-letter "acronym" is noise
		}
		const name_start  = name_start_of(str);

		const simple = ascii.test(str);
		let ti      = 0;
		let first = -1, last = -1;
		let anchored_at_name_start = false;

		for (let i = 0; i < str.length && ti < token.length; i++) {
			const c    = str.charAt(i);
			if ((simple ? lower[i] : c.toLowerCase()) !== lc_tok.charAt(ti)) continue;
			const prev = i > 0 ? str.charAt(i - 1) : '';
			const word_start =
				i === 0 ||
				is_sep(prev) ||
				(is_upper(c) && (is_lower(prev) || is_digit(prev))) ||
				(is_digit(c) && !is_digit(prev) && !is_sep(prev));

			if (word_start) {
				if (ti === 0 && i === name_start) {
					anchored_at_name_start = true;
				}
				if (ti === 0) first = i;
				last = i;
				if (indices) indices.push(i);
				ti += 1;
			}
		}

		if (ti !== token.length) {
			return null;
		}

		const ACRONYM_BASE = 50000; // below any substring hit, above any fuzzy hit
		let s = ACRONYM_BASE;
		if (first >= name_start)  s += 2000; // initials taken from the name, not the package
		if (anchored_at_name_start)    s += 2000; // ...and starting at the name's first word
		// Tighter runs (fewer skipped words) are better.
		s -= Math.min(last - first, 100);
		s -= Math.min(str.length, 100);
		return s;
	}

	// Fuzzy subsequence match (typo tolerant fallback).
	function fuzzy_match(str, pattern, matched_indices, lower, key) {
		// Score consts
		const ADJACENCY_BONUS            =  5; // bonus for adjacent matches
		const SEPARATOR_BONUS            = 10; // bonus if match occurs after a separator
		const CAMEL_BONUS                = 10; // bonus if match is uppercase and prev is lower
		const SEEN_DOT_BONUS             = 10;
		const LEADING_LETTER_PENALTY     = -3; // penalty applied for every letter in str before the first match
		const MAX_LEADING_LETTER_PENALTY = -9; // maximum penalty for leading letters
		const UNMATCHED_LETTER_PENALTY   = -1; // penalty for every letter that doesn't matter

		// Loop variables
		let score          = 0;
		let pattern_idx    = 0;
		let pattern_length = pattern.length;
		let str_idx        = 0;
		let str_length     = str.length;
		let prev_matched   = false;
		let prev_lower     = false;
		let prev_separator = true;  // true so if first letter match gets separator bonus

		// Use "best" matched letter if multiple string letters match the pattern
		let best_letter       = null;
		let best_lower        = null;
		let best_letter_idx   = null;
		let best_letter_score = 0;
		let seen_dot = false;

		const simple = ascii.test(str) && ascii.test(pattern);
		// Loop over string
		while (str_idx != str_length) {
			let pattern_char = pattern_idx != pattern_length ? pattern.charAt(pattern_idx) : null;
			let str_char     = str.charAt(str_idx);

			let pattern_lower = simple ? key[pattern_idx] : pattern_char?.toLowerCase();
			let str_lower     = simple ? lower[str_idx] : str_char.toLowerCase();
			const upper = simple ? is_upper(str_char) : str_char === str_char.toUpperCase() && str_lower !== str_char;

			let next_match = pattern_char && pattern_lower == str_lower;
			let rematch    = best_letter && best_lower == str_lower;

			let advanced       = next_match && best_letter;
			let pattern_repeat = best_letter && pattern_char && best_lower == pattern_lower;
			if (advanced || pattern_repeat) {
				score += best_letter_score;
				if (matched_indices) matched_indices.push(best_letter_idx);
				best_letter = null;
				best_lower = null;
				best_letter_idx = null;
				best_letter_score = 0;
			}

			if (next_match || rematch) {
				let new_score = 0;

				// Apply penalty for each letter before the first pattern match
				// Note: std::max because penalties are negative values. So max is smallest penalty.
				if (pattern_idx == 0) {
					let penalty = Math.max(str_idx * LEADING_LETTER_PENALTY, MAX_LEADING_LETTER_PENALTY);
					score += penalty;
				}

				// Apply bonus for consecutive bonuses
				if (prev_matched) {
					new_score += ADJACENCY_BONUS;
				}

				// Apply bonus for matches after a separator
				if (prev_separator) {
					new_score += SEPARATOR_BONUS;
				}

				// Apply bonus across camel case boundaries. Includes "clever" isLetter check.
				if (prev_lower && upper) {
					new_score += CAMEL_BONUS;
				}

				// Update patter index IFF the next pattern letter was matched
				if (next_match) {
					pattern_idx += 1;
				}

				// Update best letter in str which may be for a "next" letter or a "rematch"
				if (new_score >= best_letter_score) {

					// Apply penalty for now skipped letter
					if (best_letter != null) {
						score += UNMATCHED_LETTER_PENALTY;
					}

					best_letter = str_char;
					best_lower = str_lower;
					best_letter_idx = str_idx;
					best_letter_score = new_score;
					if (seen_dot) {
						// Priorities declaration name not package
						best_letter_score += SEEN_DOT_BONUS;
					}
				}

				prev_matched = true;
			} else {
				score += UNMATCHED_LETTER_PENALTY;
				prev_matched = false;
			}

			// Includes "clever" isLetter check.
			prev_lower = simple ? is_lower(str_char) : str_char === str_lower && str_lower !== str_char.toUpperCase();
			if (str_char == '.') {
				seen_dot = true;
			}

			// Match separator.
			//
			// NOTE: the original code advanced `pattern_idx` here on *every*
			// separator in the string, regardless of the pattern. That let a
			// query "complete" simply by consuming enough separators, so
			// patterns that were not really present were reported as matches
			// (e.g. "xyzij" matching "a_b_c_d_e"). That advance has been
			// removed so matching is a correct subsequence test.
			prev_separator = str_char == '_' || str_char == ' ' || str_char == '.';

			str_idx += 1;
		}

		// Apply score for last match
		if (best_letter) {
			score += best_letter_score;
			if (matched_indices) matched_indices.push(best_letter_idx);
		}

		let matched = pattern_idx == pattern_length;
		if (!matched) {
			return null;
		}
		return score;
	}

	const ascii = /^[\x00-\x7f]*$/;

	function match_entity(full, tokens, indices) {
		let total = 0;
		const lower = full.toLowerCase();
		for (const token of tokens) {
			const key = token.lower;
			let score = substring_match(full, token.text, lower, key, indices);
			if (score === null) {
				const start = indices?.length;
				score = acronym_match(full, token.text, key, indices, lower);
				if (score === null) {
					if (indices) indices.length = start;
					score = fuzzy_match(full, token.text, indices, lower, key);
					if (score === null) return null;
				}
			}
			total += score;
		}
		return total;
	}

	// "Buffer->length", as an Objective-C method is called, is "Buffer length" too
	function tokenize(text) {
		return text.replace(/->/g, ".").split(/[\s.]+/).filter(function(t) { return t.length > 0; });
	}

	// Kinds a searcher is most likely to be after, used only to break exact
	// score ties. Lower = higher priority.
	const KIND_RANK = {
		"pkg": -1, // package
		"p": 0, // procedure
		"g": 0, // procedure group
		"t": 1, // type
		"b": 2, // builtin / intrinsic
		"v": 3, // variable
		"c": 4, // constant
	};

	const MAX_RESULTS = 32;
	const MAX_PER_FAMILY = 4;
	// Bits 1..26 are exact for letters. Other characters share bit zero.
	function letter_bit(code) {
		return code >= 97 && code <= 122 ? 1 << (code - 96) : 1;
	}

	function mask(text) {
		let bits = 0;
		for (let i = 0; i < text.length; i++) bits |= letter_bit(text.charCodeAt(i));
		return bits;
	}

	// Keep these below the exact-name bonus. Only unqualified substring
	// hits get a preference: fuzzy scores are on a much smaller scale.
	const COMMON_PRIORITY = 750;
	const common_packages = new Set(["fmt", "os", "strings", "mem", "math", "io", "slice"]);
	function package_priority(pkg) {
		if (pkg.path === "/base/builtin") return 1000;
		if (pkg.collection !== "core") return 0;
		const path = package_import(pkg).import_path.slice("core:".length);
		if (common_packages.has(path)) return COMMON_PRIORITY;
		return path.includes("/") ? 250 : 500;
	}

	const MAX_COMPLETION = 2;
	function index_completions(completions, pkg) {
		// When a common package defines both names (print -> printf,
		// println), give the short completion partial exact-name credit.
		// Replace the usual coverage loss with 200 points per extra letter.
		const declared = new Set(pkg.entities.map(e => e.name));
		for (const e of pkg.entities) {
			for (let extra = 1; extra <= MAX_COMPLETION && e.name.length - extra >= 4; extra++) {
				const prefix = e.name.slice(0, -extra);
				if (!declared.has(prefix)) continue;
				const coverage = Math.round(prefix.length / e.name.length * COVERAGE_WEIGHT);
				const bonus = EXACT_NAME_BONUS + COVERAGE_WEIGHT - coverage - 200 * extra;
				if (!completions.has(prefix)) completions.set(prefix, new Map());
				completions.get(prefix).set(e, bonus);
			}
		}
	}

	let index;
	function prepare_search(entities, global = true) {
		const n = entities.length;
		// Slot zero is neutral for package links and package-local searches.
		const packages = new Map();
		const families = [null];
		const imports = [""];
		const priorities = [0];
		const completions = new Map();
		if (global) {
			for (const [key, pkg] of Object.entries(odin_pkg_data.packages)) {
				packages.set(key, imports.length);
				// Siblings share a collection and first path component, e.g. core:rexcode.
				families.push(package_import(pkg).import_path.split("/")[0]);
				imports.push(package_import(pkg).import.toLowerCase());
				const priority = package_priority(pkg);
				priorities.push(priority);
				if (priority === COMMON_PRIORITY) index_completions(completions, pkg);
			}
		}
		const package_ids = new Uint16Array(n);
		const masks = new Int32Array(n);
		const names = new Array(n);
		const aliases = new Array(n);
		const initials = new Int32Array(n);
		const lengths = new Uint32Array(n);
		for (let i = 0; i < n; i++) {
			const e = entities[i];
			if (global && e.kind !== "pkg") package_ids[i] = packages.get(e.pkg);
			// Unicode case conversion can depend on context or change length.
			// Always send these names and package bonus candidates to the scorer.
			if (e.kind === "pkg" || !ascii.test(e.full) || (e.alt && !ascii.test(e.alt))) {
				masks[i] = -1;
				continue;
			}
			const name = names[i] = e.full.toLowerCase();
			masks[i] = mask(name);
			lengths[i] = name.length - name.indexOf(".") - 1;
			initials[i] = letter_bit(name.charCodeAt(name.indexOf(".") + 1));
			if (e.alt) {
				const alt = aliases[i] = e.alt.toLowerCase();
				masks[i] |= mask(alt);
				lengths[i] = Math.min(lengths[i], alt.length - alt.indexOf(".") - 1);
				initials[i] |= letter_bit(alt.charCodeAt(alt.indexOf(".") + 1));
			}
		}
		index = {scores: new Float64Array(n), families, completions, masks, names, aliases, initials, lengths, package_ids, imports, priorities, neutral: imports.map(() => 0)};
	}

	// With ASCII inputs a subsequence is necessary and sufficient. If only
	// prefixes can win we can skip the separate substring test altogether.
	function candidate(name, tokens, need_substring, count_only) {
		let rank = count_only ? 1 : 2;
		for (let t = 0; t < tokens.length; t++) {
			const key = tokens[t].lower;
			// Only test for a substring once we know the token matches.
			const first = name.indexOf(key[0]);
			if (first < 0) return 0;
			let pos = first;
			for (let i = 1; i < key.length; i++) {
				pos = name.indexOf(key[i], pos + 1);
				if (pos < 0) return 0;
			}
			if (need_substring && rank === 2 && pos - first + 1 > key.length &&
				!name.includes(key, first + 1)) rank = 1;
		}
		return rank;
	}

	// Retain up to four recent dropdowns for backspace. Reuse a result
	// only when its ordering was independent of the previous query.
	const recent = new Map();
	let search_cache = null;
	function reset_search_cache() {
		recent.clear();
		search_cache = null;
	}

	function score_entity(entity, query, id, result) {
		let score = match_entity(entity.full, query.tokens);
		if (score !== null && query.completions) score += query.completions.get(entity) || 0;
		if (score !== null && entity.kind === "pkg") {
			const name = entity.name.toLowerCase();
			if (query.key === name || query.key === name.slice(name.lastIndexOf("/") + 1)) score += 20000;
		}
		if (entity.alt !== undefined) {
			const alt = match_entity(entity.alt, query.tokens);
			if (alt !== null && (score === null || alt > score)) {
				if (result) result.alt = true;
				score = alt;
			}
		}
		if (score === null) return null;
		// A substring scores at least BASE minus the length and position penalties.
		if (query.qualified || score >= MIN_LITERAL) score += query.bonuses[index.package_ids[id]];
		return score;
	}

	function compare_results(a, b, query) {
		if (a.score !== b.score) return b.score - a.score;
		// Tie-break: prefer what isn't deprecated, the more likely kind, then
		// shorter names, then alphabetical order, so equal-scoring ties resolve
		// toward the more probable target instead of whatever happens to sort first.
		if (!a.entity.dep !== !b.entity.dep) {
			return a.entity.dep ? 1 : -1;
		}
		let ka = KIND_RANK[a.entity.kind]; if (ka === undefined) ka = 5;
		let kb = KIND_RANK[b.entity.kind]; if (kb === undefined) kb = 5;
		if (ka !== kb) {
			return ka - kb;
		}
		if (a.entity.name.length !== b.entity.name.length) {
			return a.entity.name.length - b.entity.name.length;
		}
		const order = strcmp(a.entity.name, b.entity.name);
		if (order) return order;
		// Stable sorting used to inherit the previous query's order for
		// identical names. Resolve these rare ties without sorting every hit.
		for (let q = query.previous; q; q = q.previous) {
			const diff = score_entity(b.entity, q, b.id) - score_entity(a.entity, q, a.id);
			if (diff) {
				query.inherited = true;
				return diff;
			}
		}
		// Reinserting displaced representatives must preserve original tie order.
		return a.id - b.id;
	}

	// Keep one representative per declaration name and package family ahead
	// of repeats. A literal hit scores 99850..123250, an acronym at most
	// 54000. Put repeats between those bands, preserving their relative order.
	const REPEAT_PENALTY = 30000;
	const MIN_LITERAL = 100000 - 100 - 50;

	function insert_result(results, item, query) {
		let j = results.length;
		while (j && compare_results(item, results[j - 1], query) < 0) j--;
		if (j < MAX_RESULTS) {
			results.splice(j, 0, item);
			if (results.length > MAX_RESULTS) results.pop();
		}
	}

	function diversify(results, item, query) {
		const family = index.families[index.package_ids[item.id]];
		if (!family) return; // package links
		for (let i = 0; i < results.length; i++) {
			const other = results[i];
			if (other.score < MIN_LITERAL) break;
			if (other.entity.name !== item.entity.name ||
				index.families[index.package_ids[other.id]] !== family) continue;
			if (compare_results(item, other, query) < 0) {
				// A better representative arrived later. Reinsert the old one
				// at its lower rank before admitting the new winner.
				results.splice(i, 1);
				other.score -= REPEAT_PENALTY;
				insert_result(results, other, query);
			} else {
				item.score -= REPEAT_PENALTY;
			}
			return;
		}
	}

	// Only for filling gaps below the ranked hits. Prefer an intact prefix
	// in the declaration, then compact subsequences in shorter names.
	function refill_score(name, key) {
		const start = name.indexOf(".") + 1;
		const first = name.indexOf(key[0]);
		if (first < 0) return -Infinity;
		let pos = first;
		let prefix = 1;
		for (let i = 1; i < key.length; i++) {
			pos = name.indexOf(key[i], pos + 1);
			if (pos < 0) return -Infinity;
			if (pos === first + i) prefix++;
		}
		return (first >= start ? 64 : 0) + 64 * prefix - 4 * (pos - first) - name.length;
	}

	// Limit sibling packages competing for the dropdown (e.g. the different
	// architectures in core:rexcode). A single package can still show its
	// related declarations together. Never discard candidates from the cache.
	function limit_families(results, entities, query, matches, count, nonprefix) {
		const first = new Map();
		const counts = new Map();
		for (const {entity, id} of results) {
			const family = index.families[index.package_ids[id]];
			if (!family) continue;
			if (!first.has(family)) first.set(family, entity.pkg);
			else if (first.get(family) !== entity.pkg) counts.set(family, 0);
		}
		if (!counts.size) return;
		let kept = 0;
		for (const item of results) {
			const family = index.families[index.package_ids[item.id]];
			const used = counts.get(family);
			if (used === MAX_PER_FAMILY) continue;
			if (used !== undefined) counts.set(family, used + 1);
			results[kept++] = item;
		}
		if (kept === results.length) return;
		results.length = kept;
		if (count <= MAX_RESULTS) return;

		refill(results, entities, query, matches, count, nonprefix);
	}

	function refill(results, entities, query, matches, count, nonprefix) {
		const {scores, families, package_ids, names, aliases} = index;
		const room = new Map();
		const selected = new Set();
		for (const item of results) {
			selected.add(item.id);
			const family = families[package_ids[item.id]];
			if (family) room.set(family, (room.get(family) ?? MAX_PER_FAMILY) - 1);
		}
		const available = families.map(f => room.get(f) ?? MAX_PER_FAMILY);
		const extra = [];
		const limit = MAX_RESULTS - results.length;
		const key = query.tokens[0].lower;
		let cutoff = -Infinity;

		function offer(id, score) {
			const pkg = package_ids[id];
			if (available[pkg] <= 0 || selected.has(id)) return;
			const item = {entity: entities[id], score, alt: false, id};
			const family = families[pkg];
			if (family) {
				let left = available[pkg];
				for (let j = 0; j < extra.length; j++) {
					if (families[package_ids[extra[j].id]] !== family) continue;
					if (--left > 0) continue;
					if (compare_results(item, extra[j], query) >= 0) return;
					extra.splice(j, 1);
					break;
				}
			}
			insert_result(extra, item, query);
			if (extra.length > limit) extra.pop();
			if (extra.length === limit) cutoff = extra[limit - 1].score;
		}

		// First use scores already computed. NaN denotes a skipped non-prefix
		// candidate, -Infinity a known subsequence without a literal hit.
		for (let i = 0; i < count; i++) {
			const score = scores[i];
			if (!Number.isFinite(score)) continue;
			const id = matches[i];
			// Compare all ASCII subsequences on the same scale, including
			// those fully scored before the first pass reached its cutoff.
			if (score < MIN_LITERAL && names[id] && query.tokens[0].ascii) scores[i] = -Infinity;
			else if (score >= cutoff) offer(id, score);
		}
		for (let i = 0; i < count; i++) {
			if (!Number.isNaN(scores[i])) continue;
			const id = matches[i];
			const pkg = package_ids[id];
			if (available[pkg] <= 0 || cutoff > nonprefix + query.bonuses[pkg]) continue;
			if (names[id].includes(key) || aliases[id]?.includes(key)) {
				const score = score_entity(entities[id], query, id);
				if (score >= cutoff) offer(id, score);
			} else {
				scores[i] = -Infinity;
			}
		}
		// Avoid running the full fuzzy scorer on thousands of skipped hits.
		if (cutoff < MIN_LITERAL) {
			for (let i = 0; i < count; i++) {
				if (scores[i] !== -Infinity) continue;
				const id = matches[i];
				if (available[package_ids[id]] <= 0) continue;
				let score = refill_score(names[id], key);
				if (aliases[id]) score = Math.max(score, refill_score(aliases[id], key));
				if (score > -Infinity && score >= cutoff) offer(id, score);
			}
		}
		results.push(...extra);
	}

	function fuzzy_entity_match(entities, search_text, all = false) {
		const tokens = tokenize(search_text).map(text => ({text, lower: text.toLowerCase(), ascii: ascii.test(text)}));
		if (!tokens.length) return [];

		const previous = search_cache && search_text.startsWith(search_cache.query.text) ? search_cache : null;
		const key = search_text.trim().toLowerCase();
		const qualifier = /^([a-z_][a-z0-9_]*)\./.exec(key);
		const qualified = !!qualifier;
		// A named import wins even when the second token is only a fuzzy
		// match. Use a bound above the whole unqualified score range.
		const explicit = 122250 * tokens.length + 35 * key.length + 20001;
		const bonuses = qualified ? index.imports.map(name => name === qualifier[1] ? explicit : 0)
			: tokens.length === 1 ? index.priorities : index.neutral;
		const completions = index.completions.get(search_text.trim());
		const query = {text: search_text, key, tokens, previous: previous?.query, qualified, bonuses, completions};
		if (!all && !previous && recent.has(search_text)) {
			const cached = recent.get(search_text);
			search_cache = {query, matches: cached.matches, count: cached.results.total};
			return cached.results;
		}
		const source = previous?.matches;
		const length = source ? previous.count : entities.length;
		const matches = new Uint32Array(length);
		const scores = index.scores; // Scratch space aligned with matches, never cached.
		let count = 0;
		const results = [];
		const group = !qualified && tokens.length === 1 && index.families.length > 1;
		let cutoff = -Infinity;
		const {masks, names, aliases, initials, lengths} = index;
		const simple = tokens.every(t => t.ascii);
		const bits = tokens.reduce((m,t) => m | mask(t.lower), 0);
		const size = tokens[0].lower.length;
		const first = letter_bit(tokens[0].lower.charCodeAt(0));
		// Retain short completions even after the ordinary prefix cutoff rises.
		const exact_limit = completions ? size + MAX_COMPLETION : size;
		const letter = tokens.length === 1 && size === 1 && first !== 1;
		// Upper bounds from the unchanged bonuses: substring <= 122250,
		// acronym <= 54000, fuzzy <= 35 per letter. Above this cutoff every
		// token has to match verbatim for the result to enter the top 32.
		const fallback = tokens.reduce((m, t) => Math.max(m, 35 * t.text.length), 54000);
		const threshold = (tokens.length - 1) * Math.max(122250, fallback) + fallback;
		// Away from the name prefix, word-start and camel are exclusive,
		// and the name must be at least one character longer than the hit.
		const nonprefix = tokens.length === 1 ? Math.max(fallback, 106250 + Math.round(3000 * size / (size + 1))) : Infinity;
		for (let i = 0; i < length; i++) {
			const id = source ? source[i] : i;
			if (simple && (masks[id] & bits) !== bits) continue;
			if (simple && names[id]) {
				// Compare the unboosted upper bounds to the score needed by this package.
				const required = cutoff - bonuses[index.package_ids[id]];
				// At a prefix the largest possible bonus depends on coverage.
				const skip = required > nonprefix && (!(initials[id] & first) ||
					(lengths[id] > exact_limit && required > 108250 + Math.round(3000 * size / lengths[id])));
				if (letter) {
					if (skip) {
						scores[count] = NaN;
						matches[count++] = id;
						continue;
					}
				} else {
					let rank = candidate(names[id], tokens, required > threshold, skip);
					if (rank < 2 && aliases[id]) rank = Math.max(rank, candidate(aliases[id], tokens, required > threshold, skip));
					if (!rank) continue;
					if (rank === 1) {
						scores[count] = skip ? NaN : -Infinity;
						matches[count++] = id;
						continue;
					}
				}
			}
			const entity = entities[id];
			const score = score_entity(entity, query, id);
			if (score === null) continue;
			scores[count] = score;
			matches[count++] = id;
			if (score < cutoff) continue;
			const item = {entity, score, alt: false, id};
			if (all) {
				results.push(item);
				continue;
			}
			if (group && score >= MIN_LITERAL) diversify(results, item, query);
			if (item.score >= cutoff) insert_result(results, item, query);
			if (results.length === MAX_RESULTS) cutoff = results[MAX_RESULTS - 1].score;
		}
		search_cache = {query, matches, count};
		if (all) {
			// Package filtering consumes every score and no highlight positions.
			results.sort((a, b) => compare_results(a, b, query));
			return results;
		}
		if (group && !index.imports.includes(key)) limit_families(results, entities, query, matches, count, nonprefix);
		for (const item of results) {
			const e = item.entity;
			if (e.alt !== undefined) score_entity(e, query, item.id, item);
			item.indices = [];
			match_entity(item.alt ? e.alt : e.full, tokens, item.indices);
		}
		results.total = count;
		if (!all && !query.inherited && /^[a-zA-Z0-9_]+$/.test(search_text)) {
			if (recent.size === 4) recent.delete(recent.keys().next().value);
			recent.set(search_text, {matches, results});
		}
		return results;
	}

	// Wrap the matched index ranges of full[from,to) in <b>, coalescing runs of
	// adjacent matched characters into a single span.
	function highlight_range(full, idx_set, from, to) {
		let out = "";
		let i = from;
		while (i < to) {
			if (idx_set.has(i)) {
				let j = i;
				while (j < to && idx_set.has(j)) j++;
				out += "<b>" + full.substring(i, j) + "</b>";
				i = j;
			} else {
				let j = i;
				while (j < to && !idx_set.has(j)) j++;
				out += full.substring(i, j);
				i = j;
			}
		}
		return out;
	}

	{
		const IS_PACKAGE_PAGE = odin_search.className == "odin-search-package";
		const IS_PACKAGE_BUILTIN = IS_PACKAGE_PAGE && odin_pkg_name == "builtin";

		let entities = [];
		function add_entity(odin_pkg_name, e) {
			if (odin_pkg_name == "") {
				e.pkg = "builtin";
				e.full = e.name;
			} else {
				// `queue.push`, as code calls it, rather than `container_queue.push`, as its package calls itself
				e.pkg = odin_pkg_name;
				e.full = package_import(odin_pkg_data.packages[odin_pkg_name]).import+'.'+e.name;
			}
			entities.push(e);
		}

		// A binding is also found by the C name it links to, "SDL_CreateWindow" for CreateWindow.
		// An Objective-C class is found by its own name, "MTLBuffer" for Buffer,
		// and so are its methods, "MTLBuffer.length" for Buffer_length.
		function add_alt_names(pkg_name, pkg_entities) {
			let classes = null;
			for (let j = 0; j < pkg_entities.length; j++) {
				let e = pkg_entities[j];
				if (e.c !== undefined) {
					e.alt = pkg_name+'.'+e.c;
				}
				if (e.objc !== undefined) {
					classes = classes || new Map();
					classes.set(e.name, e.objc);
					e.alt = pkg_name+'.'+e.objc;
				}
			}
			if (classes === null) {
				return;
			}
			for (let j = 0; j < pkg_entities.length; j++) {
				let e = pkg_entities[j];
				let sep = e.name.indexOf('_');
				let objc = (e.kind == "p" || e.kind == "g") && sep > 0 ? classes.get(e.name.substring(0, sep)) : undefined;
				if (objc !== undefined) {
					e.alt = pkg_name+'.'+objc+'.'+e.name.substring(sep + 1);
				}
			}
		}

		if (IS_PACKAGE_PAGE) {
			let pkg_name = odin_pkg_name;
			let entities = odin_pkg_data.packages[pkg_name].entities;
			add_alt_names(package_import(odin_pkg_data.packages[pkg_name]).import, entities);
			for (let j = 0; j < entities.length; j++) {
				add_entity(pkg_name, entities[j]);
			}
			if (IS_PACKAGE_BUILTIN) {
				pkg_name = "runtime";
				let entities = odin_pkg_data.packages[pkg_name].entities;
				for (let j = 0; j < entities.length; j++) {
					let entity = entities[j];
					if (entity.builtin) {
						add_entity(pkg_name, entity);
					}
				}
			}
		} else {
			let all_packages = Object.entries(odin_pkg_data.packages);
			for (let i = 0; i < all_packages.length; i++) {
				let [pkg_name, pkg] = all_packages[i];
				let entities = pkg.entities;
				add_alt_names(package_import(pkg).import, entities);
				for (let j = 0; j < entities.length; j++) {
					let e = entities[j];
					if (e.builtin) {
						let be = Object.assign({}, e);
						add_entity("", be);
					}
					add_entity(pkg_name, e);
				}
			}
			// e.g. `core:image/png`, which leads to the package's page
			for (let i = 0; i < all_packages.length; i++) {
				let [pkg_name, pkg] = all_packages[i];
				let parts = pkg.path.split("/");
				let path = parts.slice(parts.indexOf(pkg.collection) + 1).join("/");
				if (path !== "") {
					entities.push({kind: "pkg", name: path, pkg: pkg_name, full: `${pkg.collection}:${path}`, path: pkg.path});
				}
			}
		}

		prepare_search(entities, !IS_PACKAGE_PAGE);

		let odin_search_results = document.getElementById("odin-search-results");
		let odin_search_time    = document.getElementById("odin-search-time");
		let odin_search_filter  = document.getElementById("odin-search-filter");
		let curr_search_index   = -1;
		let curr_search_value   = "";

		let pkg_entities = getElementsByClassNameArray("pkg-entity");
		let dense_rows = [...document.querySelectorAll(".doc-dense tbody > tr")];
		let pkg_headers = getElementsByClassNameArray("pkg-header");
		let pkg_top = document.getElementById("pkg-top");

		// Accessibility: expose the search box + results as an ARIA combobox
		// driving a listbox, so screen readers announce the active result.
		odin_search.setAttribute("role", "combobox");
		odin_search.setAttribute("aria-autocomplete", "list");
		odin_search.setAttribute("aria-expanded", "false");
		odin_search.setAttribute("aria-haspopup", "listbox");
		if (odin_search_results) {
			odin_search_results.setAttribute("role", "listbox");
			if (!odin_search_results.id) {
				odin_search_results.id = "odin-search-results";
			}
			odin_search.setAttribute("aria-controls", odin_search_results.id);
		}


		if (odin_search_filter) {
			odin_search_filter.onclick = function(ev) {
				clear_odin_search_doms();
				odin_search.value = '';
			};
		}


		function move_search_cursor(dir) {
			if (curr_search_index < 0 || curr_search_index >= odin_search_results.children.length) {
				if (dir > 0)  {
					curr_search_index = dir-1;
				} else if (dir < 0) {
					curr_search_index = dir+odin_search_results.children.length;
				}
			} else {
				curr_search_index += dir;
			}
			curr_search_index = clamp(curr_search_index, 0, odin_search_results.children.length-1);
			draw_search_cursor();
		}
		function draw_search_cursor() {
			let active_id = "";
			for (let i = 0; i < odin_search_results.children.length; i++) {
				let li = odin_search_results.children[i];
				if (curr_search_index === i) {
					li.classList.add("selected");
					li.setAttribute("aria-selected", "true");
					active_id = li.id || "";
					if (li.scrollIntoView) {
						li.scrollIntoView({block: "nearest"});
					}
				} else {
					li.classList.remove("selected");
					li.setAttribute("aria-selected", "false");
				}
			}
			odin_search.setAttribute("aria-activedescendant", active_id);
		}

		function clear_odin_search_doms() {
			reset_search_cache();
			odin_search_results.innerHTML = '';
			odin_search_time.innerHTML = '';
			odin_search.setAttribute("aria-expanded", "false");
			odin_search.setAttribute("aria-activedescendant", "");
			for (let i = 0; i < pkg_entities.length; i++) {
				let pkg_entity = pkg_entities[i];
				if (pkg_entity) {
					pkg_entity.style.display = null;
					pkg_entity.style.order = null;
				}
			}
			for (let i = 0; i < pkg_headers.length; i++) {
				let pkg_header = pkg_headers[i];
				if (pkg_header) {
					pkg_header.style.display = null;
				}
			}
			for (let row of dense_rows) {
				row.style.display = null;
			}
			if (pkg_top) {
				pkg_top.style.display = null;
			}
		}

		// `:Builder` finds the declarations whose signature or definition mentions the type `Builder`,
		// the declaration itself first, then procedures; lowercase matches either case
		let signatures = null;
		function type_match(type) {
			if (!/^[A-Za-z_][\w.]*$/.test(type)) {
				return [];
			}
			if (!signatures) {
				signatures = [];
				for (let i = 0; i < pkg_entities.length; i++) {
					let h3 = pkg_entities[i].querySelector(":scope > h3");
					let pre = pkg_entities[i].querySelector(":scope > div > pre.doc-code");
					if (!h3 || !pre) {
						continue;
					}
					let text = "";
					for (let node of pre.childNodes) {
						if (!(node.nodeType === Node.ELEMENT_NODE && node.classList.contains("copy-code"))) {
							text += node.textContent;
						}
					}
					signatures.push([h3.id, text]);
				}
				for (let row of dense_rows) {
					let code = row.id && row.querySelector("td > code");
					if (code) {
						signatures.push([row.id, code.textContent]);
					}
				}
			}
			let any_case = !/[A-Z]/.test(type);
			let re = new RegExp(`(?<![\\w])${type.replace(/\./g, "\\.")}(?![\\w])`, any_case ? "i" : "");
			let by_name = new Map(entities.map(e => [e.name, e]));
			let found = [];
			for (let [name, text] of signatures) {
				let entity = by_name.get(name);
				if (entity && re.test(text)) {
					let itself = any_case ? name.toLowerCase() === type.toLowerCase() : name === type;
					let score = itself ? 2 : (entity.kind === "p" || entity.kind === "g") ? 1 : 0;
					found.push({"entity": entity, "score": score, "indices": []});
				}
			}
			found.sort((a, b) => b.score - a.score || strcmp(a.entity.name, b.entity.name));
			return found;
		}

		function odin_search_input(ev) {
			let search_text = odin_search.value.trim();
			if (curr_search_value == search_text) {
				return;
			}
			curr_search_value = search_text;
			if (!search_text) {
				clear_odin_search_doms();
				return;
			}

			curr_search_index = -1; // reset the search index as new text has been found

			let start_time = performance.now();

			const filtering = IS_PACKAGE_PAGE && odin_search_filter.checked;
			const results = IS_PACKAGE_PAGE && search_text.startsWith(":")
				? type_match(search_text.slice(1).trim())
				: fuzzy_entity_match(entities, search_text, filtering);
			if (!results.length) {
				clear_odin_search_doms();
				return;
			}

			let results_found = results.total ?? results.length;
			let results_length = results.length;

			if (filtering) {
				let result_map = {};
				for (let result_idx = 0; result_idx < results_length; result_idx++) {
					let result = results[result_idx];
					let entity = result.entity;
					result_map[entity.name] = result;
				}

				if (results_length) {
					pkg_top.style.display = 'none';
					for (let i = 0; i < pkg_headers.length; i++) {
						pkg_headers[i].style.display = 'none';
					}
				}

				for (let i = 0; i < pkg_entities.length; i++) {
					let pkg_entity = pkg_entities[i];
					let name = pkg_entity.getElementsByTagName('h3')[0].id;
					let result = result_map[name];
					if (result) {
						pkg_entity.style.display = null;
						pkg_entity.style.order = -result.score;
					} else {
						pkg_entity.style.display = 'none';
						pkg_entity.style.order = null;
					}

				}
				for (let row of dense_rows) {
					row.style.display = row.id && result_map[row.id] ? null : 'none';
				}
			} else {
				// limit the results (only the displayed results are formatted)
				results_length = Math.min(results_length, MAX_RESULTS);

				// a name more than one result has, `image.load` say, is told apart by the path, which narrow lists show only then
				let shown_names = new Map();
				for (let result_idx = 0; result_idx < results_length; result_idx++) {
					let entity = results[result_idx].entity;
					let name = entity.kind === "pkg" ? package_import(odin_pkg_data.packages[entity.pkg]).import : entity.full;
					shown_names.set(name, (shown_names.get(name) || 0) + 1);
				}

				let list_contents = [];
				for (let result_idx = 0; result_idx < results_length; result_idx++) {
					let result = results[result_idx];
					let entity = result.entity;
					let pkg = package_import(odin_pkg_data.packages[entity.pkg]);
					let idx_set = new Set(result.indices);

					if (entity.kind === "pkg") {
						let clash = shown_names.get(pkg.import) > 1 ? ` class="clash"` : "";
						let from = entity.full.length - pkg.import.length;
						let name = entity.full.endsWith(pkg.import) ? highlight_range(entity.full, idx_set, from, entity.full.length) : pkg.import;
						list_contents.push(`<li id="odin-search-result-${result_idx}"${clash} role="option" aria-selected="false" data-path="${entity.path}">`);
						list_contents.push(`<div class="kind kind-pkg" title="package">package</div>`);
						list_contents.push(`<div class="name"><a href="${entity.path}">${name}</a></div>`);
						list_contents.push(`<div class="path">${highlight_range(entity.full, idx_set, 0, entity.full.length)}</div></li>\n`);
						continue;
					}

					let full = result.alt ? entity.alt : entity.full;
					let dot = full.indexOf('.');

					let is_builtin = false;
					let formatted_pkg = null;
					let formatted_name = "";
					if (dot >= 0) {
						formatted_pkg  = highlight_range(full, idx_set, 0, dot);
						formatted_name = highlight_range(full, idx_set, dot + 1, full.length);
					} else {
						is_builtin = entity.pkg == "builtin" || entity.pkg == "intrinsics" || entity.pkg == "runtime";
						formatted_name = highlight_range(full, idx_set, 0, full.length);
					}
					if (result.alt) {
						formatted_name = `${entity.name}&nbsp;<span class="odin-search-alt">${formatted_name}</span>`;
					}
					if (entity.dep) {
						formatted_name = `<s>${formatted_name}</s>`;
					}

					let pkg_path = pkg.path;
					let full_path = `${pkg_path}/#${entity.name}`;
					let other_pkg = formatted_pkg !== null && (!IS_PACKAGE_PAGE || entity.pkg != odin_pkg_name);

					let clash = other_pkg && shown_names.get(entity.full) > 1 ? ` class="clash"` : "";
					list_contents.push(`<li id="odin-search-result-${result_idx}"${clash} role="option" aria-selected="false" data-path="${full_path}">`);
					// list_contents.push(`${result.score}&mdash;`);

					const entity_kind_map = {
						"c": ["const", "constant"],
						"v": ["var",   "variable"],
						"t": ["type",  "type"],
						"p": ["proc",  "procedure"],
						"g": ["group", "procedure group"],
						"b": (entity.pkg == "intrinsics") ? ["intrinsic", "intrinsic"] : ["builtin", "built-in"],
					};

					let [label, entity_kind] = entity_kind_map[entity.kind];
					let kind_class = `kind-${entity.kind}`;
					if (is_builtin && entity.kind !== "b") {
						label = "builtin";
						kind_class = "kind-b";
						entity_kind = `built-in ${entity_kind}`;
					}
					if (entity.dep) {
						kind_class += " deprecated";
						entity_kind = `deprecated ${entity_kind}`;
					}
					list_contents.push(`<div class="kind ${kind_class}" title="${entity_kind}">${label}</div>`);

					let use = entity.use ? ` <a class="odin-search-use" href="${entity.use_url}">\u2192 ${escape_html(entity.use)}</a>` : "";
					if (other_pkg) {
						list_contents.push(`<div class="name"><a href="${pkg_path}">${formatted_pkg}</a>.<a href="${full_path}">${formatted_name}</a>${use}</div>`);
					} else {
						list_contents.push(`<div class="name"><a href="${full_path}">${formatted_name}</a>${use}</div>`);
					}

					// its first sentence, on package pages, and only where there is room for it
					if (entity.d !== undefined) {
						list_contents.push(`<div class="summary">${escape_html(entity.d)}</div>`);
					}
					if (other_pkg) {
						list_contents.push(`<div class="path">${pkg.import_path}</div>`);
					}

					list_contents.push(`</li>\n`);
				}

				odin_search_results.innerHTML = list_contents.join('');
				odin_search.setAttribute("aria-expanded", "true");
			}

			let end_time = performance.now();
			let diff = (end_time - start_time).toFixed(1);

			odin_search_time.innerHTML = `<p>Time to search ${diff} milliseconds (found ${results_found}/${entities.length}, displaying ${results_length})</p>`;

			return;
		}

		// Coalesce rapid keystrokes: run the search at most once per animation
		// frame so typing never blocks on a heavy re-scan.
		let search_raf = 0;
		function request_search() {
			if (search_raf) {
				return;
			}
			search_raf = requestAnimationFrame(function() {
				search_raf = 0;
				odin_search_input(null);
			});
		}
		function flush_search() {
			if (search_raf) {
				cancelAnimationFrame(search_raf);
				search_raf = 0;
				odin_search_input(null);
			}
		}

		let url_parameters = new URLSearchParams(window.location.search);
		if (url_parameters.has("q")) {
			let search_query = url_parameters.get("q");
			odin_search.value = search_query.trim();
			odin_search_input(null);
		} else if (window.odin_not_found) {
			// what the missing page was most likely about
			let parts = location.pathname.split("/").filter(part => part !== "" && part !== "index.html");
			if (parts.length > 0) {
				odin_search.value = decodeURIComponent(parts[parts.length - 1]).replace(/\.html$/, "");
				odin_search_input(null);
			}
		}

		odin_search.addEventListener("input", ev => {
			request_search();
			ev.stopPropagation();
		}, false);

		// the search is kept in the address, so it can be shared, and Back after opening a result returns to it
		let address_timer = 0;
		odin_search.addEventListener("input", () => {
			clearTimeout(address_timer);
			address_timer = setTimeout(() => {
				let url = new URL(location.href);
				let query = odin_search.value.trim();
				if (query) {
					url.searchParams.set("q", query);
				} else {
					url.searchParams.delete("q");
				}
				if (url.href !== location.href) {
					history.replaceState(history.state, "", url);
				}
			}, 400);
		});

		odin_search.addEventListener("keydown", ev => {
			if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
				flush_search();
				let li = odin_search_results.children[curr_search_index];
				if (li && li.dataset.path) {
					window.open(li.dataset.path, "_blank", "noopener");
				}
				ev.preventDefault();
				ev.stopPropagation();
				return;
			}
			switch (get_key_string(ev)) {
			case "Enter":
				flush_search(); // make sure the list reflects the latest keystroke
				if (0 <= curr_search_index && curr_search_index < odin_search_results.children.length) {
					let li = odin_search_results.children[curr_search_index];
					let path = li.dataset.path;
					if (li.dataset.path) {
						clear_odin_search_doms();
						window.location.href = li.dataset.path;
					}
				}
				break;
			case "Esc":
				curr_search_index = -1;
				draw_search_cursor();
				if (odin_search.value === "") {
					odin_search.blur(); // so j and k move through the page
				}
				break;
			case "Up":
				move_search_cursor(-1);
				ev.preventDefault();
				break;
			case "Down":
				move_search_cursor(+1);
				ev.preventDefault();
				break;
			default:
				break;
			}
			ev.stopPropagation();
			return;
		}, false);
	}

	window.addEventListener("keydown", ev => {
		if ((ev.key === 'k' && (ev.metaKey || ev.ctrlKey)) || ev.key === '/') {
			odin_search.focus();
			ev.preventDefault();
		}
	});
}