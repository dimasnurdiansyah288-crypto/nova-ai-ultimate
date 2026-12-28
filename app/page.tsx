
'use client';

import { useEffect, useState } from 'react';

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

type Provider = 'auto' | 'anthropic' | 'openai' | 'google' | 'openrouter';

const providers: Record<Provider, { name: string; model: string }> = {
  auto: { name: 'NOVA Auto', model: '' },
  anthropic: {
    name: 'Claude AI',
    model: 'claude-sonnet-4-20250514',
  },
  openai: {
    name: 'ChatGPT',
    model: 'gpt-4.1',
  },
  google: {
    name: 'Gemini',
    model: 'gemini-3.5-flash-lite',
  },
  openrouter: { name: 'OpenRouter', model: 'openrouter/free' },
};

const menu = [
  { id: 'chat', icon: '✳', name: 'AI Chat' },
  { id: 'image', icon: '▧', name: 'AI Image' },
  { id: 'video', icon: '▷', name: 'AI Video' },
  { id: 'voice', icon: '♫', name: 'AI Voice' },
  { id: 'models', icon: '☷', name: 'All AI Models' },
  { id: 'transcribe', icon: '▤', name: 'AI Transcription' },
];

export default function Home() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [active, setActive] = useState('chat');
  const [provider, setProvider] = useState<Provider>('auto');
  const [chatModels, setChatModels] = useState<Array<{id:string;name:string;isFree:boolean;provider:string}>>([]);
  const [chatModel, setChatModel] = useState('openrouter/free');
  const [chatCostConfirmed, setChatCostConfirmed] = useState(false);
  const selectedChatModelIsFree = chatModels.find((model) => model.id === chatModel)?.isFree === true;
  const chatNeedsCostConfirmation = provider !== 'auto' && (provider !== 'openrouter' || !selectedChatModelIsFree);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageRatio, setImageRatio] = useState('1:1');
  const [imageStyle, setImageStyle] = useState('realistic');
  const [imageMood, setImageMood] = useState('cinematic');
  const [imageEngine, setImageEngine] = useState('auto');
  const [imageEngines, setImageEngines] = useState<Record<string, boolean>>({});
  const [imageModels, setImageModels] = useState<Array<{id:string;name:string;isFree:boolean;promptPrice:string|null;completionPrice:string|null}>>([]);
  const [imageModel, setImageModel] = useState('');
  const [imageModelInfo, setImageModelInfo] = useState('');
  const [imageCostConfirmed, setImageCostConfirmed] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoRequestId, setVideoRequestId] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoStatus, setVideoStatus] = useState('');
  const [videoError, setVideoError] = useState('');
  const [videoCostConfirmed, setVideoCostConfirmed] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoModels, setVideoModels] = useState<Array<{id:string;name:string;isFree:boolean}>>([]);
  const [videoModel, setVideoModel] = useState('');
  const [videoProvider, setVideoProvider] = useState('fal');
  const [voiceText, setVoiceText] = useState('');
  const [voiceRequestId, setVoiceRequestId] = useState('');
  const [voiceUrl, setVoiceUrl] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [voiceCostConfirmed, setVoiceCostConfirmed] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceModels, setVoiceModels] = useState<Array<{id:string;name:string;isFree:boolean}>>([]);
  const [voiceModel, setVoiceModel] = useState('');
  const [voiceProvider, setVoiceProvider] = useState('fal');
  const [catalogModality, setCatalogModality] = useState('all');
  const [catalogModels, setCatalogModels] = useState<Array<{id:string;name:string;description:string;isFree:boolean;contextLength:number|null;inputModalities:string[];outputModalities:string[]}>>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [transcriptionModels, setTranscriptionModels] = useState<Array<{id:string;name:string;isFree:boolean}>>([]);
  const [transcriptionModel, setTranscriptionModel] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [transcriptionText, setTranscriptionText] = useState('');
  const [transcriptionCostConfirmed, setTranscriptionCostConfirmed] = useState(false);
  const [transcriptionLoading, setTranscriptionLoading] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState('');

  useEffect(() => {
    fetch('/api/auth/session').then((res) => res.json()).then((data) => { setAuthConfigured(Boolean(data.configured)); setAuthenticated(Boolean(data.authenticated)); }).catch(() => setAuthError('Tidak dapat memeriksa sesi NOVA.')).finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nova-chat');
      if (saved) setMessages(JSON.parse(saved));
    } catch {
      localStorage.removeItem('nova-chat');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('nova-chat', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    fetch('/api/image').then((res) => res.json()).then((data) => setImageEngines(data.engines || {})).catch(() => setImageEngines({}));
  }, []);

  useEffect(() => {
    fetch('/api/models?modality=image').then((res) => res.json()).then((data) => { const models = Array.isArray(data.models) ? data.models : []; setImageModels(models); if (models.length) setImageModel(models[0].id); }).catch(() => setImageModels([]));
    fetch('/api/models?modality=video').then((res) => res.json()).then((data) => { const models = Array.isArray(data.models) ? data.models : []; setVideoModels(models); if (models.length) setVideoModel(models[0].id); }).catch(() => setVideoModels([]));
    fetch('/api/models?modality=speech').then((res) => res.json()).then((data) => { const models = Array.isArray(data.models) ? data.models : []; setVoiceModels(models); if (models.length) setVoiceModel(models[0].id); }).catch(() => setVoiceModels([]));
    fetch('/api/models?modality=transcription').then((res) => res.json()).then((data) => { const models = Array.isArray(data.models) ? data.models : []; setTranscriptionModels(models); if (models.length) setTranscriptionModel(models[0].id); }).catch(() => setTranscriptionModels([]));
  }, []);

  useEffect(() => {
    fetch('/api/models?modality=text')
      .then((res) => res.json())
      .then((data) => {
        const models = Array.isArray(data.models) ? data.models : [];
        setChatModels(models);
        if (models.length && !models.some((item: {id:string}) => item.id === chatModel)) {
          setChatModel(models.find((item: {isFree:boolean}) => item.isFree)?.id || models[0].id);
        }
      })
      .catch(() => setChatModels([]));
  }, []);

  useEffect(() => {
    if (active !== 'models') return;
    setCatalogLoading(true); setCatalogError('');
    fetch('/api/models?modality=' + encodeURIComponent(catalogModality))
      .then(async (res) => { const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Katalog model gagal dimuat.'); return data; })
      .then((data) => setCatalogModels(Array.isArray(data.models) ? data.models : []))
      .catch((error) => setCatalogError(error instanceof Error ? error.message : 'Gagal memuat katalog.'))
      .finally(() => setCatalogLoading(false));
  }, [active, catalogModality]);

  async function transcribeAudio() {
    if (!audioFile || !transcriptionModel || transcriptionLoading) return;
    setTranscriptionLoading(true); setTranscriptionError(''); setTranscriptionText('');
    try {
      const form = new FormData();
      form.append('file', audioFile);
      form.append('model', transcriptionModel);
      const response = await fetch('/api/transcribe', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Transkripsi gagal.');
      setTranscriptionText(data.text || 'Tidak ada teks yang terdeteksi.');
    } catch (error) {
      setTranscriptionError(error instanceof Error ? error.message : 'Gagal melakukan transkripsi.');
    } finally {
      setTranscriptionLoading(false);
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setAuthenticated(false);
    setActive('chat');
  }

  async function login() {
    if (!accessPassword || authLoading) return;
    setAuthLoading(true); setAuthError('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: accessPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal masuk ke NOVA.');
      setAuthenticated(true); setAccessPassword('');
    } catch (error) { setAuthError(error instanceof Error ? error.message : 'Gagal masuk ke NOVA.'); }
    finally { setAuthLoading(false); }
  }

  async function sendMessage() {
    if (!message.trim() || loading || (chatNeedsCostConfirmation && !chatCostConfirmed)) return;

    const userMessage: Message = {
      role: 'user',
      content: message.trim(),
    };

    const next = [...messages, userMessage];

    setMessages(next);
    setMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          model: provider === 'openrouter' ? chatModel : providers[provider].model,
          messages: next,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'AI gagal memberikan jawaban.');
      }

      setMessages([
        ...next,
        { role: 'assistant', content: data.text || 'Tidak ada jawaban.' },
      ]);
    } catch (error) {
      setMessages([
        ...next,
        {
          role: 'assistant',
          content:
            'Terjadi kesalahan: ' +
            (error instanceof Error ? error.message : 'Silakan coba lagi.'),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }



  async function generateVideo() {
    if (!videoPrompt.trim() || videoLoading) return;
    setVideoLoading(true); setVideoError(''); setVideoUrl(''); setVideoStatus('Mengirim permintaan ke mesin video...');
    try {
      const response = await fetch('/api/video', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: videoPrompt.trim(), provider: videoProvider, model: videoModel }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memulai pembuatan video.');
      setVideoRequestId(data.requestId);
      setVideoStatus('Video sedang dibuat. Proses dapat memerlukan beberapa menit.');
      for (let attempt = 0; attempt < 120; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const statusResponse = await fetch('/api/video?provider=' + encodeURIComponent(data.provider || videoProvider) + '&requestId=' + encodeURIComponent(data.requestId));
        const statusData = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(statusData.error || 'Gagal memeriksa status video.');
        if (statusData.status === 'COMPLETED' && statusData.video) { setVideoUrl(statusData.video); setVideoStatus('Video selesai dibuat.'); return; }
        if (statusData.status === 'FAILED') throw new Error('Mesin video gagal membuat hasil. Coba lagi.');
        setVideoStatus('Sedang memproses video... (' + (attempt + 1) + '/120)');
      }
      setVideoStatus('Video masih diproses setelah 10 menit. ID pekerjaan: ' + data.requestId + '. Kamu bisa cek lagi nanti.');
    } catch (error) { setVideoError(error instanceof Error ? error.message : 'Gagal membuat video.'); }
    finally { setVideoLoading(false); }
  }

  async function generateVoice() {
    if (!voiceText.trim() || voiceLoading) return;
    setVoiceLoading(true); setVoiceError(''); setVoiceUrl(''); setVoiceStatus('Mengirim teks ke mesin suara...');
    try {
      const response = await fetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: voiceText.trim(), provider: voiceProvider, model: voiceModel }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memulai pembuatan suara.');
      if (data.audio) { setVoiceUrl(data.audio); setVoiceStatus('Audio selesai dibuat menggunakan ' + (data.model || 'OpenRouter') + '.'); return; }
      setVoiceRequestId(data.requestId);
      setVoiceStatus('Suara sedang dibuat...');
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const statusResponse = await fetch('/api/voice?requestId=' + encodeURIComponent(data.requestId));
        const statusData = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(statusData.error || 'Gagal memeriksa status audio.');
        if (statusData.status === 'COMPLETED' && statusData.audio) { setVoiceUrl(statusData.audio); setVoiceStatus('Audio selesai dibuat. Suara ini dihasilkan oleh AI.'); return; }
        if (statusData.status === 'FAILED') throw new Error('Mesin suara gagal membuat audio. Coba lagi.');
        setVoiceStatus('Sedang membuat audio... (' + (attempt + 1) + '/30)');
      }
      setVoiceStatus('Audio masih diproses. ID pekerjaan: ' + data.requestId + '. Coba periksa lagi nanti.');
    } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Gagal membuat suara.'); }
    finally { setVoiceLoading(false); }
  }

  async function generateImage() {
    if (!imagePrompt.trim() || imageLoading) return;
    setImageLoading(true);
    setImageError('');
    setImageUrls([]);
    setImageModelInfo('');
    try {
      const response = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt.trim(),
          ratio: imageRatio,
          style: imageStyle,
          mood: imageMood,
          engine: imageEngine,
          model: imageModel
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'NOVA Image API gagal membuat gambar.');
      if (!Array.isArray(data.images) || !data.images[0]) throw new Error('Mesin AI tidak mengembalikan gambar.');
      setImageUrls(data.images);
      setImageModelInfo(data.note || 'Gambar berhasil dibuat melalui NOVA Image API.');
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Gagal membuat gambar. Silakan coba lagi.');
    } finally {
      setImageLoading(false);
    }
  }

  function newChat() {
    if (loading) return;
    setMessages([]);
    setMessage('');
  }

  const currentMenu = menu.find((item) => item.id === active);

  return (
    <main className="nova">
      {(!authChecked || !authenticated) && (
        <div className="auth-screen">
          <div className="auth-panel">
            <div className="brand-icon">✳</div>
            <h1>NOVA <span>AI</span></h1>
            {!authChecked ? <p>Memeriksa sesi keamanan...</p> : !authConfigured ? (
              <p className="auth-error">Akses belum diaktifkan. Tambahkan <b>NOVA_ACCESS_PASSWORD</b> di Vercel Environment Variables. Gunakan kata sandi minimal 16 karakter, lalu deploy ulang.</p>
            ) : (
              <form onSubmit={(event) => { event.preventDefault(); void login(); }}>
                <p>Masukkan kata sandi untuk membuka NOVA AI.</p>
                <input type="password" autoComplete="current-password" value={accessPassword} onChange={(event) => setAccessPassword(event.target.value)} placeholder="Kata sandi NOVA" />
                {authError && <p className="auth-error">{authError}</p>}
                <button type="submit" disabled={authLoading || !accessPassword}>{authLoading ? 'Memeriksa...' : 'Masuk ke NOVA'}</button>
              </form>
            )}
          </div>
        </div>
      )}
      <aside className={`sidebar ${sidebar ? 'show' : ''}`}>
        <div className="brand">
          <span className="brand-icon">✳</span>
          <span>NOVA <b>AI</b></span>
          <button className="close-menu" onClick={() => setSidebar(false)}>×</button>
        </div>

        <button className="new-chat" onClick={newChat}>
          ＋ &nbsp; New Chat
        </button>

        <div className="menu-label">WORKSPACE</div>

        {menu.map((item) => (
          <button
            key={item.id}
            className={`menu-item ${active === item.id ? 'selected' : ''}`}
            onClick={() => {
              setActive(item.id);
              setSidebar(false);
            }}
          >
            <span>{item.icon}</span>
            {item.name}
            {item.id !== 'chat' && <small>NEW</small>}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">N</div>
            <div>
              <b>NOVA Workspace</b>
              <small>Personal AI Studio</small>
            </div>
          </div>
          <button className="logout-button" onClick={() => void logout()}>Keluar</button>
        </div>
      </aside>

      {sidebar && <div className="overlay" onClick={() => setSidebar(false)} />}

      <section className="workspace">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebar(true)}>☰</button>
          <div className="top-title">
            {currentMenu?.icon} &nbsp; {currentMenu?.name || 'NOVA AI'}
          </div>

          {active === 'chat' && (
            <select
              className="provider"
              value={provider}
              onChange={(e) => { setProvider(e.target.value as Provider); setChatCostConfirmed(false); }}
            >
              <option value="auto">NOVA Auto · OpenRouter Free Router</option>
              <option value="google">Gemini</option>
              <option value="anthropic">Claude AI</option>
              <option value="openai">ChatGPT</option>
              <option value="openrouter">100+ AI Models · OpenRouter</option>
            </select>
          )}
          {active === 'chat' && provider === 'openrouter' && (
            <select className="provider" value={chatModel} onChange={(e) => { setChatModel(e.target.value); setChatCostConfirmed(false); }} aria-label="Pilih model AI">
              {chatModels.length === 0 && <option value="openrouter/free">OpenRouter Free Router</option>}
              {chatModels.map((model) => <option key={model.id} value={model.id}>{model.name}{model.isFree ? ' · FREE' : ' · berbayar/cek harga'}</option>)}
            </select>
          )}
        </header>

        {active === 'chat' ? (
          <>
            <div className="chat-area">
              {messages.length === 0 ? (
                <div className="welcome">
                  <div className="welcome-symbol">✳</div>
                  <div className="eyebrow">YOUR PERSONAL AI WORKSPACE</div>
                  <h1>Halo, apa yang ingin<br />kamu <span>ciptakan?</span></h1>
                  <p>Tempat untuk berpikir, berkarya, dan menjelajahi berbagai kemungkinan bersama AI.</p>

                  <div className="suggestions">
                    {[
                      'Buatkan ide cerita yang menarik',
                      'Bantu saya belajar sesuatu',
                      'Buatkan konsep video animasi',
                    ].map((item) => (
                      <button key={item} onClick={() => setMessage(item)}>
                        ✧ &nbsp; {item}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="messages">
                  {messages.map((m, i) => (
                    <div className={`message ${m.role}`} key={i}>
                      <div className="message-avatar">
                        {m.role === 'user' ? 'K' : '✳'}
                      </div>
                      <div className="message-content">
                        <b>{m.role === 'user' ? 'Kamu' : providers[provider].name}</b>
                        <p>{m.content}</p>
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="thinking">
                      <span className="dot" />
                      NOVA sedang berpikir...
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="composer-wrap">
              <div className="composer">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Tanyakan apa saja kepada NOVA AI..."
                  rows={2}
                />
                {chatNeedsCostConfirmation && <label className="cost-confirm"><input type="checkbox" checked={chatCostConfirmed} onChange={(e) => setChatCostConfirmed(e.target.checked)} /> Saya memahami model chat yang dipilih mungkin mengenakan biaya atau memakai kuota berbayar.</label>}
                <div className="composer-bottom">
                  <span>↵ Enter untuk mengirim · Shift + Enter untuk baris baru</span>
                  <button
                    className="send"
                    onClick={sendMessage}
                    disabled={loading || !message.trim() || (chatNeedsCostConfirmation && !chatCostConfirmed)}
                  >
                    {loading ? '...' : '↑'}
                  </button>
                </div>
              </div>
              <p className="disclaimer">NOVA AI dapat membuat kesalahan. Periksa informasi penting.</p>
            </div>
          </>
        ) : active === 'image' ? (
          <div className="image-studio">
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>AI <span>Image</span></h1>
            <p>Ubah ide menjadi gambar. Jelaskan gambar yang ingin kamu buat sedetail mungkin.</p>
            <textarea
              className="image-prompt"
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              placeholder="Contoh: seekor naga putih terbang di atas pegunungan bersalju, pencahayaan sinematik, detail realistis..."
              rows={4}
            />
            <div className="image-options">
              <label>Mesin AI
                <select value={imageEngine} onChange={(e) => { setImageEngine(e.target.value); setImageCostConfirmed(false); }} disabled={imageLoading}>
                  <option value="auto">Auto · Pollinations (tanpa fallback berbayar)</option>
                  <option value="fal" disabled={!imageEngines.fal}>FLUX Schnell · fal.ai {!imageEngines.fal ? '(API key belum dipasang)' : ''}</option>
                  <option value="replicate" disabled={!imageEngines.replicate}>FLUX Schnell · Replicate {!imageEngines.replicate ? '(API key belum dipasang)' : ''}</option>
                  <option value="openai" disabled={!imageEngines.openai}>GPT Image · OpenAI {!imageEngines.openai ? '(API key belum dipasang)' : ''}</option>
                  <option value="google" disabled={!imageEngines.google}>Gemini Image · Google {!imageEngines.google ? '(API key belum dipasang)' : ''}</option>
                  <option value="openrouter" disabled={!imageEngines.openrouter}>OpenRouter · Multi-model {!imageEngines.openrouter ? '(API key belum dipasang)' : ''}</option>
                  <option value="pollinations">Pollinations · fallback publik</option>
                </select>
              </label>
              {imageEngine === 'openrouter' && <label>Model gambar
                <select value={imageModel} onChange={(e) => { setImageModel(e.target.value); setImageCostConfirmed(false); }} disabled={imageLoading}>
                  {imageModels.map((model) => <option key={model.id} value={model.id}>{model.name}{model.isFree ? ' · FREE' : ' · berbayar/cek harga'}</option>)}
                </select>
              </label>}
              <label>Rasio gambar
                <select value={imageRatio} onChange={(e) => setImageRatio(e.target.value)} disabled={imageLoading}>
                  <option value="9:16">Portrait · 9:16 (Story / Reels)</option>
                  <option value="3:4">Portrait · 3:4</option>
                  <option value="1:1">Square · 1:1</option>
                  <option value="4:3">Landscape · 4:3</option>
                  <option value="3:2">Landscape · 3:2</option>
                  <option value="16:9">Widescreen · 16:9</option>
                </select>
              </label>
              <label>Gaya gambar
                <select value={imageStyle} onChange={(e) => setImageStyle(e.target.value)} disabled={imageLoading}>
                  <option value="realistic">Realistis / Foto</option>
                  <option value="anime">Anime Jepang</option>
                  <option value="cartoon">Kartun</option>
                  <option value="3d">3D Render</option>
                  <option value="fantasy">Dunia Fantasi</option>
                  <option value="cyberpunk">Cyberpunk / Futuristik</option>
                  <option value="watercolor">Cat Air</option>
                  <option value="pixel">Pixel Art</option>
                  <option value="illustration">Ilustrasi Digital</option>
                  <option value="cinematic">Film Cinematic</option>
                  <option value="clay-3d">Clay 3D</option>
                  <option value="comic">Komik</option>
                </select>
              </label>
              <label>Suasana / pencahayaan
                <select value={imageMood} onChange={(e) => setImageMood(e.target.value)} disabled={imageLoading}>
                  <option value="cinematic">Cinematic dramatis</option>
                  <option value="bright">Cerah dan ceria</option>
                  <option value="dark">Gelap dan misterius</option>
                  <option value="dreamy">Dreamy / lembut</option>
                  <option value="sunset">Golden hour / senja</option>
                  <option value="neon">Neon bercahaya</option>
                </select>
              </label>
            </div>
            {imageEngine !== "auto" && imageEngine !== "pollinations" && <label className="cost-confirm"><input type="checkbox" checked={imageCostConfirmed} onChange={(e) => setImageCostConfirmed(e.target.checked)} /> Saya memahami mesin gambar yang dipilih dapat mengenakan biaya atau memakai kuota berbayar.</label>}
            <div className="image-controls">
              <span className="image-status">Pilih rasio dan gaya, lalu buat gambar.</span>
              <button className="image-generate" onClick={generateImage} disabled={imageLoading || !imagePrompt.trim() || (imageEngine !== "auto" && imageEngine !== "pollinations" && !imageCostConfirmed)}>
                {imageLoading ? 'Sedang membuat gambar...' : '✧ Buat Gambar'}
              </button>
            </div>
            {imageLoading && <p className="image-status">NOVA Image API sedang menghubungkan ke mesin AI yang tersedia. Jangan tutup halaman.</p>}
            {imageModelInfo && <p className="image-status">{imageModelInfo}</p>}
            {imageError && <p className="image-error">{imageError}</p>}
            {imageUrls.length > 0 && <div className="image-gallery">{imageUrls.map((url, index) => <div className="image-result" key={url}><img src={url} alt={`Hasil gambar AI ${index + 1}`} /><a href={url} target="_blank" rel="noreferrer">Buka gambar {index + 1} ukuran penuh</a></div>)}</div>}
            <p className="image-note">NOVA Image API mendukung beberapa mesin. Biaya dan kuota mengikuti penyedia yang kamu hubungkan di Vercel.</p>
          </div>
        ) : active === 'video' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>AI <span>Video</span></h1>
            <p>Jelaskan adegan, gerakan kamera, suasana, dan aksi yang ingin dibuat menjadi video.</p>
            <textarea className="image-prompt" value={videoPrompt} onChange={(e) => setVideoPrompt(e.target.value)} placeholder="Contoh: seekor naga putih terbang di atas pegunungan bersalju, kamera mengikuti dari belakang, gerakan sinematik..." rows={5} />
            <div className="image-options">
              <label>Mesin video
                <select value={videoProvider} onChange={(e) => { setVideoProvider(e.target.value); setVideoCostConfirmed(false); }} disabled={videoLoading}>
                  <option value="fal">Veo 3.1 Fast · fal.ai (berpotensi berbayar)</option>
                  <option value="openrouter">OpenRouter · Multi-model</option>
                </select>
              </label>
              {videoProvider === 'openrouter' && <label>Model video
                <select value={videoModel} onChange={(e) => { setVideoModel(e.target.value); setVideoCostConfirmed(false); }} disabled={videoLoading}>
                  {videoModels.map((model) => <option key={model.id} value={model.id}>{model.name}{model.isFree ? ' · FREE' : ' · berbayar/cek harga'}</option>)}
                </select>
              </label>}
            </div>
            <label className="cost-confirm"><input type="checkbox" checked={videoCostConfirmed} onChange={(e) => setVideoCostConfirmed(e.target.checked)} /> Saya memahami pembuatan video dapat dikenakan biaya/kuota oleh provider.</label>
            <button className="image-generate" onClick={generateVideo} disabled={videoLoading || !videoPrompt.trim() || !videoCostConfirmed}>{videoLoading ? 'Sedang membuat video...' : '✧ Buat Video'}</button>
            {videoStatus && <p className="image-status">{videoStatus}</p>}
            {videoError && <p className="image-error">{videoError}</p>}
            {videoUrl && <div className="media-result"><video controls playsInline src={videoUrl} /><a href={videoUrl} target="_blank" rel="noreferrer">Buka video ukuran penuh</a></div>}
            <p className="image-note">Mesin video dapat dipilih dari fal.ai atau katalog model video OpenRouter. Biaya dan kuota mengikuti penyedia.</p>
          </div>
        ) : active === 'transcribe' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA AUDIO WORKSPACE</div>
            <h1>AI <span>Transcription</span></h1>
            <p>Ubah rekaman suara menjadi teks menggunakan model speech-to-text.</p>
            <label className="catalog-label">File audio
              <input type="file" accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} disabled={transcriptionLoading} />
            </label>
            {audioFile && <p className="image-status">{audioFile.name} · {(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>}
            <label className="catalog-label">Model transkripsi
              <select className="provider" value={transcriptionModel} onChange={(e) => { setTranscriptionModel(e.target.value); setTranscriptionCostConfirmed(false); }} disabled={transcriptionLoading}>
                {transcriptionModels.map((model) => <option key={model.id} value={model.id}>{model.name}{model.isFree ? ' · FREE' : ' · berbayar/cek harga'}</option>)}
              </select>
            </label>
            <label className="cost-confirm"><input type="checkbox" checked={transcriptionCostConfirmed} onChange={(e) => setTranscriptionCostConfirmed(e.target.checked)} /> Saya memahami transkripsi dapat memakai kuota atau biaya provider.</label>
            <button className="image-generate" onClick={transcribeAudio} disabled={transcriptionLoading || !audioFile || !transcriptionModel || !transcriptionCostConfirmed}>{transcriptionLoading ? 'Sedang mengubah audio...' : '▤ Transkripsikan Audio'}</button>
            {transcriptionError && <p className="image-error">{transcriptionError}</p>}
            {transcriptionText && <div className="catalog-item"><b>Hasil transkripsi</b><p>{transcriptionText}</p><button className="image-generate" onClick={() => navigator.clipboard.writeText(transcriptionText)}>Salin teks</button></div>}
            <p className="image-note">Memerlukan OPENROUTER_API_KEY. Batas file 4 MB pada deployment Vercel standar. Biaya mengikuti model transkripsi.</p>
          </div>
        ) : active === 'models' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA MODEL DIRECTORY</div>
            <h1>All <span>AI Models</span></h1>
            <p>Jelajahi katalog model langsung dari OpenRouter. Jumlah dan ketersediaan berubah mengikuti penyedia.</p>
            <label className="catalog-label">Kategori model
              <select className="provider" value={catalogModality} onChange={(e) => setCatalogModality(e.target.value)}>
                <option value="all">Semua kemampuan</option>
                <option value="text">Chat, reasoning & coding</option>
                <option value="image">Image generation</option>
                <option value="video">Video generation</option>
                <option value="speech">Text-to-speech</option>
                <option value="transcription">Speech-to-text</option>
                <option value="audio">Audio output</option>
                <option value="embeddings">Embeddings</option>
                <option value="rerank">Reranking</option>
                <option value="decisions">Decision models</option>
              </select>
            </label>
            <p className="image-status">{catalogLoading ? 'Memuat katalog model...' : catalogModels.length + ' model ditemukan'}</p>
            {catalogError && <p className="image-error">{catalogError}</p>}
            <div className="catalog-list">
              {catalogModels.map((model) => <article className="catalog-item" key={model.id}>
                <div className="catalog-heading"><b>{model.name}</b>{model.isFree && <span>FREE</span>}</div>
                <small>{model.id}</small>
                {model.description && <p>{model.description}</p>}
                <small>Input: {(model.inputModalities || []).join(', ') || '—'} · Output: {(model.outputModalities || []).join(', ') || catalogModality}</small>
              </article>)}
            </div>
            <p className="image-note">Model yang tercantum belum tentu gratis atau tersedia untuk setiap akun. Pemakaian mengikuti kuota, harga, dan akses penyedia.</p>
          </div>
        ) : active === 'voice' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>AI <span>Voice</span></h1>
            <p>Ubah tulisan menjadi suara AI dengan NOVA Voice API.</p>
            <textarea className="image-prompt" value={voiceText} onChange={(e) => setVoiceText(e.target.value)} placeholder="Tulis kalimat atau naskah yang ingin diubah menjadi suara..." rows={6} />
            <div className="image-options">
              <label>Mesin suara
                <select value={voiceProvider} onChange={(e) => { setVoiceProvider(e.target.value); setVoiceCostConfirmed(false); }} disabled={voiceLoading}>
                  <option value="fal">MiniMax Speech · fal.ai</option>
                  <option value="openrouter">OpenRouter · Multi-model</option>
                </select>
              </label>
              {voiceProvider === 'openrouter' && <label>Model suara
                <select value={voiceModel} onChange={(e) => { setVoiceModel(e.target.value); setVoiceCostConfirmed(false); }} disabled={voiceLoading}>
                  {voiceModels.map((model) => <option key={model.id} value={model.id}>{model.name}{model.isFree ? ' · FREE' : ' · berbayar/cek harga'}</option>)}
                </select>
              </label>}
            </div>
            <label className="cost-confirm"><input type="checkbox" checked={voiceCostConfirmed} onChange={(e) => setVoiceCostConfirmed(e.target.checked)} /> Saya memahami pembuatan suara dapat dikenakan biaya/kuota oleh provider.</label>
            <button className="image-generate" onClick={generateVoice} disabled={voiceLoading || !voiceText.trim() || !voiceCostConfirmed}>{voiceLoading ? 'Sedang membuat suara...' : '♫ Buat Suara'}</button>
            {voiceStatus && <p className="image-status">{voiceStatus}</p>}
            {voiceError && <p className="image-error">{voiceError}</p>}
            {voiceUrl && <div className="media-result"><audio controls src={voiceUrl} /><a href={voiceUrl} target="_blank" rel="noreferrer">Buka file audio</a></div>}
            <p className="image-note">Pilih model text-to-speech dari fal.ai atau katalog OpenRouter. Biaya dan kuota mengikuti penyedia.</p>
          </div>
        ) : (
          <div className="coming">
            <div className="coming-icon">
              {currentMenu?.icon}
            </div>
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>{currentMenu?.name}</h1>
            <p>
              Ruang untuk membuat karya menggunakan kecerdasan buatan.
              Mesin generasi untuk fitur ini belum tersambung.
            </p>
            <div className="status">
              <span /> MENUNGGU INTEGRASI MESIN AI
            </div>
            <button className="back-chat" onClick={() => setActive('chat')}>
              Kembali ke AI Chat
            </button>
          </div>
        )}
      </section>

      <style jsx global>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #101010; }
        button, textarea, select { font: inherit; }
        button { cursor: pointer; }
        .cost-confirm { display: flex; align-items: flex-start; gap: 9px; margin: 14px 0; color: #d2bba9; font-size: 12px; line-height: 1.5; }
        .cost-confirm input { margin-top: 2px; accent-color: #e69b75; }
        .auth-screen { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 22px; background: #090909; }
        .auth-panel { width: 100%; max-width: 380px; padding: 28px; border: 1px solid #494039; border-radius: 18px; background: #171717; text-align: center; }
        .auth-panel .brand-icon { color: #e69b75; font-size: 42px; }
        .auth-panel h1 { margin: 10px 0; font-size: 30px; }
        .auth-panel h1 span { color: #e69b75; }
        .auth-panel p { color: #aaa; font-size: 13px; line-height: 1.6; }
        .auth-panel input { width: 100%; margin: 14px 0; padding: 13px; color: white; background: #222; border: 1px solid #494039; border-radius: 9px; }
        .auth-panel button { width: 100%; padding: 13px; border: 0; border-radius: 9px; background: #e69b75; color: #171310; font-weight: 700; }
        .auth-panel button:disabled { opacity: .5; }
        .auth-panel .auth-error { color: #ff9b9b; }
        .nova {
          min-height: 100dvh;
          display: flex;
          background: #101010;
          color: #f4f1ed;
          font-family: Arial, sans-serif;
        }
        .sidebar {
          width: 250px;
          flex-shrink: 0;
          background: #151515;
          border-right: 1px solid #292929;
          padding: 23px 16px;
          display: flex;
          flex-direction: column;
          z-index: 5;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 21px;
          font-weight: 800;
          letter-spacing: 1px;
          padding: 4px 8px 30px;
        }
        .brand-icon { color: #e69b75; font-size: 27px; }
        .brand b { color: #e69b75; }
        .close-menu, .mobile-menu { display: none; }
        .new-chat {
          width: 100%;
          padding: 13px;
          background: #e69b75;
          color: #171310;
          border: 0;
          border-radius: 9px;
          font-weight: 700;
          text-align: left;
        }
        .menu-label {
          color: #777;
          font-size: 10px;
          letter-spacing: 1.6px;
          margin: 34px 10px 12px;
        }
        .menu-item {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          color: #aaa;
          background: transparent;
          border: 0;
          border-radius: 8px;
          text-align: left;
          padding: 13px 12px;
          margin-bottom: 5px;
        }
        .menu-item.selected {
          color: #f4c0a3;
          background: #29221e;
        }
        .menu-item span { font-size: 18px; }
        .menu-item small {
          margin-left: auto;
          font-size: 9px;
          color: #d69a79;
        }
        .logout-button { width: 100%; margin-top: 12px; padding: 10px; border: 1px solid #494039; border-radius: 8px; color: #d8a17f; background: transparent; }
        .sidebar-bottom { margin-top: auto; }
        .profile {
          border-top: 1px solid #292929;
          padding: 18px 4px 0;
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
        }
        .avatar {
          width: 35px;
          height: 35px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #3b2c25;
          color: #f0b18e;
        }
        .profile small { display: block; color: #888; margin-top: 5px; }
        .workspace {
          min-width: 0;
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 100dvh;
        }
        .topbar {
          height: 67px;
          border-bottom: 1px solid #292929;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 28px;
        }
        .top-title { font-size: 14px; font-weight: 700; }
        .provider {
          background: #202020;
          color: white;
          border: 1px solid #383838;
          border-radius: 8px;
          padding: 10px 13px;
          outline: none;
        }
        .chat-area {
          width: 100%;
          max-width: 900px;
          flex: 1;
          margin: 0 auto;
          padding: 30px 35px;
          overflow-y: auto;
        }
        .welcome {
          text-align: center;
          padding-top: clamp(50px, 12vh, 130px);
        }
        .welcome-symbol {
          font-size: 45px;
          color: #e69b75;
          margin-bottom: 20px;
        }
        .eyebrow {
          color: #d69a79;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 2px;
        }
        .welcome h1, .coming h1 {
          font-size: clamp(34px, 5vw, 52px);
          line-height: 1.15;
          letter-spacing: -2px;
          margin: 20px 0 14px;
        }
        .welcome h1 span { color: #e69b75; }
        .welcome > p, .coming > p {
          max-width: 480px;
          margin: 0 auto;
          color: #929292;
          font-size: 14px;
          line-height: 1.8;
        }
        .suggestions {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 9px;
          margin-top: 35px;
        }
        .suggestions button {
          color: #c6bdb7;
          background: #1b1b1b;
          border: 1px solid #333;
          padding: 11px 13px;
          border-radius: 20px;
          font-size: 11px;
        }
        .suggestions button:hover { border-color: #d69a79; }
        .messages { display: flex; flex-direction: column; gap: 28px; padding-bottom: 30px; }
        .message { display: flex; gap: 13px; align-items: flex-start; }
        .message-avatar {
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #30251f;
          color: #e69b75;
        }
        .message.user .message-avatar { background: #292929; color: white; }
        .message-content { min-width: 0; flex: 1; }
        .message-content b { font-size: 12px; color: #e7b398; }
        .message-content p {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          color: #e0dedb;
          font-size: 14px;
          line-height: 1.8;
          margin: 8px 0 0;
        }
        .thinking { color: #d69a79; font-size: 12px; padding: 10px 45px; }
        .dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          background: #e69b75;
          border-radius: 50%;
          margin-right: 9px;
          animation: pulse 1s infinite alternate;
        }
        @keyframes pulse { to { opacity: .2; } }
        .composer-wrap {
          width: calc(100% - 48px);
          max-width: 820px;
          margin: 0 auto;
          padding-bottom: 15px;
        }
        .composer {
          background: #1d1d1d;
          border: 1px solid #3b332e;
          border-radius: 15px;
          padding: 14px;
        }
        .composer textarea {
          display: block;
          width: 100%;
          min-height: 65px;
          resize: vertical;
          background: transparent;
          border: 0;
          outline: none;
          color: white;
          font-size: 14px;
          line-height: 1.6;
        }
        .composer textarea::placeholder { color: #777; }
        .composer-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: #777;
          font-size: 10px;
          gap: 10px;
        }
        .send {
          width: 38px;
          height: 38px;
          border: 0;
          border-radius: 10px;
          background: #e69b75;
          color: #171310;
          font-size: 22px;
          font-weight: bold;
        }
        .send:disabled { opacity: .4; cursor: not-allowed; }
        .disclaimer { text-align: center; color: #666; font-size: 10px; margin: 12px 0 0; }
        .coming {
          margin: auto;
          text-align: center;
          padding: 30px;
          max-width: 550px;
        }
        .coming-icon { font-size: 60px; color: #e69b75; margin-bottom: 20px; }
        .status {
          display: inline-block;
          margin-top: 27px;
          padding: 10px 13px;
          border: 1px solid #494035;
          border-radius: 30px;
          color: #d8a17f;
          font-size: 10px;
          letter-spacing: 1px;
        }
        .status span {
          display: inline-block;
          width: 7px;
          height: 7px;
          background: #d8a17f;
          border-radius: 50%;
          margin-right: 8px;
        }
        .back-chat {
          display: block;
          margin: 25px auto 0;
          padding: 12px 18px;
          background: #e69b75;
          border: 0;
          border-radius: 8px;
          font-weight: bold;
        }

        .image-studio { width: calc(100% - 40px); max-width: 760px; margin: auto; padding: 55px 0; }
        .media-studio { width: calc(100% - 40px); max-width: 760px; margin: auto; padding: 55px 0; }
        .media-studio h1 { font-size: clamp(36px, 6vw, 54px); margin: 14px 0; letter-spacing: -2px; }
        .media-studio h1 span { color: #e69b75; }
        .media-studio > p { color: #999; line-height: 1.7; font-size: 14px; }
        .media-studio .image-generate { margin-top: 14px; }
        .media-result { margin-top: 24px; display: grid; gap: 12px; }
        .media-result video { width: 100%; max-height: 520px; border-radius: 12px; background: #000; }
        .media-result audio { width: 100%; }
        .media-result a { color: #e69b75; font-size: 13px; }
        .catalog-label { display: grid; gap: 9px; color: #bbb; font-size: 12px; margin: 22px 0; }
        .catalog-list { display: grid; gap: 10px; margin-top: 18px; }
        .catalog-item { padding: 14px; background: #1b1b1b; border: 1px solid #333; border-radius: 10px; }
        .catalog-heading { display: flex; justify-content: space-between; gap: 10px; color: #f1d2c1; font-size: 13px; }
        .catalog-heading span { color: #9bd5a5; font-size: 10px; }
        .catalog-item small { display: block; color: #888; font-size: 10px; overflow-wrap: anywhere; margin-top: 6px; }
        .catalog-item p { color: #aaa; font-size: 12px; line-height: 1.5; margin: 8px 0; }

        .image-studio h1 { font-size: clamp(36px, 6vw, 54px); margin: 14px 0; letter-spacing: -2px; }
        .image-studio h1 span { color: #e69b75; }
        .image-studio > p { color: #999; line-height: 1.7; font-size: 14px; }
        .image-prompt { width: 100%; margin-top: 24px; padding: 16px; color: white; background: #1d1d1d; border: 1px solid #494039; border-radius: 12px; outline: none; resize: vertical; line-height: 1.6; }
        .image-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 18px; }
        .image-options label { display: flex; flex-direction: column; gap: 8px; color: #bbb; font-size: 12px; font-weight: 700; }
        .image-options select { width: 100%; min-width: 0; padding: 13px 11px; border: 1px solid #494039; border-radius: 10px; color: white; background: #1d1d1d; outline: none; }
        .image-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 14px; }
        .image-controls label { color: #bbb; font-size: 13px; }
        .image-controls select { padding: 12px; border: 1px solid #494039; border-radius: 9px; color: white; background: #1d1d1d; }
        .image-generate { display: block; margin-top: 0; padding: 13px 20px; border: 0; border-radius: 9px; background: #e69b75; color: #171310; font-weight: 700; }
        .image-generate:disabled { opacity: .5; cursor: not-allowed; }
        .image-status, .image-note { color: #888; font-size: 12px; }
        .image-error { color: #ff9b9b !important; }
        .image-gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 25px; }
        .image-result { min-width: 0; }
        .image-result img { display: block; width: 100%; max-width: 512px; object-fit: contain; border-radius: 12px; border: 1px solid #393939; }
        .image-result a { display: inline-block; margin-top: 10px; color: #e69b75; font-size: 13px; }

        .overlay { display: none; }
        @media(max-width:700px) {
          .sidebar {
            position: fixed;
            inset: 0 auto 0 0;
            width: 270px;
            transform: translateX(-100%);
            transition: transform .2s;
          }
          .sidebar.show { transform: translateX(0); }
          .close-menu {
            display: block;
            margin-left: auto;
            background: transparent;
            border: 0;
            color: white;
            font-size: 25px;
          }
          .overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: #0009;
            z-index: 4;
          }
          .mobile-menu {
            display: block;
            background: transparent;
            color: white;
            border: 0;
            font-size: 20px;
            padding: 5px;
          }
          .topbar { padding: 0 14px; height: 60px; }
          .top-title { margin-right: auto; margin-left: 13px; }
          .chat-area { padding: 20px 17px; }
          .welcome { padding-top: 65px; }
          .welcome h1 { font-size: 37px; }
          .suggestions { flex-direction: column; align-items: stretch; }
          .composer-wrap { width: calc(100% - 24px); }
          .composer-bottom span { max-width: 230px; line-height: 1.5; }
          .coming { padding: 20px; }
          .image-studio { width: calc(100% - 28px); padding: 30px 0; }
          .image-options { grid-template-columns: 1fr; }
          .image-controls { align-items: stretch; flex-direction: column; }
          .image-generate { width: 100%; }
        }
      `}</style>
    </main>
  );
}
