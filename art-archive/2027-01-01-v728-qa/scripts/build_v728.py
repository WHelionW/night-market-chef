from pathlib import Path
import subprocess,shutil,filecmp
R=Path('/workspace/nmc-ui')
def sync():
 subprocess.check_call(['bash',str(R/'tools/build-play.sh'),str(R/'www/js/play.js')])
 assert not (R/'www/beta').exists()
 for p in (R/'www').rglob('*'):
  if p.is_file():
   q=R/'docs'/p.relative_to(R/'www')
   if not q.exists() or not filecmp.cmp(p,q,shallow=False):
    q.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,q)
if __name__=='__main__':sync()
