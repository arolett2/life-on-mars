#!/bin/bash
# Fetch the third-party recordings used by build.py into /root/w/src/audio (untrusted data, only ever decoded by ffmpeg).
cd /root/w/src/audio || exit 1; mkdir -p vsco esc
R=https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master
get() { [ -s "$2" ] || curl -s -f -m 60 -o "$2" "$1" || echo "miss $1"; }; export -f get
{ for n in A2 A3 B2 B4 C4 D3 D5 E4 F%233 G2 G4; do echo "$R/Strings/Violin%20Section/susVib/VlnEns_susVib_${n}_v1.wav vsco/vln_${n/\%23/s}.wav"; done
  for n in A3 B2 C2 C4 D3 E4 F3 G2 G4; do echo "$R/Strings/Viola%20Section/susvib/ViolaEns_susvib_${n}_v1_1.wav vsco/vla_${n}.wav"; done
  for n in A2 B1 B3 C1 C3 D2 D4 E1 E3 F2 F4 G1 G3; do echo "$R/Strings/Cello%20Section/susvib/susvib_${n}_v1_1.wav vsco/vlc_${n}.wav"; done
  for i in $(seq 0 1 43); do echo "$R/Keys/Upright%20Piano/Player_dyn1_rr1_$(printf %03d $i).wav vsco/pno_$(printf %03d $i).wav"; done
  E=https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio
  python3 -I -c "
import csv
for r in csv.DictReader(open('esc50.csv.dl')):
    if r['category'] in ('sea_waves','clock_tick','crackling_fire') and r['esc10']=='True': print('$E/'+r['filename'],'esc/'+r['category']+'_'+r['filename'])"
} | xargs -P 12 -L 1 bash -c 'get "$0" "$1"'
