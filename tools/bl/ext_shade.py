"""uv run --with numpy --with pillow python tools/bl/ext_shade.py old_earth_ext_lm.webp assets/sets/earth_ext_lm.webp   (from the map of commit 4c1c434)"""
# earth_ext light map: shade was lit by a clean blue sky; the game's sky is half cloud. Pull blue shade toward grey, warm light untouched
import numpy as np, sys
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)/255
l=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); y=(l@np.array([.3,.55,.15],np.float32))[...,None]; blue=np.clip((l[...,2:]-l[...,:1])/np.maximum(l[...,2:],1e-4)*1.6,0,1); o=l+(y*np.array([.97,1.,1.06],np.float32)-l)*blue*.9
o=np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-9)**(1/2.4)-.055); Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8)).save(sys.argv[2],'WEBP',quality=95,method=6,use_sharp_yuv=True)
