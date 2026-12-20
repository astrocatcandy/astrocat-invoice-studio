#!/bin/bash
set -eu
cd "$(dirname "$0")"
app="build/Astrocat Invoice Studio.app"
mkdir -p "$app/Contents/"{MacOS,Resources} build/cache
cp Info.plist "$app/Contents/"
cp index.html interface.js studio.js "$app/Contents/Resources/"
if [[ -f "${LOGO:-Logo.png}" ]]; then
 cp "${LOGO:-Logo.png}" "$app/Contents/Resources/logo.png"
 mkdir -p build/Logo.iconset
 for w in 16 32 128 256 512; do
  for factor in 1 2; do
   suffix=""; if [[ $factor == 2 ]]; then suffix="@2x"; fi
   sips -z $((w*factor)) $((w*factor)) "$app/Contents/Resources/logo.png" --out "build/Logo.iconset/icon_${w}x${w}${suffix}.png" >/dev/null
  done
 done
 iconutil -c icns build/Logo.iconset -o "$app/Contents/Resources/Logo.icns" || echo "No icon"
fi
swiftc -swift-version 5 -module-cache-path "${SWIFT_CACHE:-build/cache}" *.swift -o "$app/Contents/MacOS/Studio"
codesign --force --sign - "$app"
