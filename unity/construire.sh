#!/bin/bash
# ./construire.sh preparer | captures | essai | mac | apk | installer   (sur le Mac, Unity fermé)
set -e
cd "$(dirname "$0")"
V=$(sed -n 's/m_EditorVersion: //p' ProjectSettings/ProjectVersion.txt | head -1)
U="${UNITY:-/Applications/Unity/Hub/Editor/$V/Unity.app/Contents/MacOS/Unity}"
mkdir -p Logs
run() { local m=$1 log="Logs/$1.log"; shift; "$U" -batchmode -projectPath "$PWD" -executeMethod "Scheherazade.EditorTools.TokyoBuilder.$m" -logFile "$log" "$@" || { grep -E "error CS|Exception|TOKYO|Shader error|Error building" "$log" | sort -u | head -30; exit 1; }; grep TOKYO "$log" | tail -3; }
case "$1" in
  preparer) run Preparer -quit ;;
  captures) run Captures -quit ;;
  essai) run Essai; cat Captures/essai.txt ;;
  mac) run Mac -buildTarget StandaloneOSX ;;
  apk) run Apk -buildTarget Android ;;
  installer) "$(dirname "$U")/../../../PlaybackEngines/AndroidPlayer/SDK/platform-tools/adb" install -r Build/Scheherazade-Tokyo.apk ;;
  *) sed -n 2p "$0" ;;
esac
