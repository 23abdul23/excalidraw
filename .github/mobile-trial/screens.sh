#!/bin/bash
# Screenshots of the app on the running emulator into screens/. Needs $APP_ID.
# Deep links the app doesn't handle yet leave the default screen: still fine.
adb() { timeout 30 adb "$@"; }
mkdir -p screens

shot() { adb exec-out screencap -p > "screens/$1.png"; }
link() {
  adb shell am start -W -a android.intent.action.VIEW -d "$1" "$APP_ID" > /dev/null
  sleep 5
}
swipe() { adb shell input swipe "$@" 300; }

shot 01-launch

# a tablet-like screen; the check is over, so a restart of the app is fine
adb shell wm size 2800x1980
adb shell wm density 320

link excalli://demo/gallery
shot 02-gallery

link excalli://demo/blank
# zigzag, then a box
swipe 400 600 700 1000
swipe 700 1000 1000 600
swipe 1000 600 1300 1000
swipe 1600 600 2200 600
swipe 2200 600 2200 1200
swipe 2200 1200 1600 1200
swipe 1600 1200 1600 600
adb shell input tap 1400 1500
sleep 2
shot 03-blank-drawn

adb logcat -d -v tag | grep -E "$APP_ID|ReactNativeJS|AndroidRuntime|Excalli Trial" > screens/logcat.txt
exit 0
