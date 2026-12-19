"""Start the configured full-stack application on Windows or Unix."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import urllib.request
import webbrowser

root = Path(__file__).resolve().parent
os.chdir(root)
npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
if not npm or not shutil.which("node"):
    sys.exit("Install Node.js 24 first.")
if not (root / ".env").exists() and not os.environ.get("DATABASE_URL"):
    sys.exit("Copy .env.example to .env and configure PostgreSQL first.")
if not (root / "node_modules").exists():
    sys.exit("Run npm ci first.")
subprocess.run([npm, "run", "migrate"], check=True)
server = subprocess.Popen(["node", "server/index.js"], cwd=root)
try:
    origin = os.environ.get("APP_ORIGIN")
    if not origin and (root / ".env").exists():
        for line in (root / ".env").read_text(encoding="utf-8-sig").splitlines():
            if line.startswith("APP_ORIGIN="):
                origin = line.split("=", 1)[1].strip().strip("'\\\"")
    origin = origin or "http://localhost:3000"
    for _ in range(60):
        if server.poll() is not None:
            raise RuntimeError("The application server exited.")
        try:
            with urllib.request.urlopen(origin + "/health", timeout=1) as response:
                if response.status == 200:
                    break
        except OSError:
            time.sleep(0.5)
    else:
        raise RuntimeError("The server did not become ready.")
    print("DevIdentity:", origin, flush=True)
    webbrowser.open(origin)
    server.wait()
except KeyboardInterrupt:
    pass
finally:
    if server.poll() is None:
        server.terminate()
        server.wait()
