import sys; sys.path.insert(0,'/root/w/game/tools/bl'); from kit import *
reset()
box('floor',(8,8,.2),(0,0,-.1),'concrete_floor'); box('ceil',(8,8,.2),(0,0,3.1),'plaster'); box('w1',(8,.2,3),(0,4,1.5),'concrete_board'); box('w2',(.2,8,3),(-4,0,1.5),'plaster@B0452E'); box('w3',(.2,8,3),(4,0,1.5),'concrete_board')
box('crate',(1,1,1),(-1.5,1.5,.5),'wood_oak',bevel=.03); cyl('col',.3,3,(1.5,1.5,1.5),'marble_red'); pipe('p',[(-3.7,3.8,.2),(-3.7,3.8,2.6),(3,3.8,2.6)],.05,'metal_painted@6A7A4F')
box('lamp',(1.6,.2,.05),(0,1,2.95),'emissive@FFD9A0~e=30'); marker('spawn',(0,-3,0),yaw=0)
bake('_kt',size=512,samples=16); export('_kt')
