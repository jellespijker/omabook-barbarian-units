"""The scratch bench the tests drive Omabook on: HOME and the XDG folders in a scratch folder, a scratch
library, and a copy of the plugin installed there. See tests/run.py for what is done on it.
"""

import json
import os
import shutil
import subprocess
import tempfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OMABOOK = os.environ.get("OMABOOK") or shutil.which("omabook")
NAME = "barbarian-units"


CONTAINER = """<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>"""
PACKAGE = """<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">{title}</dc:identifier><dc:title>{title}</dc:title>
<dc:language>{language}</dc:language></metadata><manifest>{items}</manifest><spine>{spine}</spine></package>"""


def numbers(version):
    return tuple(int(part) for part in version.split(".") if part.isdigit())


class Bench:
    def __init__(self):
        self.scratch = tempfile.mkdtemp(prefix="barbarian-test-")
        self.home = os.path.join(self.scratch, "home")
        self.config = os.path.join(self.home, ".config")
        self.plugins = os.path.join(self.config, "omabook", "plugins")
        self.plugin = os.path.join(self.plugins, NAME)
        self.library = os.path.join(self.scratch, "library")
        for folder in (self.plugins, self.library):
            os.makedirs(folder)
        self.env = dict(
            os.environ,
            HOME=self.home,
            XDG_CONFIG_HOME=self.config,
            XDG_CACHE_HOME=os.path.join(self.home, ".cache"),
            XDG_DATA_HOME=os.path.join(self.home, ".data"),
            XDG_STATE_HOME=os.path.join(self.home, ".state"),
            QT_QPA_PLATFORM="offscreen",
        )
        self.env.pop("ANTHROPIC_API_KEY", None)
        with open(os.path.join(self.config, "omabook", "config.json"), "w") as file:
            json.dump({"library": self.library, "graph": "off", "ai_provider": "off"}, file)
        subprocess.run([OMABOOK, "libraries", "--use", self.library, "--create"], env=self.env, capture_output=True, check=True)
        shutil.copytree(ROOT, self.plugin, ignore=shutil.ignore_patterns(".git", ".siblings", "data", "tests", ".scratch", "__pycache__"))
        with open(os.path.join(ROOT, "plugin.json"), encoding="utf-8") as file:
            self.manifest = json.load(file)
        self.version = subprocess.run([OMABOOK, "--version"], env=self.env, capture_output=True, text=True).stdout.split()[-1]

    @property
    def older(self):
        """Whether the Omabook at hand is older than the plugin asks for."""
        return numbers(self.version) < numbers(self.manifest["omabook"])

    @property
    def marks(self):
        """Whether the Omabook at hand has `omabook.marks`: a build before 0.8.0 is numbered already may."""
        return '"omabook.marks.set"' in self.omabook("plugin", "api", "--json").stdout

    def lower(self):
        """Lets an older Omabook load the copy: finding and converting need nothing newer."""
        if self.older:
            with open(os.path.join(self.plugin, "plugin.json"), "w") as file:
                json.dump(dict(self.manifest, omabook=self.version), file)

    def stand_in(self):
        """Adds the stand-in for omabook.marks to the copy: what is marked is kept where a test can read it."""
        shutil.copy(os.path.join(ROOT, "tests", "standin.js"), os.path.join(self.plugin, "standin.js"))
        with open(os.path.join(self.plugin, "main.js"), "a") as file:
            file.write('\nomabook.include("standin.js");\n')

    def configure(self, **fields):
        """Changes the scratch config.json, as the settings would: `None` takes a field out."""
        path = os.path.join(self.config, "omabook", "config.json")
        with open(path) as file:
            config = json.load(file)
        config.update(fields)
        with open(path, "w") as file:
            json.dump({key: value for key, value in config.items() if value is not None}, file)

    def omabook(self, *arguments, check=True):
        done = subprocess.run(
            [OMABOOK] + [str(argument) for argument in arguments] + ["--library", self.library],
            env=self.env,
            capture_output=True,
            text=True,
            timeout=120,
        )
        if check and done.returncode != 0:
            raise AssertionError(f"omabook {' '.join(map(str, arguments))} failed:\n{done.stdout}\n{done.stderr}")
        return done

    def run(self, what, *arguments):
        """Runs a function, event or command of the plugin; answers {result, said, log, error?}."""
        given = json.dumps(list(arguments)) if ":" not in what else json.dumps(arguments[0])
        done = self.omabook("plugin", "run", NAME, what, given, "--folder", self.plugins, "--json", check=False)
        try:
            return json.loads(done.stdout)
        except ValueError:
            raise AssertionError(f"plugin run {what} printed no JSON:\n{done.stdout}\n{done.stderr}") from None

    def ok(self, what, *arguments):
        answer = self.run(what, *arguments)
        if answer.get("error"):
            log = "\n".join(answer.get("log", []))
            raise AssertionError(f"{what} failed: {answer['error']}\n{log}")
        return answer["result"]

    def refused(self, what, *arguments):
        answer = self.run(what, *arguments)
        assert answer.get("error"), (what, arguments, answer)
        return answer["error"]

    def epub(self, name, chapters, language="en"):
        """Adds an EPUB of `chapters` (each a list of paragraphs), a section each; answers its number."""
        path = os.path.join(self.scratch, name + ".epub")
        items = "".join(f'<item id="c{n}" href="c{n}.xhtml" media-type="application/xhtml+xml"/>' for n in range(len(chapters)))
        spine = "".join(f'<itemref idref="c{n}"/>' for n in range(len(chapters)))
        with zipfile.ZipFile(path, "w") as book:
            book.writestr("mimetype", "application/epub+zip")
            book.writestr("META-INF/container.xml", CONTAINER)
            book.writestr("content.opf", PACKAGE.format(title=name, language=language, items=items, spine=spine))
            for number, paragraphs in enumerate(chapters):
                body = "".join(f"<p>{one}</p>" for one in paragraphs)
                book.writestr(f"c{number}.xhtml", f'<html xmlns="http://www.w3.org/1999/xhtml"><body>{body}</body></html>')
        return self._added(path)

    def _added(self, path):
        before = set(self.books())
        self.omabook("add", path)
        (book,) = set(self.books()) - before
        return book

    def books(self):
        return [entry["id"] for entry in json.loads(self.omabook("list", "--json").stdout)]

    def close(self):
        shutil.rmtree(self.scratch, ignore_errors=True)
