# CI: screenshot and short video of the debug build on an emulator, showing a local page.
set -e
mkdir -p shots
adb install -r fare/android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n com.nulljosh.fare/.MainActivity --ez fixture true
sleep 10
adb exec-out screencap -p > shots/android.png
adb shell screenrecord --time-limit 5 /sdcard/fare.mp4
adb pull /sdcard/fare.mp4 shots/android.mp4
