
from pathlib import Path
p=Path('/workspace/nmc-ui/tools/character_spec.md')
t=p.read_text()
if '## 19. v7.0.15' not in t:
    t=t.rstrip()+'''

## 19. v7.0.15 五官與髮型差異化（2026-12-27）
- **問題**：v7.0.14 的身材、身高、服裝與 #34 暖色畫風已獲核准，但部分客人的髮型或五官太像。健身教練與上班族的髮型幾乎一樣。
- **做法**：只改 12 位的頭、髮型、眼鏡與表情，身體、姿勢、服裝、身高與 #34 暖色外框／厚塗維持 v7.0.14。新頭部從同框生成圖取下，再合成回原本的身體。
- **12 位**：coach 短平頭加運動頭帶；office 側分後梳加細長方框眼鏡；rcritic 下巴長度俐落鮑伯加玳瑁貓眼眼鏡；engineer 低髮髻加粗方框眼鏡；jptour 直鮑伯加齊瀏海與圓框眼鏡；lady 長直髮側分；rnurse 高髻加窗簾瀏海；student 高馬尾加齊瀏海；rfisher 睜眼、短鬍渣；uncle 灰鬢、大笑紋；taike 平頭漸層、歪嘴笑；worker 安全帽、深膚色、短鬍。
- **不動**：6 位 #34 原版，以及 kid、granny、rschoolgirl、rstudent、exch、rrider、rguard、rtaxi。
- **存檔**：art-archive/2026-12-27-customers-v715-face-diversity/。
'''
    p.write_text(t+'\n')
    print('spec added')
else:
    print('spec exists')
