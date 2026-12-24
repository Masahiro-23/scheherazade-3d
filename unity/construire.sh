#!/bin/bash
# ./construire.sh preparer | captures | essai | mac | web | apk | installer   (sur le Mac, Unity fermé)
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
  web) run Web -buildTarget WebGL
    # Build/web : la page et les fichiers du jeu, coupés en morceaux de 20 Mo
    rm -rf Build/web; mkdir -p Build/web/Build; cp Web/index.html Build/web/; cp Build/jeu/Build/jeu.loader.js Build/jeu/Build/jeu.framework.js Build/web/Build/
    for k in data wasm; do split -b 20m -a 1 "Build/jeu/Build/jeu.$k" "Build/web/Build/$k-"; for f in Build/web/Build/$k-?; do mv "$f" "$f.bin"; done; done
    names() { (cd Build/web/Build; ls "$1"-?.bin | sed 's/.*/"&"/' | paste -sd, -); }
    printf '{"data":[%s],"wasm":[%s],"total":%s}\n' "$(names data)" "$(names wasm)" "$(cat Build/web/Build/* | wc -c | tr -d ' ')" > Build/web/fichiers.json
    cat Build/web/fichiers.json; ls -l Build/web/Build ;;
  apk) run Apk -buildTarget Android ;;
  installer) "$(dirname "$U")/../../../PlaybackEngines/AndroidPlayer/SDK/platform-tools/adb" install -r Build/Scheherazade-Tokyo.apk ;;
  *) sed -n 2p "$0" ;;
esac
