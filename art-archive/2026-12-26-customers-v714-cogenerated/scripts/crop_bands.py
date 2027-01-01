from PIL import Image
import os
os.makedirs('/workspace/qa-ui/v714/deliverables/game/crops', exist_ok=True)
for i in range(5):
    im=Image.open('/workspace/qa-ui/v714/deliverables/game/groups/seated_%d.png'%i)
    print(i, im.size)
    # seating band roughly y 250-560 at dsf 2? image is 780x1688
    c=im.crop((0, 250, im.width, 620))
    c.save('/workspace/qa-ui/v714/deliverables/game/crops/band_%d.png'%i)
prev=Image.open('/workspace/qa-ui/v713/game/seated_ingame_713.png')
print('prev', prev.size)