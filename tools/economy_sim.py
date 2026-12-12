"""保留舊指令。直接以 Node 執行，讓模擬與遊戲使用相同的資料及函式。"""
from pathlib import Path
import subprocess
import sys

if __name__ == '__main__':
    sys.exit(subprocess.call(['node', str(Path(__file__).with_suffix('.js')), *sys.argv[1:]]))
