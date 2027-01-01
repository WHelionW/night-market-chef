from PIL import Image
import numpy as np
K=780/720
def erase_ledge(im):
    a=np.array(im.convert('RGB'))
    # decor boxes game coords
    boxes=[(10,172),(654,716)]
    y0,y1=int(423*K),int(464.5*K)
    for x0,x1 in boxes:
        X0,X1=int(x0*K),int(x1*K)
        src0=int(420*K)
        w=X1-X0
        a[y0:y1, X0:X1]=a[y0:y1, src0:src0+w]
    return Image.fromarray(a)
