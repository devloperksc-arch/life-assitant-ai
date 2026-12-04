// ============================================================
// TADASHI LifeOS — Hybrid AI Router (Phase 5 & Mark LVI Milestone 1)
// Routes across local Ollama (127.0.0.1:11434) and hosted cloud models
// enforcing local-only privacy policies, capability budgets, and fallbacks.
// ============================================================

(function(window) {
  'use strict';

  const PRIVACY_STORAGE_KEY = 'tadashi_privacy_mode'; // 'cloud_allowed' | 'local_only'
  const OLLAMA_HOST_KEY = 'tadashi_ollama_host';
  const OLLAMA_MODEL_KEY = 'tadashi_ollama_model';
  const TELEMETRY_STORAGE_KEY = 'tadashi_ai_telemetry';
  const MAX_TELEMETRY_LOGS = 50;

  const DEFAULT_OLLAMA_HOST = 'http://127.0.0.1:11434';
  const DEFAULT_OLLAMA_MODEL = 'llama3.2:latest';

  // CPU Concurrency Limiter: strictly 1 local model inference at a time on PC CPU
  let _localModelTail = Promise.resolve();
  let _localQueueDepth = 0;
  function runWithLocalModelLock(signal, onQueued, fn) {
    if (signal && signal.aborted) {
      return Promise.reject(Object.assign(new Error('Request cancelled before local model run.'), { name: 'AbortError', code: 'ABORTED' }));
    }
    const position = _localQueueDepth;
    _localQueueDepth++;
    if (position > 0 && typeof onQueued === 'function') {
      try { onQueued(position); } catch (_) {}
    }
    const run = _localModelTail.then(async () => {
      if (signal && signal.aborted) {
        throw Object.assign(new Error('Request cancelled while queued for local model.'), { name: 'AbortError', code: 'ABORTED' });
      }
      return await fn();
    });
    _localModelTail = run.then(
      () => { _localQueueDepth = Math.max(0, _localQueueDepth - 1); },
      () => { _localQueueDepth = Math.max(0, _localQueueDepth - 1); }
    );
    return run;
  }

  function stripThinkingTags(text) {
    return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim();
  }

  // Task Classes per docs/05_AI_ROUTING_AND_LOCAL_MODELS.md
  const TASK_CLASS = {
    INTENT: 'intent',
    PLANNING: 'planning',
    SUMMARIZATION: 'summarization',
    TOOL_SELECTION: 'tool_selection',
    SKILL_DRAFT: 'skill_draft'
  };

  // Telemetry Logger (Privacy-Safe: Zero PII, Zero Secret Keys)
  function recordTelemetry(entry) {
    try {
      const raw = localStorage.getItem(TELEMETRY_STORAGE_KEY);
      const log = raw ? JSON.parse(raw) : [];
      log.unshift({
        provider: entry.provider,
        model: entry.model,
        taskClass: entry.taskClass || 'general',
        latencyMs: Math.round(entry.latencyMs || 0),
        status: entry.status || 'success',
        error: entry.error ? String(entry.error).slice(0, 100) : null,
        timestamp: new Date().toISOString()
      });
      if (log.length > MAX_TELEMETRY_LOGS) log.length = MAX_TELEMETRY_LOGS;
      localStorage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(log));
    } catch(e) {}
  }

  // --- 1. LOCAL OLLAMA PROVIDER (Loopback Hardened & Capability Budgeted) ---
  const OllamaProvider = {
    id: 'ollama_local',
    name: 'Ollama (Local PC)',

    getHost() {
      try { return localStorage.getItem(OLLAMA_HOST_KEY) || DEFAULT_OLLAMA_HOST; } catch(e) { return DEFAULT_OLLAMA_HOST; }
    },

    setHost(host) {
      try { localStorage.setItem(OLLAMA_HOST_KEY, host); } catch(e) {}
    },

    getModel() {
      try { return localStorage.getItem(OLLAMA_MODEL_KEY) || DEFAULT_OLLAMA_MODEL; } catch(e) { return DEFAULT_OLLAMA_MODEL; }
    },

    setModel(model) {
      try { localStorage.setItem(OLLAMA_MODEL_KEY, model); } catch(e) {}
    },

    getTimeout() {
      try { return parseInt(localStorage.getItem('tadashi_ollama_timeout_ms'), 10) || 30000; } catch(e) { return 30000; }
    },

    setTimeout(ms) {
      try { localStorage.setItem('tadashi_ollama_timeout_ms', String(ms)); } catch(e) {}
    },

    // Identify if endpoint is strictly local loopback
    isLoopback(host) {
      const target = (host || this.getHost()).toLowerCase();
      return target.includes('127.0.0.1') || target.includes('localhost') || target.includes('[::1]');
    },

    classifyEndpoint(host) {
      return this.isLoopback(host) ? 'local' : 'remote_online';
    },

    // Check detailed connection health and model availability
    async checkHealth(timeoutMs = 1500) {
      const host = this.getHost();
      const configuredModel = this.getModel();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(`${host}/api/tags`, {
          method: 'GET',
          signal: controller.signal
        });
        clearTimeout(timer);

        if (!res.ok) {
          return {
            ok: false,
            status: 'unsupported',
            host,
            error: `Ollama returned HTTP ${res.status}`,
            models: [],
            version: null
          };
        }

        const data = await res.json();
        const models = Array.isArray(data.models) ? data.models : [];

        // Check version if available
        let version = null;
        try {
          const vRes = await fetch(`${host}/api/version`, { method: 'GET' });
          if (vRes.ok) {
            const vData = await vRes.json();
            version = vData.version || null;
          }
        } catch(ve) {}

        if (models.length === 0) {
          return {
            ok: true,
            status: 'no_models',
            host,
            version,
            models: [],
            warning: 'Ollama is running, but no models are installed. Run "ollama run llama3.2" to install one.'
          };
        }

        const hasModel = models.some(m => {
          const mName = m.name || '';
          return mName === configuredModel || mName.split(':')[0] === configuredModel.split(':')[0];
        });

        if (!hasModel) {
          return {
            ok: true,
            status: 'model_missing',
            host,
            version,
            models,
            configuredModel,
            warning: `Configured model "${configuredModel}" is not installed in local Ollama.`
          };
        }

        return {
          ok: true,
          status: 'ready',
          host,
          version,
          models,
          configuredModel
        };

      } catch(err) {
        clearTimeout(timer);
        const isTimeout = err.name === 'AbortError';
        return {
          ok: false,
          status: isTimeout ? 'timeout' : 'offline',
          host,
          error: isTimeout
            ? `Connection to local Ollama (${host}) timed out after ${timeoutMs}ms.`
            : `Ollama daemon is not running on ${host}. Launch Ollama on your PC.`,
          models: [],
          version: null
        };
      }
    },

    // Check if Ollama is running locally with quick timeout (backward-compatible)
    async isAvailable(timeoutMs = 1500) {
      const health = await this.checkHealth(timeoutMs);
      return health.ok;
    },

    // Enumerate installed models
    async listModels(timeoutMs = 2000) {
      const health = await this.checkHealth(timeoutMs);
      if (!health.ok || !health.models) return [];
      return health.models.map(m => ({
        name: m.name,
        size: m.size,
        modifiedAt: m.modified_at,
        parameterSize: m.details?.parameter_size,
        family: m.details?.family,
        quantization: m.details?.quantization_level
      }));
    },

    // Capability profile based on model family and parameter scale
    getModelProfile(modelName) {
      const name = (modelName || this.getModel()).toLowerCase();
      
      // Parse decimal or integer parameter size (e.g. 1.7b, 3b, 8b, 32b)
      const match = name.match(/(\d+(?:\.\d+)?)b/);
      if (match) {
        const paramSize = parseFloat(match[1]);
        if (paramSize <= 3) {
          return {
            tier: 'compact',
            contextBudget: 4096,
            maxTools: 5,
            supportsTools: true,
            supportsStreaming: true
          };
        }
        if (paramSize <= 9) {
          return {
            tier: 'standard',
            contextBudget: 8192,
            maxTools: 12,
            supportsTools: true,
            supportsStreaming: true
          };
        }
        return {
          tier: 'large',
          contextBudget: 32768,
          maxTools: 30,
          supportsTools: true,
          supportsStreaming: true
        };
      }

      // Fallback heuristics based on name keywords
      if (name.includes('tiny') || name.includes('mini')) {
        return {
          tier: 'compact',
          contextBudget: 4096,
          maxTools: 5,
          supportsTools: true,
          supportsStreaming: true
        };
      }
      if (name.includes('mistral') || name.includes('llama')) {
        return {
          tier: 'standard',
          contextBudget: 8192,
          maxTools: 12,
          supportsTools: true,
          supportsStreaming: true
        };
      }

      // Default fallback profile
      return {
        tier: 'standard',
        contextBudget: 4096,
        maxTools: 8,
        supportsTools: true,
        supportsStreaming: true
      };
    },

    // Prune and budget tools to prevent small local model hallucination/context overflow
    pruneToolsForModel(tools, modelName) {
      if (!Array.isArray(tools) || tools.length === 0) return [];
      const profile = this.getModelProfile(modelName);
      if (!profile.supportsTools) return [];

      if (tools.length <= profile.maxTools) {
        return tools;
      }

      // Prioritize essential frequent tools (tasks, calendar, wellbeing)
      const priorityOrder = ['manage_tasks', 'manage_calendar', 'get_wellbeing', 'search_knowledge'];
      const prioritized = [...tools].sort((a, b) => {
        const aPri = priorityOrder.indexOf(a.name) !== -1 ? priorityOrder.indexOf(a.name) : 99;
        const bPri = priorityOrder.indexOf(b.name) !== -1 ? priorityOrder.indexOf(b.name) : 99;
        return aPri - bPri;
      });

      return prioritized.slice(0, profile.maxTools);
    },

    // Warm-up ping to preload weights into VRAM
    async warmUp(modelName, timeoutMs = 5000) {
      const host = this.getHost();
      const model = modelName || this.getModel();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(`${host}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            prompt: '',
            keep_alive: '5m'
          }),
          signal: controller.signal
        });
        clearTimeout(timer);
        return { ok: res.ok, warmed: res.ok, model };
      } catch(err) {
        clearTimeout(timer);
        return { ok: false, warmed: false, model, error: err.message };
      }
    },

    // Transform Gemini-style tools to Ollama format
    formatTools(tools) {
      if (!Array.isArray(tools)) return [];
      return tools.map(t => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters
        }
      }));
    },

    // Stream response chunk by chunk with 1-at-a-time CPU concurrency lock & cancellation
    async generateStream(messages, tools, options = {}, onChunk = null) {
      return runWithLocalModelLock(
        options.signal,
        (pos) => {
          if (typeof options.onProgress === 'function') {
            options.onProgress(`Waiting in local model queue (#${pos})...`);
          }
        },
        async () => this._executeGenerateStream(messages, tools, options, onChunk)
      );
    },

    async _executeGenerateStream(messages, tools, options = {}, onChunk = null) {
      const startTime = performance.now();
      const host = this.getHost();
      const model = options.model || this.getModel();
      const timeoutMs = options.timeoutMs || Math.max(this.getTimeout(), /qwen/i.test(model) ? 60000 : 30000);
      const controller = new AbortController();

      const onExternalAbort = () => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener('abort', onExternalAbort, { once: true });
        }
      }
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const formattedMessages = messages.map(m => ({
        role: m.role === 'tadashi' || m.role === 'model' ? 'assistant' : m.role,
        content: m.content || (m.parts ? m.parts[0]?.text : '') || ''
      }));

      if (formattedMessages.length === 0 && options.prompt) {
        formattedMessages.push({ role: 'user', content: options.prompt });
      }

      const prunedTools = this.pruneToolsForModel(tools, model);

      const body = {
        model,
        messages: formattedMessages,
        stream: true,
        think: options.think !== undefined ? Boolean(options.think) : false,
        keep_alive: '5m',
        options: {
          temperature: options.temperature !== undefined ? options.temperature : 0.4,
          num_ctx: this.getModelProfile(model).tier === 'compact' ? 2048 : 4096
        }
      };

      if (prunedTools.length > 0) {
        body.tools = this.formatTools(prunedTools);
      }

      try {
        if (typeof options.onProgress === 'function') {
          options.onProgress(`Running local ${model} (1-at-a-time CPU)...`);
        }
        const res = await fetch(`${host}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal
        });
        clearTimeout(timer);

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Ollama HTTP ${res.status}: ${errText}`);
        }

        let fullText = '';
        let inThinkTag = false;
        const toolCalls = [];

        if (res.body && typeof res.body.getReader === 'function') {
          const reader = res.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buffer = '';

          while (true) {
            if (controller.signal.aborted) {
              try { await reader.cancel(); } catch (_) {}
              break;
            }
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const chunkData = JSON.parse(trimmed);
                if (chunkData.message?.thinking && typeof options.onProgress === 'function') {
                  options.onProgress(`${model} thinking...`);
                }
                let chunkText = chunkData.message?.content || '';
                if (chunkText) {
                  if (chunkText.includes('<think>')) { inThinkTag = true; }
                  if (inThinkTag) {
                    if (chunkText.includes('</think>')) {
                      chunkText = chunkText.split('</think>').pop();
                      inThinkTag = false;
                    } else {
                      if (typeof options.onProgress === 'function') options.onProgress(`${model} thinking...`);
                      chunkText = '';
                    }
                  }
                }
                if (chunkText) {
                  fullText += chunkText;
                  const cleanAcc = stripThinkingTags(fullText);
                  if (typeof onChunk === 'function') {
                    onChunk({
                      chunk: chunkText,
                      accumulated: cleanAcc,
                      done: chunkData.done || false
                    });
                  }
                  if (typeof options.onToken === 'function') {
                    options.onToken(chunkText, cleanAcc, { modelUsed: model, provider: 'ollama_local', wasFallback: false });
                  }
                }
                if (Array.isArray(chunkData.message?.tool_calls)) {
                  for (const tc of chunkData.message.tool_calls) {
                    if (tc.function) {
                      toolCalls.push({
                        name: tc.function.name,
                        args: tc.function.arguments || {}
                      });
                    }
                  }
                }
              } catch(pe) {}
            }
          }
        } else {
          const data = await res.json();
          fullText = stripThinkingTags(data.message?.content || '');
          if (Array.isArray(data.message?.tool_calls)) {
            for (const tc of data.message.tool_calls) {
              if (tc.function) {
                toolCalls.push({ name: tc.function.name, args: tc.function.arguments || {} });
              }
            }
          }
          if (typeof onChunk === 'function') {
            onChunk({ chunk: fullText, accumulated: fullText, done: true });
          }
          if (typeof options.onToken === 'function' && fullText) {
            options.onToken(fullText, fullText, { modelUsed: model, provider: 'ollama_local', wasFallback: false });
          }
        }

        if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
        const cleanText = stripThinkingTags(fullText);
        const latencyMs = performance.now() - startTime;
        recordTelemetry({
          provider: 'ollama',
          model,
          latencyMs,
          status: 'success',
          taskClass: options.taskClass
        });
        if (typeof options.onMeta === 'function') {
          try { options.onMeta({ provider: 'ollama_local', modelUsed: model, wasFallback: false }); } catch (_) {}
        }

        return {
          ok: true,
          provider: 'ollama',
          model,
          text: cleanText,
          toolCalls,
          latencyMs
        };

      } catch(err) {
        clearTimeout(timer);
        if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
        const latencyMs = performance.now() - startTime;
        recordTelemetry({
          provider: 'ollama',
          model,
          latencyMs,
          status: 'error',
          error: err.message,
          taskClass: options.taskClass
        });
        if (controller.signal.aborted || err.name === 'AbortError' || (options.signal && options.signal.aborted)) {
          throw Object.assign(new Error('Request stopped by user.'), { name: 'AbortError', code: 'ABORTED' });
        }
        throw err;
      }
    },

    // Execute Chat Request against local Ollama API (with 1-at-a-time CPU queue)
    async generate(messages, tools, options = {}) {
      if ((options.stream || typeof options.onToken === 'function') && typeof (options.onChunk || options.onToken) === 'function') {
        return this.generateStream(messages, tools, options, options.onChunk);
      }
      return runWithLocalModelLock(
        options.signal,
        (pos) => {
          if (typeof options.onProgress === 'function') {
            options.onProgress(`Waiting in local model queue (#${pos})...`);
          }
        },
        async () => {
          const startTime = performance.now();
          const host = this.getHost();
          const model = options.model || this.getModel();
          const timeoutMs = options.timeoutMs || Math.max(this.getTimeout(), /qwen/i.test(model) ? 60000 : 30000);
          const controller = new AbortController();

          const onExternalAbort = () => controller.abort();
          if (options.signal) {
            if (options.signal.aborted) controller.abort();
            else options.signal.addEventListener('abort', onExternalAbort, { once: true });
          }
          const timer = setTimeout(() => controller.abort(), timeoutMs);

          const formattedMessages = messages.map(m => ({
            role: m.role === 'tadashi' || m.role === 'model' ? 'assistant' : m.role,
            content: m.content || (m.parts ? m.parts[0]?.text : '') || ''
          }));

          if (formattedMessages.length === 0 && options.prompt) {
            formattedMessages.push({ role: 'user', content: options.prompt });
          }

          const prunedTools = this.pruneToolsForModel(tools, model);

          const body = {
            model,
            messages: formattedMessages,
            stream: false,
            think: options.think !== undefined ? Boolean(options.think) : false,
            options: { temperature: options.temperature !== undefined ? options.temperature : 0.4 }
          };

          if (prunedTools.length > 0) {
            body.tools = this.formatTools(prunedTools);
          }

          try {
            if (typeof options.onProgress === 'function') {
              options.onProgress(`Running local ${model} (1-at-a-time CPU)...`);
            }
            const res = await fetch(`${host}/api/chat`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
              signal: controller.signal
            });
            clearTimeout(timer);
            if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);

            if (!res.ok) {
              const errText = await res.text();
              throw new Error(`Ollama HTTP ${res.status}: ${errText}`);
            }

            const data = await res.json();
            const latencyMs = performance.now() - startTime;
            const msg = data.message || {};

            const toolCalls = [];
            if (Array.isArray(msg.tool_calls)) {
              for (const tc of msg.tool_calls) {
                if (tc.function) {
                  toolCalls.push({
                    name: tc.function.name,
                    args: tc.function.arguments || {}
                  });
                }
              }
            }

            recordTelemetry({
              provider: 'ollama',
              model,
              latencyMs,
              status: 'success',
              taskClass: options.taskClass
            });
            if (typeof options.onMeta === 'function') {
              try { options.onMeta({ provider: 'ollama_local', modelUsed: model, wasFallback: false }); } catch (_) {}
            }

            return {
              ok: true,
              provider: 'ollama',
              model,
              text: stripThinkingTags(msg.content || ''),
              toolCalls,
              latencyMs
            };
          } catch(err) {
            clearTimeout(timer);
            if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
            const latencyMs = performance.now() - startTime;
            recordTelemetry({
              provider: 'ollama',
              model,
              latencyMs,
              status: 'error',
              error: err.message,
              taskClass: options.taskClass
            });
            if (err.name === 'AbortError') {
              throw Object.assign(new Error(`Local Ollama request timed out after ${timeoutMs}ms or was cancelled.`), { name: 'AbortError', code: 'ABORTED' });
            }
            if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('ECONNREFUSED'))) {
              throw new Error(`Cannot connect to local Ollama on ${host}. Ensure Ollama is running on your PC.`);
            }
            if (controller.signal.aborted || err.name === 'AbortError' || (options.signal && options.signal.aborted)) {
          throw Object.assign(new Error('Request stopped by user.'), { name: 'AbortError', code: 'ABORTED' });
        }
        throw err;
          }
        }
      );
    }
  };

  // --- 2. OPENAI-COMPATIBLE AI GATEWAY PROVIDER (OmniRoute & FreeLLMAPI) ---
  const GATEWAY_ENDPOINT_KEY = 'tadashi_gateway_endpoint';
  const GATEWAY_MODEL_KEY    = 'tadashi_gateway_model';
  const GATEWAY_KEY_STORAGE  = 'tadashi_gateway_key';
  const GATEWAY_ENABLED_KEY  = 'tadashi_gateway_enabled';
  const GATEWAY_PRESET_KEY   = 'tadashi_gateway_preset';
  const GATEWAY_TIMEOUT_KEY  = 'tadashi_gateway_timeout_ms';

  const GATEWAY_PRESETS = {
    omniroute: {
      id: 'omniroute',
      name: 'OmniRoute (Smart Cost & Free Router)',
      defaultEndpoint: 'http://127.0.0.1:8080/v1',
      defaultModel: 'auto',
      description: 'Unified AI gateway aggregating 1400+ models with smart quota fallbacks and context compression.'
    },
    freellmapi: {
      id: 'freellmapi',
      name: 'FreeLLMAPI (Free Tier Aggregator & Failover)',
      defaultEndpoint: 'http://127.0.0.1:3001/v1',
      defaultModel: 'auto',
      description: 'Aggregates dozens of free-tier developer keys with automatic HTTP 429 failover.'
    },
    ollama_v1: {
      id: 'ollama_v1',
      name: 'Ollama (OpenAI Compatibility V1)',
      defaultEndpoint: 'http://127.0.0.1:11434/v1',
      defaultModel: 'llama3.2:latest',
      description: 'Local Ollama daemon running in standard OpenAI /v1 endpoint mode.'
    },
    custom: {
      id: 'custom',
      name: 'Custom OpenAI-Compatible Gateway',
      defaultEndpoint: 'http://127.0.0.1:8080/v1',
      defaultModel: 'default',
      description: 'Any self-hosted or remote OpenAI-compatible proxy (LiteLLM, LocalAI, vLLM, OpenRouter).'
    }
  };

  const GatewayProvider = {
    id: 'openai_gateway',
    name: 'AI Gateway (OmniRoute / FreeLLMAPI)',
    PRESETS: GATEWAY_PRESETS,

    getPreset() {
      try { return localStorage.getItem(GATEWAY_PRESET_KEY) || 'omniroute'; } catch(e) { return 'omniroute'; }
    },

    setPreset(presetId) {
      if (!GATEWAY_PRESETS[presetId]) presetId = 'custom';
      try { localStorage.setItem(GATEWAY_PRESET_KEY, presetId); } catch(e) {}
    },

    getEndpoint() {
      try {
        const custom = localStorage.getItem(GATEWAY_ENDPOINT_KEY);
        if (custom && custom.trim()) return this._normalizeEndpoint(custom.trim());
      } catch(e) {}
      const preset = GATEWAY_PRESETS[this.getPreset()] || GATEWAY_PRESETS.omniroute;
      return preset.defaultEndpoint;
    },

    setEndpoint(url) {
      try {
        if (url) localStorage.setItem(GATEWAY_ENDPOINT_KEY, (url || '').trim());
        else localStorage.removeItem(GATEWAY_ENDPOINT_KEY);
      } catch(e) {}
    },

    _normalizeEndpoint(url) {
      let clean = (url || '').trim().replace(/\/+$/, '');
      if (!clean.endsWith('/v1') && !clean.includes('/v1/')) {
        clean += '/v1';
      }
      return clean;
    },

    getModel() {
      try {
        const m = localStorage.getItem(GATEWAY_MODEL_KEY);
        if (m && m.trim()) return m.trim();
      } catch(e) {}
      const preset = GATEWAY_PRESETS[this.getPreset()] || GATEWAY_PRESETS.omniroute;
      return preset.defaultModel;
    },

    setModel(model) {
      try {
        if (model) localStorage.setItem(GATEWAY_MODEL_KEY, (model || '').trim());
        else localStorage.removeItem(GATEWAY_MODEL_KEY);
      } catch(e) {}
    },

    getKey() {
      try { return (localStorage.getItem(GATEWAY_KEY_STORAGE) || '').trim(); } catch(e) { return ''; }
    },

    setKey(k) {
      try {
        if (k) localStorage.setItem(GATEWAY_KEY_STORAGE, (k || '').trim());
        else localStorage.removeItem(GATEWAY_KEY_STORAGE);
      } catch(e) {}
    },

    isEnabled() {
      try { return localStorage.getItem(GATEWAY_ENABLED_KEY) === 'true'; } catch(e) { return false; }
    },

    setEnabled(enabled) {
      try { localStorage.setItem(GATEWAY_ENABLED_KEY, enabled ? 'true' : 'false'); } catch(e) {}
    },

    getTimeout() {
      try { return parseInt(localStorage.getItem(GATEWAY_TIMEOUT_KEY), 10) || 30000; } catch(e) { return 30000; }
    },

    setTimeout(ms) {
      try { localStorage.setItem(GATEWAY_TIMEOUT_KEY, String(ms)); } catch(e) {}
    },

    isLoopback(endpoint) {
      const target = (endpoint || this.getEndpoint()).toLowerCase();
      return target.includes('127.0.0.1') || target.includes('localhost') || target.includes('[::1]');
    },

    classifyEndpoint(endpoint) {
      return this.isLoopback(endpoint) ? 'local' : 'remote_online';
    },

    async checkHealth(timeoutMs = 1500) {
      const endpoint = this.getEndpoint();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const headers = { 'Accept': 'application/json' };
      const key = this.getKey();
      if (key) headers['Authorization'] = `Bearer ${key}`;

      try {
        const res = await fetch(`${endpoint}/models`, {
          method: 'GET',
          headers,
          signal: controller.signal
        });
        clearTimeout(timer);

        if (!res.ok) {
          return {
            ok: false,
            status: 'http_error',
            endpoint,
            error: `Gateway returned HTTP ${res.status}: ${res.statusText}`,
            models: []
          };
        }

        const data = await res.json();
        const models = Array.isArray(data.data) ? data.data.map(m => m.id || m.name || m) : [];
        return {
          ok: true,
          status: 'ready',
          endpoint,
          preset: this.getPreset(),
          modelsCount: models.length,
          models: models.slice(0, 50)
        };
      } catch(err) {
        clearTimeout(timer);
        const isTimeout = err.name === 'AbortError';
        const preset = this.getPreset();
        const hint = preset === 'omniroute'
          ? 'OmniRoute is not running on ' + endpoint + '. Launch OmniRoute on your PC.'
          : preset === 'freellmapi'
          ? 'FreeLLMAPI is not running on ' + endpoint + '. Launch FreeLLMAPI container.'
          : 'AI Gateway is offline on ' + endpoint + '.';

        return {
          ok: false,
          status: isTimeout ? 'timeout' : 'offline',
          endpoint,
          error: isTimeout ? `Connection to gateway (${endpoint}) timed out after ${timeoutMs}ms.` : hint,
          models: []
        };
      }
    },

    async isAvailable(timeoutMs = 1500) {
      if (!this.isEnabled()) return false;
      const health = await this.checkHealth(timeoutMs);
      return health.ok;
    },

    formatTools(tools) {
      if (!Array.isArray(tools)) return [];
      return tools.map(t => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters
        }
      }));
    },

    buildOpenAIMessages(messages, options = {}) {
      const formatted = [];

      const systemPrompt = options.systemPrompt || (typeof window.AI !== 'undefined' ? window.AI.buildSystemPrompt() : 'You are TADASHI, autonomous AI assistant.');
      formatted.push({ role: 'system', content: systemPrompt });

      for (const m of (messages || [])) {
        if (!m) continue;
        let role = m.role;
        if (role === 'tadashi' || role === 'model') role = 'assistant';
        if (role === 'user' || role === 'assistant' || role === 'system' || role === 'tool') {
          const content = m.content || (m.parts && m.parts[0]?.text) || '';
          const msgObj = { role, content };
          if (m.tool_calls) msgObj.tool_calls = m.tool_calls;
          if (m.tool_call_id) msgObj.tool_call_id = m.tool_call_id;
          if (m.name) msgObj.name = m.name;
          formatted.push(msgObj);
        }
      }

      if (options.prompt && (formatted.length === 1 || formatted[formatted.length - 1].role !== 'user')) {
        formatted.push({ role: 'user', content: options.prompt });
      }

      return formatted;
    },

    async generate(messages, tools, options = {}) {
      const endpoint = this.getEndpoint();
      const useLock = this.isLoopback(endpoint);
      const runCore = async () => this._executeGenerate(messages, tools, options);
      if (useLock) {
        return runWithLocalModelLock(
          options.signal,
          (pos) => {
            if (typeof options.onProgress === 'function') {
              options.onProgress(`Waiting in local gateway queue (#${pos})...`);
            }
          },
          runCore
        );
      }
      return runCore();
    },

    async _executeGenerate(messages, tools, options = {}) {
      const startTime = performance.now();
      const endpoint = this.getEndpoint();
      const model = options.model || this.getModel();
      const timeoutMs = options.timeoutMs || Math.max(this.getTimeout(), /qwen|11434/i.test(model + endpoint) ? 60000 : 30000);
      const controller = new AbortController();

      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener('abort', () => controller.abort(), { once: true });
      }
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const headers = { 'Content-Type': 'application/json' };
      const key = this.getKey();
      if (key) headers['Authorization'] = `Bearer ${key}`;

      const formattedMessages = this.buildOpenAIMessages(messages, options);
      const formattedTools = this.formatTools(tools);

      const body = {
        model,
        messages: formattedMessages,
        stream: false,
        temperature: options.temperature !== undefined ? options.temperature : 0.7
      };

      if (formattedTools.length > 0) {
        body.tools = formattedTools;
        body.tool_choice = 'auto';
      }

      try {
        let rounds = 0;
        let finalResponseData = null;
        const allToolCalls = [];

        while (rounds < 4) {
          const targetUrl = (endpoint.endsWith('/chat') || endpoint.endsWith('/chat/completions'))
            ? endpoint
            : `${endpoint}/chat/completions`;
          const res = await fetch(targetUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal: controller.signal
          });

          if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Gateway HTTP ${res.status}: ${errText}`);
          }

          const data = await res.json();
          finalResponseData = data;
          const choice = data.choices && data.choices[0];
          if (!choice) break;

          const msg = choice.message || {};
          const toolCalls = msg.tool_calls;

          if (!Array.isArray(toolCalls) || toolCalls.length === 0) {
            break;
          }

          body.messages.push(msg);

          for (const tc of toolCalls) {
            const fnName = tc.function?.name;
            let fnArgs = {};
            try {
              fnArgs = typeof tc.function?.arguments === 'string'
                ? JSON.parse(tc.function.arguments)
                : (tc.function?.arguments || {});
            } catch(pe) {
              fnArgs = {};
            }

            allToolCalls.push({ name: fnName, args: fnArgs });

            let toolResult;
            if (typeof window.ToolRegistry !== 'undefined' && window.ToolRegistry.getTool(fnName)) {
              const check = await window.ToolRegistry.execute(fnName, fnArgs, { isApproved: false });
              if (check.approvalRequired) {
                if (typeof options.onApprovalRequest === 'function') {
                  const approved = await options.onApprovalRequest(check.proposal);
                  if (approved) {
                    toolResult = await window.ToolRegistry.execute(fnName, fnArgs, { isApproved: true, idempotencyKey: check.proposal.id });
                  } else {
                    toolResult = { ok: false, rejected: true, error: 'User declined the action proposal.' };
                  }
                } else {
                  toolResult = { ok: false, approvalRequired: true, error: 'Action requires explicit user confirmation before executing.' };
                }
              } else {
                toolResult = check;
              }
            } else if (typeof window.AI !== 'undefined' && typeof window.AI.executeTool === 'function') {
              toolResult = await window.AI.executeTool(fnName, fnArgs);
            } else {
              toolResult = { ok: false, error: `Tool ${fnName} not found` };
            }

            if (typeof options.onToolCall === 'function') {
              try { options.onToolCall(fnName, fnArgs, toolResult); } catch(te) {}
            }

            body.messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              name: fnName,
              content: JSON.stringify(toolResult.result ?? toolResult.error ?? toolResult)
            });
          }

          rounds++;
        }

        clearTimeout(timer);
        const latencyMs = performance.now() - startTime;
        const choice = finalResponseData?.choices?.[0];
        const actualModel = finalResponseData?.model || model;
        const text = stripThinkingTags(choice?.message?.content || '');
        if (typeof options.onToken === 'function' && text) {
          try { options.onToken(text, text, { modelUsed: actualModel, provider: 'gateway', wasFallback: false }); } catch (_) {}
        }
        if (typeof options.onMeta === 'function') {
          try { options.onMeta({ provider: 'gateway', modelUsed: actualModel, wasFallback: false }); } catch (_) {}
        }

        recordTelemetry({
          provider: 'gateway',
          model: actualModel,
          latencyMs,
          status: 'success',
          taskClass: options.taskClass
        });

        return {
          ok: true,
          provider: 'gateway',
          model: actualModel,
          text,
          toolCalls: allToolCalls,
          latencyMs
        };

      } catch(err) {
        clearTimeout(timer);
        const latencyMs = performance.now() - startTime;
        recordTelemetry({
          provider: 'gateway',
          model,
          latencyMs,
          status: 'error',
          error: err.message,
          taskClass: options.taskClass
        });

        if (err.name === 'AbortError') {
          throw new Error(`AI Gateway request timed out after ${timeoutMs}ms or was cancelled.`);
        }
        if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('ECONNREFUSED'))) {
          throw new Error(`Cannot connect to AI Gateway on ${endpoint}. Verify OmniRoute/FreeLLMAPI is active.`);
        }
        if (controller.signal.aborted || err.name === 'AbortError' || (options.signal && options.signal.aborted)) {
          throw Object.assign(new Error('Request stopped by user.'), { name: 'AbortError', code: 'ABORTED' });
        }
        throw err;
      }
    }
  };

  // --- 3. HOSTED CLOUD GEMINI PROVIDER ---
  const GeminiCloudProvider = {
    id: 'gemini_cloud',
    name: 'Gemini (Google Cloud)',

    async isAvailable() {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      return typeof window.AI !== 'undefined' && window.AI.hasKey();
    },

    async generate(messages, tools, options = {}) {
      if (typeof window.AI === 'undefined') throw new Error('Gemini bridge not loaded');
      const startTime = performance.now();
      const model = window.AI.getModel();

      try {
        const text = await window.AI.chat(
          options.prompt || (messages[messages.length - 1]?.content || ''),
          messages,
          options
        );
        const latencyMs = performance.now() - startTime;

        recordTelemetry({
          provider: 'gemini',
          model,
          latencyMs,
          status: 'success',
          taskClass: options.taskClass
        });

        return {
          ok: true,
          provider: 'gemini',
          model,
          text,
          latencyMs
        };
      } catch(err) {
        const latencyMs = performance.now() - startTime;
        recordTelemetry({
          provider: 'gemini',
          model,
          latencyMs,
          status: 'error',
          error: err.message,
          taskClass: options.taskClass
        });
        if (controller.signal.aborted || err.name === 'AbortError' || (options.signal && options.signal.aborted)) {
          throw Object.assign(new Error('Request stopped by user.'), { name: 'AbortError', code: 'ABORTED' });
        }
        throw err;
      }
    }
  };

  // --- 4. TADASHI AGENT ROUTER (Decision Matrix) ---
  const AIRouter = {
    TASK_CLASS,
    providers: {
      gateway: GatewayProvider,
      ollama: OllamaProvider,
      gemini: GeminiCloudProvider
    },

    getPrivacyMode() {
      try { return localStorage.getItem(PRIVACY_STORAGE_KEY) || 'cloud_allowed'; } catch(e) { return 'cloud_allowed'; }
    },

    setPrivacyMode(mode) {
      if (mode === 'local_only' || mode === 'cloud_allowed') {
        try { localStorage.setItem(PRIVACY_STORAGE_KEY, mode); } catch(e) {}
      }
    },

    // Inspect recent telemetry
    getTelemetry() {
      try {
        const raw = localStorage.getItem(TELEMETRY_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch(e) { return []; }
    },

    clearTelemetry() {
      try { localStorage.removeItem(TELEMETRY_STORAGE_KEY); } catch(e) {}
    },

    // Main Policy Resolution (Optimized with lazy provider probing)
    async resolveRoute(request = {}) {
      const privacy = request.privacy || this.getPrivacyMode();
      const isOnline = (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') ? navigator.onLine : true;

      let _ollamaChecked = false;
      let _ollamaCached = false;
      const getOllamaAvailable = async () => {
        if (!_ollamaChecked) {
          _ollamaChecked = true;
          _ollamaCached = await OllamaProvider.isAvailable(1000);
        }
        return _ollamaCached;
      };

      const gatewayEnabled = GatewayProvider.isEnabled();
      const gatewayHost = GatewayProvider.getEndpoint();
      const gatewayLoopback = GatewayProvider.isLoopback(gatewayHost);
      const gatewayAvailable = gatewayEnabled ? await GatewayProvider.isAvailable(1000) : false;

      // Rule 1: Local-only privacy policy strictly enforced
      if (privacy === 'local_only') {
        if (gatewayEnabled) {
          if (!gatewayLoopback) {
            return {
              selectedProvider: null,
              routeDecision: 'blocked_privacy_remote_gateway',
              error: `Local-only privacy mode requires a local loopback AI Gateway (127.0.0.1 or localhost). Configured gateway "${gatewayHost}" is classified as remote online. Data was strictly blocked from cloud transit.`
            };
          }
          if (gatewayAvailable) {
            return {
              selectedProvider: GatewayProvider,
              routeDecision: 'gateway_privacy_enforced'
            };
          }
        }

        const host = OllamaProvider.getHost();
        if (!OllamaProvider.isLoopback(host)) {
          return {
            selectedProvider: null,
            routeDecision: 'blocked_privacy_remote_host',
            error: `Local-only privacy mode requires a local loopback Ollama host (127.0.0.1 or localhost). Configured host "${host}" is classified as remote online.`
          };
        }

        const ollamaActive = await getOllamaAvailable();
        if (!ollamaActive) {
          return {
            selectedProvider: null,
            routeDecision: 'blocked_local_offline',
            error: 'Local-only privacy mode is active, but local Ollama service (http://127.0.0.1:11434) is offline. Data was strictly blocked from cloud transit.'
          };
        }
        return {
          selectedProvider: OllamaProvider,
          routeDecision: 'ollama_privacy_enforced'
        };
      }

      // Rule 2: Completely offline (Internet disconnected)
      if (!isOnline) {
        if (gatewayEnabled && gatewayLoopback && gatewayAvailable) {
          return {
            selectedProvider: GatewayProvider,
            routeDecision: 'gateway_offline_loopback'
          };
        }
        const ollamaActive = await getOllamaAvailable();
        if (ollamaActive) {
          return {
            selectedProvider: OllamaProvider,
            routeDecision: 'ollama_offline_fallback'
          };
        }
        return {
          selectedProvider: null,
          routeDecision: 'deterministic_offline_only',
          error: 'Network connection is offline and local Ollama is not running. Core LifeOS deterministic tools remain available.'
        };
      }

      // Rule 3: Online & Cloud Allowed
      // Priority 1: AI Gateway (OmniRoute / FreeLLMAPI) if user enabled it and it is healthy
      if (gatewayEnabled && gatewayAvailable) {
        // Free-only mode: Fallback strictly to local Ollama if available. NEVER automatically invoke paid Gemini cloud key.
        const freeFallback = (await getOllamaAvailable()) ? OllamaProvider : null;
        return {
          selectedProvider: GatewayProvider,
          fallbackProvider: freeFallback,
          routeDecision: 'gateway_primary'
        };
      }

      // Priority 2: Gemini Cloud
      const cloudAvailable = await GeminiCloudProvider.isAvailable();
      if (cloudAvailable) {
        const fallback = (gatewayEnabled && gatewayAvailable) ? GatewayProvider : ((await getOllamaAvailable()) ? OllamaProvider : null);
        return {
          selectedProvider: GeminiCloudProvider,
          fallbackProvider: fallback,
          routeDecision: 'cloud_primary'
        };
      }

      // Priority 3: Local Ollama
      if (await getOllamaAvailable()) {
        return {
          selectedProvider: OllamaProvider,
          routeDecision: 'ollama_no_cloud_key'
        };
      }

      return {
        selectedProvider: null,
        routeDecision: 'unconfigured',
        error: 'No AI model provider configured. Please provide a Gemini API key, enable OmniRoute / FreeLLMAPI gateway, or start local Ollama.'
      };
    },

    // Chat execution with policy routing & automatic fallback
    async chat(prompt, history = [], options = {}) {
      let route;
      if (options.preferredProvider === 'ollama') {
        const host = OllamaProvider.getHost();
        if (this.getPrivacyMode() === 'local_only' && !OllamaProvider.isLoopback(host)) {
          throw new Error(`Local-only privacy mode blocks remote Ollama host "${host}".`);
        }
        const ok = await OllamaProvider.isAvailable(1500);
        if (!ok) {
          throw new Error(`Local Ollama (${host}) is not running. Start Ollama to run ${options.model || OllamaProvider.getModel()}.`);
        }
        route = { selectedProvider: OllamaProvider, fallbackProvider: null, routeDecision: 'explicit_ollama' };
      } else {
        route = await this.resolveRoute({
          privacy: options.privacy,
          taskClass: options.taskClass
        });
      }

      if (!route.selectedProvider) {
        throw new Error(route.error || 'No viable AI provider route');
      }

      const rawTools = (typeof window.ToolRegistry !== 'undefined')
        ? window.ToolRegistry.getGeminiDeclarations()
        : [];

      const runWithProvider = async (prov, isFallback) => {
        const isOllama = prov.id === 'ollama_local';
        const effectiveModel = options.model || (isOllama ? OllamaProvider.getModel() : undefined);
        const profile = (isOllama && typeof OllamaProvider.getModelProfile === 'function')
          ? OllamaProvider.getModelProfile(effectiveModel)
          : { tier: 'standard' };
        const needsTools = !isOllama || profile.tier !== 'compact' || /\b(add|create|schedule|plan|reschedule|move|complete|done|delete|log|spend|budget|workout|task|goal|calendar|event|meal|water|mood|undo)\b/i.test(prompt || '');
        const tools = (!needsTools)
          ? []
          : ((isOllama && typeof OllamaProvider.pruneToolsForModel === 'function')
              ? OllamaProvider.pruneToolsForModel(rawTools, effectiveModel)
              : rawTools);
        let sysPrompt = options.systemPrompt || '';
        if (!sysPrompt && typeof window.AI !== 'undefined') {
          sysPrompt = (isOllama && profile.tier === 'compact' && typeof window.AI.buildCompactPrompt === 'function')
            ? window.AI.buildCompactPrompt()
            : (typeof window.AI.buildSystemPrompt === 'function' ? window.AI.buildSystemPrompt() : '');
        }
        const baseMessages = (isOllama && sysPrompt && (!history || !history.some(m => m && m.role === 'system')))
          ? [{ role: 'system', content: sysPrompt }, ...(history || [])]
          : (history || []);

        const res = await prov.generate(baseMessages, tools, {
          ...options,
          prompt,
          onMeta: (m) => {
            if (typeof options.onMeta === 'function') {
              try { options.onMeta({ ...m, wasFallback: isFallback }); } catch (_) {}
            }
          }
        });

        // If Ollama returned tool calls and caller allows execution, run validated ToolRegistry loop safely
        if (isOllama && res && Array.isArray(res.toolCalls) && res.toolCalls.length > 0 && !(options.signal && options.signal.aborted)) {
          const toolSummaries = [];
          for (const tc of res.toolCalls) {
            if (options.signal && options.signal.aborted) break;
            let toolResult = { ok: false, error: 'ToolRegistry unavailable' };
            if (typeof window.ToolRegistry !== 'undefined' && typeof window.ToolRegistry.getTool === 'function' && typeof window.ToolRegistry.execute === 'function' && window.ToolRegistry.getTool(tc.name)) {
              const check = await window.ToolRegistry.execute(tc.name, tc.args || {}, { isApproved: false, abortSignal: options.signal });
              if (check.approvalRequired) {
                if (typeof options.onApprovalRequest === 'function') {
                  const approved = await options.onApprovalRequest(check.proposal);
                  if (approved) {
                    toolResult = await window.ToolRegistry.execute(tc.name, tc.args || {}, { isApproved: true, idempotencyKey: check.proposal.id, abortSignal: options.signal });
                  } else {
                    toolResult = { ok: false, rejected: true, error: 'User declined the action proposal.' };
                  }
                } else {
                  toolResult = { ok: false, approvalRequired: true, error: 'Action requires explicit user approval.' };
                }
              } else {
                toolResult = check;
              }
            } else if (typeof window.AI !== 'undefined' && typeof window.AI.executeTool === 'function') {
              toolResult = await window.AI.executeTool(tc.name, tc.args || {}, { onApprovalRequest: options.onApprovalRequest });
            }
            if (typeof options.onToolCall === 'function') {
              try { options.onToolCall(tc.name, tc.args || {}, toolResult); } catch (_) {}
            }
            toolSummaries.push(toolResult.ok ? `Executed ${tc.name}.` : `Skipped ${tc.name}: ${toolResult.error || 'cancelled'}`);
          }
          if (!res.text && toolSummaries.length) {
            res.text = toolSummaries.join('\n');
          }
        }
        return res;
      };

      try {
        return await runWithProvider(route.selectedProvider, false);
      } catch(primaryErr) {
        if ((options.signal && options.signal.aborted) || primaryErr.name === 'AbortError' || primaryErr.code === 'ABORTED') {
          throw primaryErr;
        }
        if (route.fallbackProvider) {
          console.warn(`Primary provider ${route.selectedProvider.id} failed; attempting fallback to ${route.fallbackProvider.id}`);
          return await runWithProvider(route.fallbackProvider, true);
        }
        throw primaryErr;
      }
    }
  };

  window.OllamaProvider = OllamaProvider;
  window.GatewayProvider = GatewayProvider;
  window.AIRouter = AIRouter;

})(typeof window !== 'undefined' ? window : global);
