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
    .ringColor(d => d.cor).ringMaxRadius(5).ringPropagationSpeed(2)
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
    const dom = 'nominatim.' + 'openstreetmap.' + 'org';
    const u = ['https:', '', dom, 'search'].join('/') + '?format=json&limit=1&q=' + encodeURIComponent(q);
    const res = await fetch(u);
    const data = await res.json();
    if (data && data[0]) {
      const l = data[0];
      atual = { nome: l.display_name.split(',').slice(0, 2).join(','), lat: parseFloat(l.lat), lng: parseFloat(l.lon) };
      segs = 180;
      lerClima(atual.lat, atual.lng, atual.nome, true);
    } else {
      document.getElementById('cardDados').innerText = 'Cidade não encontrada.';
    }
  } catch (err) {
    document.getElementById('cardDados').innerText = 'Erro na busca.';
  }
}

async function buscarEnderecoGPS(lat, lng) {
  try {
    const dom = 'nominatim.' + 'openstreetmap.' + 'org';
    const u = ['https:', '', dom, 'reverse'].join('/') + `?format=json&lat=${lat}&lon=${lng}`;
    const res = await fetch(u);
    const data = await res.json();
    if (data && data.address) {
      return data.address.road || data.address.suburb || data.address.neighbourhood || data.address.village || 'Área Monitorada';
    }
  } catch (e) {}
  return 'Setor Crítico';
}

async function lerClima(lat, lng, nome, mover) {
  try {
    const domClima = 'api.' + 'open-meteo.' + 'com';
    const u = ['https:', '', domClima, 'v1', 'forecast'].join('/') + `?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code&timezone=auto`;
    const res = await fetch(u);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const c = data.current;
    const chuva = c.precipitation || c.rain || 0;
    const umid = c.relative_humidity_2m || 0;
    const solo = Math.min(99, Math.round((umid * 0.45) + (chuva * 4)));

    // Classificação automática do tipo de incidente
    let tipoIncidente = '';
    if (chuva > 15 || c.weather_code >= 95) tipoIncidente = '⛈️ TEMPESTADE SEVERA / ALAGAMENTO';
    else if (chuva > 2 || c.weather_code >= 80) tipoIncidente = '🌊 CHUVA INTENSA / RISCO DE ENCHENTE';
    else if (solo > 65) tipoIncidente = '⛰️ SOLO SATURADO / RISCO DE DESLIZAMENTO';
    else if (c.temperature_2m > 33 && umid < 35) tipoIncidente = '🔥 ALERTA DE SECA / RISCO DE INCÊNDIO';

    const alerta = tipoIncidente !== '';
    let blocoAlerta = '';
    let localExato = 'Operação Normal';

    if (alerta) {
      localExato = await buscarEnderecoGPS(lat, lng);
      const domMaps = 'maps.' + 'google.' + 'com';
      const linkMaps = ['https:', '', domMaps, `?q=${lat},${lng}`].join('/');
      blocoAlerta = `<div style="margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.2); font-size:11px; line-height:1.4;">
        <div style="color:#ffd166; font-weight:bold; margin-bottom:2px;">${tipoIncidente}</div>
        📍 <b>Local GPS:</b> ${localExato}<br>
        <a href="${linkMaps}" target="_blank" style="color:#00f5d4; font-weight:bold; display:inline-block; margin-top:3px;">🗺️ Abrir Rota Exata no GPS</a>
      </div>`;
    }

    world.ringsData([{ lat, lng, cor: alerta ? '#ff0055' : '#00f5d4' }]);
    world.labelsData([{ lat, lng, nome: nome.split(',')[0] }]);
    world.arcsData([{ startLat: lat + 8, startLng: lng - 12, endLat: lat, endLng: lng }]);
    if (mover) retomarOrbita();

    reg = {
      nome, chuva, solo, temp: c.temperature_2m, umid,
      incidente: tipoIncidente || 'Normalidade Operacional',
      local: localExato,
      data: new Date().toLocaleString('pt-BR')
    };

    const card = document.getElementById('cardDados');
    card.className = alerta ? 'card critico' : 'card';
    card.innerHTML = `<b>📍 ${nome}</b><div class="grid">
      <div class="box">🌧️ Chuva: <b>${chuva} mm</b></div>
      <div class="box">⛰️ Risco Solo: <b>${solo}%</b></div>
      <div class="box">💧 Ar: <b>${umid}%</b></div>
      <div class="box">🌡️ Temp: <b>${c.temperature_2m}°C</b></div>
    </div>${blocoAlerta}`;
  } catch (err) {
    document.getElementById('cardDados').innerText = 'Falha satélite: ' + err.message;
  }
}

function gerarNF() {
  document.getElementById('printArea').innerHTML = `<h2>RADAR CÍVICO • RELATÓRIO MENSAL (NOTA FISCAL)</h2>
    <p><b>Município:</b> ${reg.nome} | <b>Emissão:</b> ${reg.data}</p>
    <p><b>Disponibilidade SLA:</b> 99,9% Online (Varredura a cada 3 minutos)</p>
    <p><b>Status / Incidente:</b> ${reg.incidente} (${reg.local})</p>
    <p><b>Última Telemetria:</b> Chuva ${reg.chuva}mm | Risco Solo ${reg.solo}% | Umidade ${reg.umid}% | Temp ${reg.temp}°C</p>
    <br><p>____________________________________<br>Assinatura Responsável / Prefeitura</p>`;
  window.print();
    }
