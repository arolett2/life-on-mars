#!/bin/bash
# everything: geometry (4 processes), suit, textures, packing.   tools/people/all.sh [ids...]
cd /root/w/scratch; IDS=${@:-$(awk '{print $1}' /root/w/src/people/cast.txt)}
printf '%s\n' $IDS | grep -v suit | xargs -P 4 -n 1 /root/w/bl/bin/python /root/w/game/tools/people/build.py 2>&1 | grep -E "Error|Traceback|line [0-9]"
/root/w/bl/bin/python /root/w/game/tools/people/suit.py 2>&1 | grep -E "Error|Traceback|line [0-9]|tris"
python3 /root/w/game/tools/people/tex.py $(printf '%s\n' $IDS | grep -v suit) | tail -3
node /root/w/game/tools/people/pack.mjs $IDS suit 2>&1 | grep -E "KB|MB|rror"
