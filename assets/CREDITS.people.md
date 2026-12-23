# People

| What | Source | Licence |
|---|---|---|
| 19 rigged avatars (geometry, skinning, facial blendshapes, textures): Security_Male_01, Business_Female_01, Police_Male_04, Female_Adult_13, Business_Male_03, Gardener_Male_01, Business_Female_02, Female_Adult_09/04/11/14, Male_Adult_03/07/14/12, Construction_Male_03/02/06, Construction_Female_01 | Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox | MIT |
| Motion-captured clips in anim_m.bin and anim_f.bin | same repository, Assets/Animations | MIT |
| Wrinkle detail blended into some faces | Security_Male_01 and Gardener_Male_01 head textures, same library | MIT |

Microsoft Rocketbox is under the MIT License:

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Changes made here: rescaled, retopologised one subdivision step (main cast), ambient occlusion baked per vertex, textures repainted (clothing colours, grime, eyeballs redrawn procedurally, painted hair shadows and sunburn evened out, pore relief, real lettering and badges removed, lines, folds, seams and cloth edges sculpted in (tools/people/sculpt.py), hair cards generated at load, original emblems and name tapes added, hair and eyes recoloured), clips resampled at 20 fps.

The pressure suit (suit.glb) is our own model (tools/people/suit.py); only the gloved hands start from the Gardener_Male_01 mesh; its cloth, dust and visor textures are computed. The far versions (lod.bin) are simplified from the same meshes. Emblems are original.
The npm package rocketbox-threejs was read for reference; none of its code or files are used.

Hair (`hair_*.bin`): our own work, no outside source. Guide curves are grown over the avatars' heads by tools/people/groom.mjs with the styles in tools/people/styles.js; the colour of each hair is read from the avatar's own painted hair. Skin seams at necks, necklines and arms were evened out in the packed avatars by tools/people/skin.py.
