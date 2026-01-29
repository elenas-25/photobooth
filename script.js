/* ---------------- DOM ELEMENTS ---------------- */
const video = document.getElementById("video");
const startBtn = document.getElementById("startBtn");
const countdownEl = document.getElementById("countdown");
const captureCanvas = document.getElementById("captureCanvas");
const stripCanvas = document.getElementById("stripCanvas");

const ctx = captureCanvas.getContext("2d");
const stripCtx = stripCanvas.getContext("2d");

/* ---------------- OFFSCREEN CANVAS FOR EFFECTS ---------------- */
const fxCanvas = document.createElement("canvas");
fxCanvas.width = 600;
fxCanvas.height = 420;
const fxCtx = fxCanvas.getContext("2d");

/* ---------------- STRIP SETTINGS ---------------- */
const STRIP_WIDTH = 600;
const PHOTO_HEIGHT = 420;
const DIVIDER = 18;
const MARGIN = 40;
const PHOTOS = 4;
let currentShot = 0;

/* ---------------- CAMERA ---------------- */
navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => video.srcObject = stream)
  .catch(err => alert("Camera access denied: " + err));

/* ---------------- COUNTDOWN ---------------- */
function countdown(seconds) {
  return new Promise(resolve => {
    countdownEl.classList.remove("hidden");
    countdownEl.textContent = seconds;

    const interval = setInterval(() => {
      seconds--;
      countdownEl.textContent = seconds;
      if (seconds === 0) {
        clearInterval(interval);
        countdownEl.classList.add("hidden");
        resolve();
      }
    }, 1000);
  });
}

/* ---------------- PIXEL EFFECTS ---------------- */
function applyVintageBW(imageData) {
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    let gray = 0.299*r + 0.587*g + 0.114*b;
    gray = (gray - 128) * 1.25 + 128; // contrast boost
    gray = Math.min(255, Math.max(0, gray));
    d[i] = d[i + 1] = d[i + 2] = gray;
  }
  return imageData;
}

function addGrain(imageData) {
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const noise = (Math.random() - 0.5) * 25;
    d[i] += noise; d[i+1] += noise; d[i+2] += noise;
  }
  return imageData;
}

function drawVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w/2, h/2, w/3, w/2, h/2, w);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = g;
  ctx.fillRect(0,0,w,h);
}

function drawPaperEdges(ctx, w, h) {
  ctx.strokeStyle = "rgba(0,0,0,0.15)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3,3,w-6,h-6);

  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10,10,w-20,h-20);
}

/* ---------------- TAKE PHOTO ---------------- */
function takePhoto() {
  // 1️⃣ Capture current video frame into captureCanvas
  ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);

  // 2️⃣ Clear FX canvas
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

  // 3️⃣ Draw video frame from captureCanvas into fxCanvas
  fxCtx.filter = "blur(0.7px)";
  fxCtx.drawImage(captureCanvas, 0, 0, fxCanvas.width, fxCanvas.height);
  fxCtx.filter = "none";

  // 4️⃣ Apply vintage B&W + grain
  let imgData = fxCtx.getImageData(0, 0, fxCanvas.width, fxCanvas.height);
  imgData = applyVintageBW(imgData);
  imgData = addGrain(imgData);
  fxCtx.putImageData(imgData, 0, 0);

  // 5️⃣ Vignette
  drawVignette(fxCtx, fxCanvas.width, fxCanvas.height);

  // 6️⃣ Paper edges
  drawPaperEdges(fxCtx, fxCanvas.width, fxCanvas.height);

  // 7️⃣ Draw into strip
  const y = MARGIN + currentShot * (PHOTO_HEIGHT + DIVIDER);
  stripCtx.drawImage(fxCanvas, 0, y);

  // 8️⃣ Divider
  if (currentShot < PHOTOS - 1) {
    stripCtx.fillStyle = "#000";
    stripCtx.fillRect(0, y + PHOTO_HEIGHT, STRIP_WIDTH, DIVIDER);
  }

  currentShot++;
}

/* ---------------- START PHOTBOOTH ---------------- */
startBtn.onclick = async () => {
  startBtn.disabled = true;
  currentShot = 0;

  // Clear strip background
  stripCtx.fillStyle = "#fafafa";
  stripCtx.fillRect(0,0,stripCanvas.width,stripCanvas.height);

  // Take 4 photos
  for(let i=0;i<PHOTOS;i++){
    await countdown(3);
    takePhoto();
    await new Promise(r=>setTimeout(r,400));
  }

  // Set download link
  document.getElementById("downloadBtn").href = stripCanvas.toDataURL("image/png");

  startBtn.disabled = false;
};

/* ---------------- EMAIL BUTTON ---------------- */
const emailBtn = document.getElementById("emailBtn");
emailBtn.onclick = () => {
  if(currentShot === 0){
    alert("Take photos first!");
    return;
  }

  const dataURL = stripCanvas.toDataURL("image/png");
  const subject = "My Photobooth Strip";
  const body = `Check out my photobooth strip!\n\n<img src="${dataURL}">`;

  const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  window.location.href = mailtoLink;
};
