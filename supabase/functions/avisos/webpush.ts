// Envio de aviso para celular e navegador (Web Push), só com o WebCrypto: RFC 8291 (o texto vai cifrado para o aparelho) e RFC 8292 (assinatura VAPID).
const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deB64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const junta = (...l: Uint8Array[]): Bytes => { const r = new Uint8Array(l.reduce((t, x) => t + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sal: Bytes, chave: Bytes, info: Bytes, n: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal, info }, await crypto.subtle.importKey("raw", chave, "HKDF", false, ["deriveBits"]), n * 8));

export async function novoPar() {
  const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return { publica: b64(await crypto.subtle.exportKey("raw", p.publicKey)), privada: await crypto.subtle.exportKey("jwk", p.privateKey) };
}
export async function cifrar(texto: string, p256dh: string, auth: string): Promise<Bytes> {
  const deles = deB64(p256dh), eu = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const minha = new Uint8Array(await crypto.subtle.exportKey("raw", eu.publicKey));
  const dele = await crypto.subtle.importKey("raw", deles, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: dele }, eu.privateKey, 256));
  const ikm = await hkdf(deB64(auth), comum, junta(enc.encode("WebPush: info\0"), deles, minha), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(sal, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, junta(enc.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, c);
}
export async function assinar(endpoint: string, publica: string, privada: JsonWebKey, contato: string) {
  const parte = (o: unknown) => b64(enc.encode(JSON.stringify(o)));
  const t = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contato });
  const k = await crypto.subtle.importKey("jwk", privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(t)))}, k=${publica}`;
}
export async function mandar(ap: { endpoint: string; p256dh: string; auth: string }, chave: { publica: string; privada: JsonWebKey }, aviso: unknown, contato: string) {
  const corpo = await cifrar(JSON.stringify(aviso), ap.p256dh, ap.auth);
  const r = await fetch(ap.endpoint, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), body: corpo,
    headers: { Authorization: await assinar(ap.endpoint, chave.publica, chave.privada, contato), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "normal" } });
  await r.body?.cancel();
  return r.status;
}
