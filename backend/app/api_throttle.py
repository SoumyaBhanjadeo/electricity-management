import time


class MinuteRateLimiter:
    """Keep outbound calls inside a fixed number of requests per 60 seconds.

    Calls are spaced evenly. A sliding window then never holds more than
    `per_minute` timestamps, which is what the central API enforces.
    """

    def __init__(self, per_minute: int = 60):
        if per_minute < 1:
            raise ValueError("per_minute must be at least 1")
        self.per_minute = per_minute
        self.min_interval = 60.0 / per_minute
        self._next_at = 0.0

    def wait(self) -> None:
        now = time.monotonic()
        if now < self._next_at:
            time.sleep(self._next_at - now)
        self._next = time.monotonic()
        self._next_at = self._next + self.min_interval
