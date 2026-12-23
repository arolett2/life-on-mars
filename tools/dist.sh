#!/bin/bash
# tools/dist.sh <out folder>: assemble the published files. The folder must be new, empty, or one this script made earlier (it leaves a .lom-dist mark beside it).
set -e; cd "$(dirname "$0")/.."; [ -n "$1" ] || { echo "usage: tools/dist.sh <out folder>"; exit 2; }
mkdir -p "$1"; D=$(cd "$1" && pwd); M="$D.lom-dist"
if [ -n "$(ls -A "$D")" ] && [ ! -f "$M" ]; then echo "$D is not empty and was not made by this script"; exit 2; fi
touch "$M"; rm -rf "$D/assets" "$D/src" "$D/vendor" "$D/packs"; cp -R assets src vendor "$D/"; cp index.html style.css "$D/"
find "$D/assets" \( -name '_kt*' -o -name '*.md' -o -name '_measured.json' -o -name '*_raw*' -o -name '*_range.json' -o -name 'city_goods.json' -o -name 'city_signs.json' -o -name '.DS_Store' \) -delete
find "$D/src" \( -name '_*' -o -name '*.txt' -o -name '*.md' -o -name '*.py' -o -name '.DS_Store' \) -delete
rm -rf "$D/vendor/addons/curves" "$D/vendor/addons/geometries/x"
node tools/credits.mjs "$D"
D="$D" node - <<'J'
const fs=require('fs'),D=process.env.D;
const p=D+'/index.html',s=fs.readFileSync(p,'utf8'),t=s.replace('<script type="module"','<script>window.LOM_PACKS=1</script>\n<script type="module"');if(s===t)throw new Error('no module script in index.html');fs.writeFileSync(p,t);
J
node tools/pack.mjs "$D"
rm -f "$D/vendor/addons/loaders/EXRLoader.js" "$D/vendor/addons/loaders/RGBELoader.js" "$D/vendor/addons/libs/fflate.module.js"
N=$(cd "$D" && find . -type f | wc -l | tr -d ' '); echo "$N files (512 is the most one version may hold)"; (cd "$D" && du -sm .); [ "$N" -le 512 ] || { echo 'TOO MANY FILES: join more in tools/pack.mjs'; exit 1; }
