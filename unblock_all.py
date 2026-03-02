import redis
import sys

r = redis.Redis(host='localhost', port=6379, decode_responses=True)

# Clear all blocks
for key in r.scan_iter("blocked:*"):
    r.delete(key)
    print(f"Deleted {key}")

# Clear all challenges
for key in r.scan_iter("challenged:*"):
    r.delete(key)
    print(f"Deleted {key}")

# Clear rate limits
for key in r.scan_iter("ratelimit:*"):
    r.delete(key)
    print(f"Deleted {key}")

# Add localhost to whitelist
r.sadd("whitelist", "127.0.0.1")
r.sadd("whitelist", "::1")
r.sadd("whitelist", "localhost")

print("\nAll blocks cleared!")
print("Added 127.0.0.1, ::1, localhost to whitelist")
print("\nCurrent whitelist:")
for ip in r.smembers("whitelist"):
    print(f"  - {ip}")
