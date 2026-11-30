import shutil
import sys

import pytest

from liblouis_env import fetch, resolve_liblouis_tables, resolve_lou_translate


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


@pytest.fixture
def empty_cache(monkeypatch, tmp_path):
    monkeypatch.delenv("LOUIS_TABLE_PATH", raising=False)
    monkeypatch.setattr(fetch.platformdirs, "user_cache_path", lambda name: tmp_path / name)
    return tmp_path


def test_resolve_finds_tables_a_fetch_cached(empty_cache, monkeypatch):
    def fake_download(url, dest):
        source = empty_cache / "source" / f"liblouis-{fetch.LIBLOUIS_VERSION}" / "tables"
        source.mkdir(parents=True)
        (source / "en-ueb-g2.ctb").write_text("fake table")
        with fetch.tarfile.open(dest, "w:gz") as t:
            t.add(source.parent, arcname=source.parent.name)

    monkeypatch.setattr(fetch, "_download", fake_download)
    fetched = fetch.ensure_tables_installed()
    monkeypatch.setattr(fetch, "_download", lambda *args: pytest.fail("network access"))

    assert resolve_liblouis_tables() == fetched


def test_resolve_prefers_the_table_path_variable(empty_cache, monkeypatch):
    (fetch._cache_dir() / "tables").mkdir()
    monkeypatch.setenv("LOUIS_TABLE_PATH", str(empty_cache / "mine"))

    assert resolve_liblouis_tables() == empty_cache / "mine"


def test_resolve_returns_no_tables_on_empty_cache_without_creating_it(empty_cache):
    assert resolve_liblouis_tables() is None
    assert list(empty_cache.iterdir()) == []
