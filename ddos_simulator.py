import asyncio
import aiohttp
import time
import random
from datetime import datetime
from typing import List

class DDoSSimulator:
    def __init__(self, target_url: str = "http://localhost:5000"):
        self.target_url = target_url
        self.total_requests = 0
        self.successful_requests = 0
        self.blocked_requests = 0
        self.challenged_requests = 0
        self.errors = 0
        self.start_time = None
        
    async def send_request(self, session: aiohttp.ClientSession, path: str = "/api/test"):
        try:
            async with session.get(f"{self.target_url}{path}", timeout=aiohttp.ClientTimeout(total=5)) as response:
                self.total_requests += 1
                
                if response.status == 200:
                    self.successful_requests += 1
                elif response.status == 403:
                    self.blocked_requests += 1
                elif response.status == 429:
                    self.challenged_requests += 1
                elif response.status == 404:
                    self.errors += 1
                else:
                    self.errors += 1
                    
                return response.status
        except (asyncio.TimeoutError, aiohttp.ClientConnectorError) as e:
            self.total_requests += 1
            self.errors += 1
            return "CONNECTION_ERROR"
        except Exception as e:
            self.total_requests += 1
            self.errors += 1
            return "ERROR"
    
    async def attack_wave(self, session: aiohttp.ClientSession, requests_per_wave: int, path: str = "/api/test"):
        tasks = [self.send_request(session, path) for _ in range(requests_per_wave)]
        await asyncio.gather(*tasks, return_exceptions=True)
    
    def print_stats(self):
        if self.total_requests == 0:
            return
            
        elapsed = time.time() - self.start_time
        rps = self.total_requests / elapsed if elapsed > 0 else 0
        
        print(f"\n{'='*60}")
        print(f"[{datetime.now().strftime('%H:%M:%S')}] Attack Statistics")
        print(f"{'='*60}")
        print(f"Duration:           {elapsed:.2f}s")
        print(f"Total Requests:     {self.total_requests}")
        print(f"Requests/Second:    {rps:.2f}")
        print(f"✓ Successful:       {self.successful_requests} ({self.successful_requests/self.total_requests*100:.1f}%)")
        print(f"⚠ Challenged:       {self.challenged_requests} ({self.challenged_requests/self.total_requests*100:.1f}%)")
        print(f"✗ Blocked:          {self.blocked_requests} ({self.blocked_requests/self.total_requests*100:.1f}%)")
        print(f"⚡ Errors/Timeout:   {self.errors} ({self.errors/self.total_requests*100:.1f}%)")
        print(f"{'='*60}\n")
    
    async def run_attack(self, attack_type: str, duration: int = 30):
        self.start_time = time.time()
        
        print(f"\n🚀 Starting {attack_type} Attack")
        print(f"Target: {self.target_url}")
        print(f"Duration: {duration} seconds")
        print(f"Press Ctrl+C to stop\n")
        
        connector = aiohttp.TCPConnector(limit=1000, limit_per_host=1000)
        async with aiohttp.ClientSession(connector=connector) as session:
            try:
                if attack_type == "low":
                    print("Mode: Low Intensity (50 req/s)")
                    while time.time() - self.start_time < duration:
                        await self.attack_wave(session, 50)
                        await asyncio.sleep(1)
                        self.print_stats()
                
                elif attack_type == "medium":
                    print("Mode: Medium Intensity (150 req/s)")
                    while time.time() - self.start_time < duration:
                        await self.attack_wave(session, 150)
                        await asyncio.sleep(1)
                        self.print_stats()
                
                elif attack_type == "high":
                    print("Mode: High Intensity (300 req/s)")
                    while time.time() - self.start_time < duration:
                        await self.attack_wave(session, 300)
                        await asyncio.sleep(1)
                        self.print_stats()
                
                elif attack_type == "burst":
                    print("Mode: Burst Attack (Random bursts)")
                    while time.time() - self.start_time < duration:
                        burst_size = random.randint(100, 500)
                        await self.attack_wave(session, burst_size)
                        await asyncio.sleep(random.uniform(0.5, 2))
                        self.print_stats()
                
                elif attack_type == "slowloris":
                    print("Mode: Slowloris (Slow connections)")
                    while time.time() - self.start_time < duration:
                        await self.attack_wave(session, 20)
                        await asyncio.sleep(0.1)
                        if int(time.time() - self.start_time) % 5 == 0:
                            self.print_stats()
                
                elif attack_type == "distributed":
                    print("Mode: Distributed Attack (Multiple endpoints)")
                    paths = ["/api/test", "/api/metrics", "/health"]
                    while time.time() - self.start_time < duration:
                        path = random.choice(paths)
                        await self.attack_wave(session, 100, path)
                        await asyncio.sleep(1)
                        self.print_stats()
                
            except KeyboardInterrupt:
                print("\n\n⚠️  Attack stopped by user")
            
            print("\n📊 Final Statistics:")
            self.print_stats()
            
            protection_rate = (self.blocked_requests + self.challenged_requests) / self.total_requests * 100 if self.total_requests > 0 else 0
            print(f"🛡️  Protection Effectiveness: {protection_rate:.1f}%")
            
            if protection_rate > 80:
                print("✅ Excellent protection!")
            elif protection_rate > 50:
                print("⚠️  Good protection, but can be improved")
            else:
                print("❌ Protection needs improvement")

def main():
    print("""
╔══════════════════════════════════════════════════════════╗
║           DDoS Protection System - Simulator             ║
╚══════════════════════════════════════════════════════════╝

⚠️  WARNING: Only use on your own systems!

Attack Types:
  1. Low       - 50 req/s   (Test basic rate limiting)
  2. Medium    - 150 req/s  (Test anomaly detection)
  3. High      - 300 req/s  (Test auto-blocking)
  4. Burst     - Random     (Test burst handling)
  5. Slowloris - Slow       (Test slow connections)
  6. Distributed - Multi    (Test multiple endpoints)

""")
    
    attack_types = {
        "1": "low",
        "2": "medium",
        "3": "high",
        "4": "burst",
        "5": "slowloris",
        "6": "distributed"
    }
    
    try:
        choice = input("Select attack type (1-6): ").strip()
        
        if choice not in attack_types:
            print("❌ Invalid choice!")
            return
        
        duration = input("Duration in seconds (default 30): ").strip()
        duration = int(duration) if duration.isdigit() else 30
        
        target = input("Target URL (default http://localhost:5000): ").strip()
        target = target if target else "http://localhost:5000"
        
        # Test connection first
        print(f"\n🔍 Testing connection to {target}...")
        try:
            import requests
            response = requests.get(f"{target}/health", timeout=3)
            if response.status_code == 200:
                print("✅ Backend is reachable!\n")
            else:
                print(f"⚠️  Backend responded with status {response.status_code}\n")
        except Exception as e:
            print(f"❌ Cannot connect to backend: {e}")
            print("\nMake sure backend is running:")
            print("  docker-compose up -d")
            print("  OR")
            print("  cd backend && uvicorn main:app --reload --port 5000\n")
            return
        
        simulator = DDoSSimulator(target)
        asyncio.run(simulator.run_attack(attack_types[choice], duration))
    except KeyboardInterrupt:
        print("\n\n⚠️  Simulator stopped by user")
    except Exception as e:
        print(f"\n❌ Error: {e}")

if __name__ == "__main__":
    main()
