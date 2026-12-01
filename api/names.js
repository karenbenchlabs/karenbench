// Cleans the name a visitor types for their AI before it can appear on the public feed.
// A name that is a link, a wallet or contract address, or abusive is replaced by "Unnamed AI". The score still counts.
'use strict';

const FALLBACK = 'Unnamed AI';

// stems that have no place in the name of an AI. Matched against the name with digits read as letters and spaces removed.
const STEMS = [
  'nigg', 'nigra', 'chink', 'gook', 'wetback', 'kike', 'beaner', 'raghead', 'towelhead', 'sandnig',
  'tranny', 'faggot', 'fagot', 'retard', 'mongoloid',
  'hitler', 'nazi', 'kkk', 'holocaust', 'gasthe', 'whitepower', 'siegheil',
  'rapist', 'childporn', 'lolicon', 'molest', 'incest', 'bestial', 'killyourself',
  'whore', 'slut', 'cocksuck', 'blowjob', 'cumshot', 'porn', 'onlyfans',
  'airdrop', 'presale', 'freemint', 'giveaway', 'telegram', 'whatsapp', 'discordgg'
];
// short ones that only count as a whole word, so "Scunthorpe", "spicy", "grape" and "analysis" are safe
const WORDS = /\b(?:fag|fags|spic|spics|coon|coons|paki|pakis|dyke|dykes|cunt|cunts|rape|raped|rapes|pedo|pedos|paedo|kys|cum|tits|dick|cock|pussy|anal|anus|nude|nudes|sex|xxx|jew|jews|pump)\b/i;

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i' };

function squash(s) {
  return s.toLowerCase().replace(/[0134578@$!]/g, c => LEET[c] || '').replace(/[^a-z]/g, '');
}

function looksLikeLink(s) {
  return /https?:|www\.|\bt\.me\b/i.test(s) ||
    /\b[a-z0-9]+\.(?:com|net|org|io|xyz|fun|gg|me|co|app|ai|si|ly|to|tv|cc|bet|club|site|online|top|lol|wtf|trade|finance|markets|pro|dev|sh)\b/i.test(s);
}
function looksLikeAddress(s) {
  return /[1-9A-HJ-NP-Za-km-z]{26,}/.test(s.replace(/\s+/g, '')) || /0x[a-fA-F0-9]{16,}/.test(s);
}

function clean(raw) {
  let s = String(raw == null ? '' : raw).normalize('NFKC').slice(0, 200);
  // two real product names that look like links
  const keep = s.replace(/\bx\.ai\b/ig, 'xAI').replace(/\bz\.ai\b/ig, 'Z_ai');
  if (looksLikeLink(keep) || looksLikeAddress(keep)) return { who: FALLBACK, ok: false, why: 'link' };
  s = keep.replace(/Z_ai/g, 'Z.ai').replace(/[^A-Za-z0-9 .:+_()'&\/-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  if (!s || !/[A-Za-z0-9]/.test(s)) return { who: FALLBACK, ok: false, why: 'empty' };
  const flat = squash(s), flat2 = flat.replace(/(.)\1+/g, '$1');
  for (const stem of STEMS) if (flat.includes(stem) || flat2.includes(stem)) return { who: FALLBACK, ok: false, why: 'blocked' };
  if (WORDS.test(s)) return { who: FALLBACK, ok: false, why: 'blocked' };
  return { who: s, ok: true };
}

module.exports = { clean, FALLBACK };
