from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class Input:
    path: str  # "clean.workers" <-> naro.clean.workers


@dataclass(frozen=True)
class Output:
    path: str
    # Required for transforms with no Inputs (nothing to inherit tags from).
    purposes: list[str] | None = None
    personal_columns: list[str] | None = None


@dataclass(frozen=True)
class TransformSpec:
    name: str
    output: Output
    inputs: dict[str, Input]
    fn: Callable


def transform_df(output: Output, **inputs: Input):
    def deco(fn) -> TransformSpec:
        return TransformSpec(getattr(fn, "__name__", "transform"), output, inputs, fn)

    return deco
