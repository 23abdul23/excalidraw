#!/bin/bash
# Screenshots of the app on the running emulator into screens/. Needs $APP_ID.
# Deep links the app doesn't handle yet leave the default screen: still fine.
adb() { timeout 30 adb "$@"; }
mkdir -p screens

shot() { adb exec-out screencap -p > "screens/$1.png"; }
# the first link loads the scene cold: a nearly empty page is a small file, so
# retake up to 4 times
shot_drawn() {
  shot "$1"
  for _ in 1 2 3 4; do
    [ "$(stat -c %s "screens/$1.png" 2>/dev/null || echo 0)" -lt 90000 ] || break
    sleep 3
    shot "$1"
  done
}
link() {
  echo "$1" >> screens/links.txt
  adb shell am start -W -a android.intent.action.VIEW -d "$1" -n "$APP_ID/.MainActivity" >> screens/links.txt 2>&1
  sleep 5
}
# only the pen draws: fingers pan and zoom
swipe() { adb shell input stylus swipe "$@" 300; }

# finger-taps the centre of the toolbar button with this text or description;
# does nothing when there is none
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  local b
  b=$(adb shell cat /sdcard/ui.xml 2>/dev/null |
    grep -oE "<node [^>]*(text|content-desc)=\"$1\"[^>]*>" | head -1 |
    grep -oE 'bounds="[^"]*"' | grep -oE '[0-9]+')
  # x1 y1 x2 y2, one per line
  set -- $b
  [ $# -eq 4 ] && adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
  return 0
}

# the device must have finished booting, or the settings below are lost
for _ in $(seq 20); do
  [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb shell pm path android > /dev/null 2>&1 && break
  sleep 3
done

# a failed screencap leaves an empty file
for _ in 1 2 3 4 5; do
  shot 01-launch
  [ -s screens/01-launch.png ] && break
  sleep 3
done

# a tablet-like screen; the check is over, so a restart of the app is fine
for _ in 1 2 3 4 5; do
  adb shell wm size 2800x1980
  adb shell wm density 320
  adb shell wm size | grep -q "Override size: 2800x1980" && break
  sleep 3
done
adb shell wm size | grep -q "Override size: 2800x1980" ||
  echo "wm size 2800x1980 did not take effect: $(adb shell wm size | tr '\n' ' ')" >> screens/links.txt

# the size the screen really has now, as a fraction of it per point (percent)
size=$(adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tail -1)
w=${size%x*}; h=${size#*x}
w=${w:-1920}; h=${h:-1920}
p() { echo $(( w * $1 / 100 )) $(( h * $2 / 100 )); }
# a point of the gallery's page (1000 units wide, below a toolbar of ~15% of the width)
top=$(( w * 15 / 100 ))
g() { echo $(( w * $1 / 1000 )) $(( top + w * $2 / 1000 )); }
# the toolbar wraps to more rows on a narrow screen: the page starts below the
# lowest button of the top part of the screen (a clickable box taller than
# 60% of the screen is the page itself, not a button)
find_top() {
  local y
  y=$(adb shell cat /sdcard/ui.xml 2>/dev/null |
    grep -oE '<node [^>]*clickable="true"[^>]*>' |
    grep -oE 'bounds="[^"]*"' | tr -c '0-9\n' ' ' |
    awk -v h="$h" '$2 < h / 2 && $4 < h * 0.6 && $4 > m { m = $4 } END { print m + 0 }')
  [ "$y" -gt 0 ] 2>/dev/null && top=$y
  echo "page top: $top" >> screens/links.txt
  return 0
}

# a link sent while the app still loads its JavaScript is dropped: start the
# app cold with the first one
adb shell am force-stop "$APP_ID"
# the remote shell would glob the `?` and run the `&` of the link, so it is quoted for it too
for part in 1 2 3; do
  link "'excalli://demo/gallery?part=$part'"
  shot_drawn "02-gallery-$part"
done
for part in 1 2 3; do
  link "'excalli://demo/gallery?part=$part&theme=dark'"
  shot "04-dark-$part"
done

# selecting: tap the edge of a shape, drag a box over some, tap the empty paper
link "'excalli://demo/gallery?part=1&tool=select'"
shot 05-select-open
adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
find_top
adb shell input stylus tap $(g 30 75)
sleep 1
shot 05-select-tap
adb shell input stylus swipe $(g 120 75) $(g 120 330) 600
sleep 1
shot 05-select-moved
tap_text "Box select"
adb shell input stylus swipe $(g 10 20) $(g 470 250) 600
sleep 1
shot 05-select-box
adb shell input tap $(g 950 450)
sleep 1
shot 05-select-cleared

link excalli://demo/blank
# zigzag, then a box
swipe $(p 20 30) $(p 30 50)
swipe $(p 30 50) $(p 40 30)
swipe $(p 40 30) $(p 50 50)
swipe $(p 55 30) $(p 70 30)
swipe $(p 70 30) $(p 70 60)
swipe $(p 70 60) $(p 55 60)
swipe $(p 55 60) $(p 55 30)
adb shell input stylus tap $(p 40 75)
sleep 2
shot 03-blank-drawn

adb logcat -d -v tag | grep -E "$APP_ID|ReactNativeJS|AndroidRuntime|Excalli Trial|ActivityTaskManager|excalli" > screens/logcat.txt
exit 0
