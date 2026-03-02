import asyncio
import json
import logging
import time
import os
import subprocess
from typing import Dict, List, Optional, Tuple
from collections import defaultdict
from datetime import datetime

import redis.asyncio as redis
from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from redis.exceptions import ResponseError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("ddos_protection")

app = FastAPI(title="DDoS Protection API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))

WINDOW_SIZE = 60
ZSCORE_THRESHOLD = 3.0
MIN_DATA_POINTS = 30

RATE_LIMIT_WINDOW = 60
RATE_LIMIT_MAX_REQUESTS = 30
RATE_LIMIT_STRICT = 15

BLOCK_DURATION = 3600
CHALLENGE_DURATION = 1800

# Auto-scaling config
AUTO_SCALE_ENABLED = os.getenv("AUTO_SCALE_ENABLED", "false").lower() == "true"
RPS_SCALE_UP_THRESHOLD = 100
RPS_SCALE_DOWN_THRESHOLD = 20
MIN_REPLICAS = 1
MAX_REPLICAS = 5
SCALE_CHECK_INTERVAL = 30
SCALE_COOLDOWN = 60

blocked_ips = set()
challenged_ips = set()
current_replicas = 1
last_scale_time = datetime.now()

class AnomalyDetectionResult(BaseModel):
    timestamp: float
    metric: str
    value: float
    zscore: float
    is_anomaly: bool
    threshold: float

class MitigationAction(BaseModel):
    action_type: str = Field(..., description="block, challenge, or unblock")
    target: str = Field(..., description="IP address")
    duration: int = Field(300, description="Duration in seconds")
    reason: str = Field(..., description="Reason for action")

async def get_redis():
    redis_client = redis.Redis(
        host=REDIS_HOST,
        port=REDIS_PORT,
        decode_responses=True,
    )
    try:
        yield redis_client
    finally:
        await redis_client.close()

@app.on_event("startup")
async def startup_event():
    redis_client = redis.Redis(
        host=REDIS_HOST,
        port=REDIS_PORT,
        decode_responses=True,
    )
    
    try:
        await redis_client.ts().create("ddos:total_rps", retention_msecs=86400000)
        await redis_client.ts().create("ddos:response_time", retention_msecs=86400000)
        await redis_client.ts().create("ddos:error_rate", retention_msecs=86400000)
        logger.info("Redis TimeSeries keys created successfully")
    except ResponseError as e:
        if "already exists" not in str(e):
            logger.error(f"Error creating Redis TimeSeries keys: {e}")
    finally:
        await redis_client.close()
    
    # Start autoscaler if enabled
    if AUTO_SCALE_ENABLED:
        asyncio.create_task(autoscaler_task())
        logger.info("Auto-scaler enabled and started")

@app.middleware("http")
async def ddos_protection_middleware(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    
    if path in ["/health", "/api/metrics", "/api/anomalies"]:
        return await call_next(request)
    
    redis_client = redis.Redis(
        host=REDIS_HOST,
        port=REDIS_PORT,
        decode_responses=True,
    )
    
    try:
        # Check whitelist first
        is_whitelisted = await redis_client.sismember("whitelist", client_ip)
        if is_whitelisted:
            await redis_client.close()
            start_time = time.time()
            response = await call_next(request)
            return response
        
        # Bot Detection (less aggressive)
        user_agent = request.headers.get("user-agent", "")
        bot_score = 0
        
        if not user_agent:
            bot_score += 5
        elif any(bot in user_agent.lower() for bot in ["python-requests", "curl", "wget"]):
            bot_score += 3
        
        if bot_score >= 5:
            log_entry = json.dumps({"timestamp": int(time.time() * 1000), "type": "blocked", "ip": str(client_ip)[:50], "reason": "bot_detected", "details": f"User-Agent: {user_agent[:50]}"})
            await redis_client.lpush("security_logs", log_entry)
            await redis_client.ltrim("security_logs", 0, 9999)
            await redis_client.set(f"blocked:{client_ip}", "bot_detected", ex=BLOCK_DURATION)
            return JSONResponse(status_code=403, content={"error": "Bot detected"})
        
        is_blocked = await redis_client.get(f"blocked:{client_ip}")
        if is_blocked:
            log_entry = json.dumps({"timestamp": int(time.time() * 1000), "type": "blocked", "ip": str(client_ip)[:50], "reason": str(is_blocked)[:100], "details": "Access denied"})
            await redis_client.lpush("security_logs", log_entry)
            await redis_client.ltrim("security_logs", 0, 9999)
            return JSONResponse(
                status_code=403,
                content={"error": "Access denied", "reason": is_blocked}
            )
        
        is_challenged = await redis_client.get(f"challenged:{client_ip}")
        if is_challenged:
            challenge_passed = request.headers.get("X-Challenge-Token")
            if not challenge_passed:
                return JSONResponse(
                    status_code=429,
                    content={"error": "Challenge required", "type": "captcha"}
                )
        
        is_limited, count = await check_rate_limit(redis_client, client_ip)
        if is_limited:
            is_already_challenged = await redis_client.get(f"challenged:{client_ip}")
            if is_already_challenged:
                log_entry = json.dumps({"timestamp": int(time.time() * 1000), "type": "blocked", "ip": str(client_ip)[:50], "reason": "persistent_violation", "details": f"Exceeded {count} requests"})
                await redis_client.lpush("security_logs", log_entry)
                await redis_client.ltrim("security_logs", 0, 9999)
                await redis_client.set(f"blocked:{client_ip}", "persistent_violation", ex=BLOCK_DURATION)
                await redis_client.delete(f"challenged:{client_ip}")
                return JSONResponse(
                    status_code=403,
                    content={"error": "Access denied", "reason": "persistent_violation"}
                )
            
            log_entry = json.dumps({"timestamp": int(time.time() * 1000), "type": "challenged", "ip": str(client_ip)[:50], "reason": "rate_limit", "details": f"Exceeded {count} requests"})
            await redis_client.lpush("security_logs", log_entry)
            await redis_client.ltrim("security_logs", 0, 9999)
            await redis_client.set(f"challenged:{client_ip}", "rate_limit", ex=CHALLENGE_DURATION)
            return JSONResponse(
                status_code=429,
                content={"error": "Rate limit exceeded", "retry_after": RATE_LIMIT_WINDOW}
            )
        
        if count > RATE_LIMIT_STRICT:
            log_entry = json.dumps({"timestamp": int(time.time() * 1000), "type": "challenged", "ip": str(client_ip)[:50], "reason": "high_traffic", "details": f"{count} requests in window"})
            await redis_client.lpush("security_logs", log_entry)
            await redis_client.ltrim("security_logs", 0, 9999)
            await redis_client.set(f"challenged:{client_ip}", "high_traffic", ex=CHALLENGE_DURATION)
    
    except Exception as e:
        logger.error(f"Middleware error: {str(e)}")
    finally:
        await redis_client.close()
    
    start_time = time.time()
    response = await call_next(request)
    response_time = time.time() - start_time
    
    redis_client = redis.Redis(
        host=REDIS_HOST,
        port=REDIS_PORT,
        decode_responses=True,
    )
    
    try:
        timestamp = int(time.time() * 1000)
        
        await redis_client.ts().add("ddos:total_rps", timestamp, 1, duplicate_policy="sum")
        
        path_key = f"ddos:path:{path}"
        try:
            await redis_client.ts().add(path_key, timestamp, 1, duplicate_policy="sum")
        except ResponseError:
            await redis_client.ts().create(path_key, retention_msecs=86400000)
            await redis_client.ts().add(path_key, timestamp, 1, duplicate_policy="sum")
        
        ip_key = f"ddos:ip:{client_ip}"
        try:
            await redis_client.ts().add(ip_key, timestamp, 1, duplicate_policy="sum")
        except ResponseError:
            await redis_client.ts().create(ip_key, retention_msecs=86400000)
            await redis_client.ts().add(ip_key, timestamp, 1, duplicate_policy="sum")
        
        await redis_client.ts().add("ddos:response_time", timestamp, response_time)
        
        is_error = 1 if response.status_code >= 400 else 0
        await redis_client.ts().add("ddos:error_rate", timestamp, is_error, duplicate_policy="sum")
        
    except Exception as e:
        logger.error(f"Error recording metrics: {str(e)}")
    finally:
        await redis_client.close()
    
    return response

async def detect_anomalies(redis_client: redis.Redis, metric: str) -> Optional[AnomalyDetectionResult]:
    current_time = int(time.time() * 1000)
    start_time = current_time - (WINDOW_SIZE * 1000)
    
    try:
        data = await redis_client.ts().range(
            metric,
            from_time=start_time,
            to_time=current_time,
        )
    except ResponseError:
        return None
    
    if not data or len(data) < MIN_DATA_POINTS:
        return None
    
    current_value = data[-1][1] if data else 0
    values = [point[1] for point in data]
    avg = sum(values) / len(values)
    std_dev = (sum((x - avg) ** 2 for x in values) / len(values)) ** 0.5
    
    if std_dev == 0:
        zscore = 0
    else:
        zscore = (current_value - avg) / std_dev
    
    is_anomaly = abs(zscore) > ZSCORE_THRESHOLD
    
    return AnomalyDetectionResult(
        timestamp=current_time / 1000,
        metric=metric,
        value=current_value,
        zscore=zscore,
        is_anomaly=is_anomaly,
        threshold=ZSCORE_THRESHOLD,
    )

async def check_rate_limit(redis_client: redis.Redis, ip: str) -> Tuple[bool, int]:
    key = f"ratelimit:{ip}"
    
    count = await redis_client.get(key)
    count = int(count) if count else 0
    
    if count >= RATE_LIMIT_MAX_REQUESTS:
        return True, count
    
    pipe = redis_client.pipeline()
    await pipe.incr(key)
    await pipe.expire(key, RATE_LIMIT_WINDOW)
    await pipe.execute()
    
    return False, count + 1

async def get_current_rps():
    redis_client = redis.Redis(
        host=REDIS_HOST,
        port=REDIS_PORT,
        decode_responses=True,
    )
    try:
        current_time = int(time.time() * 1000)
        start_time = current_time - (60 * 1000)
        
        data = await redis_client.ts().range(
            "ddos:total_rps",
            from_time=start_time,
            to_time=current_time,
        )
        
        if data:
            recent_values = [point[1] for point in data[-10:]]
            return sum(recent_values) / len(recent_values) if recent_values else 0
        return 0
    except Exception:
        return 0
    finally:
        await redis_client.close()

def scale_backend(replicas: int):
    global current_replicas, last_scale_time
    try:
        result = subprocess.run(
            ["docker-compose", "up", "-d", "--scale", f"backend={replicas}", "--no-recreate"],
            capture_output=True,
            text=True,
            cwd="/app/.."
        )
        
        if result.returncode == 0:
            logger.info(f"Scaled backend to {replicas} replicas")
            current_replicas = replicas
            last_scale_time = datetime.now()
            return True
        return False
    except Exception as e:
        logger.error(f"Scaling error: {e}")
        return False

async def autoscaler_task():
    global current_replicas, last_scale_time
    
    logger.info(f"Autoscaler: Scale up at {RPS_SCALE_UP_THRESHOLD} RPS, down at {RPS_SCALE_DOWN_THRESHOLD} RPS")
    
    while True:
        try:
            await asyncio.sleep(SCALE_CHECK_INTERVAL)
            
            current_rps = await get_current_rps()
            elapsed = (datetime.now() - last_scale_time).total_seconds()
            
            if elapsed < SCALE_COOLDOWN:
                continue
            
            if current_rps > RPS_SCALE_UP_THRESHOLD and current_replicas < MAX_REPLICAS:
                new_replicas = min(current_replicas + 1, MAX_REPLICAS)
                logger.warning(f"High load ({current_rps:.0f} RPS)! Scaling up to {new_replicas}")
                scale_backend(new_replicas)
            
            elif current_rps < RPS_SCALE_DOWN_THRESHOLD and current_replicas > MIN_REPLICAS:
                new_replicas = max(current_replicas - 1, MIN_REPLICAS)
                logger.info(f"Low load ({current_rps:.0f} RPS). Scaling down to {new_replicas}")
                scale_backend(new_replicas)
                
        except Exception as e:
            logger.error(f"Autoscaler error: {e}")

@app.get("/api/test")
async def test_endpoint():
    return {"status": "ok", "timestamp": time.time()}

@app.get("/api/anomalies", response_model=List[AnomalyDetectionResult])
async def get_anomalies(redis_client: redis.Redis = Depends(get_redis)):
    anomalies = []
    
    total_rps_anomaly = await detect_anomalies(redis_client, "ddos:total_rps")
    if total_rps_anomaly and total_rps_anomaly.is_anomaly:
        anomalies.append(total_rps_anomaly)
    
    response_time_anomaly = await detect_anomalies(redis_client, "ddos:response_time")
    if response_time_anomaly and response_time_anomaly.is_anomaly:
        anomalies.append(response_time_anomaly)
    
    error_rate_anomaly = await detect_anomalies(redis_client, "ddos:error_rate")
    if error_rate_anomaly and error_rate_anomaly.is_anomaly:
        anomalies.append(error_rate_anomaly)
    
    cursor = b"0"
    pattern = "ddos:ip:*"
    
    while cursor:
        cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=100)
        for key in keys:
            ip_anomaly = await detect_anomalies(redis_client, key)
            if ip_anomaly and ip_anomaly.is_anomaly and ip_anomaly.value > 50:
                anomalies.append(ip_anomaly)
                
                ip = key.split(":")[-1]
                await redis_client.set(f"blocked:{ip}", "auto_anomaly", ex=BLOCK_DURATION)
        
        if cursor == b"0":
            break
    
    return anomalies

@app.get("/api/metrics")
async def get_metrics(redis_client: redis.Redis = Depends(get_redis)):
    current_time = int(time.time() * 1000)
    start_time = current_time - (3600 * 1000)
    
    try:
        total_rps_data = await redis_client.ts().range(
            "ddos:total_rps",
            from_time=start_time,
            to_time=current_time,
            aggregation_type="avg",
            bucket_size_msec=60000,
        )
        total_rps = [{"timestamp": point[0] / 1000, "value": point[1]} for point in total_rps_data]
    except ResponseError:
        total_rps = []
    
    try:
        response_time_data = await redis_client.ts().range(
            "ddos:response_time",
            from_time=start_time,
            to_time=current_time,
            aggregation_type="avg",
            bucket_size_msec=60000,
        )
        response_times = [{"timestamp": point[0] / 1000, "value": point[1]} for point in response_time_data]
    except ResponseError:
        response_times = []
    
    try:
        error_rate_data = await redis_client.ts().range(
            "ddos:error_rate",
            from_time=start_time,
            to_time=current_time,
            aggregation_type="avg",
            bucket_size_msec=60000,
        )
        error_rates = [{"timestamp": point[0] / 1000, "value": point[1] * 100} for point in error_rate_data]
    except ResponseError:
        error_rates = []
    
    top_paths = []
    cursor = b"0"
    pattern = "ddos:path:*"
    path_values = []
    
    while cursor:
        cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=100)
        for key in keys:
            try:
                path_data = await redis_client.ts().range(
                    key,
                    from_time=start_time,
                    to_time=current_time,
                    aggregation_type="sum",
                    bucket_size_msec=3600000,
                )
                
                if path_data:
                    path = key.replace("ddos:path:", "")
                    value = path_data[0][1]
                    path_values.append((path, value))
            except ResponseError:
                continue
        
        if cursor == b"0":
            break
    
    path_values.sort(key=lambda x: x[1], reverse=True)
    top_paths = [{"path": path, "requests": value} for path, value in path_values[:10]]
    
    top_ips = []
    cursor = b"0"
    pattern = "ddos:ip:*"
    ip_values = []
    
    while cursor:
        cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=100)
        for key in keys:
            try:
                ip_data = await redis_client.ts().range(
                    key,
                    from_time=start_time,
                    to_time=current_time,
                    aggregation_type="sum",
                    bucket_size_msec=3600000,
                )
                
                if ip_data:
                    ip = key.replace("ddos:ip:", "")
                    value = ip_data[0][1]
                    ip_values.append((ip, value))
            except ResponseError:
                continue
        
        if cursor == b"0":
            break
    
    ip_values.sort(key=lambda x: x[1], reverse=True)
    top_ips = [{"ip": ip, "requests": value} for ip, value in ip_values[:10]]
    
    blocked_ips = []
    challenged_ips = []
    cursor = b"0"
    pattern = "blocked:*"
    
    while cursor:
        cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=100)
        for key in keys:
            ip = key.replace("blocked:", "")
            reason = await redis_client.get(key)
            blocked_ips.append({"ip": ip, "reason": reason})
        
        if cursor == b"0":
            break
    
    cursor = b"0"
    pattern = "challenged:*"
    
    while cursor:
        cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=100)
        for key in keys:
            ip = key.replace("challenged:", "")
            reason = await redis_client.get(key)
            challenged_ips.append({"ip": ip, "reason": reason})
        
        if cursor == b"0":
            break
    
    return {
        "total_rps": total_rps,
        "response_times": response_times,
        "error_rates": error_rates,
        "top_paths": top_paths,
        "top_ips": top_ips,
        "blocked_ips": blocked_ips,
        "challenged_ips": challenged_ips,
    }

@app.post("/api/mitigate")
async def add_mitigation(
    action: MitigationAction,
    redis_client: redis.Redis = Depends(get_redis),
):
    if action.action_type == "block":
        await redis_client.set(f"blocked:{action.target}", action.reason, ex=action.duration)
        return {"success": True, "message": f"Blocked {action.target}"}
    elif action.action_type == "challenge":
        await redis_client.set(f"challenged:{action.target}", action.reason, ex=action.duration)
        return {"success": True, "message": f"Challenge set for {action.target}"}
    elif action.action_type == "unblock":
        await redis_client.delete(f"blocked:{action.target}")
        await redis_client.delete(f"challenged:{action.target}")
        return {"success": True, "message": f"Unblocked {action.target}"}
    else:
        return {"success": False, "message": "Invalid action type"}

@app.get("/api/logs")
async def get_logs(redis_client: redis.Redis = Depends(get_redis)):
    logs_list = await redis_client.lrange("security_logs", 0, -1)
    logs = [json.loads(log) for log in logs_list]
    logs.sort(key=lambda x: x["timestamp"], reverse=True)
    return logs[:1000]

@app.get("/api/whitelist")
async def get_whitelist(redis_client: redis.Redis = Depends(get_redis)):
    whitelist = await redis_client.smembers("whitelist")
    return list(whitelist)

@app.post("/api/whitelist")
async def add_whitelist(data: dict, redis_client: redis.Redis = Depends(get_redis)):
    await redis_client.sadd("whitelist", data["ip"])
    return {"success": True}

@app.delete("/api/whitelist/{ip}")
async def remove_whitelist(ip: str, redis_client: redis.Redis = Depends(get_redis)):
    await redis_client.srem("whitelist", ip)
    return {"success": True}

@app.get("/api/rate-limits")
async def get_rate_limits():
    return {"max_requests": RATE_LIMIT_MAX_REQUESTS, "strict_threshold": RATE_LIMIT_STRICT, "window": RATE_LIMIT_WINDOW}

@app.put("/api/rate-limits")
async def update_rate_limits(data: dict):
    global RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_STRICT, RATE_LIMIT_WINDOW
    RATE_LIMIT_MAX_REQUESTS = data.get("max_requests", RATE_LIMIT_MAX_REQUESTS)
    RATE_LIMIT_STRICT = data.get("strict_threshold", RATE_LIMIT_STRICT)
    RATE_LIMIT_WINDOW = data.get("window", RATE_LIMIT_WINDOW)
    return {"success": True}

@app.get("/api/api-keys")
async def get_api_keys(redis_client: redis.Redis = Depends(get_redis)):
    keys = await redis_client.hgetall("api_keys")
    return [{"id": k, "key": v, "created": int(time.time() * 1000)} for k, v in keys.items()]

@app.post("/api/api-keys")
async def generate_api_key(redis_client: redis.Redis = Depends(get_redis)):
    import secrets
    key = secrets.token_urlsafe(32)
    key_id = secrets.token_hex(8)
    await redis_client.hset("api_keys", key_id, key)
    return {"id": key_id, "key": key}

@app.delete("/api/api-keys/{key_id}")
async def delete_api_key(key_id: str, redis_client: redis.Redis = Depends(get_redis)):
    await redis_client.hdel("api_keys", key_id)
    return {"success": True}

@app.get("/api/system-health")
async def get_system_health():
    import psutil
    return {
        "cpu": round(psutil.cpu_percent(interval=0.1)),
        "memory": round(psutil.virtual_memory().percent),
        "disk": round(psutil.disk_usage('/').percent),
        "network": round(min(psutil.net_io_counters().bytes_sent / 1000000, 100))
    }

@app.get("/api/debug/{ip}")
async def debug_ip(ip: str, redis_client: redis.Redis = Depends(get_redis)):
    is_whitelisted = await redis_client.sismember("whitelist", ip)
    is_blocked = await redis_client.get(f"blocked:{ip}")
    is_challenged = await redis_client.get(f"challenged:{ip}")
    rate_limit_count = await redis_client.get(f"ratelimit:{ip}")
    rate_limit_ttl = await redis_client.ttl(f"ratelimit:{ip}")
    return {
        "ip": ip,
        "whitelisted": is_whitelisted,
        "blocked": is_blocked,
        "challenged": is_challenged,
        "rate_limit_count": int(rate_limit_count) if rate_limit_count else 0,
        "rate_limit_ttl": rate_limit_ttl,
        "max_requests": RATE_LIMIT_MAX_REQUESTS,
        "strict_threshold": RATE_LIMIT_STRICT
    }

@app.post("/api/emergency-unblock")
async def emergency_unblock(redis_client: redis.Redis = Depends(get_redis)):
    cursor = b"0"
    deleted = 0
    for pattern in ["blocked:*", "challenged:*", "ratelimit:*"]:
        cursor = b"0"
        while cursor:
            cursor, keys = await redis_client.scan(cursor=cursor, match=pattern, count=1000)
            if keys:
                await redis_client.delete(*keys)
                deleted += len(keys)
            if cursor == b"0":
                break
    return {"success": True, "deleted": deleted}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000)
