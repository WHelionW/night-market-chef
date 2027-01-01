from pathlib import Path
import sys
sys.path.insert(0,'/workspace/qa-ui/v728')
from build_v728 import R,sync
p=R/'tools/play-src/p5.js'
lines=p.read_text().splitlines(keepends=True)
a=next(i for i,l in enumerate(lines) if l.startswith('    layoutTableFood(table, flying) {'))
m=next(i for i in range(a,len(lines)) if 'table.foodShown = keep.size;' in lines[i])
b=m+2
assert lines[m+1].strip()=='}',lines[m+1]
new=Path('/workspace/qa-ui/v728/layout_v728.js.txt').read_text()
p.write_text(''.join(lines[:a])+new+''.join(lines[b:]))
sync()
