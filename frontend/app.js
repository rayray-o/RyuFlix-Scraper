// Target deployment API URL config
const BACKEND_API = "http://localhost:5000/api/scrape";
let artplayerInstance = null;

document.getElementById("scraper-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const providerUrl = document.getElementById("provider-url").value;
    const submitBtn = document.getElementById("submit-btn");
    const loader = document.getElementById("loader");
    const outputBox = document.getElementById("output-box");

    // UI Feedback Initialization
    submitBtn.disabled = true;
    loader.classList.remove("hidden");
    outputBox.classList.add("hidden");

    try {
        const response = await fetch(BACKEND_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: providerUrl })
        });

        const data = await response.getJson();

        if (response.ok && data.stream_url) {
            // Update UI with the exact string link to reuse on your other web properties
            document.getElementById("result-url").value = data.stream_url;
            outputBox.classList.remove("hidden");
            
            // Build Artplayer environment execution
            initializeArtPlayer(data.stream_url);
        } else {
            alert(data.message || "Could not intercept target stream. Make sure the provider link works.");
        }
    } catch (err) {
        console.error(err);
        alert("Connection refused. Make sure your Python Flask backend is up and running.");
    } finally {
        submitBtn.disabled = false;
        loader.classList.add("hidden");
    }
});

// Instantiates Artplayer with dynamic Hls parsing engine logic
function initializeArtPlayer(m3u8Url) {
    // Destroy previous instance to save device memory buffers and stop background audio
    if (artplayerInstance) {
        artplayerInstance.destroy(true);
    }

    artplayerInstance = new Artplayer({
        container: '#artplayer-target',
        url: m3u8Url,
        type: 'm3u8',
        fullscreen: true,
        fullscreenWeb: true,
        playbackRate: true,
        aspectRatio: true,
        setting: true,
        pip: true,
        autoSize: true,
        customType: {
            m3u8: function (video, url) {
                if (Hls.isSupported()) {
                    const hls = new Hls({
                        maxMaxBufferLength: 30 // Prevents memory-bound browser lag
                    });
                    hls.loadSource(url);
                    hls.attachMedia(video);
                    artplayerInstance.on('destroy', () => hls.destroy());
                } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                    video.src = url; // Native platform fallback (Safari)
                } else {
                    artplayerInstance.notice.show = 'HLS streaming playback unsupported on this browser.';
                }
            },
        },
    });
}

// Copy String Action implementation
document.getElementById("copy-btn").addEventListener("click", () => {
    const inputField = document.getElementById("result-url");
    inputField.select();
    navigator.clipboard.writeText(inputField.value);
    
    const origText = document.getElementById("copy-btn").innerText;
    document.getElementById("copy-btn").innerText = "Copied!";
    setTimeout(() => { document.getElementById("copy-btn").innerText = origText; }, 2000);
});
