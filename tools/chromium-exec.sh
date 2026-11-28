#!/bin/sh
# 通过本地 sysroot 启动 Playwright 的 arm64 headless_shell（环境无 root 时的方案）。
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SYSROOT="$DIR/../tmp/sysroot-arm64"
LIBS="$SYSROOT/usr/lib/aarch64-linux-gnu:$SYSROOT/lib/aarch64-linux-gnu"
BIN="$HOME/.cache/ms-playwright/chromium_headless_shell-1187/chrome-linux/headless_shell"
exec env LD_LIBRARY_PATH="$LIBS" "$BIN" "$@"
