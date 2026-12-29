// Arquivos do WhatsApp: confere formato e tamanho, converte foto e grava áudio em OGG Opus mono (formato que a Meta aceita).
// Bibliotecas em lib/ (opus-recorder, MIT; heic-to, LGPL-3.0), carregadas só quando precisa.
const WAMidia = (() => {
  const MB = 1048576, LIM = { image: 5, video: 16, audio: 16, document: 100 };
  const DOCS = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', txt: 'text/plain' };
  const ext = n => (String(n || '').match(/\.([a-z0-9]{1,6})$/i) || [, ''])[1].toLowerCase();
  const troca = (n, e) => String(n || 'arquivo').replace(/\.[a-z0-9]{1,6}$/i, '') + '.' + e;
  const carregado = {};
  const script = src => carregado[src] || (carregado[src] = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete carregado[src]; s.remove(); ko(new Error('Não foi possível carregar o conversor. Tente de novo.')); }; document.head.appendChild(s); }));
  const texto = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
  const acha = (b, s, de = 0) => { const c = [...s].map(x => x.charCodeAt(0)); for (let i = de; i <= b.length - c.length; i++) { let k = 0; while (k < c.length && b[i + k] === c[k]) k++; if (k === c.length) return i; } return -1; };
  // formato pelo conteúdo: trocar só a extensão não engana
  function real(b) {
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
    if (b[0] === 0x89 && texto(b, 1, 3) === 'PNG') return 'png';
    if (texto(b, 0, 4) === 'RIFF' && texto(b, 8, 4) === 'WEBP') return 'webp';
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
    if (texto(b, 0, 4) === 'OggS') return 'ogg';
    if (texto(b, 0, 5) === '%PDF-') return 'pdf';
    if (texto(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'mp3';
    if (texto(b, 4, 4) === 'ftyp') { const m = texto(b, 8, 4); return /^(heic|heix|hevc|heim|heis|mif1|msf1)/.test(m) ? 'heic' : /^qt/.test(m) ? 'mov' : /^M4[AB]/.test(m) ? 'm4a' : 'mp4'; }
    return '';
  }
  function codecs(b) { const r = []; for (let i = acha(b, 'stsd'); i >= 0; i = acha(b, 'stsd', i + 4)) r.push(texto(b, i + 16, 4)); return r; }

  async function paraJpg(fonte) {
    let bmp; try { bmp = await createImageBitmap(fonte, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('Não foi possível ler esta imagem.'); }
    let lado = Math.min(2560, Math.max(bmp.width, bmp.height)), q = .88;
    for (let i = 0; i < 8; i++) {
      const k = lado / Math.max(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      const j = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (j && j.size <= LIM.image * MB) { bmp.close(); return j; }
      lado *= .8; q = Math.max(.6, q - .06);
    }
    throw new Error('A imagem é grande demais.');
  }

  // devolve { f, tipo } pronto para subir, ou lança um Error com o motivo em português
  async function preparar(f) {
    const e = ext(f.name), fim = (nome, mime, tipo, corpo) => ({ tipo, f: new File([corpo || f], nome, { type: mime }) });
    if (!f.size) throw new Error('O arquivo está vazio.');
    const r = real(new Uint8Array(await f.slice(0, 64).arrayBuffer()));
    const limite = t => { if (f.size > LIM[t] * MB) throw new Error(`Passa de ${LIM[t]} MB, o limite do WhatsApp para ${{ audio: 'áudio', video: 'vídeo', document: 'documento' }[t]}.`); };
    if (r === 'jpg' || r === 'png') return f.size > LIM.image * MB ? fim(troca(f.name, 'jpg'), 'image/jpeg', 'image', await paraJpg(f)) : fim(troca(f.name, r), r === 'jpg' ? 'image/jpeg' : 'image/png', 'image');
    if (r === 'webp') return fim(troca(f.name, 'jpg'), 'image/jpeg', 'image', await paraJpg(f));
    if (r === 'heic') {
      let j; try { j = await paraJpg(f); } catch (x) {   // o Safari lê HEIC sozinho; os outros precisam do conversor
        await script('lib/heic-to.js'); let c; try { c = await window.HeicTo({ blob: f, type: 'image/jpeg', quality: .92 }); } catch (y) { throw new Error('Não foi possível converter esta foto HEIC.'); } j = await paraJpg(c); }
      return fim(troca(f.name, 'jpg'), 'image/jpeg', 'image', j);
    }
    if (r === 'webm') throw new Error('WebM não é aceito pelo WhatsApp. Envie vídeo em MP4 ou áudio em MP3, M4A ou OGG.');
    if (r === 'mov') throw new Error('MOV não é aceito pelo WhatsApp. Converta o vídeo para MP4.');
    if (r === 'ogg') {
      limite('audio'); const b = new Uint8Array(await f.slice(0, 4096).arrayBuffer()), i = acha(b, 'OpusHead');
      if (i < 0) throw new Error('Este OGG não usa Opus. Envie MP3, M4A ou OGG com Opus.');
      if (b[i + 9] !== 1) throw new Error('Este OGG é estéreo, e o WhatsApp só aceita mono. Envie em MP3 ou M4A.');
      return fim(troca(f.name, 'ogg'), 'audio/ogg', 'audio');
    }
    if (r === 'mp3') { limite('audio'); return fim(troca(f.name, 'mp3'), 'audio/mpeg', 'audio'); }
    if (r === 'mp4' || r === 'm4a') {
      const som = r === 'm4a' || e === 'm4a'; limite(som ? 'audio' : 'video');
      const cs = codecs(new Uint8Array(await f.arrayBuffer())), video = cs.some(c => /^(avc|hvc|hev|vp0|av01|mp4v|dvh)/.test(c));
      if (cs.some(c => /^(hvc|hev|dvh|vp0|av01|mp4v)/.test(c))) throw new Error('Este vídeo não está em H.264. Converta para MP4 com H.264 e áudio AAC.');
      if (cs.some(c => /^(Opus|ac-3|ec-3|alac|fLaC|\.mp3)/.test(c))) throw new Error('O áudio deste arquivo não é AAC. Converta para MP4 ou M4A com AAC.');
      return video ? fim(troca(f.name, 'mp4'), 'video/mp4', 'video') : fim(troca(f.name, 'm4a'), 'audio/mp4', 'audio');
    }
    if (DOCS[e] && (e !== 'pdf' || r === 'pdf')) { limite('document'); return fim(f.name, DOCS[e], 'document'); }
    if (e === 'pdf') throw new Error('Este arquivo não é um PDF válido.');
    throw new Error((e ? '.' + e.toUpperCase() + ' não é aceito.' : 'Formato não aceito.') + ' Envie JPG, PNG, MP4, MP3, M4A, OGG, PDF, Word, Excel, PowerPoint ou TXT.');
  }

  // gravador: o navegador grava em WebM, então o som vai direto para um codificador Opus
  async function gravar() {
    await script('lib/opus-recorder.min.js');
    if (!window.Recorder || !Recorder.isRecordingSupported()) throw new Error('Este navegador não grava áudio.');
    const rec = new Recorder({ mediaTrackConstraints: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, encoderPath: 'lib/opus-encoder.min.js', numberOfChannels: 1, encoderSampleRate: 48000, encoderBitRate: 32000, encoderApplication: 2048, streamPages: false });
    let dado, pronto; const chegou = new Promise(ok => { pronto = ok; });
    rec.ondataavailable = b => { dado = b; pronto(); };
    try { await rec.start(); }
    catch (e) { try { rec.close(); } catch (x) {} throw new Error(/NotAllowed|Permission/i.test(e && e.name) ? 'O microfone está bloqueado. Clique no cadeado ao lado do endereço do site, libere o Microfone e tente de novo.' : /NotFound|Overconstrained/i.test(e && e.name) ? 'Nenhum microfone encontrado. Conecte um microfone ou headset.' : /NotReadable|TrackStart/i.test(e && e.name) ? 'O microfone está em uso por outro programa. Feche-o e tente de novo.' : 'Não foi possível abrir o microfone.'); }
    const fecha = () => { try { rec.close(); } catch (e) {} };
    return {
      cancelar() { rec.ondataavailable = () => {}; Promise.resolve(rec.stop()).catch(() => {}).finally(fecha); },
      async parar() {
        await rec.stop(); await Promise.race([chegou, new Promise(ok => setTimeout(ok, 5000))]); fecha();
        if (!dado || !dado.length) throw new Error('A gravação falhou. Tente de novo.');
        return preparar(new File([dado], `audio-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.ogg`, { type: 'audio/ogg' }));
      },
    };
  }
  return { preparar, gravar, LIM };
})();
