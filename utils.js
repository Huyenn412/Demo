/* Secure RNG helpers */
function secureFraction() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  const a = buf[0] & 0x001FFFFF;
  const b = buf[1];
  return (a * 4294967296 + b) / 9007199254740992;
}
function randInt(max) {
  if (max <= 0) return 0;
  const r = new Uint32Array(1);
  crypto.getRandomValues(r);
  return r[0] % max;
}
function secureGaussian() {
  let u=0,v=0;
  while(u===0) u = secureFraction();
  while(v===0) v = secureFraction();
  return Math.sqrt(-2*Math.log(u)) * Math.cos(2*Math.PI*v);
}

/* Utility: mod q (BigInt) */
function modq(x, Q) {
  x = BigInt(x);
  return ((x % Q) + Q) % Q;
}

/* Draw grayscale resized image (KxK) */
function drawResizedGrayscale(canvas, imgArr, Kdisplay, K) {
  const ctx = canvas.getContext('2d');
  canvas.width = Kdisplay;
  canvas.height = Kdisplay;
  const tmp = document.createElement('canvas');
  tmp.width = K;
  tmp.height = K;
  const tctx = tmp.getContext('2d');
  const img = tctx.createImageData(K, K);
  for (let i = 0; i < K*K; i++) {
    const p = i * 4;
    const v = imgArr[i];
    img.data[p] = img.data[p+1] = img.data[p+2] = v;
    img.data[p+3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
}
