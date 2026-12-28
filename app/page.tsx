
'use client';

import { useState } from 'react';

export default function Home() {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<{role:string,content:string}[]>([]);
  const [provider, setProvider] = useState('anthropic');
  const [loading, setLoading] = useState(false);

  async function sendMessage() {
    if (!message.trim() || loading) return;
    const text = message;
    const next = [...messages, {role:'user',content:text}];
    setMessages(next);
    setMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          provider,
          model: provider === 'anthropic' ? 'claude-sonnet-4-20250514' : provider === 'openai' ? 'gpt-4.1' : 'gemini-3.5-flash-lite',
          messages:next
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMessages([...next,{role:'assistant',content:data.text}]);
    } catch (error) {
      setMessages([...next,{role:'assistant',content:'Terjadi kesalahan: '+(error instanceof Error ? error.message : 'Coba lagi.')}]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{background:'#171717',color:'#eee',minHeight:'100vh',display:'flex',fontFamily:'Arial'}}>
      <aside style={{width:220,padding:20,background:'#202020'}}>
        <h2 style={{color:'#d97757'}}>✳ NOVA AI</h2>
        <button onClick={()=>setMessages([])} style={{width:'100%',padding:12,background:'#333',color:'white',border:0,borderRadius:8}}>＋ New Chat</button>
        <p style={{color:'#999',marginTop:30}}>MULTI AI WORKSPACE</p>
      </aside>
      <section style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',padding:20}}>
        <header style={{width:'100%',textAlign:'right'}}>
          <select value={provider} onChange={e=>setProvider(e.target.value)} style={{padding:10,background:'#292929',color:'white',borderRadius:8}}>
            <option value="anthropic">Claude AI</option>
            <option value="openai">ChatGPT</option>
            <option value="google">Gemini</option>
          </select>
        </header>
        <div style={{width:'100%',maxWidth:750,flex:1,paddingTop:60}}>
          {messages.length===0 ? <div style={{textAlign:'center',marginTop:100}}>
            <h1>Apa yang ingin kamu<br/>jelajahi hari ini?</h1>
            <p style={{color:'#999'}}>Satu ruang kerja untuk semua kebutuhan AI.</p>
          </div> : messages.map((m,i)=><div key={i} style={{padding:15,margin:'15px 0',background:'#252525',borderRadius:12}}>
            <b style={{color:'#d97757'}}>{m.role==='user'?'Kamu':'NOVA AI'}</b>
            <p style={{whiteSpace:'pre-wrap',lineHeight:1.7}}>{m.content}</p>
          </div>)}
          {loading && <p style={{color:'#d97757'}}>NOVA sedang berpikir...</p>}
        </div>
        <div style={{width:'100%',maxWidth:750,background:'#292929',padding:12,borderRadius:14}}>
          <textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Kirim pesan ke NOVA AI..." style={{width:'100%',background:'transparent',color:'white',border:0,outline:0,resize:'vertical',minHeight:60}}/>
          <button onClick={sendMessage} disabled={loading} style={{float:'right',padding:'10px 22px',background:'#d97757',color:'white',border:0,borderRadius:8}}>↑ Kirim</button>
          <div style={{clear:'both'}}/>
        </div>
        <p style={{color:'#777',fontSize:11}}>NOVA AI dapat membuat kesalahan. Periksa informasi penting.</p>
      </section>
    </main>
  );
}
