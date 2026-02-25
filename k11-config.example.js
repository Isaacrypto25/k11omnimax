/**
 * K11 OMNI ELITE — CONFIGURAÇÕES E CONSTANTES
 * ═══════════════════════════════════════════
 * Centralize todos os valores configuráveis da aplicação.
 *
 * INSTRUÇÕES:
 *   1. Copie este arquivo como k11-config.js
 *   2. Gere sua chave gratuita em: https://aistudio.google.com/apikey
 *   3. Cole no campo K11_GEMINI_API_KEY abaixo
 *   4. NUNCA suba k11-config.js para repositórios públicos
 */

'use strict';

// ─── TUNÁVEIS ─────────────────────────────────────────────────
const FETCH_TIMEOUT_MS  = 8000;
const FETCH_RETRY       = 1;
const DEBOUNCE_DELAY_MS = 280;
const ANIM_DURATION_MS  = 1100;
const TOAST_DURATION_MS = 3200;

// ─── USUÁRIOS VÁLIDOS ─────────────────────────────────────────
const USUARIOS_VALIDOS = {
    '11111': { pin: '1234', nome: 'Supervisor',  role: 'super' },
    '22222': { pin: '2222', nome: 'Operador A',  role: 'op'   },
    '33333': { pin: '3333', nome: 'Operador B',  role: 'op'   },
};

// ─── REGRAS DE CAPACIDADE DO PKL ──────────────────────────────
const REGRAS_CAPACIDADE = {
    tubo: {
        '20MM': 2000, '25MM': 2000, '32MM': 300,
        '40MM': 100,  '50MM': 100,  '75MM': 20,
        '85MM': 20,   '110MM': 10,
    },
    conexao: {
        '20MM': 3000, '25MM': 3000, '32MM': 100,
        '40MM': 85,   '50MM': 60,
    },
};
const CAPACIDADE_PADRAO = 50;

// ─── GEMINI AI — SUPREME BRAIN ────────────────────────────────
// Deixe vazio — o sistema pedirá a chave na primeira abertura do assistente.
// Cada loja usa sua própria chave gratuita (https://aistudio.google.com/apikey)
const K11_GEMINI_API_KEY = '';
