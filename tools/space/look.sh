#!/bin/bash
# look.sh out w h view,view,... : render views of _space and tile them
cd /root/w/game; tools/slot node tools/shot.mjs _space "$4" --w $2 --h $3 --out _space 2>&1 | grep -vE "people|404|^/root|loaded" ; cd shots; f=(); for v in ${4//,/ }; do f+=(_space_$v.jpg); done; montage "${f[@]}" -tile ${5:-3}x -geometry +4+4 $1
