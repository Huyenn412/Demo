function mskGen(N, K) {
  const S = new Array(N * K);
  const U = new Array(N + K);
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) S[i * K + j] = BigInt(randInt(2));
  for (let k = 0; k < N + K; k++) U[k] = BigInt(randInt(8));
  return { S, U };
}

function templateGen(msk, x, N, K, Q) {
  const enc = new Array(N + K);
  for (let i = 0; i < K; i++) enc[i] = modq(BigInt(x[i]) + msk.U[i], Q);
  for (let i = 0; i < N; i++) {
    let v = msk.U[i + K];
    for (let j = 0; j < K; j++) v += msk.S[i * K + j] * BigInt(x[j]);
    enc[i + K] = modq(v, Q);
  }
  return enc;
}

function encryptBio(msk, y, N, K, M, Q, LOGQ, LOGP, SFT) {
  const encY = new Array(M + 1);
  for (let i = K + 1; i < M + 1; i++) encY[i] = modq(BigInt(randInt(8)) << SFT, Q);
  for (let i = 0; i < K; i++) {
    let val = modq(BigInt(Math.round(secureGaussian() * Math.pow(2, Number(SFT)))) + (BigInt(y[i]) << (LOGQ - LOGP + SFT)), Q);
    for (let j = 0; j < N; j++) val = modq(val - encY[K + 1 + j] * msk.S[j * K + i], Q);
    encY[i + 1] = val;
  }
  let v = modq(BigInt(Math.round(secureGaussian() * Math.pow(2, Number(SFT)))), Q);
  for (let i = 0; i < M; i++) v = modq(v - msk.U[i] * encY[i + 1], Q);
  encY[0] = v;
  return encY;
}

function innerProduct(encX, encY, M, LOGQ, LOGP, SFT, Q) {
  let res = encY[0];
  for (let i = 0; i < M; i++) res = modq(res + encX[i] * encY[i + 1], Q);
  res = modq(res + (1n << (LOGQ - LOGP - 1n + SFT)), Q);
  res = res >> (LOGQ - LOGP + SFT);
  const comp = 1n << (LOGP - 1n);
  if (res >= comp) res -= 2n * comp;
  return Number(res);
}
