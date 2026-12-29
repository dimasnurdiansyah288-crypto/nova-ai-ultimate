
'use client';

import { isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function formatApiError(response: Response, payload: unknown, fallback: string) {
  const message = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
    ? payload.error
    : fallback;
  const requestId = response.headers.get('x-request-id');
  return message + ' (HTTP ' + response.status + (requestId ? ' · ID: ' + requestId : '') + ')';
}

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

type CustomPromptTemplate = {
  id: string;
  category: string;
  title: string;
  description: string;
  prompt: string;
};

function isCustomPromptTemplate(item: unknown): item is CustomPromptTemplate {
  if (!item || typeof item !== 'object') return false;
  const value = item as Partial<CustomPromptTemplate>;
  return typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 100 &&
    typeof value.category === 'string' && value.category.length <= 30 &&
    typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= 60 &&
    typeof value.description === 'string' && value.description.length <= 120 &&
    typeof value.prompt === 'string' && value.prompt.trim().length > 0 && value.prompt.length <= 5000;
}

type ImageHistoryItem = {
  id: string;
  url: string;
  prompt: string;
  createdAt: number;
  ratio: string;
  style: string;
};

function isImageHistoryItem(item: unknown): item is ImageHistoryItem {
  if (!item || typeof item !== 'object') return false;
  const value = item as Partial<ImageHistoryItem>;
  return typeof value.id === 'string' &&
    typeof value.url === 'string' &&
    value.url.startsWith('https://image.pollinations.ai/') &&
    typeof value.prompt === 'string' &&
    value.prompt.length <= 5000 &&
    typeof value.createdAt === 'number' &&
    Number.isFinite(value.createdAt) &&
    typeof value.ratio === 'string' &&
    typeof value.style === 'string';
}

type SavedChat = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
  pinned?: boolean;
};

function isMessage(item: unknown): item is Message {
  if (!item || typeof item !== 'object') return false;
  const value = item as Partial<Message>;
  return (value.role === 'user' || value.role === 'assistant') && typeof value.content === 'string';
}

function sortSavedChats(chats: SavedChat[]) {
  return [...chats].sort((a, b) =>
    Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt
  ).slice(0, 10);
}

function savedChatMatchesQuery(chat: SavedChat, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return chat.title.toLowerCase().includes(normalized) ||
    chat.messages.some((message) => message.content.toLowerCase().includes(normalized));
}

function isSavedChat(item: unknown): item is SavedChat {
  if (!item || typeof item !== 'object') return false;
  const value = item as Partial<SavedChat>;
  return typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.updatedAt === 'number' &&
    (value.pinned === undefined || typeof value.pinned === 'boolean') &&
    Array.isArray(value.messages) &&
    value.messages.length > 0 &&
    value.messages.every(isMessage);
}

type Provider = 'auto' | 'openrouter';

const providers: Record<Provider, { name: string; model: string }> = {
  auto: { name: 'NOVA Auto · Free Router', model: '' },
  openrouter: { name: 'OpenRouter Free Router', model: 'openrouter/free' },
};

const menu = [
  { id: 'chat', icon: '✳', name: 'AI Chat' },
  { id: 'prompts', icon: '✧', name: 'Prompt Library' },
  { id: 'image', icon: '▧', name: 'AI Image' },
  { id: 'video', icon: '▷', name: 'AI Video' },
  { id: 'voice', icon: '♫', name: 'AI Voice' },
  { id: 'models', icon: '☷', name: 'All AI Models' },
  { id: 'transcribe', icon: '▤', name: 'AI Transcription' },
];

const promptTemplates = [
  { category: 'Menulis', title: 'Email profesional', description: 'Susun email yang sopan, jelas, dan ringkas.', prompt: 'Bantu saya menulis email profesional tentang [topik]. Tujuan email: [tujuan]. Penerima: [penerima]. Gunakan bahasa yang sopan, jelas, dan ringkas.' },
  { category: 'Belajar', title: 'Tutor pribadi', description: 'Pelajari topik dari dasar dengan contoh dan latihan.', prompt: 'Jadilah tutor pribadi saya. Jelaskan [topik] dari tingkat dasar, gunakan contoh sederhana, lalu berikan 5 soal latihan beserta pembahasan setelah saya menjawab.' },
  { category: 'Coding', title: 'Review dan debug kode', description: 'Cari bug, jelaskan penyebab, dan sarankan perbaikan.', prompt: 'Tinjau kode berikut. Cari bug, risiko keamanan, dan masalah performa. Jelaskan penyebabnya, berikan versi perbaikan, dan jangan mengubah perilaku yang sudah benar. Kode: [tempel kode].' },
  { category: 'Kreativitas', title: 'Brainstorming ide', description: 'Hasilkan ide yang bervariasi dan bisa dijalankan.', prompt: 'Buat 10 ide kreatif tentang [topik/tujuan]. Untuk setiap ide, jelaskan konsep, target pengguna, keunikan, tingkat kesulitan, dan langkah pertama untuk memulainya.' },
  { category: 'Produktivitas', title: 'Ringkas dokumen', description: 'Ambil inti, keputusan, dan hal yang perlu ditindaklanjuti.', prompt: 'Ringkas teks berikut menjadi: inti pembahasan, 5 poin penting, keputusan, risiko, dan daftar tindakan berikutnya. Gunakan bahasa Indonesia yang jelas. Teks: [tempel teks].' },
  { category: 'Bahasa', title: 'Penerjemah kontekstual', description: 'Terjemahkan dengan nada dan konteks yang tepat.', prompt: 'Terjemahkan teks berikut ke [bahasa tujuan]. Pertahankan makna, konteks, dan nada aslinya. Setelah terjemahan, jelaskan istilah atau ungkapan yang sulit. Teks: [tempel teks].' },
  { category: 'Perencanaan', title: 'Rencana belajar 30 hari', description: 'Susun jadwal belajar bertahap dengan target terukur.', prompt: 'Buat rencana belajar 30 hari untuk menguasai [keterampilan]. Bagi menjadi target harian, latihan praktis, evaluasi mingguan, dan indikator keberhasilan. Sesuaikan untuk pemula dengan waktu [menit] per hari.' },
  { category: 'Keputusan', title: 'Analisis pilihan', description: 'Bandingkan opsi dengan kriteria yang transparan.', prompt: 'Bantu saya membandingkan [pilihan A] dan [pilihan B]. Gunakan kriteria biaya, manfaat, risiko, waktu, dan dampak jangka panjang. Tampilkan asumsi, hal yang belum diketahui, dan rekomendasi bersyarat.' },
  { category: 'Karier', title: 'Latihan wawancara', description: 'Simulasikan wawancara dan beri umpan balik jawaban.', prompt: 'Jadilah pewawancara untuk posisi [posisi]. Ajukan satu pertanyaan setiap kali, tunggu jawaban saya, lalu beri umpan balik yang jujur dan contoh jawaban yang lebih kuat.' },
  { category: 'Konten', title: 'Kalender konten 7 hari', description: 'Rencanakan ide konten dengan variasi format.', prompt: 'Buat kalender konten 7 hari tentang [topik] untuk [platform] dengan target [audiens]. Sertakan hook, ide visual, caption, ajakan bertindak, dan variasi format.' },
];

function markdownTextContent(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(markdownTextContent).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return markdownTextContent(node.props.children);
  return '';
}

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
          img: ({ alt }) => <span className="markdown-image-block">[Gambar eksternal disembunyikan untuk privasi{alt ? ': ' + alt : ''}]</span>,
          pre: ({ children }) => {
            const codeText = markdownTextContent(children);
            return (
              <div className="markdown-code-wrap">
                <button
                  className="copy-code"
                  onClick={() => {
                    if (codeText && navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(codeText).catch(() => {});
                    }
                  }}
                  aria-label="Salin blok kode"
                >
                  Salin kode
                </button>
                <pre className="markdown-pre">{children}</pre>
              </div>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default function Home() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [active, setActive] = useState('chat');
  const [promptSearch, setPromptSearch] = useState('');
  const [customPrompts, setCustomPrompts] = useState<CustomPromptTemplate[]>([]);
  const [customPromptsReady, setCustomPromptsReady] = useState(false);
  const promptImportInputRef = useRef<HTMLInputElement | null>(null);
  const [showPromptForm, setShowPromptForm] = useState(false);
  const [customPromptTitle, setCustomPromptTitle] = useState('');
  const [customPromptCategory, setCustomPromptCategory] = useState('Kustom');
  const [customPromptDescription, setCustomPromptDescription] = useState('');
  const [customPromptBody, setCustomPromptBody] = useState('');
  const [promptNotice, setPromptNotice] = useState('');

  const [provider, setProvider] = useState<Provider>('auto');
  const [chatModels, setChatModels] = useState<Array<{id:string;name:string;isFree:boolean;provider:string}>>([]);
  const [chatModel, setChatModel] = useState('openrouter/free');
  const [message, setMessage] = useState('');
  const textFileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingUserIndex, setEditingUserIndex] = useState<number | null>(null);
  const [editingUserText, setEditingUserText] = useState('');
  const [copiedMessageIndex, setCopiedMessageIndex] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [archivedChats, setArchivedChats] = useState<SavedChat[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState('');
  const [historyReady, setHistoryReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState('');
  const [historyNotice, setHistoryNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageHistory, setImageHistory] = useState<ImageHistoryItem[]>([]);
  const [imageHistoryReady, setImageHistoryReady] = useState(false);
  const [imageRatio, setImageRatio] = useState('1:1');
  const [imageStyle, setImageStyle] = useState('realistic');
  const [imageMood, setImageMood] = useState('cinematic');
  const [imageEngine, setImageEngine] = useState('auto');
  const [imageModelInfo, setImageModelInfo] = useState('');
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
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setMessages(parsed.filter(isMessage).slice(-200));
        } else {
          setStorageWarning('Format riwayat lama tidak valid. Riwayat baru akan disimpan dengan aman.');
        }
      }
      const savedArchive = localStorage.getItem('nova-chat-archive');
      if (savedArchive) {
        const parsedArchive: unknown = JSON.parse(savedArchive);
        if (Array.isArray(parsedArchive)) {
          const validArchive = parsedArchive.filter(isSavedChat).slice(0, 10).map((chat) => ({
            ...chat,
            title: chat.title.slice(0, 80),
            messages: chat.messages.slice(-200)
          }));
          setArchivedChats(sortSavedChats(validArchive));
          if (validArchive.length !== parsedArchive.length) {
            setStorageWarning('Sebagian riwayat arsip tidak valid dan dilewati. Riwayat yang valid tetap dipertahankan.');
          }
        } else {
          setStorageWarning('Format arsip chat tidak valid. Riwayat aktif tetap tersedia.');
        }
      }
    } catch {
      setStorageWarning('Riwayat lokal tidak dapat dibaca. Kamu masih bisa menggunakan NOVA, tetapi riwayat lama mungkin tidak tersedia.');
    } finally {
      setHistoryReady(true);
    }
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    const persistHistory = () => {
      try {
        localStorage.setItem('nova-chat', JSON.stringify(messages.slice(-200)));
        localStorage.setItem('nova-chat-archive', JSON.stringify(archivedChats.slice(0, 10)));
        setStorageWarning('');
      } catch {
        setStorageWarning('Penyimpanan perangkat penuh atau tidak tersedia. Ekspor/cadangkan percakapan penting sebelum menutup halaman.');
      }
    };
    const timeout = window.setTimeout(persistHistory, 250);
    window.addEventListener('pagehide', persistHistory);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('pagehide', persistHistory);
    };
  }, [messages, archivedChats, historyReady]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nova-custom-prompts');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setCustomPrompts(parsed.filter(isCustomPromptTemplate).slice(0, 20));
      }
    } catch {
      // Custom templates are optional; malformed local data must not block the workspace.
    } finally {
      setCustomPromptsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!customPromptsReady) return;
    try {
      localStorage.setItem('nova-custom-prompts', JSON.stringify(customPrompts.slice(0, 20)));
    } catch {
      setPromptNotice('Penyimpanan template penuh atau tidak tersedia. Hapus template lama lalu coba lagi.');
    }
  }, [customPrompts, customPromptsReady]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nova-image-history');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setImageHistory(parsed.filter(isImageHistoryItem).slice(0, 20));
      }
    } catch {
      // Image history is optional; a malformed or unavailable local store must not block NOVA.
    } finally {
      setImageHistoryReady(true);
    }
  }, []);

  useEffect(() => {
    if (!imageHistoryReady) return;
    try {
      localStorage.setItem('nova-image-history', JSON.stringify(imageHistory.slice(0, 20)));
    } catch {
      // The current generated image remains visible even if history storage is full.
    }
  }, [imageHistory, imageHistoryReady]);

  useEffect(() => {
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
      .then(async (res) => { const data = await res.json(); if (!res.ok) throw new Error(formatApiError(res, data, 'Katalog model gagal dimuat.')); return data; })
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
      if (!response.ok) throw new Error(formatApiError(response, data, 'Transkripsi gagal.'));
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
      if (!response.ok) throw new Error(formatApiError(response, data, 'Gagal masuk ke NOVA.'));
      setAuthenticated(true); setAccessPassword('');
    } catch (error) { setAuthError(error instanceof Error ? error.message : 'Gagal masuk ke NOVA.'); }
    finally { setAuthLoading(false); }
  }

  async function loadTextAttachment(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const extension = file.name.toLowerCase().split('.').pop() || '';
    const isPlainText = ['txt', 'md', 'csv', 'json'].includes(extension);
    const isPdf = extension === 'pdf';
    const isDocx = extension === 'docx';
    if (!isPlainText && !isPdf && !isDocx) {
      setHistoryNotice('Format belum didukung. Gunakan .txt, .md, .csv, .json, .pdf, atau .docx.');
      return;
    }
    const maxBytes = isPlainText ? 100 * 1024 : 5 * 1024 * 1024;
    if (file.size === 0 || file.size > maxBytes) {
      setHistoryNotice(isPlainText ? 'File teks kosong atau terlalu besar. Maksimal 100 KB.' : 'Dokumen kosong atau terlalu besar. Maksimal 5 MB.');
      return;
    }

    try {
      let content = '';
      let extraNotice = '';
      if (isPlainText) {
        content = await file.text();
      } else {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const hasZipSignature = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
          (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
        if (isPdf) {
          const pdfSignature = new TextDecoder().decode(bytes.subarray(0, 5));
          if (pdfSignature !== '%PDF-') {
            setHistoryNotice('File tidak dikenali sebagai PDF yang valid.');
            return;
          }
          const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.mjs';
          const document = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
          try {
            const pageLimit = Math.min(document.numPages, 30);
            const sections: string[] = [];
            let characterCount = 0;
            for (let pageNumber = 1; pageNumber <= pageLimit && characterCount < 12000; pageNumber += 1) {
              const page = await document.getPage(pageNumber);
              const textContent = await page.getTextContent();
              const pageText = textContent.items
                .map((item) => 'str' in item && typeof item.str === 'string' ? item.str : '')
                .filter(Boolean)
                .join(' ');
              if (pageText.trim()) {
                const excerpt = pageText.slice(0, 12000 - characterCount);
                sections.push('[Halaman ' + pageNumber + ']\\n' + excerpt);
                characterCount += excerpt.length;
              }
            }
            content = sections.join('\n\n');
            if (document.numPages > pageLimit) extraNotice = ' Hanya 30 halaman pertama yang diproses.';
            if (characterCount >= 12000) extraNotice += ' Teks dibatasi hingga 12.000 karakter.';
          } finally {
            await document.destroy();
          }
        } else {
          if (!hasZipSignature) {
            setHistoryNotice('File tidak dikenali sebagai dokumen DOCX yang valid.');
            return;
          }
          const mammoth = await import('mammoth');
          const result = await mammoth.extractRawText({ arrayBuffer: buffer });
          content = result.value.slice(0, 12000);
          if (result.value.length > 12000) extraNotice = ' Teks dibatasi hingga 12.000 karakter.';
        }
      }

      if (!content.trim()) {
        setHistoryNotice('Dokumen tidak berisi teks yang dapat diekstrak. PDF hasil scan mungkin memerlukan OCR.');
        return;
      }
      const attachment = '[Dokumen: ' + file.name.slice(0, 120) + ']\\n' + content;
      setMessage((current) => current ? current + '\n\n' + attachment : attachment);
      setHistoryNotice('Isi file diekstrak secara lokal di perangkat ini.' + extraNotice + ' Periksa dan sesuaikan pesan hingga maksimal 20.000 karakter sebelum dikirim.');
    } catch {
      setHistoryNotice('Dokumen tidak dapat dibaca. Pastikan file tidak rusak, terkunci, atau menggunakan format yang tidak didukung.');
    }
  }

  function startEditUserMessage(index: number, content: string) {
    if (loading) return;
    setEditingUserIndex(index);
    setEditingUserText(content);
  }

  function cancelEditUserMessage() {
    setEditingUserIndex(null);
    setEditingUserText('');
  }

  function saveEditedUserMessage(index: number) {
    const edited = editingUserText.trim();
    if (!edited) {
      setHistoryNotice('Pesan tidak boleh kosong.');
      return;
    }
    if (edited.length > 20_000) {
      setHistoryNotice('Pesan melebihi batas 20.000 karakter.');
      return;
    }
    const contextBeforeEditedMessage = messages.slice(0, index);
    setEditingUserIndex(null);
    setEditingUserText('');
    void sendMessage(edited, contextBeforeEditedMessage);
  }

  async function copyChatMessage(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageIndex(index);
      window.setTimeout(() => setCopiedMessageIndex((current) => current === index ? null : current), 1800);
    } catch {
      setHistoryNotice('Clipboard tidak tersedia. Pilih dan salin teks pesan secara manual.');
    }
  }

  async function sendMessage(contentOverride?: string, baseMessages?: Message[]) {
    const content = (contentOverride ?? message).trim();
    if (!content || loading) return;
    if (content.length > 20_000) {
      setHistoryNotice('Pesan melebihi batas 20.000 karakter. Hapus sebagian teks sebelum mengirim.');
      return;
    }
    const userMessage: Message = { role: 'user', content };
    const next = [...(baseMessages ?? messages), userMessage].slice(-200);
    const requestMessages = next.slice(-60);
    const controller = new AbortController();
    let assistantContent = '';
    abortControllerRef.current = controller;
    setMessages(next);
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
        body: JSON.stringify({
          provider,
          model: provider === 'openrouter' ? chatModel : providers[provider].model,
          messages: requestMessages,
          stream: true,
        }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(formatApiError(response, data, 'AI gagal memberikan jawaban.'));
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream')) {
        if (!response.body) throw new Error('Koneksi streaming tidak tersedia.');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let eventData: string[] = [];

        const dispatchEvent = () => {
          if (!eventData.length) return;
          const payload = eventData.join('\n');
          eventData = [];
          if (payload === '[DONE]') return;
          const event = JSON.parse(payload);
          if (event?.error) throw new Error(event.error.message || 'Penyedia AI mengirim kesalahan.');
          const delta = event?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta) {
            assistantContent += delta;
            setMessages([...next, { role: 'assistant', content: assistantContent } as Message].slice(-200));
          }
        };

        const processLine = (rawLine: string) => {
          const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
          if (!line) {
            dispatchEvent();
            return;
          }
          if (line.startsWith(':')) return;
          if (line.startsWith('data:')) {
            eventData.push(line.slice(5).replace(/^ /, ''));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf('\n');
          while (newline >= 0) {
            processLine(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf('\n');
          }
          if (controller.signal.aborted) return;
        }
        buffer += decoder.decode();
        if (buffer) processLine(buffer);
        dispatchEvent();
      } else {
        const data = await response.json().catch(() => ({}));
        if (typeof data.text !== 'string') throw new Error('Format jawaban AI tidak valid.');
        assistantContent = data.text;
      }

      if (controller.signal.aborted) return;
      if (!assistantContent.trim()) throw new Error('Model tidak mengembalikan teks.');
      setMessages([...next, { role: 'assistant', content: assistantContent } as Message].slice(-200));
    } catch (error) {
      if (controller.signal.aborted) return;
      const messageText = error instanceof Error ? error.message : 'Silakan coba lagi.';
      const errorContent = assistantContent
        ? assistantContent + '\n\n[Respons terhenti: ' + messageText + ']'
        : 'Terjadi kesalahan: ' + messageText;
      setMessages([...next, { role: 'assistant', content: errorContent } as Message].slice(-200));
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setLoading(false);
      }
    }
  }


  function stopGeneration() {
    const controller = abortControllerRef.current;
    if (!controller) return;
    controller.abort();
    abortControllerRef.current = null;
    setLoading(false);
    setMessages((current) => [...current, { role: 'assistant', content: 'Respons dihentikan.' } as Message].slice(-200));
  }

  function regenerateLastResponse() {
    if (loading) return;
    const lastUserIndex = messages.map((item) => item.role).lastIndexOf('user');
    if (lastUserIndex < 0) return;
    void sendMessage(messages[lastUserIndex].content, messages.slice(0, lastUserIndex));
  }


  async function generateVideo() {
    if (!videoPrompt.trim() || videoLoading) return;
    setVideoLoading(true); setVideoError(''); setVideoUrl(''); setVideoStatus('Mengirim permintaan ke mesin video...');
    try {
      const response = await fetch('/api/video', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: videoPrompt.trim(), provider: videoProvider, model: videoModel }) });
      const data = await response.json();
      if (!response.ok) throw new Error(formatApiError(response, data, 'Gagal memulai pembuatan video.'));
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
      if (!response.ok) throw new Error(formatApiError(response, data, 'Gagal memulai pembuatan suara.'));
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
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(formatApiError(response, data, 'NOVA Image API gagal membuat gambar.'));
      if (!Array.isArray(data.images) || !data.images[0]) throw new Error('Mesin AI tidak mengembalikan gambar.');
      const validUrls = data.images.filter((url: unknown) =>
        typeof url === 'string' && url.startsWith('https://image.pollinations.ai/')
      ).slice(0, 4);
      if (!validUrls.length) throw new Error('URL gambar dari layanan publik tidak valid.');
      setImageUrls(validUrls);
      const createdAt = Date.now();
      setImageHistory((current) => [
        ...validUrls.map((url: string, index: number) => ({
          id: createdAt + '-' + index,
          url,
          prompt: imagePrompt.trim().slice(0, 5000),
          createdAt,
          ratio: imageRatio,
          style: imageStyle,
        })),
        ...current,
      ].slice(0, 20));
      setImageModelInfo(data.note || 'Gambar berhasil dibuat melalui NOVA Image API.');
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Gagal membuat gambar. Silakan coba lagi.');
    } finally {
      setImageLoading(false);
    }
  }

  function archiveConversation(conversationMessages: Message[]) {
    if (!conversationMessages.length) return;
    const firstUserMessage = conversationMessages.find((item) => item.role === 'user')?.content || 'Percakapan baru';
    const title = firstUserMessage.replace(/\s+/g, ' ').trim().slice(0, 60) || 'Percakapan baru';
    const archived: SavedChat = {
      id: Date.now().toString() + '-' + Math.random().toString(36).slice(2, 8),
      title,
      messages: conversationMessages.slice(-200),
      updatedAt: Date.now()
    };
    setArchivedChats((current) => sortSavedChats([archived, ...current]));
  }

  function newChat() {
    if (loading) return;
    archiveConversation(messages);
    setMessages([]);
    setMessage('');
    setEditingUserIndex(null);
    setEditingUserText('');
    setHistoryQuery('');
  }

  function openArchivedChat(id: string) {
    if (loading) return;
    const selected = archivedChats.find((chat) => chat.id === id);
    if (!selected) return;
    archiveConversation(messages);
    setArchivedChats((current) => current.filter((chat) => chat.id !== id));
    setMessages(selected.messages);
    setMessage('');
    setEditingUserIndex(null);
    setEditingUserText('');
    setActive('chat');
    setSidebar(false);
  }

  function exportCustomPrompts() {
    downloadJson('nova-ai-prompt-templates-' + new Date().toISOString().slice(0, 10) + '.json', {
      schemaVersion: 1,
      type: 'nova-prompt-templates',
      exportedAt: new Date().toISOString(),
      templates: customPrompts.slice(0, 20),
    });
    setPromptNotice('Ekspor template selesai diunduh ke perangkat ini.');
  }

  async function importCustomPrompts(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      setPromptNotice('File template terlalu besar. Maksimal 512 KB.');
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Format file JSON tidak valid.');
      }
      const backup = parsed as Record<string, unknown>;
      if (backup.schemaVersion !== 1 || backup.type !== 'nova-prompt-templates' || !Array.isArray(backup.templates)) {
        throw new Error('File bukan cadangan Prompt Library NOVA versi 1.');
      }
      const imported = backup.templates.filter(isCustomPromptTemplate).slice(0, 20);
      if (!imported.length) throw new Error('Tidak ada template valid di file tersebut.');
      const newTemplates = imported.filter((item) => !customPrompts.some((current) => current.id === item.id));
      if (!newTemplates.length) {
        setPromptNotice('Semua template di file sudah ada di perangkat ini.');
        return;
      }
      if (customPrompts.length + newTemplates.length > 20) {
        throw new Error('Impor dibatalkan agar template lama tidak hilang. Hapus beberapa template terlebih dahulu; batasnya 20.');
      }
      setCustomPrompts((current) => [...newTemplates, ...current]);
      setPromptNotice(newTemplates.length + ' template dipulihkan tanpa menimpa template yang sudah ada.');
    } catch (error) {
      setPromptNotice(error instanceof Error ? error.message : 'Gagal membaca cadangan template.');
    }
  }

  function saveCustomPrompt() {
    const title = customPromptTitle.trim().slice(0, 60);
    const category = customPromptCategory.trim().slice(0, 30) || 'Kustom';
    const description = customPromptDescription.trim().slice(0, 120);
    const prompt = customPromptBody.trim().slice(0, 5000);
    if (!title || !prompt) {
      setPromptNotice('Judul dan isi template wajib diisi.');
      return;
    }
    if (customPrompts.length >= 20) {
      setPromptNotice('Maksimal 20 template kustom. Hapus template lama sebelum menambah yang baru.');
      return;
    }
    const template: CustomPromptTemplate = {
      id: 'custom-' + Date.now(),
      category,
      title,
      description,
      prompt,
    };
    setCustomPrompts((current) => [template, ...current].slice(0, 20));
    setCustomPromptTitle('');
    setCustomPromptCategory('Kustom');
    setCustomPromptDescription('');
    setCustomPromptBody('');
    setShowPromptForm(false);
    setPromptNotice('Template tersimpan di perangkat ini.');
  }

  function deleteCustomPrompt(id: string) {
    setCustomPrompts((current) => current.filter((item) => item.id !== id));
    setPromptNotice('Template kustom dihapus dari perangkat ini.');
  }

  function startRenameArchivedChat(chat: SavedChat) {
    if (loading) return;
    setEditingChatId(chat.id);
    setEditingChatTitle(chat.title);
  }

  function saveRenameArchivedChat(id: string) {
    const title = editingChatTitle.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!title) {
      setHistoryNotice('Judul percakapan tidak boleh kosong.');
      return;
    }
    setArchivedChats((current) => current.map((chat) => chat.id === id ? { ...chat, title } : chat));
    setEditingChatId(null);
    setEditingChatTitle('');
    setHistoryNotice('Judul percakapan berhasil diperbarui.');
  }

  function cancelRenameArchivedChat() {
    setEditingChatId(null);
    setEditingChatTitle('');
  }

  function togglePinnedChat(id: string) {
    if (loading) return;
    const target = archivedChats.find((chat) => chat.id === id);
    if (!target) return;
    const pinned = !target.pinned;
    setArchivedChats((current) => sortSavedChats(current.map((chat) =>
      chat.id === id ? { ...chat, pinned } : chat
    )));
    setHistoryNotice(pinned ? 'Percakapan disematkan di bagian atas riwayat.' : 'Sematan percakapan dilepas.');
  }

  function deleteArchivedChat(id: string) {
    if (loading) return;
    setArchivedChats((current) => current.filter((chat) => chat.id !== id));
  }

  function downloadJson(filename: string, data: unknown) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportChatJson() {
    if (!messages.length) return;
    downloadJson('nova-ai-chat-' + new Date().toISOString().slice(0, 10) + '.json', {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      messages: messages.slice(-200)
    });
  }

  function exportHistoryBackup() {
    if (!messages.length && archivedChats.length === 0) return;
    downloadJson('nova-ai-backup-' + new Date().toISOString().slice(0, 10) + '.json', {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      activeMessages: messages.slice(-200),
      archivedChats: archivedChats.slice(0, 10).map((chat) => ({
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt,
        pinned: Boolean(chat.pinned),
        messages: chat.messages.slice(-200)
      }))
    });
  }

  async function importHistoryBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setHistoryNotice('File cadangan terlalu besar. Maksimal 2 MB.');
      return;
    }

    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Format file JSON tidak valid.');
      }
      const backup = parsed as Record<string, unknown>;
      if (backup.schemaVersion !== 1) {
        throw new Error('Versi cadangan tidak didukung. Gunakan file ekspor NOVA AI versi 1.');
      }

      const importedChats: SavedChat[] = [];
      if (Array.isArray(backup.archivedChats)) {
        for (const candidate of backup.archivedChats.slice(0, 10)) {
          if (!isSavedChat(candidate)) continue;
          const safeMessages = candidate.messages.slice(-200);
          if (!safeMessages.length || safeMessages.some((item) => item.content.length > 20_000)) continue;
          importedChats.push({
            id: candidate.id.slice(0, 100),
            title: candidate.title.replace(/\s+/g, ' ').trim().slice(0, 80) || 'Percakapan impor',
            messages: safeMessages,
            updatedAt: Number.isFinite(candidate.updatedAt) ? candidate.updatedAt : Date.now(),
            pinned: candidate.pinned === true,
          });
        }
      }

      const activeCandidates = Array.isArray(backup.activeMessages)
        ? backup.activeMessages
        : Array.isArray(backup.messages) ? backup.messages : [];
      const activeMessages = activeCandidates.filter(isMessage).slice(-200);
      if (activeMessages.some((item) => item.content.length > 20_000)) {
        throw new Error('Cadangan berisi pesan yang melebihi batas 20.000 karakter.');
      }
      if (activeMessages.length) {
        const firstPrompt = activeMessages.find((item) => item.role === 'user')?.content || 'Percakapan impor';
        const exportedAt = typeof backup.exportedAt === 'string' ? backup.exportedAt.slice(0, 40) : String(Date.now());
        importedChats.unshift({
          id: 'imported-' + exportedAt,
          title: firstPrompt.replace(/\s+/g, ' ').trim().slice(0, 80) || 'Percakapan impor',
          messages: activeMessages,
          updatedAt: Date.now(),
        });
      }

      if (!importedChats.length) {
        throw new Error('Tidak ada percakapan valid yang ditemukan di file cadangan.');
      }

      setArchivedChats((current) => {
        const seen = new Set<string>();
        return sortSavedChats([...importedChats, ...current].filter((chat) => {
          if (seen.has(chat.id)) return false;
          seen.add(chat.id);
          return true;
        }));
      });
      setHistoryNotice(importedChats.length + ' percakapan berhasil dipulihkan ke arsip. Chat yang sedang terbuka tidak ditimpa; maksimal 10 arsip disimpan di perangkat ini.');
    } catch (error) {
      setHistoryNotice(error instanceof Error ? error.message : 'Gagal membaca file cadangan.');
    }
  }

  function exportChat() {
    if (!messages.length) return;
    const transcript = [
      '# NOVA AI — Percakapan',
      '',
      'Diekspor: ' + new Date().toLocaleString(),
      '',
      ...messages.flatMap((item) => [
        '### ' + (item.role === 'user' ? 'Kamu' : 'NOVA AI'),
        '',
        item.content,
        '',
        '---',
        ''
      ])
    ].join('\n');
    const blob = new Blob([transcript], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nova-ai-chat-' + new Date().toISOString().slice(0, 10) + '.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
          <button className="close-menu" aria-label="Tutup menu navigasi" onClick={() => setSidebar(false)}>×</button>
        </div>

        <button className="new-chat" onClick={newChat} disabled={loading}>
          ＋ &nbsp; New Chat
        </button>

        {archivedChats.length > 0 && (
          <div className="chat-history">
            <div className="menu-label">RIWAYAT CHAT</div>
            <input
              className="history-search"
              type="search"
              aria-label="Cari riwayat percakapan"
              placeholder="Cari percakapan..."
              value={historyQuery}
              onChange={(event) => setHistoryQuery(event.target.value)}
              disabled={loading}
            />
            <div className="history-items">
              {archivedChats.filter((chat) => savedChatMatchesQuery(chat, historyQuery)).map((chat) => (
                <div className="history-row" key={chat.id}>
                  {editingChatId === chat.id ? (
                    <div className="history-rename">
                      <input
                        className="history-rename-input"
                        value={editingChatTitle}
                        maxLength={80}
                        autoFocus
                        aria-label="Judul percakapan baru"
                        onChange={(event) => setEditingChatTitle(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') saveRenameArchivedChat(chat.id);
                          if (event.key === 'Escape') cancelRenameArchivedChat();
                        }}
                      />
                      <button className="history-action" onClick={() => saveRenameArchivedChat(chat.id)} aria-label="Simpan judul" title="Simpan">✓</button>
                      <button className="history-action" onClick={cancelRenameArchivedChat} aria-label="Batalkan perubahan judul" title="Batal">×</button>
                    </div>
                  ) : (
                    <>
                      <button className="history-open" onClick={() => openArchivedChat(chat.id)} disabled={loading} title={chat.title}>
                        {chat.title}
                      </button>
                      <button className="history-action" onClick={() => togglePinnedChat(chat.id)} disabled={loading} aria-label={(chat.pinned ? "Lepas sematan " : "Sematkan ") + chat.title} title={chat.pinned ? "Lepas sematan" : "Sematkan"}>{chat.pinned ? "★" : "☆"}</button>
                      <button className="history-action" onClick={() => startRenameArchivedChat(chat)} disabled={loading} aria-label={'Ubah nama ' + chat.title} title="Ubah nama">✎</button>
                      <button className="history-delete" onClick={() => deleteArchivedChat(chat.id)} disabled={loading} aria-label={'Hapus percakapan ' + chat.title} title="Hapus percakapan">×</button>
                    </>
                  )}
                </div>
              ))}
              {archivedChats.every((chat) => !savedChatMatchesQuery(chat, historyQuery)) && (
                <p className="history-empty">Tidak ada percakapan yang cocok.</p>
              )}
            </div>
            <p className="history-limit">Maksimal 10 arsip tersimpan di perangkat ini.</p>
          </div>
        )}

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
          <button className="mobile-menu" aria-label="Buka menu navigasi" onClick={() => setSidebar(true)}>☰</button>
          <div className="top-title">
            {currentMenu?.icon} &nbsp; {currentMenu?.name || 'NOVA AI'}
          </div>

          {active === 'chat' && (
            <select
              className="provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value as Provider)}
            >
              <option value="auto">NOVA Auto · OpenRouter Free Router</option>
              <option value="openrouter">OpenRouter Free Router</option>
            </select>
          )}
          {active === 'chat' && provider === 'openrouter' && (
            <select className="provider" value={chatModel} onChange={(e) => setChatModel(e.target.value)} aria-label="Pilih model AI">
              {chatModels.length === 0 && <option value="openrouter/free">OpenRouter Free Router</option>}
              {chatModels.filter((model) => model.isFree && model.id === 'openrouter/free').map((model) => <option key={model.id} value={model.id}>{model.name} · FREE</option>)}
            </select>
          )}
        </header>

        {active === 'chat' ? (
          <>
            <div className="chat-area">
              {messages.length === 0 ? (
                <div className="welcome">
                  <div className="welcome-art" aria-hidden="true">
                    <svg viewBox="0 0 520 210" role="presentation" focusable="false">
                      <defs>
                        <radialGradient id="nova-core" cx="38%" cy="30%" r="70%">
                          <stop offset="0%" stopColor="#ffd8bf" />
                          <stop offset="48%" stopColor="#e69b75" />
                          <stop offset="100%" stopColor="#754b3d" />
                        </radialGradient>
                        <linearGradient id="nova-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#f7c5a8" stopOpacity=".12" />
                          <stop offset="48%" stopColor="#f2ad87" stopOpacity=".9" />
                          <stop offset="100%" stopColor="#e69b75" stopOpacity=".12" />
                        </linearGradient>
                      </defs>
                      <ellipse cx="260" cy="112" rx="205" ry="70" fill="none" stroke="#e69b75" strokeOpacity=".12" strokeWidth="1" />
                      <ellipse cx="260" cy="112" rx="156" ry="54" fill="none" stroke="#e69b75" strokeOpacity=".2" strokeWidth="1" transform="rotate(-18 260 112)" />
                      <circle cx="260" cy="106" r="62" fill="#e69b75" opacity=".09" />
                      <circle cx="260" cy="106" r="48" fill="url(#nova-core)" />
                      <ellipse cx="260" cy="106" rx="103" ry="25" fill="none" stroke="url(#nova-ring)" strokeWidth="7" transform="rotate(-18 260 106)" />
                      <circle cx="154" cy="73" r="5" fill="#f6c4a5" />
                      <circle cx="365" cy="143" r="4" fill="#f6c4a5" />
                      <circle cx="395" cy="58" r="2.5" fill="#e69b75" />
                      <circle cx="116" cy="145" r="2.5" fill="#e69b75" />
                      <path d="M86 56l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#f6c4a5" opacity=".8" />
                      <path d="M423 115l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f6c4a5" opacity=".7" />
                      <path d="M210 24l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#e69b75" opacity=".65" />
                    </svg>
                  </div>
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
                <div className="messages" role="log" aria-live="polite" aria-relevant="additions text">
                  {messages.map((m, i) => (
                    <div className={`message ${m.role}`} key={i}>
                      <div className="message-avatar">
                        {m.role === 'user' ? 'K' : '✳'}
                      </div>
                      <div className="message-content">
                        <b>{m.role === 'user' ? 'Kamu' : providers[provider].name}</b>
                        {m.role === 'user' && editingUserIndex === i ? (
                          <div className="edit-user-message">
                            <textarea
                              value={editingUserText}
                              maxLength={20_000}
                              rows={4}
                              aria-label="Edit isi pesan"
                              onChange={(event) => setEditingUserText(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') cancelEditUserMessage();
                                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) saveEditedUserMessage(i);
                              }}
                            />
                            <small>Jawaban setelah pesan ini akan diganti saat kamu mengirim ulang.</small>
                            <div className="message-actions">
                              <button className="copy-message" onClick={cancelEditUserMessage}>Batal</button>
                              <button className="regenerate" onClick={() => saveEditedUserMessage(i)}>Kirim ulang</button>
                            </div>
                          </div>
                        ) : (
                          <MarkdownMessage content={m.content} />
                        )}
                        {m.role === 'user' && !loading && editingUserIndex === null && (
                          <button className="edit-message" onClick={() => startEditUserMessage(i, m.content)}>✎ Edit & kirim ulang</button>
                        )}
                        {m.role === 'assistant' && !loading && (
                          <div className="message-actions">
                            <button className="copy-message" onClick={() => void copyChatMessage(m.content, i)}>
                              {copiedMessageIndex === i ? '✓ Tersalin' : 'Salin'}
                            </button>
                            {i === messages.length - 1 && (
                              <button className="regenerate" onClick={regenerateLastResponse}>↻ Buat ulang jawaban</button>
                            )}
                          </div>
                        )}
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
                <div className="composer-tools">
                  <button type="button" className="attach-text" onClick={() => textFileInputRef.current?.click()} disabled={loading}>＋ Lampirkan dokumen</button>
                  <input ref={textFileInputRef} type="file" accept=".txt,.md,.csv,.json,.pdf,.docx,text/plain,text/markdown,text/csv,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden aria-label="Pilih dokumen untuk diekstrak secara lokal" onChange={(event) => void loadTextAttachment(event)} />
                  <small>.txt/.md/.csv/.json maks. 100 KB · PDF/DOCX maks. 5 MB · PDF maks. 30 halaman · ekstraksi lokal</small>
                </div>
                <textarea
                  aria-label="Tulis pesan untuk NOVA AI"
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
                <div className="composer-bottom">
                  <span>↵ Enter untuk mengirim · Shift + Enter untuk baris baru</span>
                  {loading ? (
                    <button className="send stop" aria-label="Hentikan respons" title="Hentikan respons" onClick={stopGeneration}>■</button>
                  ) : (
                    <button className="send" aria-label="Kirim pesan" onClick={() => void sendMessage()} disabled={!message.trim() || message.length > 20_000}>↑</button>
                  )}
                </div>
              </div>
              <p className="disclaimer">NOVA AI dapat membuat kesalahan. Periksa informasi penting. Pesan diproses melalui OpenRouter Free Router; jangan kirim kata sandi, API key, atau data rahasia.</p>
              <div className="export-actions">
                {messages.length > 0 && <button className="export-chat" onClick={exportChat}>↓ Ekspor (.md)</button>}
                {messages.length > 0 && <button className="export-chat" onClick={exportChatJson}>↓ Ekspor (.json)</button>}
                {(messages.length > 0 || archivedChats.length > 0) && <button className="export-chat" onClick={exportHistoryBackup}>↓ Cadangkan semua riwayat</button>}
                <button className="export-chat" onClick={() => importInputRef.current?.click()}>↑ Pulihkan cadangan (.json)</button>
                <input ref={importInputRef} type="file" accept=".json,application/json" hidden onChange={(event) => void importHistoryBackup(event)} aria-label="Pilih file cadangan NOVA AI" />
              </div>
              {historyNotice && <p className="history-notice" role="status">{historyNotice}</p>}
              {messages.length > 60 && <p className="history-notice">Percakapan panjang: 60 pesan terakhir dikirim sebagai konteks ke model. Riwayat lokal tetap menyimpan hingga 200 pesan.</p>}
              {storageWarning && <p className="history-warning" role="status">{storageWarning}</p>}
            </div>
          </>
        ) : active === 'prompts' ? (
          <div className="prompt-library">
            <div className="eyebrow">NOVA WORKFLOW TOOLS</div>
            <h1>Prompt <span>Library</span></h1>
            <p>Pilih template bawaan atau simpan template buatan sendiri. Template kustom hanya disimpan di perangkat ini.</p>
            <div className="prompt-library-toolbar">
              <button onClick={() => setShowPromptForm((current) => !current)}>{showPromptForm ? 'Tutup form' : '＋ Buat template sendiri'}</button>
              <button onClick={exportCustomPrompts} disabled={customPrompts.length === 0}>↓ Ekspor template</button>
              <button onClick={() => promptImportInputRef.current?.click()}>↑ Impor template</button>
              <input ref={promptImportInputRef} type="file" accept=".json,application/json" hidden aria-label="Pilih cadangan Prompt Library" onChange={(event) => void importCustomPrompts(event)} />
              <span>{customPrompts.length}/20 template kustom</span>
            </div>
            {showPromptForm && (
              <div className="prompt-form">
                <label>Judul template</label>
                <input value={customPromptTitle} onChange={(event) => setCustomPromptTitle(event.target.value)} maxLength={60} aria-label="Judul template" placeholder="Contoh: Rencana bisnis" />
                <label>Kategori</label>
                <input value={customPromptCategory} onChange={(event) => setCustomPromptCategory(event.target.value)} maxLength={30} aria-label="Kategori template" placeholder="Kustom" />
                <label>Deskripsi singkat</label>
                <input value={customPromptDescription} onChange={(event) => setCustomPromptDescription(event.target.value)} maxLength={120} aria-label="Deskripsi template" placeholder="Untuk apa template ini?" />
                <label>Isi prompt</label>
                <textarea value={customPromptBody} onChange={(event) => setCustomPromptBody(event.target.value)} maxLength={5000} rows={5} aria-label="Isi prompt template" placeholder="Tulis instruksi AI yang ingin disimpan..." />
                <button onClick={saveCustomPrompt}>Simpan template di perangkat</button>
              </div>
            )}
            {promptNotice && <p className="prompt-notice" role="status">{promptNotice}</p>}
            <input
              className="prompt-search"
              type="search"
              value={promptSearch}
              onChange={(event) => setPromptSearch(event.target.value)}
              placeholder="Cari template atau kategori..."
              aria-label="Cari template prompt"
            />
            <div className="prompt-grid">
              {[...promptTemplates.map((item) => ({ ...item, isCustom: false, id: item.title })), ...customPrompts.map((item) => ({ ...item, isCustom: true }))].filter((item) => (item.title + ' ' + item.category + ' ' + item.description).toLowerCase().includes(promptSearch.trim().toLowerCase())).map((item) => (
                <article className="prompt-card" key={item.id}>
                  <span className="prompt-category">{item.isCustom ? 'Kustom · ' : ''}{item.category}</span>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <button onClick={() => { setMessage(item.prompt); setActive('chat'); setSidebar(false); }}>Gunakan template <span>→</span></button>
                  {item.isCustom && <button className="prompt-delete" onClick={() => deleteCustomPrompt(item.id)}>Hapus template</button>}
                </article>
              ))}
            </div>
            {[...promptTemplates, ...customPrompts].every((item) => !(item.title + ' ' + item.category + ' ' + item.description).toLowerCase().includes(promptSearch.trim().toLowerCase())) && (
              <p className="prompt-empty">Tidak ada template yang cocok.</p>
            )}
          </div>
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
                <select value={imageEngine} onChange={(e) => setImageEngine(e.target.value)} disabled={imageLoading}>
                  <option value="auto">Auto · Pollinations (tanpa fallback berbayar)</option>
                  <option value="pollinations">Pollinations · layanan publik gratis</option>
                </select>
              </label>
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
            <div className="image-controls">
              <span className="image-status">Pilih rasio dan gaya, lalu buat gambar.</span>
              <button className="image-generate" onClick={generateImage} disabled={imageLoading || !imagePrompt.trim()}>
                {imageLoading ? 'Sedang membuat gambar...' : '✧ Buat Gambar'}
              </button>
            </div>
            {imageLoading && <p className="image-status">NOVA sedang menghubungkan ke Pollinations. Ketersediaan dan kecepatan mengikuti layanan publik tersebut.</p>}
            {imageModelInfo && <p className="image-status">{imageModelInfo}</p>}
            {imageError && <p className="image-error">{imageError}</p>}
            {imageUrls.length > 0 && <div className="image-gallery">{imageUrls.map((url, index) => <div className="image-result" key={url}><img src={url} alt={`Hasil gambar AI ${index + 1}`} onError={() => setImageError("Gambar tidak dapat dimuat dari layanan Pollinations. Coba lagi beberapa saat; NOVA tidak akan beralih ke provider berbayar.")} /><a href={url} target="_blank" rel="noreferrer">Buka gambar {index + 1} ukuran penuh</a></div>)}</div>}
            {imageHistory.length > 0 && (
              <section className="image-history">
                <div className="image-history-heading">
                  <h2>Riwayat gambar</h2>
                  <button onClick={() => setImageHistory([])}>Hapus riwayat</button>
                </div>
                <div className="image-history-grid">
                  {imageHistory.map((item) => (
                    <button className="image-history-item" key={item.id} onClick={() => {
                      setImagePrompt(item.prompt);
                      setImageUrls([item.url]);
                      setImageRatio(item.ratio);
                      setImageStyle(item.style);
                      setImageError('');
                      setImageModelInfo('Riwayat lokal · gambar tetap disimpan oleh layanan publik Pollinations.');
                    }}>
                      <img src={item.url} alt={'Riwayat gambar: ' + item.prompt.slice(0, 100)} loading="lazy" />
                      <span>{item.prompt}</span>
                      <small>{new Date(item.createdAt).toLocaleString()}</small>
                    </button>
                  ))}
                </div>
                <p className="image-note">Riwayat menyimpan prompt dan tautan di perangkat ini, bukan file gambar. Tautan dapat tidak tersedia lagi jika layanan publik menghapus gambar.</p>
              </section>
            )}
            <p className="image-note">Mode gratis saat ini hanya menggunakan Pollinations. Layanan publik dapat mengalami antrean, batas penggunaan, atau gangguan.</p>
            <p className="image-note">Privasi: prompt gambar dikirim ke layanan publik Pollinations untuk diproses. Jangan masukkan data pribadi, kata sandi, atau informasi rahasia.</p>
          </div>
        ) : active === 'video' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>AI <span>Video</span></h1>
            <p>Jelaskan adegan, gerakan kamera, suasana, dan aksi yang ingin dibuat menjadi video.</p>
            <p className="image-note">Mode gratis: generator video cloud yang aman tanpa biaya belum tersedia. Semua generator berbayar dinonaktifkan; NOVA tidak akan mengirim permintaan yang dapat menagih biaya.</p>
            <textarea className="image-prompt" value={videoPrompt} onChange={(e) => setVideoPrompt(e.target.value)} placeholder="Contoh: seekor naga putih terbang di atas pegunungan bersalju, kamera mengikuti dari belakang, gerakan sinematik..." rows={5} />
            <button className="image-generate" disabled>Generator video gratis belum tersedia</button>
            {videoStatus && <p className="image-status">{videoStatus}</p>}
            {videoError && <p className="image-error">{videoError}</p>}
            {videoUrl && <div className="media-result"><video controls playsInline src={videoUrl} /><a href={videoUrl} target="_blank" rel="noreferrer">Buka video ukuran penuh</a></div>}
            <p className="image-note">Generator video cloud berbayar tetap diblokir. NOVA akan mengaktifkan fitur ini setelah tersedia mesin gratis yang terverifikasi.</p>
          </div>
        ) : active === 'transcribe' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA AUDIO WORKSPACE</div>
            <h1>AI <span>Transcription</span></h1>
            <p>Ubah rekaman suara menjadi teks menggunakan model speech-to-text.</p>
            <p className="image-note">Transkripsi cloud berbayar dinonaktifkan. NOVA tidak akan mengirim rekaman ke layanan yang dapat menagih biaya. Fitur gratis akan ditambahkan setelah tersedia mesin yang terverifikasi.</p>
            <label className="catalog-label">File audio
              <input type="file" accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} disabled={transcriptionLoading} />
            </label>
            {audioFile && <p className="image-status">{audioFile.name} · {(audioFile.size / 1024 / 1024).toFixed(2)} MB</p>}
            <button className="image-generate" disabled>Transkripsi gratis belum tersedia</button>
            {transcriptionError && <p className="image-error">{transcriptionError}</p>}
            {transcriptionText && <div className="catalog-item"><b>Hasil transkripsi</b><p>{transcriptionText}</p><button className="image-generate" onClick={() => navigator.clipboard.writeText(transcriptionText)}>Salin teks</button></div>}
          </div>
        ) : active === 'models' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA MODEL DIRECTORY</div>
            <h1>All <span>AI Models</span></h1>
            <p>Jelajahi model yang harga input dan output-nya tercatat nol. Model berbayar tidak ditampilkan.</p>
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
            <p className="image-note">Hanya model dengan harga input dan output nol yang ditampilkan. Kuota gratis dan ketersediaan tetap mengikuti penyedia.</p>
          </div>
        ) : active === 'voice' ? (
          <div className="media-studio">
            <div className="eyebrow">NOVA CREATIVE STUDIO</div>
            <h1>AI <span>Voice</span></h1>
            <p>Ubah tulisan menjadi suara AI dengan NOVA Voice API.</p>
            <p className="image-note">Generator suara cloud berbayar dinonaktifkan. NOVA tidak akan membuat permintaan yang dapat menagih biaya.</p>
            <textarea className="image-prompt" value={voiceText} onChange={(e) => setVoiceText(e.target.value)} placeholder="Tulis kalimat atau naskah yang ingin diubah menjadi suara..." rows={6} />
            <button className="image-generate" disabled>Generator suara gratis belum tersedia</button>
            {voiceStatus && <p className="image-status">{voiceStatus}</p>}
            {voiceError && <p className="image-error">{voiceError}</p>}
            {voiceUrl && <div className="media-result"><audio controls src={voiceUrl} /><a href={voiceUrl} target="_blank" rel="noreferrer">Buka file audio</a></div>}
            <p className="image-note">Generator suara gratis belum tersedia. Semua jalur cloud berbayar tetap diblokir untuk mencegah tagihan.</p>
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
        .chat-history { min-height: 0; display: flex; flex-direction: column; margin-top: 10px; }
        .chat-history .menu-label { margin: 18px 10px 10px; }
        .history-search { width: 100%; padding: 9px 10px; border: 1px solid #38332f; border-radius: 8px; color: #f4f1ed; background: #1c1b1a; font-size: 12px; outline: none; }
        .history-search:focus { border-color: #d69a79; }
        .history-items { display: flex; flex-direction: column; gap: 4px; max-height: 260px; overflow-y: auto; margin-top: 8px; }
        .history-row { display: flex; align-items: center; gap: 4px; min-width: 0; }
        .history-open { flex: 1; min-width: 0; overflow: hidden; padding: 9px 8px; border: 0; border-radius: 7px; color: #bdb5af; background: transparent; text-align: left; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
        .history-open:hover { color: #f4c0a3; background: #29221e; }
        .history-rename { display: flex; align-items: center; gap: 4px; width: 100%; min-width: 0; }
        .history-rename-input { flex: 1; min-width: 0; width: 0; padding: 7px 6px; border: 1px solid #8f6655; border-radius: 6px; color: #f5f0eb; background: #201c19; font-size: 11px; }
        .history-action { flex: 0 0 28px; width: 28px; height: 28px; border: 0; border-radius: 6px; color: #b99b86; background: transparent; font-size: 14px; }
        .history-action:hover { color: #f4c0a3; background: #29221e; }
        .history-delete { flex: 0 0 28px; width: 28px; height: 28px; border: 0; border-radius: 6px; color: #8d8179; background: transparent; font-size: 17px; }
        .history-delete:hover { color: #ffaaa0; background: #342321; }
        .history-empty, .history-limit { margin: 7px 4px; color: #817a75; font-size: 10px; line-height: 1.5; }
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
        .export-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
        .export-actions .export-chat { margin-top: 0; }
        .send.stop { background: #4a2c27; color: #ffd2c2; border: 1px solid #a65d4c; }
        .message-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-top: 8px; }
        .edit-user-message { margin-top: 8px; }
        .edit-user-message textarea { width: 100%; min-height: 84px; padding: 10px; border: 1px solid #8f6655; border-radius: 8px; color: #f4eee8; background: #201c19; font: inherit; font-size: 13px; line-height: 1.5; resize: vertical; }
        .edit-user-message small { display: block; margin-top: 5px; color: #a99b90; font-size: 10px; }
        .edit-message { margin-top: 7px; padding: 5px 8px; border: 1px solid #494039; border-radius: 6px; color: #bdb0a6; background: transparent; font-size: 11px; }
        .edit-message:hover { color: #f4c0a3; background: #29221e; }
        .copy-message { padding: 5px 8px; border: 1px solid #494039; border-radius: 6px; color: #bdb0a6; background: transparent; font-size: 11px; }
        .copy-message:hover { color: #f4c0a3; background: #29221e; }
        .regenerate { margin-top: 8px; padding: 5px 8px; border: 1px solid #494039; border-radius: 6px; color: #e9b494; background: transparent; font-size: 11px; }
        .regenerate:hover { background: #29221e; }
        .export-chat { display: inline-flex; align-items: center; gap: 7px; margin: 8px 0; padding: 9px 12px; border: 1px solid #494039; border-radius: 8px; color: #e9b494; background: #1b1918; font-size: 12px; font-weight: 600; }
        .export-chat:hover { background: #29221e; border-color: #8c6650; }
        .export-chat:focus-visible { outline: 2px solid #e69b75; outline-offset: 2px; }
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
        .welcome-art { width: min(100%, 470px); height: 170px; margin: 0 auto 2px; filter: drop-shadow(0 12px 28px #e69b7522); }
        .welcome-art svg { width: 100%; height: 100%; overflow: visible; }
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
        .composer-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 7px; }
        .attach-text { padding: 5px 8px; border: 1px solid #51443a; border-radius: 7px; color: #cdb9aa; background: #211d1a; font-size: 10px; }
        .attach-text:hover { color: #f0c2a5; border-color: #8b624e; }
        .composer-tools small { color: #82776f; font-size: 9px; }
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

        .prompt-library { width: 100%; max-width: 1100px; margin: 0 auto; padding: 34px clamp(16px, 4vw, 48px) 60px; overflow-y: auto; }
        .prompt-library h1 { margin: 10px 0; color: #f4eee8; font-size: clamp(28px, 4vw, 42px); }
        .prompt-library h1 span { color: #e7a17e; }
        .prompt-library > p { max-width: 620px; color: #a69b92; line-height: 1.6; }
        .prompt-search { width: 100%; max-width: 460px; margin: 18px 0 22px; padding: 12px 14px; border: 1px solid #494039; border-radius: 10px; color: #f4eee8; background: #211d1a; outline-offset: 3px; }
        .prompt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 14px; }
        .prompt-card { display: flex; flex-direction: column; min-height: 190px; padding: 18px; border: 1px solid #3c342f; border-radius: 14px; background: linear-gradient(145deg, #25211e, #1c1a18); }
        .prompt-category { color: #e5a17d; font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
        .prompt-card h2 { margin: 10px 0 6px; color: #f0e8e1; font-size: 16px; }
        .prompt-card p { flex: 1; margin: 0 0 16px; color: #a79b92; font-size: 12px; line-height: 1.55; }
        .prompt-card button { display: flex; justify-content: space-between; align-items: center; padding: 9px 11px; border: 1px solid #775846; border-radius: 8px; color: #f1c0a4; background: #34271f; font-size: 12px; }
        .prompt-card button:hover { background: #493326; }
        .prompt-library-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
        .prompt-library-toolbar button, .prompt-form > button { padding: 10px 13px; border: 1px solid #8b624e; border-radius: 8px; color: #f2c2a7; background: #34271f; font-size: 12px; }
        .prompt-library-toolbar span { color: #8e837a; font-size: 11px; }
        .prompt-form { display: grid; gap: 8px; width: 100%; max-width: 620px; margin: 12px 0 20px; padding: 16px; border: 1px solid #494039; border-radius: 12px; background: #201c19; }
        .prompt-form label { color: #c9b9ad; font-size: 11px; }
        .prompt-form input, .prompt-form textarea { width: 100%; padding: 10px 11px; border: 1px solid #494039; border-radius: 8px; color: #f4eee8; background: #171513; font-size: 12px; }
        .prompt-form textarea { resize: vertical; line-height: 1.5; }
        .prompt-form > button { justify-self: start; margin-top: 5px; }
        .prompt-notice { color: #e6b79d; font-size: 11px; }
        .prompt-card .prompt-delete { margin-top: 7px; border-color: #63413a; color: #d9a59c; background: transparent; }

        .prompt-empty { padding: 20px 0; color: #a79b92; }
        .image-history { margin-top: 28px; padding-top: 22px; border-top: 1px solid #39312c; }
        .image-history-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .image-history-heading h2 { margin: 0; color: #eee3db; font-size: 17px; }
        .image-history-heading button { padding: 7px 10px; border: 1px solid #57443a; border-radius: 7px; color: #e6b79d; background: transparent; font-size: 11px; }
        .image-history-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
        .image-history-item { display: flex; flex-direction: column; min-width: 0; gap: 7px; padding: 8px; border: 1px solid #3c342f; border-radius: 10px; color: #c9beb6; background: #211d1a; text-align: left; }
        .image-history-item:hover { border-color: #8f6655; background: #29221e; }
        .image-history-item img { width: 100%; aspect-ratio: 1 / 1; object-fit: cover; border-radius: 6px; background: #171513; }
        .image-history-item span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 11px; line-height: 1.4; }
        .image-history-item small { color: #887d75; font-size: 9px; }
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
          .history-items { max-height: 180px; }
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
