import uuid


def new_rid(service: str, rtype: str, instance: str = "main") -> str:
    return f"ri.{service}.{instance}.{rtype}.{uuid.uuid4()}"
