# Icônes et écran de lancement, à partir du symbole One Sport. Usage : python3 icons.py symbole.png
import sys,glob
from PIL import Image,ImageOps
NAVY=(11,25,41);OR=(253,106,3)
g=ImageOps.invert(Image.open(sys.argv[1]).convert('RGBA').convert('L')).point(lambda v:max(0,min(255,int((v-60)*1.6))))
g=g.crop(g.point(lambda v:255 if v>90 else 0).getbbox())
def art(size,h,bg,fg):
    im=Image.new('RGBA',size,bg+(255,) if bg else (0,0,0,0)); m=g.resize((round(g.width*h/g.height),h),Image.LANCZOS)
    im.paste(Image.new('RGBA',m.size,fg+(255,)),((size[0]-m.width)//2,(size[1]-m.height)//2),m); return im
art((1024,1024),700,OR,NAVY).convert('RGB').save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
art((512,512),350,OR,NAVY).convert('RGB').save('store-icon-512.png')
for f in glob.glob('ios/App/App/Assets.xcassets/Splash.imageset/*.png'): art((2732,2732),620,NAVY,(255,255,255)).convert('RGB').save(f)
for f in glob.glob('android/app/src/main/res/**/splash.png',recursive=True):
    s=Image.open(f).size; art(s,round(min(s)*.34),NAVY,(255,255,255)).convert('RGB').save(f)
for f in glob.glob('android/app/src/main/res/mipmap-*/ic_launcher*.png'):
    s=Image.open(f).size
    if 'foreground' in f: art(s,round(s[0]*.44),None,NAVY).save(f)
    else:
        im=art((432,432),290,OR,NAVY)
        from PIL import ImageDraw
        k=Image.new('L',(432,432),0); d=ImageDraw.Draw(k); d.ellipse((0,0,431,431),255) if 'round' in f else d.rounded_rectangle((0,0,431,431),90,255); im.putalpha(k); im.resize(s,Image.LANCZOS).save(f)
