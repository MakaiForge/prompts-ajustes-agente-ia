import logging
from typing import Any

def setup_logging(name: str, level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger(name)
    logger.setLevel(getattr(logging, level.upper()))
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter(
        '[%(asctime)s] %(levelname)s %(name)s %(message)s',
        datefmt='%Y-%m-%d %H:%M',
    ))
    logger.addHandler(handler)
    return logger

# Usage
log = setup_logging("makai")
log.info("Wallpaper loaded")
log.debug("Compiling shader")
log.warning("Falling back to default texture")
log.error("Device lost", exc_info=True)
