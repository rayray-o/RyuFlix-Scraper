import os
import time
from flask import Flask, request, jsonify
from flask_cors import CORS
from playwright.sync_api import sync_playwright

app = Flask(__name__)
CORS(app)  # Allows your frontend site to securely fetch URLs from this API

def extract_stream(target_url):
    extracted_urls = []
    
    with sync_playwright() as p:
        # Launching with stealth arguments to prevent provider blocking
        browser = p.chromium.launch(
            headless=True,
            args=["--disable-blink-features=AutomationControlled", "--no-sandbox"]
        )
        
        # Emulate a clean desktop browser profile
        context = browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 720}
        )
        page = context.new_page()

        # Monitor global network traffic across all frames/iframes
        def handle_network_request(request):
            url = request.url
            # Filter HLS playlists while discarding tracking tokens or static ads
            if ".m3u8" in url and "analytics" not in url.lower():
                if url not in extracted_urls:
                    extracted_urls.append(url)

        page.on("request", handle_network_request)

        try:
            # Open target provider URL and wait for initial network to calm down
            page.goto(target_url, wait_until="domcontentloaded", timeout=25000)
            
            # Phase 2: Click video wrapper element to force-trigger lazy-loaded iframes
            # Many of the 11+ providers require user-interaction to initialize HLS streams
            try:
                page.locator("video, .player, #player, iframe").first.click(timeout=3000)
            except:
                pass 
                
            # Allow dynamic nested scripts to inject the playlist
            time.sleep(6) 
            
        except Exception as e:
            print(f"Scrape window execution notice: {e}")
        finally:
            context.close()
            browser.close()

    # Prioritize master playlists/indexes over single video chunks
    extracted_urls.sort(key=lambda x: ("master" in x or "index" in x or "playlist" in x), reverse=True)
    return extracted_urls[0] if extracted_urls else None

@app.route('/api/scrape', methods=['POST'])
def scrape_endpoint():
    data = request.get_json() or {}
    provider_url = data.get("url")
    
    if not provider_url:
        return jsonify({"error": "Missing 'url' parameter inside JSON body."}), 400
        
    print(f"Executing deep network analysis on: {provider_url}")
    m3u8_stream = extract_stream(provider_url)
    
    if m3u8_stream:
        return jsonify({
            "status": "success",
            "provider": provider_url,
            "stream_url": m3u8_stream
        })
    
    return jsonify({
        "status": "failed",
        "message": "No HLS .m3u8 stream detected in iframe layers. Ensure video is playable."
    }), 404

if __name__ == '__main__':
    # Runs locally on port 5000
    app.run(host='0.0.0.0', port=5000, debug=True)
