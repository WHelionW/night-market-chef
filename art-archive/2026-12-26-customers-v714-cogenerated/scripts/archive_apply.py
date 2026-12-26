import os, shutil, subprocess, glob
os.chdir('/workspace/nmc-ui')
A = 'art-archive/2026-12-26-customers-v714-cogenerated'
for d in ['replaced-v713/faces', 'pilot', 'raw-strips', 'unused-candidates/pilot-sprites', 'unused-candidates/run1-sprites', 'checks', 'deliverables', 'refs', 'scripts']:
    os.makedirs(os.path.join(A, d), exist_ok=True)
IDS = 'kid granny rschoolgirl student jptour rnurse rstudent lady rcritic engineer office rtaxi uncle exch taike rrider rfisher coach worker rguard'.split()
n = 0
for cid in IDS:
    for pose in ['walk', 'sit', 'eat']:
        shutil.copy2('www/assets/c_%s_%s.webp' % (cid, pose), A + '/replaced-v713/')
        n += 1
print('replaced', n)
for f in glob.glob('www/assets/face_*.webp'):
    shutil.copy2(f, A + '/replaced-v713/faces/')
print('faces', len(glob.glob(A + '/replaced-v713/faces/*')))
def rsync(src, dst):
    subprocess.check_call(['rsync', '-a', '--exclude', '__pycache__', src, dst])
rsync('/workspace/qa-ui/v714_pilot/', A + '/pilot/')
rsync('/workspace/qa-ui/v714/raw/', A + '/raw-strips/')
rsync('/workspace/qa-ui/v714/refs/', A + '/refs/')
rsync('/workspace/qa-ui/v714_pilot/sprites/', A + '/unused-candidates/pilot-sprites/')
rsync('/workspace/qa-ui/v714/sprites/', A + '/unused-candidates/run1-sprites/')
rsync('/workspace/qa-ui/v714/checks/', A + '/checks/')
for srcdir in ['/workspace/qa-ui/v714', '/workspace/qa-ui/v714_pilot']:
    for fn in os.listdir(srcdir):
        if fn.endswith(('.py', '.json', '.md')):
            shutil.copy2(os.path.join(srcdir, fn), A + '/scripts/')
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