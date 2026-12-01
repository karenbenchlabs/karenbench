/* KarenBench: which mark goes with which AI.
   One list, used by the page (logos next to model names) and by the feed server (grouping visitor results).
   The marks in /img/makers are the makers' own marks, taken unchanged from the open lobe-icons set.
   They belong to their owners. KarenBench is not affiliated with any of them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KarenMakers = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Order matters: the first pattern that matches wins. */
  var LIST = [
    { key: 'copilot', family: 'Copilot', mark: 'copilot', rx: /\b(?:copilot|bing chat|microsoft)\b/i },
    { key: 'openai', family: 'ChatGPT', mark: 'openai', rx: /\b(?:chat ?gpt|gpt|openai|o[134](?: ?mini| ?pro)?|codex)\b|^gpt/i },
    { key: 'claude', family: 'Claude', mark: 'claude', rx: /\b(?:claude|anthropic|opus|sonnet|haiku|fable|mythos)\b/i },
    { key: 'gemini', family: 'Gemini', mark: 'gemini', rx: /\b(?:gemini|google|bard|gemma)\b/i },
    { key: 'grok', family: 'Grok', mark: 'grok', rx: /\b(?:grok|x[ .-]?ai|spacexsi)\b/i },
    { key: 'meta', family: 'Meta AI', mark: 'meta', rx: /\b(?:meta|llama|muse)\b/i },
    { key: 'deepseek', family: 'DeepSeek', mark: 'deepseek', rx: /deep ?seek/i },
    { key: 'mistral', family: 'Mistral', mark: 'mistral', rx: /\b(?:mistral\w*|le chat|ministral|mixtral|codestral)\b/i },
    { key: 'qwen', family: 'Qwen', mark: 'qwen', rx: /\b(?:qwen\w*|tongyi|alibaba)\b/i },
    { key: 'minimax', family: 'MiniMax', mark: 'minimax', rx: /minimax/i },
    { key: 'zai', family: 'GLM', mark: 'zai', rx: /\b(?:glm|z[ .-]?ai|zhipu|chatglm)\b/i },
    { key: 'kimi', family: 'Kimi', mark: 'kimi', rx: /\b(?:kimi|moonshot\w*)\b/i },
    { key: 'perplexity', family: 'Perplexity', mark: 'perplexity', rx: /\b(?:perplexity|sonar)\b/i },
    { key: 'cohere', family: 'Cohere', mark: 'cohere', rx: /\b(?:cohere|command r)\b/i },
    { key: 'nova', family: 'Amazon Nova', mark: 'nova', rx: /\b(?:nova|amazon|alexa)\b/i },
    { key: 'ollama', family: 'Local model', mark: 'ollama', rx: /\b(?:ollama|local model|lm studio)\b/i }
  ];

  /* Give it a model id ("x-ai/grok-4.7") or a name someone typed ("Grok 4"). Returns the entry, or null. */
  function find(s) {
    s = String(s || '');
    for (var i = 0; i < LIST.length; i++) if (LIST[i].rx.test(s)) return LIST[i];
    return null;
  }
  function src(entry) { return entry ? '/img/makers/' + entry.mark + '.svg' : ''; }

  return { LIST: LIST, find: find, src: src };
});
