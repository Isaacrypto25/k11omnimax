/**
 * K11 OMNI ELITE — SETUP DE API KEY
 * ════════════════════════════════════
 * Exibe tela de configuração quando não há chave Gemini salva.
 * Salva no localStorage — nunca vai para o servidor.
 *
 * Inserir no dashboard.html ANTES de k11-voice-assistant.js
 */

'use strict';

const K11Setup = (() => {

    const STORAGE_KEY = 'k11_gemini_api_key';

    function getKey() {
        try { return localStorage.getItem(STORAGE_KEY) || ''; } catch (_) { return ''; }
    }

    function saveKey(key) {
        try { localStorage.setItem(STORAGE_KEY, key.trim()); } catch (_) {}
    }

    function removeKey() {
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    }

    function _css() {
        if (document.getElementById('k11-setup-css')) return;
        const s = document.createElement('style');
        s.id = 'k11-setup-css';
        s.textContent = `
        #k11-setup-overlay {
            display: none; position: fixed; inset: 0;
            background: rgba(9,9,15,0.97); backdrop-filter: blur(8px);
            z-index: 9999; align-items: center; justify-content: center;
            padding: 20px;
        }
        #k11-setup-overlay.active { display: flex; }

        .k11-setup-box {
            width: 100%; max-width: 420px;
            background: #0f0f1a; border: 1px solid rgba(255,140,0,.25);
            border-radius: 16px; padding: 28px 24px;
            box-shadow: 0 0 60px rgba(255,140,0,.08);
        }
        .k11-setup-logo {
            display: flex; align-items: center; gap: 10px; margin-bottom: 20px;
        }
        .k11-setup-logo-icon {
            width: 40px; height: 40px; border-radius: 50%;
            background: rgba(255,140,0,.1); border: 1px solid rgba(255,140,0,.3);
            display: flex; align-items: center; justify-content: center;
            color: var(--primary, #ff8c00);
        }
        .k11-setup-logo-icon .material-symbols-outlined { font-size: 20px; }
        .k11-setup-title {
            font-family: 'JetBrains Mono', monospace;
            font-size: 11px; font-weight: 800; letter-spacing: 2px;
            color: var(--primary, #ff8c00); text-transform: uppercase;
        }
        .k11-setup-sub {
            font-size: 10px; color: #64748b;
            font-family: 'JetBrains Mono', monospace;
        }

        .k11-setup-heading {
            font-size: 16px; font-weight: 700; color: #e2e8f0;
            margin-bottom: 6px;
        }
        .k11-setup-desc {
            font-size: 12px; color: #64748b; line-height: 1.6; margin-bottom: 20px;
        }
        .k11-setup-desc a {
            color: var(--primary, #ff8c00); text-decoration: none;
        }
        .k11-setup-desc a:hover { text-decoration: underline; }

        .k11-setup-steps {
            background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.06);
            border-radius: 10px; padding: 12px 14px; margin-bottom: 18px;
        }
        .k11-setup-step {
            display: flex; gap: 10px; align-items: flex-start;
            font-size: 11px; color: #94a3b8; line-height: 1.5;
            padding: 4px 0;
        }
        .k11-setup-step-n {
            width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0;
            background: rgba(255,140,0,.15); color: var(--primary, #ff8c00);
            display: flex; align-items: center; justify-content: center;
            font-size: 9px; font-weight: 800; margin-top: 1px;
            font-family: 'JetBrains Mono', monospace;
        }
        .k11-setup-step b { color: #e2e8f0; }

        .k11-setup-label {
            font-family: 'JetBrains Mono', monospace;
            font-size: 9px; font-weight: 700; letter-spacing: 2px;
            color: #64748b; text-transform: uppercase; margin-bottom: 6px;
        }
        #k11-setup-input {
            width: 100%; background: rgba(255,255,255,.04);
            border: 1px solid rgba(255,255,255,.1); border-radius: 10px;
            padding: 11px 14px; font-size: 12px; color: #e0e0e0;
            font-family: 'JetBrains Mono', monospace; outline: none;
            transition: border-color .2s; margin-bottom: 12px;
        }
        #k11-setup-input:focus { border-color: rgba(255,140,0,.5); }
        #k11-setup-input::placeholder { color: rgba(255,255,255,.2); }

        #k11-setup-btn {
            width: 100%; padding: 12px; border-radius: 10px;
            background: var(--primary, #ff8c00); border: none;
            color: #000; font-weight: 800; font-size: 12px;
            font-family: 'JetBrains Mono', monospace; letter-spacing: 1px;
            text-transform: uppercase; cursor: pointer;
            box-shadow: 0 4px 20px rgba(255,140,0,.3);
            transition: all .2s;
        }
        #k11-setup-btn:hover { box-shadow: 0 4px 28px rgba(255,140,0,.5); }
        #k11-setup-btn:disabled { opacity: .4; cursor: not-allowed; }

        .k11-setup-error {
            font-size: 11px; color: #f87171; margin-bottom: 10px;
            padding: 8px 12px; background: rgba(239,68,68,.08);
            border: 1px solid rgba(239,68,68,.2); border-radius: 8px;
            display: none;
        }
        .k11-setup-privacy {
            margin-top: 14px; font-size: 10px; color: #475569;
            text-align: center; line-height: 1.5;
        }
        .k11-setup-privacy span { color: #10b981; }`;
        document.head.appendChild(s);
    }

    function _html() {
        if (document.getElementById('k11-setup-overlay')) return;
        const div = document.createElement('div');
        div.id = 'k11-setup-overlay';
        div.innerHTML = `
            <div class="k11-setup-box">
                <div class="k11-setup-logo">
                    <div class="k11-setup-logo-icon">
                        <span class="material-symbols-outlined">neurology</span>
                    </div>
                    <div>
                        <div class="k11-setup-title">K11 Supreme Brain</div>
                        <div class="k11-setup-sub">Configuração inicial</div>
                    </div>
                </div>

                <div class="k11-setup-heading">Configure o Assistente de IA</div>
                <div class="k11-setup-desc">
                    O assistente de voz usa a API <b style="color:#e2e8f0">gratuita</b> do Google Gemini.
                    Crie sua chave em <a href="https://aistudio.google.com/apikey" target="_blank">aistudio.google.com/apikey</a>
                    — sem cartão de crédito, ~1.000 consultas por dia.
                </div>

                <div class="k11-setup-steps">
                    <div class="k11-setup-step">
                        <div class="k11-setup-step-n">1</div>
                        <div>Acesse <b>aistudio.google.com/apikey</b> e entre com sua conta Google</div>
                    </div>
                    <div class="k11-setup-step">
                        <div class="k11-setup-step-n">2</div>
                        <div>Clique em <b>"Create API Key"</b> e copie a chave gerada</div>
                    </div>
                    <div class="k11-setup-step">
                        <div class="k11-setup-step-n">3</div>
                        <div>Cole abaixo e clique em <b>Salvar e Ativar</b></div>
                    </div>
                </div>

                <div class="k11-setup-label">Sua chave Gemini</div>
                <input id="k11-setup-input" type="password"
                       placeholder="AIzaSy..." autocomplete="off" spellcheck="false">
                <div class="k11-setup-error" id="k11-setup-error"></div>
                <button id="k11-setup-btn">Salvar e Ativar</button>

                <div class="k11-setup-privacy">
                    <span>🔒</span> Sua chave fica salva apenas neste navegador.<br>
                    Nunca é enviada para nenhum servidor — só para o Google.
                </div>
            </div>`;
        document.body.appendChild(div);

        document.getElementById('k11-setup-btn').addEventListener('click', _submit);
        document.getElementById('k11-setup-input').addEventListener('keydown', e => {
            if (e.key === 'Enter') _submit();
        });
    }

    async function _submit() {
        const input = document.getElementById('k11-setup-input');
        const btn   = document.getElementById('k11-setup-btn');
        const err   = document.getElementById('k11-setup-error');
        const key   = input.value.trim();

        err.style.display = 'none';

        if (!key) {
            err.textContent = 'Cole sua chave antes de continuar.';
            err.style.display = 'block';
            return;
        }
        if (!key.startsWith('AIza')) {
            err.textContent = 'Chave inválida. Deve começar com "AIza...".';
            err.style.display = 'block';
            return;
        }

        btn.disabled = true;
        btn.textContent = 'VALIDANDO...';

        // Testa a chave com uma chamada mínima
        try {
            const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${key}`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
                    generationConfig: { maxOutputTokens: 5 }
                })
            });

            if (res.status === 400 || res.status === 401 || res.status === 403) {
                err.textContent = 'Chave inválida ou sem permissão. Verifique e tente novamente.';
                err.style.display = 'block';
                btn.disabled = false;
                btn.textContent = 'SALVAR E ATIVAR';
                return;
            }

            // 429 = chave válida mas cota zerada — aceita assim mesmo
            saveKey(key);
            hide();

            // Notifica o voice assistant que a chave foi configurada
            if (typeof EventBus !== 'undefined') EventBus.emit('gemini:key-configured');

        } catch (_) {
            // Erro de rede — salva mesmo assim (pode ser iOS/CORS)
            saveKey(key);
            hide();
        }
    }

    function show() {
        _css();
        _html();
        document.getElementById('k11-setup-overlay').classList.add('active');
        setTimeout(() => document.getElementById('k11-setup-input')?.focus(), 100);
    }

    function hide() {
        document.getElementById('k11-setup-overlay')?.classList.remove('active');
    }

    // Expõe função para trocar a chave (acessível via console ou botão de config)
    function changeKey() {
        removeKey();
        show();
    }

    // Auto-verifica ao carregar: se não tem chave, mostra a tela
    function check() {
        if (!getKey()) show();
    }

    return { check, show, hide, changeKey, getKey };

})();

// Verifica assim que o DOM estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => K11Setup.check());
} else {
    K11Setup.check();
}
