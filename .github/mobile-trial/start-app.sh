#!/bin/bash
# Installs and starts the app on the running emulator, and fails if it isn't
# still running after 30 seconds. Needs $APK and $APP_ID.
dir=$(dirname "$0")
# the app shows JavaScript errors on the screen and keeps running
js_error="Excalli Trial error:"

# `adb logcat` waits forever for a lost emulator, and nothing would be reported
adb() {
  timeout 30 adb "$@"
}

fail() {
  {
    echo "$2"
    echo "Emulator: $(adb shell getprop ro.product.cpu.abilist)"
    # the app draws with Vulkan only
    echo "Vulkan: $(adb shell pm list features | grep vulkan | tr '\n' ' ')"
    crash=$(adb logcat -d -v tag -b crash | grep -F -B3 -A60 "$APP_ID")
    error=$(adb logcat -d -v tag | grep -F -m1 -A30 "$js_error")
    if [ -n "$crash" ]; then
      echo "--- crash"
      # the frames of Android and Java would push out the causes
      echo "$crash" | grep -vE '\bat (android|java|com\.android)\.' | head -60
    elif [ -n "$error" ]; then
      echo "--- error shown by the app"
      echo "$error"
    else
      echo "--- no crash of the app logged, last related lines"
      # short lines, or the last ones wouldn't fit into the annotation
      adb logcat -d -v tag -b main,system,events |
        grep -E "AndroidRuntime|ReactNative|SoLoader|/DEBUG|Expo Modules v2|lowmemorykiller|am_(kill|proc_died|crash|anr).*$APP_ID" |
        cut -c 1-200 | tail -15
    fi
  } | bash "$dir/annotate.sh" "$1"
  exit 1
}

output=$(timeout 180 adb install "$APK" 2>&1) || fail "App not installed" "$output"

# keep the first errors until the end of the check
adb logcat -G 16M

# `am` reports some errors only in its output
output=$(timeout 120 adb shell am start -W -n "$APP_ID/.MainActivity" 2>&1) &&
  ! grep -q "^Error" <<< "$output" ||
  fail "App installed but not launched" "$output"

sleep 30
# The emulator itself says "gone": without an answer from it, `adb shell` fails
# in the same way as `pidof` does for an app that has stopped.
for _ in 1 2 3 4 5 6; do
  answer=$(adb shell "pidof $APP_ID || echo gone" 2>&1 | tr -d '\r')
  [[ $answer =~ ^([0-9 ]+|gone)$ ]] && break
  echo "::warning title=App check::No answer from the emulator: $answer"
  answer=
  sleep 5
done
[ -n "$answer" ] ||
  fail "Emulator does not answer, app not checked" "$output"

if adb logcat -d -b crash | grep -qF "$APP_ID"; then
  fail "App launched but crashed within 30 s" "$output"
fi
if adb logcat -d | grep -qF "$js_error"; then
  fail "App launched but shows an error" "$output"
fi
[ "$answer" != gone ] ||
  fail "App launched but not running after 30 s" "$output"

echo "::notice title=App check::Installed, launched and still running after 30 s"
