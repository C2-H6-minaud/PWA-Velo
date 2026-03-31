let watchID;
let startTime;
let timerInterval;
let totalDistance = 0;
let maxSpeed = 0;
let totalElevation = 0;
let lastPos = null;
let lastAlt = null;
let speeds = []; // Pour calculer la moyenne

const speedEl = document.getElementById('speed');
const climbEl = document.getElementById('climb');
const distEl = document.getElementById('dist');
const timerEl = document.getElementById('timer');
const btnStart = document.getElementById('btn-start');
const btnStop = document.getElementById('btn-stop');

// Calcul de distance entre 2 points (formule Haversine)
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Rayon de la terre en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function updateTimer() {
    const now = Date.now();
    const diff = new Date(now - startTime);
    const h = String(diff.getUTCHours()).padStart(2, '0');
    const m = String(diff.getUTCMinutes()).padStart(2, '0');
    const s = String(diff.getUTCSeconds()).padStart(2, '0');
    timerEl.innerText = `${h}:${m}:${s}`;
}

btnStart.onclick = () => {
    startTime = Date.now();
    totalDistance = 0;
    maxSpeed = 0;
    totalElevation = 0;
    speeds = [];
    
    btnStart.classList.add('hidden');
    btnStop.classList.remove('hidden');
    
    timerInterval = setInterval(updateTimer, 1000);

    watchID = navigator.geolocation.watchPosition(pos => {
        const { latitude, longitude, speed, altitude } = pos.coords;
        
        // Vitesse actuelle
        const currentKmh = speed ? (speed * 3.6) : 0;
        speedEl.innerText = currentKmh.toFixed(1);
        if(currentKmh > 0) speeds.push(currentKmh);
        if(currentKmh > maxSpeed) maxSpeed = currentKmh;

        // Distance
        if (lastPos) {
            const d = getDistance(lastPos.lat, lastPos.lon, latitude, longitude);
            if (d > 0.002) { // Filtre pour éviter les sauts du GPS à l'arrêt
                totalDistance += d;
                distEl.innerText = totalDistance.toFixed(2);
            }
        }
        lastPos = { lat: latitude, lon: longitude };

        // Dénivelé
        if (lastAlt !== null && altitude > lastAlt) {
            totalElevation += (altitude - lastAlt);
            climbEl.innerText = Math.round(totalElevation);
        }
        lastAlt = altitude;

    }, err => console.error(err), { enableHighAccuracy: true });
};

btnStop.onclick = () => {
    navigator.geolocation.clearWatch(watchID);
    clearInterval(timerInterval);

    const avgSpeed = speeds.length > 0 ? (speeds.reduce((a, b) => a + b, 0) / speeds.length) : 0;

    const session = {
        date: new Date().toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', hour: '2-digit', minute:'2-digit'}),
        avgSpeed: avgSpeed.toFixed(1),
        maxSpeed: maxSpeed.toFixed(1),
        distance: totalDistance.toFixed(2),
        elevation: Math.round(totalElevation),
        duration: timerEl.innerText
    };

    saveSession(session);
    location.reload(); 
};

function saveSession(session) {
    let history = JSON.parse(localStorage.getItem('veloHistory') || '[]');
    history.unshift(session); // Ajoute au début
    localStorage.setItem('veloHistory', JSON.stringify(history));
}

window.onload = () => {
    const list = document.getElementById('history-list');
    const history = JSON.parse(localStorage.getItem('veloHistory') || '[]');
    
    if(history.length === 0) list.innerHTML = "<p style='color:#64748b'>Aucune course enregistrée</p>";

    history.forEach(s => {
        list.innerHTML += `
            <div class="history-item">
                <div class="h-date">${s.date}</div>
                <div class="h-grid">
                    <div>Dist: <b>${s.distance}km</b></div>
                    <div>Moy: <b>${s.avgSpeed}</b></div>
                    <div>Max: <b>${s.maxSpeed}</b></div>
                    <div>D+: <b>${s.elevation}m</b></div>
                    <div>Temps: <b>${s.duration}</b></div>
                </div>
            </div>`;
    });
};

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('SW enregistré !', reg))
            .catch(err => console.log('Erreur SW', err));
    });
}