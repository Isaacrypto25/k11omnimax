/**
 * K11 OMNI ELITE — SUPREME BRAIN v2.0
 * ════════════════════════════════════════════════════════════════
 * Assistente operacional total alimentado por Claude AI.
 *
 * ARQUITETURA:
 *   _buildContext()  → serializa TODOS os dados do APP em tempo real
 *   _callClaude()    → envia snapshot + histórico para Claude AI
 *   Motor de voz     → SpeechRecognition + SpeechSynthesis
 *   Canvas           → visualizador de frequência em tempo real
 *   Auto-init triplo → EventBus + polling DOM + hard timeout
 *
 * CAPACIDADES (sem limitações):
 *   • Consulta por SKU específico com posições, movimentos e agendamento
 *   • Análise cruzada: ruptura + agendamento chegando = oportunidade
 *   • Ranking de rupturas por valor em risco
 *   • Gargalos UC/DPA com score de urgência
 *   • Duelo de PDVs e gaps vs concorrentes
 *   • Tendências de crescimento e queda
 *   • KPIs globais e ações prioritárias do turno
 *   • Histórico de movimentos por produto
 *   • Fila de coleta e operacional
 *   • Conversas multi-turn com memória de contexto
 *
 * Depende de: k11-config.js, k11-utils.js, k11-app.js
 * Inserir no dashboard.html APÓS k11-modal-regional.js
 */

'use strict';

const K11Voice = (() => {

    // ─── ESTADO INTERNO ───────────────────────────────────────────────
    let _open           = false;
    let _listening      = false;
    let _thinking       = false;
    let _initDone       = false;
    let _recognition    = null;
    let _synth          = null;
    let _transcript     = '';
    let _uiHistory      = [];
    let _apiHistory     = [];
    let _visualRaf      = null;
    let _analyser       = null;
    let _dataArray      = null;
    let _audioCtx       = null;
    let _sourceNode     = null;
    let _micStream      = null;
    let _welcomeMsgId   = null;  // ID da msg de boas-vindas (refresh in-place)
    let _abortCtrl      = null;  // AbortController da requisição em curso

    // IDs dos elementos DOM
    const $ = id => document.getElementById(id);
    const D = {
        btn:     'k11-voice-btn',
        panel:   'k11-voice-panel',
        overlay: 'k11-voice-overlay',
        canvas:  'k11-voice-canvas',
        trans:   'k11-voice-transcript',
        hist:    'k11-voice-history',
        status:  'k11-voice-status',
        close:   'k11-voice-close',
        input:   'k11-voice-type',
        send:    'k11-voice-send',
        mic:     'k11-voice-mic-btn',
        tokens:  'k11-voice-tokens',
        ctx:     'k11-voice-ctx',
    };

    // ═════════════════════════════════════════════════════════════════
    // CONTEXTO — snapshot completo e em tempo real de todos os dados
    // ═════════════════════════════════════════════════════════════════
    // ═════════════════════════════════════════════════════════════════
    // CONTEXTO — base leve + módulos sob demanda
    // ═════════════════════════════════════════════════════════════════

    const _serProd = p => {
        const deps = (p.depositos || []).map(d => `${d.tipo}(${d.pos}):${d.q}un`).join('|');
        return `SKU:${p.id}|"${(p.desc||'').substring(0,45)}"|${(p.categoriaCor||'N/A').toUpperCase()}|total:${p.total}un|pkl:${p.pkl}un|R$${Number(p.valTotal||0).toFixed(0)}|[${deps}]`;
    };

    function _buildContext() {
        const db  = window.APP?.db       || {};
        const rnk = window.APP?.rankings  || {};
        const ui  = window.APP?.ui        || {};
        const now = new Date().toLocaleString('pt-BR');
        const bm  = rnk.benchmarking || {};
        const ps  = rnk.pieStats     || { red:0, yellow:0, green:0, total:0 };
        const meta= rnk.meta         || {};
        const user= (() => { try { return JSON.parse(sessionStorage.getItem('k11_user'))||{}; } catch(_){return{};} })();

        return `Você é o K11 SUPREME BRAIN — assistente operacional da K11 Hidráulica (Duque de Caxias - RJ).
MISSÃO: Responder APENAS o que for perguntado, com dados reais. Tom: gestor sênior, direto. Idioma: pt-BR. Usuário: ${user.nome||'Operador'}. Hora: ${now}.
Formato: HTML simples (<b>, <br>). Seja CONCISO. NUNCA invente dados. NUNCA adicione informações não solicitadas.
Dados operacionais adicionais serão injetados automaticamente quando relevantes para a pergunta.

═══ KPIs GLOBAIS ═══
SKUs:${ps.total} | Rupturas:${ps.red}(${ps.total>0?Math.round(ps.red/ps.total*100):0}%) | PKL crítico:${ps.yellow} | Saudável:${ps.green}
Valor em risco: R$${Number(meta.valTotalRed||0).toLocaleString('pt-BR',{minimumFractionDigits:2})} | Loss gap:${meta.lossGap||0}%

═══ BENCHMARK ═══
K11:${bm.hidraulica||0}% | Mesquita:${bm.mesquita||0}% | Jacarepaguá:${bm.jacarepagua||0}% | Benfica:${bm.benfica||0}% | Alvo:${ui.pdvAlvo||'mesquita'}`;
    }

    const _dataModules = {
        rupturas() {
            const prods = (window.APP?.db?.produtos||[]).filter(p=>p.categoriaCor==='red');
            if (!prods.length) return '═══ RUPTURAS ═══\n(nenhuma)';
            return `═══ RUPTURAS (${prods.length} SKUs) ═══\n`+prods.sort((a,b)=>b.valTotal-a.valTotal).map(p=>_serProd(p)).join('\n');
        },
        pkl() {
            const prods = (window.APP?.db?.produtos||[]).filter(p=>p.categoriaCor==='yellow');
            if (!prods.length) return '═══ PKL CRÍTICO ═══\n(nenhum)';
            return `═══ PKL CRÍTICO (${prods.length} SKUs) ═══\n`+prods.sort((a,b)=>a.pkl-b.pkl).map(p=>_serProd(p)).join('\n');
        },
        saudavel() {
            const prods = (window.APP?.db?.produtos||[]).filter(p=>p.categoriaCor==='green');
            if (!prods.length) return '═══ SAUDÁVEL ═══\n(nenhum)';
            return `═══ SAUDÁVEL (${prods.length} SKUs) ═══\n`+prods.slice(0,60).map(p=>`SKU:${p.id}|"${(p.desc||'').substring(0,35)}"|total:${p.total}un|pkl:${p.pkl}un`).join('\n')+(prods.length>60?`\n...+${prods.length-60} mais`:'');
        },
        gargalos() {
            const gs = window.APP?.db?.ucGlobal||[];
            if (!gs.length) return '═══ GARGALOS ═══\n(nenhum)';
            return `═══ GARGALOS UC/DPA (${gs.length}) ═══\n`+gs.map(g=>`SKU:${g.id}|"${(g.desc||'').substring(0,35)}"|${g.status}|pkl:${g.pkl}un|score:${g.scoreGargalo.toFixed(0)}${g.agendamento?'|AGEND:'+g.agendamento.qtdAgendada+'un em '+g.agendamento.dataInicio:''}`).join('\n');
        },
        agendamentos() {
            const ags = window.APP?.db?.agendamentos||[];
            if (!ags.length) return '═══ AGENDAMENTOS ═══\n(nenhum)';
            return `═══ AGENDAMENTOS (${ags.length}) ═══\n`+ags.map(a=>`SKU:${a.sku}|"${(a.desc||'').substring(0,35)}"|${a.fornecedor}|${a.qtdAgendada}un|${a.dataInicio}|${a.status}`).join('\n');
        },
        duelo() {
            const duelos = window.APP?.rankings?.duelos||[];
            const alvo   = window.APP?.ui?.pdvAlvo||'mesquita';
            if (!duelos.length) return '═══ DUELO ═══\n(sem dados)';
            return `═══ DUELO vs ${alvo.toUpperCase()} (${duelos.length} SKUs) ═══\n`+duelos.slice(0,30).map(d=>`SKU:${d.id}|K11:${d.vMinha}un alvo:${d.vAlvo}un|gap:-${d.gapAbsoluto}un|loss:-${d.loss}%|dom:${d.dominando}`).join('\n');
        },
        tendencias() {
            const g = window.APP?.rankings?.growth ||[];
            const q = window.APP?.rankings?.decline||[];
            return '═══ CRESCIMENTO (top 10) ═══\n'+(g.length?g.slice(0,10).map(r=>`SKU:${r.id}|atual:${r.qAtual}un ant:${r.qAnterior.toFixed(0)}un|+${r.perc}%`).join('\n'):'(sem dados)')+
                   '\n═══ QUEDA (top 10) ═══\n'+(q.length?q.slice(0,10).map(r=>`SKU:${r.id}|atual:${r.qAtual}un ant:${r.qAnterior.toFixed(0)}un|${r.perc}%`).join('\n'):'(sem dados)');
        },
        movimentos() {
            const movMap = new Map();
            (window.APP?.db?.movimento||[]).forEach(m => {
                const sku = String(m?.['Produto']??m?.['Nº do produto']??'').trim();
                if (!sku) return;
                if (!movMap.has(sku)) movMap.set(sku,[]);
                movMap.get(sku).push({ de: m?.['Pos.depósito origem']??m?.['PD origem']??'', para: m?.['Pos.depósito destino']??m?.['PD destino']??'', data: m?.['Data de criação']??m?.['Data']??'', qtd: m?.['Quantidade confirmada']??m?.['Qtd.prev.orig.UMA']??0 });
            });
            if (!movMap.size) return '═══ MOVIMENTOS ═══\n(nenhum)';
            return `═══ MOVIMENTOS (${movMap.size} SKUs) ═══\n`+[...movMap.entries()].slice(0,40).map(([sku,movs])=>`SKU:${sku}: `+movs.slice(-4).map(m=>`${m.de}→${m.para}|${m.qtd}un|${m.data}`).join(' / ')).join('\n');
        },
        sku(id) {
            const p = (window.APP?.db?.produtos||[]).find(x=>x.id===String(id).trim());
            if (!p) return `═══ SKU ${id} ═══\n(não encontrado)`;
            const movs = (window.APP?.db?.movimento||[]).filter(m=>String(m?.['Produto']??m?.['Nº do produto']??'').trim()===String(id));
            const ags  = (window.APP?.db?.agendamentos||[]).filter(a=>String(a.sku)===String(id));
            return `═══ SKU ${id} ═══\n${_serProd(p)}\nMOVIMENTOS:\n${movs.length?movs.slice(-5).map(m=>`${m['Pos.depósito origem']??''}→${m['Pos.depósito destino']??''}|${m['Quantidade confirmada']??0}un|${m['Data de criação']??''}`).join('\n'):'(nenhum)'}\nAGENDAMENTOS:\n${ags.length?ags.map(a=>`${a.fornecedor}|${a.qtdAgendada}un|${a.dataInicio}|${a.status}`).join('\n'):'(nenhum)'}`;
        },
        fila() {
            const fila = window.APP?.db?.fila||[];
            if (!fila.length) return '═══ FILA COLETA ═══\n(vazia)';
            return `═══ FILA COLETA (${fila.length} itens) ═══\n`+fila.map((t,i)=>`${i+1}.SKU:${t.id}|${(t.desc||'').substring(0,35)}|${t.qtdSolicitada}un`).join('\n');
        },
        acoes() {
                        if (!acoes.length) return '═══ AÇÕES PRIORITÁRIAS ═══\n(nenhuma)';
            return `═══ AÇÕES PRIORITÁRIAS (${acoes.length}) ═══\n`+acoes.slice(0,8).map((a,i)=>`${i+1}.[${(a.urgencia||'').toUpperCase()}] ${a.desc}|${a.meta}|${a.val}`).join('\n');
        },
        fila() {
            const fila = window.APP?.db?.fila||[];
            if (!fila.length) return '═══ FILA COLETA ═══\n(vazia)';
            return `═══ FILA COLETA (${fila.length} itens) ═══\n`+fila.map((t,i)=>`${i+1}.SKU:${t.id}|${(t.desc||'').substring(0,35)}|${t.qtdSolicitada}un`).join('\n');
        },
        acoes() {
            let acoes = [];
            try { acoes = window.APP?._gerarAcoesPrioritarias?.() ?? []; } catch(_){}
            if (!acoes.length) return '═══ AÇÕES PRIORITÁRIAS ═══\n(nenhuma)';
            return `═══ AÇÕES PRIORITÁRIAS (${acoes.length}) ═══\n`+acoes.slice(0,8).map((a,i)=>`${i+1}.[${(a.urgencia||'').toUpperCase()}] ${a.desc}|${a.meta}|${a.val}`).join('\n');
        },
    };

    function _detectModules(q) {
        const t = q.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
        const skuMatch = q.match(/\b(\d{4,6})\b/);
        if (skuMatch) return [{ key:'sku', arg: skuMatch[1] }];
        const needed = [];
        if (/ruptura|falta|zerado|red\b/.test(t))                                needed.push({ key:'rupturas' });
        if (/pkl|giro.*baixo|yellow/.test(t))                                     needed.push({ key:'pkl' });
        if (/saudavel|green|estoque.*ok/.test(t))                                 needed.push({ key:'saudavel' });
        if (/gargalo|uc|dpa|bloqueio|capacidade/.test(t))                        needed.push({ key:'gargalos' });
        if (/agendamento|fornecedor|entrega|nota fiscal/.test(t))                needed.push({ key:'agendamentos' });
        if (/duelo|gap|concorrente|mesquita|jacarepagua|benfica|pdv/.test(t))    needed.push({ key:'duelo' });
        if (/tendencia|crescimento|queda|evolucao/.test(t))                      needed.push({ key:'tendencias' });
        if (/movimento|transferencia|fluxo/.test(t))                             needed.push({ key:'movimentos' });
        if (/fila|coleta|separacao|rota/.test(t))                                  needed.push({ key:'fila' });
        if (/acao|prioritaria|urgente|prioridade|o que fazer/.test(t))             needed.push({ key:'acoes' });
        return needed;
    }

    // ═════════════════════════════════════════════════════════════════
    // GEMINI API — multi-turn com contexto total (gratuito via Google AI Studio)
    // ═════════════════════════════════════════════════════════════════
    async function _callClaude(userMsg) {
        // Detecta e injeta módulos de dados relevantes para a pergunta
        const mods = _detectModules(userMsg);
        let msgFinal = userMsg;
        if (mods.length > 0) {
            const dataParts = mods.map(m => { try { return _dataModules[m.key]?.(m.arg)||''; } catch(_){return '';} }).filter(Boolean).join('\n\n');
            if (dataParts) msgFinal = `${userMsg}\n\n[DADOS OPERACIONAIS]\n${dataParts}`;
        }
        _apiHistory.push({ role: 'user', parts: [{ text: msgFinal }] });

        // Mantém histórico em 20 turnos para não explodir tokens
        if (_apiHistory.length > 40) _apiHistory = _apiHistory.slice(-40);

        // ── Recupera API key: localStorage > config.js ──────────────
        let apiKey = '';
        try { apiKey = localStorage.getItem('k11_gemini_api_key') || ''; } catch (_) {}
        if (!apiKey) { try { apiKey = (typeof K11_GEMINI_API_KEY !== 'undefined' && K11_GEMINI_API_KEY && !K11_GEMINI_API_KEY.includes('COLE_SUA')) ? K11_GEMINI_API_KEY : ''; } catch (_) {} }
        if (!apiKey) throw new Error('KEY_NOT_SET');

        // gemini-2.0-flash: 30 RPM (vs 15 RPM do -lite) — plano gratuito
        const model = 'gemini-2.0-flash';
        const url   = `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`;

        // Contexto injetado APENAS na primeira mensagem da sessão.
        // A partir do 2º turno, o modelo já tem o contexto no histórico —
        // reenviar desperdiça tokens e aumenta risco de 429.
        const isFirstTurn = _apiHistory.length <= 1;
        let contents;
        if (isFirstTurn) {
            const ctxMsg = { role: 'user',  parts: [{ text: _buildContext() }] };
            const ctxAck = { role: 'model', parts: [{ text: 'Contexto recebido. Pronto.' }] };
            contents = [ctxMsg, ctxAck, ..._apiHistory];
        } else {
            contents = [..._apiHistory];
        }

        const body = JSON.stringify({
            contents,
            generationConfig: { maxOutputTokens: 1200, temperature: 0.4 },
        });

        // ── Retry automático com backoff em caso de 429 ───────────────
        _abortCtrl = new AbortController();
        const signal = _abortCtrl.signal;

        let res, attempt = 0;
        while (attempt < 3) {
            attempt++;
            // Se o modal foi fechado/limpo durante o wait, para imediatamente
            if (signal.aborted) throw new Error('ABORTED');
            try {
                res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal });
            } catch (fetchErr) {
                if (fetchErr?.name === 'AbortError') throw new Error('ABORTED');
                const detail = fetchErr?.message || fetchErr?.name || String(fetchErr) || 'desconhecido';
                console.error('[K11 Supreme] fetch falhou:', detail, fetchErr);
                throw new Error('FETCH_FAILED:' + detail);
            }

            // 429 = cota esgotada — falha imediatamente, sem esperar
            if (res.status === 429) throw new Error('HTTP_429:quota');

            // 5xx = erro temporário — retry rápido (4s, 8s)
            if (res.status >= 500 && attempt < 3) {
                const wait = 4000 * attempt;
                console.warn(`[K11 Supreme] ${res.status} — retry ${attempt}/3 em ${wait/1000}s`);
                _setStatus('AGUARDANDO', 'wt');
                await new Promise((resolve, reject) => {
                    const t = setTimeout(resolve, wait);
                    signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('ABORTED')); }, { once: true });
                });
                continue;
            }
            break;
        }

        if (!res.ok) {
            let errMsg = `HTTP_${res.status}`;
            try {
                const errBody = await res.json();
                const detail  = errBody?.error?.message || errBody?.error?.status || '';
                errMsg = detail ? `HTTP_${res.status}:${detail}` : errMsg;
            } catch (_) {}
            console.error('[K11 Supreme] API erro:', errMsg);
            throw new Error(errMsg);
        }

        const data      = await res.json();
        const candidate = data.candidates?.[0];
        if (!candidate) {
            const blockReason = data.promptFeedback?.blockReason || 'sem candidatos';
            throw new Error('BLOCKED:' + blockReason);
        }

        const reply = (candidate.content?.parts || [])
            .map(p => p.text || '')
            .join('\n')
            .trim();

        if (!reply) throw new Error('EMPTY_REPLY');

        _apiHistory.push({ role: 'model', parts: [{ text: reply }] });

        const u  = data.usageMetadata || {};
        const el = $(D.tokens);
        if (el) el.textContent = `${(u.promptTokenCount || 0) + (u.candidatesTokenCount || 0)} tokens`;

        return reply;
    }

    // ═════════════════════════════════════════════════════════════════
    // CSS
    // ═════════════════════════════════════════════════════════════════
    function _css() {
        if (document.getElementById('k11-vs-css')) return;
        const s = document.createElement('style');
        s.id = 'k11-vs-css';
        s.textContent = `
        /* NAV BUTTON */
        #${D.btn}{color:var(--text-muted);transition:color .2s;}
        #${D.btn}:hover,#${D.btn}.va{color:var(--primary);}
        .voice-btn-ring{width:36px;height:36px;border-radius:50%;background:var(--card-bg);border:2px solid var(--border-color);display:flex;align-items:center;justify-content:center;transition:all .3s;position:relative;}
        #${D.btn}.va .voice-btn-ring{border-color:var(--primary);box-shadow:0 0 16px rgba(255,140,0,.5);}
        .voice-btn-ring .material-symbols-outlined{font-size:18px;}
        .voice-btn-pulse{position:absolute;inset:-5px;border-radius:50%;border:2px solid var(--primary);opacity:0;}
        #${D.btn}.va .voice-btn-pulse{animation:vs-pulse 1.5s ease-out infinite;}
        @keyframes vs-pulse{0%{transform:scale(1);opacity:.6;}100%{transform:scale(1.8);opacity:0;}}

        /* OVERLAY */
        #${D.overlay}{display:none;position:fixed;inset:0;background:rgba(0,0,0,.7);backdrop-filter:blur(5px);z-index:2000;}
        #${D.overlay}.open{display:block;}

        /* PAINEL */
        #${D.panel}{
            position:fixed;bottom:0;left:0;right:0;max-height:92vh;
            background:#080a10;
            border-top:1px solid rgba(255,140,0,.25);
            border-radius:22px 22px 0 0;
            z-index:2001;display:flex;flex-direction:column;
            transform:translateY(100%);
            transition:transform .42s cubic-bezier(.22,1,.36,1);
            overflow:hidden;
            box-shadow:0 -24px 80px rgba(0,0,0,.8), 0 -1px 0 rgba(255,140,0,.2);
        }
        #${D.panel}::before{
            content:'';position:absolute;top:0;left:15%;right:15%;height:2px;
            background:linear-gradient(90deg,transparent,rgba(255,140,0,.9),transparent);
            pointer-events:none;
        }
        #${D.panel}.open{transform:translateY(0);}

        /* HANDLE */
        .vs-handle{width:36px;height:3px;background:rgba(255,140,0,.2);border-radius:2px;margin:11px auto 0;flex-shrink:0;}

        /* HEADER */
        .vs-hdr{
            display:flex;align-items:center;gap:11px;
            padding:13px 18px 11px;
            border-bottom:1px solid rgba(255,255,255,.04);
            flex-shrink:0;
            background:linear-gradient(180deg,rgba(255,140,0,.03) 0%,transparent 100%);
        }
        .vs-hdr-ai{
            width:35px;height:35px;border-radius:50%;flex-shrink:0;
            background:radial-gradient(circle,rgba(255,140,0,.18),rgba(255,140,0,.05));
            color:var(--primary);
            display:flex;align-items:center;justify-content:center;
            border:1px solid rgba(255,140,0,.3);
            box-shadow:0 0 16px rgba(255,140,0,.2);
        }
        .vs-hdr-ai .material-symbols-outlined{font-size:18px;}
        .vs-hdr-info{flex:1;min-width:0;}
        .vs-hdr-t{font-size:10px;font-weight:900;letter-spacing:3.5px;color:#fff;}
        .vs-hdr-s{font-size:7.5px;letter-spacing:2.5px;color:rgba(255,140,0,.7);margin-top:2px;}
        .vs-hdr-r{display:flex;align-items:center;gap:7px;flex-shrink:0;}

        /* STATUS */
        #${D.status}{
            font-size:8px;font-weight:800;letter-spacing:1.5px;
            padding:3px 9px;border-radius:20px;
            background:rgba(255,255,255,.05);color:rgba(255,255,255,.35);
            border:1px solid rgba(255,255,255,.07);
            transition:all .3s;white-space:nowrap;
        }
        #${D.status}.ls{background:rgba(255,140,0,.12);color:var(--primary);border-color:rgba(255,140,0,.3);animation:vs-blink .9s ease infinite;}
        #${D.status}.sp{background:rgba(16,185,129,.1);color:#10B981;border-color:rgba(16,185,129,.25);}
        #${D.status}.th{background:rgba(139,92,246,.1);color:#a78bfa;border-color:rgba(139,92,246,.25);animation:vs-blink .55s ease infinite;}
        #${D.status}.wt{background:rgba(234,179,8,.1);color:#eab308;border-color:rgba(234,179,8,.25);animation:vs-blink 1.2s ease infinite;}
        @keyframes vs-blink{0%,100%{opacity:1;}50%{opacity:.3;}}

        /* TOKENS */
        #${D.tokens}{font-size:7px;color:rgba(255,255,255,.15);font-family:monospace;letter-spacing:.5px;white-space:nowrap;}

        /* CONTEXT PREVIEW */
        #${D.ctx}{
            font-size:7px;color:rgba(255,140,0,.4);letter-spacing:.5px;
            padding:0 18px 2px;flex-shrink:0;font-family:monospace;
        }

        /* CLOSE */
        #${D.close}{background:none;border:none;cursor:pointer;color:rgba(255,255,255,.2);display:flex;align-items:center;padding:5px;border-radius:50%;transition:color .2s;}
        #${D.close}:hover{color:rgba(255,255,255,.7);}
        #${D.close} .material-symbols-outlined{font-size:18px;}

        /* CLEAR */
        .vs-clear{background:none;border:1px solid rgba(255,255,255,.07);cursor:pointer;color:rgba(255,255,255,.25);font-size:8px;font-weight:700;letter-spacing:.5px;padding:3px 8px;border-radius:5px;transition:all .2s;white-space:nowrap;font-family:inherit;}
        .vs-clear:hover{color:rgba(255,255,255,.5);border-color:rgba(255,255,255,.15);}

        /* CANVAS */
        .vs-cvw{padding:8px 16px 2px;flex-shrink:0;}
        #${D.canvas}{width:100%;height:46px;border-radius:9px;background:rgba(255,140,0,.012);display:block;border:1px solid rgba(255,140,0,.04);}

        /* TRANSCRIPT */
        .vs-trw{min-height:20px;padding:3px 18px 6px;flex-shrink:0;}
        #${D.trans}{font-size:11px;color:rgba(255,140,0,.6);font-style:italic;letter-spacing:.5px;word-break:break-word;line-height:1.4;}

        /* HISTORY */
        #${D.hist}{
            flex:1;overflow-y:auto;padding:8px 15px 6px;
            display:flex;flex-direction:column;gap:9px;scroll-behavior:smooth;
        }
        #${D.hist}::-webkit-scrollbar{width:2px;}
        #${D.hist}::-webkit-scrollbar-thumb{background:rgba(255,140,0,.15);border-radius:2px;}

        /* MENSAGENS */
        .vs-msg{display:flex;gap:9px;animation:vs-in .2s ease;}
        @keyframes vs-in{from{opacity:0;transform:translateY(7px);}to{opacity:1;transform:translateY(0);}}
        .vs-msg.user{flex-direction:row-reverse;}

        .vs-av{width:27px;height:27px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;margin-top:2px;}
        .vs-av .material-symbols-outlined{font-size:13px;}
        .vs-msg.k11  .vs-av{background:rgba(255,140,0,.1);color:var(--primary);border:1px solid rgba(255,140,0,.2);}
        .vs-msg.user .vs-av{background:rgba(255,255,255,.04);color:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.06);}

        .vs-bbl{
            max-width:85%;padding:9px 13px;border-radius:14px;
            font-size:12px;line-height:1.65;word-break:break-word;
        }
        .vs-msg.k11  .vs-bbl{
            background:linear-gradient(145deg,rgba(255,140,0,.07),rgba(255,140,0,.03));
            color:#dde;border-bottom-left-radius:3px;
            border:1px solid rgba(255,140,0,.1);
        }
        .vs-msg.user .vs-bbl{
            background:rgba(255,255,255,.04);color:rgba(255,255,255,.4);
            border-bottom-right-radius:3px;border:1px solid rgba(255,255,255,.06);
        }
        .vs-bbl b{color:var(--primary);font-weight:700;}
        .vs-bbl br+br{display:block;content:'';margin-top:3px;}
        .vs-ts{display:block;font-size:8px;color:rgba(255,255,255,.12);margin-top:5px;}

        /* TYPING */
        .vs-think-lbl{font-size:7.5px;color:rgba(139,92,246,.65);letter-spacing:2px;font-weight:800;margin-bottom:4px;}
        .vs-typing{display:flex;gap:5px;align-items:center;padding:10px 13px;border-radius:13px;border-bottom-left-radius:3px;background:rgba(139,92,246,.05);border:1px solid rgba(139,92,246,.1);width:fit-content;}
        .vs-typing span{width:5px;height:5px;border-radius:50%;background:#a78bfa;opacity:.25;animation:vs-dot .9s ease infinite;}
        .vs-typing span:nth-child(2){animation-delay:.2s;}.vs-typing span:nth-child(3){animation-delay:.4s;}
        @keyframes vs-dot{0%,100%{opacity:.25;transform:translateY(0);}50%{opacity:1;transform:translateY(-4px);}}

        /* ERRO */
        .vs-err{margin:5px 14px;padding:9px 13px;border-radius:9px;background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.18);color:#fca5a5;font-size:11px;line-height:1.5;}
        .vs-err b{color:#f87171;}

        /* BOTTOM */
        .vs-bot{display:flex;align-items:center;gap:8px;padding:10px 14px 16px;border-top:1px solid rgba(255,255,255,.04);flex-shrink:0;background:rgba(0,0,0,.12);}
        #${D.input}{
            flex:1;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);
            border-radius:11px;padding:9px 13px;font-size:12px;color:#e0e0e0;
            font-family:inherit;outline:none;transition:border-color .2s;
        }
        #${D.input}::placeholder{color:rgba(255,255,255,.17);}
        #${D.input}:focus{border-color:rgba(255,140,0,.45);}
        #${D.input}:disabled{opacity:.3;}

        #${D.mic}{
            width:39px;height:39px;border-radius:50%;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);
            display:flex;align-items:center;justify-content:center;
            cursor:pointer;color:rgba(255,255,255,.3);transition:all .2s;flex-shrink:0;
        }
        #${D.mic}.on{background:var(--primary);border-color:var(--primary);color:#000;box-shadow:0 0 20px rgba(255,140,0,.6);}
        #${D.mic}:disabled{opacity:.25;cursor:not-allowed;}
        #${D.mic} .material-symbols-outlined{font-size:17px;}

        #${D.send}{
            width:39px;height:39px;border-radius:11px;
            background:var(--primary);border:none;
            display:flex;align-items:center;justify-content:center;
            cursor:pointer;color:#000;flex-shrink:0;
            box-shadow:0 4px 16px rgba(255,140,0,.35);
            transition:all .2s;
        }
        #${D.send}:hover:not(:disabled){box-shadow:0 4px 22px rgba(255,140,0,.55);transform:translateY(-1px);}
        #${D.send}:disabled{opacity:.3;cursor:not-allowed;transform:none;}
        #${D.send} .material-symbols-outlined{font-size:17px;}

        @media(min-width:600px){
            #${D.panel}{left:50%;right:auto;width:480px;transform:translate(-50%,100%);}
            #${D.panel}.open{transform:translate(-50%,0);}
        }`;
        document.head.appendChild(s);
    }

    // ═════════════════════════════════════════════════════════════════
    // HTML
    // ═════════════════════════════════════════════════════════════════
    function _html() {
        if (!$(D.overlay)) {
            const ov = document.createElement('div');
            ov.id = D.overlay;
            ov.addEventListener('click', close);
            document.body.appendChild(ov);
        }
        if (!$(D.panel)) {
            const p = document.createElement('div');
            p.id = D.panel;
            p.innerHTML = `
                <div class="vs-handle"></div>
                <div class="vs-hdr">
                    <div class="vs-hdr-ai">
                        <span class="material-symbols-outlined">neurology</span>
                    </div>
                    <div class="vs-hdr-info">
                        <div class="vs-hdr-t">K11 SUPREME BRAIN</div>
                        <div class="vs-hdr-s">CLAUDE AI · NEURAL DECISION ENGINE</div>
                    </div>
                    <div class="vs-hdr-r">
                        <span id="${D.tokens}"></span>
                        <div id="${D.status}">STANDBY</div>
                        <button class="vs-clear" onclick="K11Voice.clearHistory()">LIMPAR</button>
                        <button id="${D.close}" title="Fechar (ESC)">
                            <span class="material-symbols-outlined">close</span>
                        </button>
                    </div>
                </div>
                <div id="${D.ctx}"></div>
                <div class="vs-cvw"><canvas id="${D.canvas}" height="46"></canvas></div>
                <div class="vs-trw"><div id="${D.trans}">Neural engine pronto. Pergunte qualquer coisa sobre a operação.</div></div>
                <div id="${D.hist}"></div>
                <div class="vs-bot">
                    <input id="${D.input}" type="text"
                           placeholder="Qualquer pergunta: SKU, rupturas, fila, duelos, gargalos, KPIs..."
                           maxlength="600" autocomplete="off">
                    <button id="${D.mic}" title="Microfone (voz)">
                        <span class="material-symbols-outlined">mic</span>
                    </button>
                    <button id="${D.send}" title="Enviar">
                        <span class="material-symbols-outlined">send</span>
                    </button>
                </div>`;
            document.body.appendChild(p);

            // Eventos
            $(D.close).addEventListener('click', close);
            $(D.send).addEventListener('click',  _sendTyped);
            $(D.mic).addEventListener('click',   _toggleMic);
            $(D.input).addEventListener('keydown', e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _sendTyped(); }
            });
        }
    }

    // ═════════════════════════════════════════════════════════════════
    // ABERTURA / FECHAMENTO
    // ═════════════════════════════════════════════════════════════════
    function open() {
        if (!_initDone) return;
        _open = true;
        $(D.overlay)?.classList.add('open');
        $(D.panel)?.classList.add('open');
        $(D.btn)?.classList.add('va');
        setTimeout(() => {
            _drawCanvas();
            _updateCtxInfo();
            if (_uiHistory.length === 0) {
                _welcome();
            } else {
                // Se modal já tinha histórico, atualiza o welcome in-place
                // (dados podem ter chegado enquanto o modal estava fechado)
                _refreshWelcome();
            }
        }, 65);
    }

    function close() {
        _open = false;
        $(D.overlay)?.classList.remove('open');
        $(D.panel)?.classList.remove('open');
        $(D.btn)?.classList.remove('va');
        if (_listening) _stopMic();
        _stopCanvas();
        // Cancela qualquer requisição em curso
        if (_abortCtrl) { _abortCtrl.abort(); _abortCtrl = null; }
        _thinking = false;
        _setInputEnabled(true);
    }

    function clearHistory() {
        // Cancela qualquer requisição em curso antes de limpar
        if (_abortCtrl) { _abortCtrl.abort(); _abortCtrl = null; }
        _thinking = false;
        _setInputEnabled(true);
        _uiHistory = []; _apiHistory = []; _welcomeMsgId = null;
        const w = $(D.hist); if (w) w.innerHTML = '';
        _welcome();
    }

    // ── Info de contexto ──────────────────────────────────────────────
    function _updateCtxInfo() {
        const el = $(D.ctx);
        if (!el) return;
        const db = window.APP?.db || {};
        const ps = window.APP?.rankings?.pieStats || {};
        const movs = (db.movimento || []).length;
        const ags  = (db.agendamentos || []).length;
        el.textContent = `CONTEXTO ATIVO: ${ps.total || 0} SKUs · ${movs} movimentos · ${ags} agendamentos · ${(db.ucGlobal || []).length} gargalos · ${(db.fila || []).length} fila`;
    }

    // ═════════════════════════════════════════════════════════════════
    // BOAS-VINDAS
    // ═════════════════════════════════════════════════════════════════

    function _buildWelcomeHtml() {
        const ps   = window.APP?.rankings?.pieStats     || { red: 0, yellow: 0, green: 0, total: 0 };
        const bm   = window.APP?.rankings?.benchmarking || {};
        const meta = window.APP?.rankings?.meta         || {};
        const nome = (() => { try { return JSON.parse(sessionStorage.getItem('k11_user'))?.nome?.split(' ')[0] || ''; } catch (_) { return ''; } })();

        return `Olá${nome ? ', <b>' + esc(nome) + '</b>' : ''}! Sou o <b>K11 Supreme Brain</b> — com acesso total e em tempo real a todos os seus dados operacionais.<br><br>` +
            `📊 <b>${ps.total}</b> SKUs carregados · 🔴 <b>${ps.red}</b> rupturas · 🟡 <b>${ps.yellow}</b> PKL crítico · 🟢 <b>${ps.green}</b> saudável<br>` +
            `🏆 K11: <b>${bm.hidraulica || 0}%</b> vs Mesquita <b>${bm.mesquita || 0}%</b> · Jacarepaguá <b>${bm.jacarepagua || 0}%</b> · Benfica <b>${bm.benfica || 0}%</b><br>` +
            `💰 Valor em risco: <b>R$ ${Number(meta.valTotalRed || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</b><br><br>` +
            `Pergunte qualquer coisa — SKU específico, análise de rupturas, gargalos, duelo de PDVs, movimentos, agendamentos, tendências. <b>Sem limitações.</b>`;
    }

    function _welcome() {
        _welcomeMsgId = _addMsg('k11', _buildWelcomeHtml());
        // pieStats.total inicia com 1 (valor padrão do APP), dados reais têm
        // db.produtos populado. Monitora até os processadores terminarem (máx 15s).
        const dadosReais = () => {
            const prods = window.APP?.db?.produtos;
            return Array.isArray(prods) && prods.length > 0;
        };
        if (!dadosReais()) {
            let attempts = 0;
            const check = setInterval(() => {
                attempts++;
                if (dadosReais() || attempts >= 30) {
                    clearInterval(check);
                    _refreshWelcome();
                    _updateCtxInfo();
                }
            }, 500);
        }
    }

    // Atualiza a mensagem de boas-vindas in-place quando novos dados chegam
    function _refreshWelcome() {
        if (!_welcomeMsgId) return;
        const el = document.getElementById(_welcomeMsgId);
        if (!el) return;
        const bbl = el.querySelector('.vs-bbl');
        if (!bbl) return;
        const ts = bbl.querySelector('.vs-ts');
        const tsHtml = ts ? ts.outerHTML : '';
        bbl.innerHTML = _buildWelcomeHtml() + tsHtml;
        _updateCtxInfo();
    }

    // Registra listeners para atualizar welcome quando dados chegarem
    function _hookDataEvents() {
        if (typeof EventBus === 'undefined') return;
        EventBus.on('estoque:atualizado', _refreshWelcome);
        EventBus.on('duelo:atualizado',   _refreshWelcome);
        EventBus.on('bi:atualizado',      _refreshWelcome);
        EventBus.on('uc:atualizado',      _refreshWelcome);
    }

    // ═════════════════════════════════════════════════════════════════
    // CANVAS WAVEFORM
    // ═════════════════════════════════════════════════════════════════
    function _drawCanvas() {
        const canvas = $(D.canvas);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w   = canvas.offsetWidth || 340;
        canvas.width = w; canvas.height = 46;
        const h = 46, bars = 56, bw = w / bars;

        function frame() {
            if (!_open) return;
            _visualRaf = requestAnimationFrame(frame);
            ctx.clearRect(0, 0, w, h);
            if (_analyser && _listening && _dataArray) _analyser.getByteFrequencyData(_dataArray);

            const t = Date.now() / 900;
            for (let i = 0; i < bars; i++) {
                const amp = (_analyser && _listening && _dataArray)
                    ? _dataArray[Math.floor(i * _dataArray.length / bars)] / 255
                    : _thinking
                        ? Math.abs(Math.sin(t * 2.5 + i * 0.28)) * 0.4 + 0.04
                        : Math.sin(t + i * 0.48) * 0.12 + 0.04;

                const bh = Math.max(1.5, amp * h * (_listening ? 1.35 : _thinking ? 0.85 : 0.48));
                const y  = (h - bh) / 2;
                const bc = _thinking ? '139,92,246' : '255,140,0';
                const a0 = Math.min(amp * 0.9 + 0.08, 0.92);

                const g = ctx.createLinearGradient(0, y, 0, y + bh);
                g.addColorStop(0,   `rgba(${bc},${a0})`);
                g.addColorStop(0.6, `rgba(${bc},${a0 * 0.4})`);
                g.addColorStop(1,   `rgba(${bc},0.01)`);

                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.roundRect(i * bw + 1, y, bw - 2, bh, 1.5);
                ctx.fill();
            }
        }
        _stopCanvas();
        frame();
    }

    function _stopCanvas() {
        if (_visualRaf) { cancelAnimationFrame(_visualRaf); _visualRaf = null; }
    }

    // ═════════════════════════════════════════════════════════════════
    // MICROFONE
    // ═════════════════════════════════════════════════════════════════
    function _toggleMic() {
        if (_thinking) return;
        if (_listening) _stopMic(); else _startMic();
    }

    function _startMic() {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            _addMsg('k11', 'Reconhecimento de voz não suportado neste navegador. Use <b>Chrome</b> ou <b>Edge</b>, ou utilize o campo de texto.');
            return;
        }

        // Visualização de áudio (opcional — não bloqueia se negado)
        navigator.mediaDevices?.getUserMedia({ audio: true })
            .then(stream => {
                _micStream  = stream;
                _audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
                _analyser   = _audioCtx.createAnalyser();
                _analyser.fftSize = 128;
                _dataArray  = new Uint8Array(_analyser.frequencyBinCount);
                _sourceNode = _audioCtx.createMediaStreamSource(stream);
                _sourceNode.connect(_analyser);
            })
            .catch(() => {/* sem visualização — tudo bem */});

        _recognition = new SR();
        _recognition.lang            = 'pt-BR';
        _recognition.continuous      = false;
        _recognition.interimResults  = true;
        _recognition.maxAlternatives = 1;

        _recognition.onstart = () => {
            _listening = true;
            _setStatus('OUVINDO', 'ls');
            _setMicOn(true);
            const el = $(D.trans); if (el) el.textContent = '';
        };

        _recognition.onresult = e => {
            let fin = '', int = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
                const t = e.results[i][0].transcript;
                if (e.results[i].isFinal) fin += t; else int += t;
            }
            _transcript = fin || int;
            const el = $(D.trans); if (el) el.textContent = _transcript || '...';
        };

        _recognition.onerror = e => {
            _stopMic();
            if (e.error === 'not-allowed')
                _addMsg('k11', 'Acesso ao microfone negado. Permita nas configurações do navegador e tente novamente.');
            else if (e.error !== 'aborted' && e.error !== 'no-speech')
                _addMsg('k11', `Erro no microfone: <b>${e.error}</b>. Tente novamente ou use o campo de texto.`);
        };

        _recognition.onend = () => {
            const q = _transcript.trim();
            _transcript = '';
            const el = $(D.trans); if (el) el.textContent = '';
            _listening = false;
            _setStatus('STANDBY', '');
            _setMicOn(false);
            _releaseAudio();
            if (q) _process(q);
        };

        try { _recognition.start(); }
        catch (e) {
            _setStatus('ERRO', '');
            _addMsg('k11', 'Não foi possível iniciar o microfone. Use o campo de texto abaixo.');
        }
    }

    function _stopMic() {
        try { _recognition?.stop(); } catch (_) {}
        _listening = false;
        _setStatus('STANDBY', '');
        _setMicOn(false);
        _releaseAudio();
    }

    function _releaseAudio() {
        try { _sourceNode?.disconnect(); } catch (_) {}
        try { _audioCtx?.close(); }       catch (_) {}
        try { _micStream?.getTracks().forEach(t => t.stop()); } catch (_) {}
        _analyser = _dataArray = _sourceNode = _audioCtx = _micStream = null;
    }

    // ═════════════════════════════════════════════════════════════════
    // QUERY → CLAUDE → RESPOSTA
    // ═════════════════════════════════════════════════════════════════
    function _sendTyped() {
        if (_thinking) return;
        const inp = $(D.input); if (!inp) return;
        const q = inp.value.trim(); if (!q) return;
        inp.value = '';
        _process(q);
    }

    async function _process(q) {
        if (_thinking) return;
        _thinking = true;
        _setInputEnabled(false);

        _addMsg('user', esc(q));
        const tid = _addTyping();
        _setStatus('PENSANDO', 'th');

        // Timeout de segurança: cancela após 60s para não travar no AGUARDANDO
        let _sessionTimeout = setTimeout(() => {
            if (_abortCtrl) { _abortCtrl.abort(); _abortCtrl = null; }
        }, 60000);

        try {
            const reply = await _callClaude(q);
            _removeEl(tid);
            _addMsg('k11', reply);
            // TTS desativado: o assistente responde só por texto.
            // Para reativar fala, descomente: _speak(reply);
            _setStatus('STANDBY', '');
            _updateCtxInfo();
        } catch (err) {
            _removeEl(tid);
            console.error('[K11 Supreme]', err);

            // Detecta tipo de erro e exibe mensagem amigável
            const raw  = err?.message || err?.toString() || '';
            const msg2 = raw.toLowerCase();
            let msg;

            // Aborto silencioso — usuário fechou o modal ou clicou LIMPAR
            if (msg2.includes('aborted')) {
                _thinking = false; _setInputEnabled(true); _setStatus('STANDBY', '');
                return;
            }

            if (msg2.includes('key_not_set')) {
                msg = `<b>API key não configurada.</b><br>Adicione <code>const K11_GEMINI_API_KEY = 'AIza...'</code> em <b>k11-config.js</b> com aspas simples.`;
            } else if (msg2.includes('fetch_failed')) {
                const detail = raw.split('FETCH_FAILED:')[1] || '';
                msg = `<b>Erro de rede ao chamar a API.</b><br>
                    Verifique sua conexão. Detalhe: <code>${esc(detail)}</code><br>
                    Se estiver offline ou com VPN, pode ser esse o motivo.`;
            } else if (msg2.includes('http_400') && msg2.includes('api key')) {
                msg = `<b>API key inválida.</b><br>A chave foi rejeitada. Gere uma nova em <b>aistudio.google.com/apikey</b>.`;
            } else if (msg2.includes('http_400')) {
                msg = `<b>Erro na requisição (400).</b><br>O contexto ficou grande demais. Clique em <b>LIMPAR</b> para reiniciar.`;
            } else if (msg2.includes('http_401') || msg2.includes('http_403') || msg2.includes('invalid')) {
                msg = `<b>API key sem permissão.</b><br>Gere uma nova chave em <b>aistudio.google.com/apikey</b>.`;
            } else if (msg2.includes('http_429') || msg2.includes('quota') || msg2.includes('rate')) {
                msg = `<b>Limite de requisições atingido.</b><br>O plano gratuito do Gemini tem limite por minuto. Aguarde 30s e tente novamente.`;
            } else if (msg2.includes('blocked')) {
                msg = `<b>Resposta bloqueada pelo filtro de segurança.</b><br>Reformule a pergunta de forma diferente.`;
            } else if (msg2.includes('empty_reply')) {
                msg = `<b>Resposta vazia da API.</b><br>Tente novamente.`;
            } else if (msg2.includes('http_5')) {
                msg = `<b>Servidor do Gemini indisponível.</b><br>Aguarde alguns segundos e tente novamente.`;
            } else {
                msg = `<b>Erro ao conectar com Gemini AI.</b><br><code>${esc(raw)}</code>`;
            }

            const d = document.createElement('div');
            d.className = 'vs-err'; d.innerHTML = msg;
            $(D.hist)?.appendChild(d);
            $(D.hist).scrollTop = 999999;
            _setStatus('ERRO', '');
            setTimeout(() => _setStatus('STANDBY', ''), 5000);
        } finally {
            clearTimeout(_sessionTimeout);
            _thinking = false;
            _setInputEnabled(true);
        }
    }

    // ═════════════════════════════════════════════════════════════════
    // TTS
    // ═════════════════════════════════════════════════════════════════
    function _speak(html) {
        if (!_synth) return;
        try { _synth.cancel(); } catch (_) {}

        const clean = html
            .replace(/<br\s*\/?>/gi, '. ')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/&#39;/g, "'").replace(/&quot;/g, '"')
            .replace(/[•·]/g, ',').trim();

        // Limita a 280 chars para não falar relatórios inteiros
        const text = clean.length > 280 ? clean.substring(0, 277) + '...' : clean;
        if (!text) return;

        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'pt-BR'; u.rate = 1.0; u.pitch = 1.0; u.volume = 1.0;

        const fire = () => {
            const vl = _synth.getVoices();
            const v  = vl.find(v => v.lang === 'pt-BR')
                     || vl.find(v => v.lang.startsWith('pt'))
                     || vl[0] || null;
            if (v) u.voice = v;
            u.onstart = () => _setStatus('FALANDO', 'sp');
            u.onend   = () => _setStatus('STANDBY', '');
            u.onerror = () => _setStatus('STANDBY', '');
            _synth.speak(u);
        };

        if (_synth.getVoices().length > 0) fire();
        else _synth.addEventListener('voiceschanged', function f() {
            _synth.removeEventListener('voiceschanged', f); fire();
        });
    }

    // ═════════════════════════════════════════════════════════════════
    // HELPERS DOM
    // ═════════════════════════════════════════════════════════════════
    function _setStatus(txt, cls) {
        const el = $(D.status); if (!el) return;
        el.textContent = txt; el.className = cls || '';
    }

    function _setMicOn(on) {
        const btn = $(D.mic); if (!btn) return;
        btn.classList.toggle('on', on);
        const ico = btn.querySelector('.material-symbols-outlined');
        if (ico) ico.textContent = on ? 'mic_off' : 'mic';
        $(D.btn)?.classList.toggle('va', on);
    }

    function _setInputEnabled(on) {
        [$(D.input), $(D.send), $(D.mic)].forEach(el => { if (el) el.disabled = !on; });
    }

    function _addMsg(role, html) {
        const ts  = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const id  = `vsm-${Date.now()}`;
        _uiHistory.push({ role, html, ts, id });
        const wrap = $(D.hist); if (!wrap) return id;
        const div  = document.createElement('div');
        div.className = `vs-msg ${role}`; div.id = id;
        div.innerHTML  = `
            <div class="vs-av">
                <span class="material-symbols-outlined">${role === 'k11' ? 'neurology' : 'person'}</span>
            </div>
            <div class="vs-bbl">${html}<span class="vs-ts">${ts}</span></div>`;
        wrap.appendChild(div);
        wrap.scrollTop = wrap.scrollHeight;
        return id;
    }

    function _addTyping() {
        const wrap = $(D.hist); if (!wrap) return null;
        const id = `vst-${Date.now()}`;
        const div = document.createElement('div');
        div.className = 'vs-msg k11'; div.id = id;
        div.innerHTML = `
            <div class="vs-av"><span class="material-symbols-outlined">neurology</span></div>
            <div>
                <div class="vs-think-lbl">ANALISANDO DADOS REAIS...</div>
                <div class="vs-typing"><span></span><span></span><span></span></div>
            </div>`;
        wrap.appendChild(div);
        wrap.scrollTop = wrap.scrollHeight;
        return id;
    }

    function _removeEl(id) { $(id)?.remove(); }

    // ═════════════════════════════════════════════════════════════════
    // INIT
    // ═════════════════════════════════════════════════════════════════
    function init() {
        if (_initDone) return;
        _synth = window.speechSynthesis || null;
        _css();
        _html();
        _hookDataEvents(); // registra listeners para atualizar welcome quando dados chegarem
        _initDone = true;

        document.addEventListener('keydown', e => {
            if (e.ctrlKey && e.shiftKey && e.key === 'V') { _open ? close() : open(); }
            if (e.key === 'Escape' && _open) close();
        });

        console.log('[K11 Supreme Brain] ✅ Claude AI Engine ativo. Ctrl+Shift+V para abrir.');
    }

    // API pública
    return { init, open, close, clearHistory };

})();

// ═════════════════════════════════════════════════════════════════════
// AUTO-INIT — estratégia tripla robusta
//
// Problema: APP.db.produtos começa como [] e só é populado dentro
// do Promise.all() assíncrono de APP.init(). Três estratégias
// garantem que o Voice inicia exatamente no momento certo:
//
//   1. EventBus 'estoque:atualizado' — emitido por Processors.processarEstoque()
//      logo após os dados estarem prontos. Mais preciso.
//
//   2. Polling no #engine-status — fallback para quando o script
//      carrega depois do EventBus já ter emitido (cache do browser).
//      Verifica se o texto saiu de BOOTING/CARREGANDO.
//
//   3. Hard timeout 15s — evita botão morto em qualquer cenário de erro.
//
// O guard interno _initDone em K11Voice.init() garante idempotência.
// ═════════════════════════════════════════════════════════════════════
(function boot() {
    // Estratégia 1 — EventBus
    if (typeof EventBus !== 'undefined') {
        EventBus.on('estoque:atualizado', () => {
            setTimeout(() => K11Voice.init(), 200);
        });
    }

    // Estratégias 2 + 3 — Polling + timeout
    let tries = 0;
    function poll() {
        tries++;
        const st    = document.getElementById('engine-status');
        const stTxt = st?.innerText || '';
        // Só considera pronto quando o status é ONLINE (não BOOTING nem CARREGANDO)
        const stOk  = stTxt.includes('ONLINE');
        // Sinal definitivo: db.produtos populado pelos processadores
        const dbOk  = Array.isArray(window.APP?.db?.produtos) && window.APP.db.produtos.length > 0;

        if (stOk || dbOk) {
            K11Voice.init();
        } else if (tries < 30) {
            setTimeout(poll, 500);
        } else {
            console.warn('[K11 Supreme] Timeout 15s — iniciando no fallback.');
            K11Voice.init();
        }
    }

    if (document.readyState === 'complete') setTimeout(poll, 900);
    else window.addEventListener('load', () => setTimeout(poll, 900), { once: true });
})();
