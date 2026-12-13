"""Compare the installed game files against www in a debug APK or simulator app."""
import json
import plistlib
import sys
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'www'


def check(read):
    files = [p for p in WEB.rglob('*') if p.is_file() and p != WEB / '.nojekyll']
    if not files or not (WEB / 'index.html').is_file():
        raise ValueError('Missing www/index.html')
    for src in files:
        name = src.relative_to(WEB).as_posix()
        if read(name) != src.read_bytes():
            raise ValueError(f'Packaged file differs from www/{name}')
    print(f'Verified {len(files)} packaged files')


def main(bundle):
    if bundle.suffix == '.apk':
        with ZipFile(bundle) as apk:
            check(lambda name: apk.read('assets/public/' + name))
    elif bundle.suffix == '.app':
        info = plistlib.loads((bundle / 'Info.plist').read_bytes())
        version = json.loads((ROOT / 'package.json').read_text())['version']
        if info.get('CFBundleShortVersionString') != version:
            raise ValueError('iOS version mismatch')
        manifest = plistlib.loads((bundle / 'PrivacyInfo.xcprivacy').read_bytes())
        if not any(api.get('NSPrivacyAccessedAPIType') == 'NSPrivacyAccessedAPICategoryUserDefaults'
                   and 'CA92.1' in api.get('NSPrivacyAccessedAPITypeReasons', [])
                   for api in manifest.get('NSPrivacyAccessedAPITypes', [])):
            raise ValueError('Missing UserDefaults declaration')
        check(lambda name: (bundle / 'public' / name).read_bytes())
    else:
        raise ValueError('Pass the debug .apk file or the simulator .app directory')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
