import os, shutil, subprocess
os.chdir('/workspace/nmc-ui')
A = 'art-archive/2026-12-26-customers-v714-cogenerated'
def copytree(src, dst):
    shutil.copytree(src, dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__'))
copytree('/workspace/qa-ui/v714_pilot/', A + '/pilot/')
copytree('/workspace/qa-ui/v714/raw/', A + '/raw-strips/')
copytree('/workspace/qa-ui/v714/refs/', A + '/refs/')
copytree('/workspace/qa-ui/v714_pilot/sprites/', A + '/unused-candidates/pilot-sprites/')
copytree('/workspace/qa-ui/v714/sprites/', A + '/unused-candidates/run1-sprites/')
copytree('/workspace/qa-ui/v714/checks/', A + '/checks/')
for srcdir in ['/workspace/qa-ui/v714', '/workspace/qa-ui/v714_pilot']:
    for fn in os.listdir(srcdir):
        if fn.endswith(('.py', '.json', '.md')):
            shutil.copy2(os.path.join(srcdir, fn), A + '/scripts/')
IDS = 'kid granny rschoolgirl student jptour rnurse rstudent lady rcritic engineer office rtaxi uncle exch taike rrider rfisher coach worker rguard'.split()
for cid in IDS:
    for pose in ['walk', 'sit', 'eat']:
        src = '/workspace/qa-ui/v714/sprites/c_%s_%s_v714.webp' % (cid, pose)
        assert os.path.isfile(src), src
        shutil.copy2(src, 'www/assets/c_%s_%s.webp' % (cid, pose))
print('applied 60')
for cid in 'tourist auntie grandpa newres rama lizhang'.split():
    for pose in ['walk', 'sit', 'eat']:
        r = subprocess.run(['git', 'diff', '--quiet', '--', 'www/assets/c_%s_%s.webp' % (cid, pose)])
        if r.returncode != 0:
            print('CHANGED KEPT', cid, pose)
print('kept check done')
print('archive', subprocess.check_output(['du', '-sh', A], text=True).strip())