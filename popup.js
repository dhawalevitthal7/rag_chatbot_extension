const API_BASE = "https://webcrawler-h6ag.onrender.com";
let collectionName = null;
let recognition = null;

// 1. SPEECH ENGINE INITIALIZATION
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.continuous = false; 
  recognition.interimResults = true; 
  recognition.lang = 'en-US'; 

  recognition.onstart = () => {
    document.getElementById("micBtn").classList.add("listening");
    setStatus("LISTENING...", true);
  };

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      transcript += event.results[i][0].transcript;
    }
    document.getElementById("questionInput").value = transcript;
  };

  recognition.onend = () => {
    document.getElementById("micBtn").classList.remove("listening");
    setStatus("SYSTEM OPTIMAL", false);
  };

  recognition.onerror = (e) => {
    console.error("Speech Logic Error:", e.error);
    document.getElementById("micBtn").classList.remove("listening");
  };
}

// 2. AUTO-SYNC WITH ACTIVE TAB
async function syncTabUrl() {
  const urlInput = document.getElementById("urlInput");
  const targetDisplay = document.getElementById("targetDisplay");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && tab.url.startsWith("http")) {
    urlInput.value = tab.url;
    targetDisplay.innerText = `TARGET: ${new URL(tab.url).hostname}`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  syncTabUrl();
  
  // Microphone Trigger
  document.getElementById("micBtn").addEventListener("click", () => {
    if (!recognition) return alert("Speech Recognition not supported in this browser.");
    recognition.start();
  });
});

chrome.tabs.onUpdated.addListener((tabId, info) => { if (info.url) syncTabUrl(); });
chrome.tabs.onActivated.addListener(syncTabUrl);

// 3. INDEXING LOGIC
document.getElementById("indexBtn").addEventListener("click", async () => {
  const btn = document.getElementById("indexBtn");
  const overlay = document.getElementById("indexingOverlay");
  const url = document.getElementById("urlInput").value;

  btn.disabled = true;
  overlay.style.display = "flex";
  setStatus("MAPPING...", true);

  try {
    const res = await fetch(`${API_BASE}/crawl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, max_pages: 5, max_depth: 2 })
    });
    const data = await res.json();
    collectionName = data.collection_name;
    
    overlay.style.display = "none";
    addMessage("assistant", `Neural Mapping Complete. Node: ${collectionName}`, []);
    setStatus("OPTIMAL", false);
  } catch (err) {
    overlay.style.display = "none";
    addMessage("assistant", "CRITICAL ERROR: Mapping failed.", []);
  } finally { btn.disabled = false; }
});

// 4. CHAT LOGIC
document.getElementById("sendBtn").addEventListener("click", handleChat);
document.getElementById("questionInput").addEventListener("keypress", (e) => e.key === 'Enter' && handleChat());

async function handleChat() {
  const input = document.getElementById("questionInput");
  const question = input.value.trim();
  if (!question || !collectionName) return;

  addMessage("user", question);
  input.value = "";

  const typingDiv = document.createElement("div");
  typingDiv.className = "msg ai";
  typingDiv.innerText = "ANALYZING...";
  document.getElementById("chatBox").appendChild(typingDiv);
  document.getElementById("chatBox").scrollTop = document.getElementById("chatBox").scrollHeight;

  try {
    const res = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, collection_name: collectionName })
    });
    const data = await res.json();
    typingDiv.remove();
    addMessage("assistant", data.answer, data.sources || []);
  } catch (err) { typingDiv.innerText = "CONNECTION_LOST"; }
}

function addMessage(role, content, sources = []) {
  const box = document.getElementById("chatBox");
  const msgDiv = document.createElement("div");
  msgDiv.className = `msg ${role === 'user' ? 'user' : 'ai'}`;
  
  const textDiv = document.createElement("div");
  textDiv.innerText = content;
  msgDiv.appendChild(textDiv);

  if (role === 'assistant' && sources.length > 0) {
    const srcContainer = document.createElement("div");
    srcContainer.className = "sources-container";
    srcContainer.innerHTML = `<span class="sources-label">Verified Sources</span>`;
    sources.forEach(src => {
      const a = document.createElement("a");
      a.className = "source-pill";
      a.href = src;
      a.target = "_blank";
      a.innerText = new URL(src).hostname.replace('www.', '');
      srcContainer.appendChild(a);
    });
    msgDiv.appendChild(srcContainer);
  }
  box.appendChild(msgDiv);
  box.scrollTop = box.scrollHeight;
}

function setStatus(text, active) {
  document.getElementById("status-text").innerText = text;
  document.getElementById("system-status").style.borderColor = active ? "var(--spex-yellow)" : "rgba(255,255,255,0.1)";
}