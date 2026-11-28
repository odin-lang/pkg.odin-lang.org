#!/usr/bin/env bash
set -eu

if [ $# -lt 2 ]; then
	echo "usage: run from the Odin root: generate.sh <odin-html-docs> <site dir> [odin-html-docs flags]" >&2
	exit 1
fi

tool=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
site=$2
shift 2

flags="-all-packages -doc-format -show-debug-messages"
./odin doc examples/all                             $flags -target:windows_amd64
./odin doc examples/all/all_posix.odin -file        $flags -target:darwin_arm64
if [ -f examples/all/all_darwin.odin ]; then
	./odin doc examples/all/all_darwin.odin -file   $flags -target:darwin_arm64
fi
./odin doc examples/all/all_linux.odin -file        $flags -target:linux_amd64
./odin doc examples/all/all_vendor_linux.odin -file $flags -target:linux_amd64
./odin doc examples/all                             $flags -target:js_wasm32 -out:all_js
# SDL3 Needs to be separate because it can't be added into examples/all without conflicting with sdl2 symbols.
./odin doc examples/all/sdl3                        $flags -target:windows_amd64
./odin doc core/sys/darwin                          $flags -target:darwin_arm64
./odin doc core/sys/freebsd                         $flags -target:freebsd_amd64
./odin doc core/sys/unix                            $flags -target:linux_amd64
./odin doc core/simd/arm                            $flags -target:darwin_arm64 -out:simd_arm
./odin doc vendor/darwin/UIKit                      $flags -target:darwin_arm64 -subtarget:iphone -out:uikit
./odin doc vendor/lua/5.1                           $flags -target:windows_amd64 -out:lua51
./odin doc vendor/lua/5.2                           $flags -target:windows_amd64 -out:lua52
./odin doc vendor/lua/5.3                           $flags -target:windows_amd64 -out:lua53
./odin doc vendor/lua/5.5                           $flags -target:windows_amd64 -out:lua55

docs=$(pwd -W 2>/dev/null || pwd)
mkdir -p "$site"
cd "$site"
"$tool" "$docs/all.odin-doc" --merge \
	"$docs/darwin.odin-doc" \
	"$docs/all_posix.odin-doc" \
	"$docs/all_darwin.odin-doc" \
	"$docs/freebsd.odin-doc" \
	"$docs/all_linux.odin-doc" \
	"$docs/all_vendor_linux.odin-doc" \
	"$docs/unix.odin-doc" \
	"$docs/sdl3.odin-doc" \
	"$docs/all_js.odin-doc" \
	"$docs/simd_arm.odin-doc" \
	"$docs/uikit.odin-doc" \
	"$docs/lua51.odin-doc" \
	"$docs/lua52.odin-doc" \
	"$docs/lua53.odin-doc" \
	"$docs/lua55.odin-doc" \
	"$@"
