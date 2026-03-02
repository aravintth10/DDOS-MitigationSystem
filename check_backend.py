import requests

def check_backend():
    print("Checking backend connection...\n")
    
    endpoints = [
        ("http://localhost:5000/health", "Health Check"),
        ("http://localhost:5000/api/metrics", "Metrics API"),
        ("http://localhost:5000/api/anomalies", "Anomalies API"),
    ]
    
    all_ok = True
    
    for url, name in endpoints:
        try:
            response = requests.get(url, timeout=5)
            if response.status_code == 200:
                print(f"✅ {name}: OK (Status: {response.status_code})")
            else:
                print(f"⚠️  {name}: Responded but status {response.status_code}")
                all_ok = False
        except requests.exceptions.ConnectionError:
            print(f"❌ {name}: Connection refused - Backend not running!")
            all_ok = False
        except requests.exceptions.Timeout:
            print(f"⚠️  {name}: Timeout")
            all_ok = False
        except Exception as e:
            print(f"❌ {name}: Error - {e}")
            all_ok = False
    
    print("\n" + "="*60)
    if all_ok:
        print("✅ Backend is running and ready for testing!")
        print("\nYou can now run: python ddos_simulator.py")
    else:
        print("❌ Backend is NOT running properly!")
        print("\nTo start the backend:")
        print("  Option 1 (Docker): docker-compose up -d")
        print("  Option 2 (Local):  cd backend && uvicorn main:app --reload --port 5000")
    print("="*60)

if __name__ == "__main__":
    check_backend()
