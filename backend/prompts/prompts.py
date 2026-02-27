import json
from functools import lru_cache
from pathlib import Path

_PROMPTS_DIR = Path(__file__).parent
_REGISTRY_PATH = _PROMPTS_DIR / "registry.json"


@lru_cache(maxsize=1)
def _load_registry() -> dict:
    with open(_REGISTRY_PATH) as f:
        return json.load(f)


def _read_prompt_file(relative_path: str) -> str:
    path = _PROMPTS_DIR / relative_path
    return path.read_text().strip()


def get_prompt(name: str) -> str:
    """Get the prompt text by name. Reads from the markdown file specified in the registry."""
    registry = _load_registry()
    entry = registry[name]
    return _read_prompt_file(entry["file"])


def get_prompt_version(name: str) -> str:
    """Get the version string for a prompt."""
    registry = _load_registry()
    return registry[name]["version"]


def get_prompt_notes(name: str) -> str:
    """Get the evaluation notes for a prompt."""
    registry = _load_registry()
    return registry[name]["notes"]


def list_prompts() -> dict:
    """List all registered prompts with their versions."""
    registry = _load_registry()
    return {name: entry["version"] for name, entry in registry.items()}
