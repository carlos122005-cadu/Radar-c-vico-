let world, segs = 180, atual = { nome: 'Cordeiro, RJ', lat: -22.0286, lng: -42.3611 }, reg = {};
const cdn = ['https:', '', 'unpkg.com', 'three-globe', 'example', 'img', ''].join('/');

setInterval(() => {
  const d = new Date();
  document.getElementById('horaLocal').innerText = d.toLocaleTimeString('pt-BR');
  document.getElementById('horaUTC').innerText = `UTC ${d.getUTCHours().toString().padStart(2,'0')}:${d.getUTCMinutes().toString().padStart(2,'0')}Z`;
  segs--;
  if (segs <= 0) { segs = 180; lerClima(atual.lat, atual.lng, atual.nome, false); }
  document.getElementById('timerTxt').innerText = `Varredura: 0${Math.floor(segs/60)}:${(segs%60).toString().padStart(2,'0')}`;
}, 1000);

function iniciarTudo() {
  if (typeof Globe === 'undefined') { setTimeout(iniciarTudo, 300); return; }
  world = Globe()(document.getElementById('globo'))
    .width(window.innerWidth).height(window.innerHeight)
    .globeImageUrl(cdn + 'earth-blue-marble.jpg')
    .backgroundImageUrl(cdn + 'night-sky.png')
    .ringColor(d => d.cor).ringMaxRadius(4.5).ringPropagationSpeed(1.8)
    .arcsData([]).arcColor(() => ['#00f5d4', '#ff0055']).arcDashLength(0.4).arcDashAnimateTime(1500)
    .labelsData([]).labelText(d => d.nome).labelSize(0.15).labelDotRadius(0.05).labelColor(() => '#fff');

  world.controls().autoRotate = true;
  world.controls().autoRotateSpeed = 0.5;
  document.getElementById('globo').addEventListener('pointerdown', () => world.controls().autoRotate = false);
  lerClima(atual.lat, atual.lng, atual.nome, true);
}
window.onload = iniciarTudo;

function retomarOrbita() {
  world.controls().autoRotate = true;
  world.pointOfView({ lat: atual.lat, lng: atual.lng, altitude: 0.25 }, 1500);
}

async function pesquisar() {
  const q = document.getElementById('cidadeInput').value.trim();
  if (!q) return;
  document.getElementById('cardDados').innerText = 'Localizando ' + q + '...';
  try {
    const url = 'https:' + 'https://openstreetmap.org' + encodeURIComponent(q);
    const res = await fetch(url);
    const data = await res.json();
    if (data && data[0]) {
      const l = data[0];
      const nomeCurto = l.display_name.split(',').slice(0, 2).join(',');
      atual = { nome: nomeCurto, lat: parseFloat(l.lat), lng: parseFloat(l.lon) };
      segs = 180;
      lerClima(atual.lat, atual.lng, atual.nome, true);
    } else {
      document.getElementById('cardDados').innerText = 'Local não encontrado. Tente outro nome.';
    }
  } catch (err) {
    document.getElementById('cardDados').innerText = 'Erro na busca: ' + err.message;
  }
}

async function lerClima(lat, lng, nome, mover) {
  try {
    const url = 'https:' + 'https://open-meteo.com' + lat + '&longitude=' + lng + '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,soil_moisture_0_to_1cm&timezone=auto';
    const res = await fetch(url);
    const data = await res.json();
    const c = data.current;
    const chuva = c.precipitation || 0;
    const solo = c.soil_moisture_0_to_1cm ? Math.round(c.soil_moisture_0_to_1cm * 100) : 0;
    const alerta = chuva > 5 || solo > 45;

    world.ringsData([{ lat, lng, cor: alerta ? '#ff0055' : '#00f5d4' }]);
    world.labelsData([{ lat, lng, nome: nome.split(',')[0] }]);
    world.arcsData([{ startLat: lat + 8, startLng: lng - 12, endLat: lat, endLng: lng }]);
    if (mover) retomarOrbita();

    reg = { nome, chuva, solo, temp: c.temperature_2m, umid: c.relative_humidity_2m, data: new Date().toLocaleString('pt-BR') };
    const card = document.getElementById('cardDados');
    card.className = alerta ? 'card critico' : 'card';
    card.innerHTML = `<b>📍 ${nome}</b><div class="grid">
      <div class="box">🌧️ Chuva: <b>${chuva} mm</b></div>
      <div class="box">⛰️ Solo: <b>${solo}%</b></div>
      <div class="box">💧 Ar: <b>${c.relative_humidity_2m}%</b></div>
      <div class="box">🌡️ Temp: <b>${c.temperature_2m}°C</b></div>
    </div>`;
  } catch (err) {
    document.getElementById('cardDados').innerText = 'Erro no satélite: ' + err.message;
  }
}

function gerarNF() {
  document.getElementById('printArea').innerHTML = `<h2>RADAR CÍVICO • RELATÓRIO MENSAL (NOTA FISCAL)</h2>
    <p><b>Município:</b> ${reg.nome} | <b>Emissão:</b> ${reg.data}</p>
    <p><b>Disponibilidade SLA:</b> 99,9% Online (Varredura a cada 3 minutos)</p>
    <p><b>Última Telemetria:</b> Chuva ${reg.chuva}mm | Solo ${reg.solo}% | Temp ${reg.temp}°C</p>
    <br><p>____________________________________<br>Assinatura Responsável / Prefeitura</p>`;
  window.print();
}
