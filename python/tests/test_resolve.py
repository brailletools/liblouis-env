import shutil
import sys

import pytest

from liblouis_env import fetch, resolve_lou_translate


@pytest.fixture
def fake_windows(monkeypatch, tmp_path):
    """Simulate Windows with nothing on PATH and an empty scratch cache root."""
    monkeypatch.delenv("LOU_TRANSLATE_PATH", raising=False)
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setattr(shutil, "which", lambda name: None)
    monkeypatch.setattr(fetch.platformdirs, "user_cache_path", lambda name: tmp_path / name)
    return tmp_path


def test_resolve_finds_binary_a_windows_fetch_cached(fake_windows, monkeypatch):
    def fake_download(url, dest):
        with fetch.zipfile.ZipFile(dest, "w") as z:
            z.writestr("bin/lou_translate.exe", "fake binary")

    monkeypatch.setattr(fetch, "_download", fake_download)
    fetched = fetch.ensure_installed()
    monkeypatch.setattr(fetch, "_download", lambda *args: pytest.fail("network access"))

    assert resolve_lou_translate() == fetched


def test_resolve_returns_none_on_empty_windows_cache_without_creating_it(fake_windows):
    assert resolve_lou_translate() is None
    assert list(fake_windows.iterdir()) == []
