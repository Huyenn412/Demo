/* DOM elements */
const resizeSelect = document.getElementById('resizeSelect');
const fileInput = document.getElementById('fileInput');
const genBtn = document.getElementById('genBtn');
const autoBtn = document.getElementById('autoBtn');
const resetBtn = document.getElementById('resetBtn');
const canvasX = document.getElementById('canvasX');
const canvasY = document.getElementById('canvasY');
const valuesX = document.getElementById('valuesX');
const valuesY = document.getElementById('valuesY');
const stepBtn = document.getElementById('stepBtn');
const stepIndicator = document.getElementById('stepIndicator');
const explain = document.getElementById('explain');
const stepData = document.getElementById('stepData');
const plainBar = document.getElementById('plainBar');
const encBar = document.getElementById('encBar');
const summary = document.getElementById('summary');

/* Parameters */
let K = parseInt(resizeSelect.value, 10);
let N = K, M = N + K;
const LOGQ = 32n, LOGP = 20n, SFT = 64n;
let Q = 1n << (LOGQ + SFT + 8n);

/* State */
let X = null, Y = null;
let origResizedImageData = null;
let msk = null, encX = null, encY = null, plainRes = null, encRes = null;
let step = 0, autoTimer = null;

/* Reset */
function resetAll() {
  K = parseInt(resizeSelect.value, 10);
  N = K; M = N + K;
  X = Y = null;
  origResizedImageData = null; msk = encX = encY = plainRes = encRes = null;
  step = 0; if (autoTimer) { clearInterval(autoTimer); autoTimer = null; autoBtn.textContent = 'Auto ▶'; }
  explain.textContent = 'Upload ảnh rồi nhấn "Tạo & Chạy".';
  stepData.textContent = '—';
  valuesX.textContent = valuesY.textContent = '';
  plainBar.style.width = encBar.style.width = '0%'; plainBar.textContent = encBar.textContent = '0%';
  summary.textContent = '';
  canvasX.getContext('2d').clearRect(0,0,canvasX.width,canvasX.height);
  canvasY.getContext('2d').clearRect(0,0,canvasY.width,canvasY.height);
  stepIndicator.textContent = 'Step 0 / 7';
}

/* Bước từng phần */
function stepNext() {
  if (!X || !Y) { alert('Chưa có dữ liệu X/Y. Upload ảnh và nhấn "Tạo & Chạy" trước.'); return; }
  stepIndicator.textContent = `Step ${step} / 7`;
  switch (step) {
    case 0:
      explain.textContent = '1) mskGen — tạo S và U.';
      msk = mskGen(N, K);
      stepData.textContent = `S[0..15]=${msk.S.slice(0,16)}\nU[0..15]=${msk.U.slice(0,16)}`;
      break;
    case 1:
      explain.textContent = '2) templateGen — mã hoá Template X → EncX.';
      encX = templateGen(msk, X, N, K, Q);
      stepData.textContent = `EncX[0..15]=${encX.slice(0,16)}`;
      break;
    case 2:
      explain.textContent = '3) encryptBio — mã hoá Probe Y → EncY.';
      encY = encryptBio(msk, Y, N, K, M, Q, LOGQ, LOGP, SFT);
      stepData.textContent = `EncY[0..15]=${encY.slice(0,16)}`;
      break;
    case 3:
      explain.textContent = '4) innerProduct — tính res trong miền mã hoá.';
      encRes = innerProduct(encX, encY, M, LOGQ, LOGP, SFT, Q);
      stepData.textContent = `Encrypted inner product = ${encRes}`;
      break;
    case 4:
      explain.textContent = '5) Plain inner product — tính ⟨X, Y⟩ để so sánh.';
      plainRes = X.reduce((s,v,i)=> s + v * Y[i], 0);
      stepData.textContent = `Plain inner product = ${plainRes}`;
      break;
    case 5:
      explain.textContent = '6) So sánh % tương đồng.';
      const maxAbs = K;
      const plainP = Math.round(((plainRes + maxAbs) / (2 * maxAbs)) * 100);
      const encP = Math.round(((encRes + maxAbs) / (2 * maxAbs)) * 100);
      plainBar.style.width = plainP + '%'; plainBar.textContent = plainP + '%'; plainBar.className = 'fill ' + (plainP > 70 ? 'green' : 'red');
      encBar.style.width = encP + '%'; encBar.textContent = encP + '%'; encBar.className = 'fill ' + (encP > 70 ? 'green' : 'red');
      stepData.textContent = `Plain%=${plainP}%  Enc%=${encP}%  Δ=${Math.abs(plainP - encP)}%`;
      summary.innerHTML = `<b>Plain:</b> ${plainRes} &nbsp; <b>Encrypted:</b> ${encRes}`;
      break;
    case 6:
      explain.textContent = '7) Hoàn tất. Bạn có thể reset hoặc upload ảnh khác.';
      stepData.textContent = 'Done.';
      break;
  }
  step++;
  stepIndicator.textContent = `Step ${step} / 7`;
}

/* Sự kiện */
resizeSelect.addEventListener('change', resetAll);
genBtn.addEventListener('click', () => {
  const file = fileInput.files[0];
  if (!file) { alert('Chưa chọn ảnh.'); return; }
  const reader = new FileReader();
  const img = new Image();
  reader.onload = e => {
    img.onload = () => {
      const tmp = document.createElement('canvas');
      tmp.width = K; tmp.height = K;
      const ctx = tmp.getContext('2d');
      ctx.drawImage(img, 0, 0, K, K);
      const data = ctx.getImageData(0,0,K,K).data;
      const gray = new Array(K*K), vec = new Array(K);
      for (let r=0;r<K;r++){
        let sum=0;
        for (let c=0;c<K;c++){
          const p=(r*K+c)*4;
          const g=Math.round(data[p]*0.299+data[p+1]*0.587+data[p+2]*0.114);
          gray[r*K+c]=g; sum+=g;
        }
        const mean=sum/K; vec[r]=mean>128?1:-1;
      }
      X=vec;
      // tạo Y bằng cách đảo ngẫu nhiên 5% hàng
      Y=vec.slice();
      const flipCount=Math.max(1,Math.round(0.05*Y.length));
      const chosen=new Set(); while(chosen.size<flipCount) chosen.add(randInt(Y.length));
      chosen.forEach(i=>Y[i]=-Y[i]);

      // tạo ảnh probe
      const probe = gray.slice();
      chosen.forEach(row=>{
        for(let col=0;col<K;col++){
          const idx=row*K+col, g=gray[idx];
          if(g>128) probe[idx]=Math.round(g*0.5);
          else probe[idx]=Math.round(g+(255-g)*0.5);
        }
      });

      drawResizedGrayscale(canvasX, gray, 360, K);
      drawResizedGrayscale(canvasY, probe, 360, K);
      valuesX.textContent=`X (first 64) = `+X.slice(0,64).join(', ');
      valuesY.textContent=`Y (first 64) = `+Y.slice(0,64).join(', ');
      explain.textContent=`Ảnh đã resize ${K}×${K}. Feature vector X length = ${K}. Probe Y tạo bằng ±5% flip theo hàng.`;
      step = 0;
      stepIndicator.textContent = 'Step 0 / 7';
      stepData.textContent = 'Sẵn sàng — bấm "Bước tiếp".';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});
stepBtn.addEventListener('click', stepNext);
autoBtn.addEventListener('click', () => {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; autoBtn.textContent = 'Auto ▶'; return; }
  step = 0; 
  autoTimer = setInterval(() => { 
    if (step > 7) { clearInterval(autoTimer); autoTimer = null; autoBtn.textContent = 'Auto ▶'; return; } 
    stepNext(); 
  }, 650);
  autoBtn.textContent = 'Stop';
});
resetBtn.addEventListener('click', resetAll);

/* initialize */
resetAll();
