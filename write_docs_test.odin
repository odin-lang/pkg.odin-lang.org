package odin_html_docs

import "core:strings"
import "core:testing"

render_docs :: proc(docs: string) -> string {
	b := strings.builder_make(context.temp_allocator)
	write_docs(strings.to_writer(&b), docs)
	return strings.to_string(b)
}

@(test)
example_block_escapes_ampersands :: proc(t: ^testing.T) {
	context.allocator = context.temp_allocator
	defer free_all(context.temp_allocator)

	html := render_docs("Sets up.\n\nExample:\n\turing.init(&ring, &params)\n\tok := a < b && c > d\n")
	testing.expect_value(t, strings.contains(html, "uring.init(&amp;ring, &amp;params)"), true)
	testing.expect_value(t, strings.contains(html, "ok := a &lt; b &amp;&amp; c &gt; d"), true)
	testing.expect_value(t, strings.contains(html, "&params"), false)
}

@(test)
output_block_escapes_ampersands :: proc(t: ^testing.T) {
	context.allocator = context.temp_allocator
	defer free_all(context.temp_allocator)

	html := render_docs("Sets up.\n\nExample:\n\tfoo()\n\nOutput:\n\t&timesteps &copy &lt;\n")
	testing.expect_value(t, strings.contains(html, "&amp;timesteps &amp;copy &amp;lt;"), true)
	testing.expect_value(t, strings.contains(html, "&timesteps"), false)
}

@(test)
indented_block_escapes_ampersands :: proc(t: ^testing.T) {
	context.allocator = context.temp_allocator
	defer free_all(context.temp_allocator)

	html := render_docs("Sets up.\n\n\tpre_block(&sectors, &reg)\n")
	testing.expect_value(t, strings.contains(html, "pre_block(&amp;sectors, &amp;reg)"), true)
	testing.expect_value(t, strings.contains(html, "&sectors"), false)
}
