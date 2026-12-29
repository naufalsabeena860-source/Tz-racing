#!/usr/bin/env python3
"""Copies the game (index.html + src/ + mods/) into the Android project's assets folder.
Run this after you change anything in src/ and before building the APK (the GitHub workflow does it automatically)."""
import os, shutil
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
A = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets')
shutil.rmtree(A, ignore_errors=True); os.makedirs(A)
shutil.copy(os.path.join(ROOT, 'index.html'), A)
shutil.copytree(os.path.join(ROOT, 'src'), os.path.join(A, 'src'))
if os.path.isdir(os.path.join(ROOT, 'mods')): shutil.copytree(os.path.join(ROOT, 'mods'), os.path.join(A, 'mods'))      # car mods (.js / .glb) travel with the app
n = sum(len(f) for _, _, f in os.walk(A)); print('copied', n, 'files ->', os.path.relpath(A, ROOT))
