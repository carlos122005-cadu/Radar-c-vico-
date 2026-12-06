let world, segs = 180, timerInatividade, atual = { nome: 'Cordeiro, RJ', lat: -22.0286, lng: -42.3611 }, reg = {};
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
  const boxGlobo = document.getElementById('globo');
  world = Globe()(boxGlobo)
    .width(boxGlobo.clientWidth || window.innerWidth * 0.58)
    .height(boxGlobo.clientHeight || window.innerHeight)
    .globeImageUrl(cdn + 'earth-blue-marble.jpg')
    .bumpImageUrl(cdn + 'earth-topology.png')
    .backgroundImageUrl(cdn + 'night-sky.png')
    .atmosphereColor('#00bbf9')
    .atmosphereAltitude(0.18)
    .ringColor(d => d.cor).ringMaxRadius(5).ringPropagationSpeed(2)
    .arcsData([]).arcColor(() => ['#00f5d4', '#ff0055']).arcDashLength(0.4).arcDashAnimateTime(1500)
    .labelsData([]).labelText(d => d.nome).labelSize(0.15).labelDotRadius(0.05).labelColor(() => '#fff');

  world.controls().autoRotate = true;
  world.controls().autoRotateSpeed = 0.5;

  boxGlobo.addEventListener('pointerdown', () => {
    world.controls().autoRotate = false;
    clearTimeout(timerInatividade);
  });
  boxGlobo.addEventListener('pointerup', () => {
    clearTimeout(timerInatividade);
    timerInatividade = setTimeout(() => {
      world.controls().autoRotate = true;
    }, 10000);
  });

  window.addEventListener('resize', () => {
    if (world && boxGlobo) {
      world.width(boxGlobo.clientWidth).height(boxGlobo.clientHeight);
    }
  });

  lerClima(atual.lat, atual.lng, atual.nome, true);
}
window.onload = iniciarTudo;

function retomarOrbita() {
  clearTimeout(timerInatividade);
  world.controls().autoRotate = true;
  world.pointOfView({ lat: atual.lat, lng: atual.lng, altitude: 0.28 }, 1500);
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

function traduzirClima(code) {
  if (code >= 95) return { icone: '⛈️', texto: 'Tempestade com Raios' };
  if (code >= 80) return { icone: '🌧️', texto: 'Pancadas de Chuva' };
  if (code >= 61) return { icone: '🌧️', texto: 'Chuva Contínua' };
  if (code >= 51) return { icone: '🌦️', texto: 'Chuvisco / Garoa' };
  if (code >= 45) return { icone: '🌫️', texto: 'Neblina / Nevoeiro' };
  if (code >= 1) return { icone: '⛅', texto: 'Parcialmente Nublado' };
  return { icone: '☀️', texto: 'Céu Limpo' };
}

async function lerClima(lat, lng, nome, mover) {
  try {
    const domClima = 'api.' + 'open-meteo.' + 'com';
    const u = ['https:', '', domClima, 'v1', 'forecast'].join('/') + `?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,wind_speed_10m,weather_code&hourly=precipitation&forecast_hours=3&timezone=auto`;
    const res = await fetch(u);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const c = data.current;

    const chuva = c.precipitation || c.rain || 0;
    const umid = c.relative_humidity_2m || 0;
    const vento = Math.round(c.wind_speed_10m || 0);
    const sensacao = Math.round(c.apparent_temperature || c.temperature_2m);
    const solo = Math.min(99, Math.round((umid * 0.45) + (chuva * 4)));
    const infoClima = traduzirClima(c.weather_code);

    let chuva3h = 0;
    if (data.hourly && data.hourly.precipitation) {
      chuva3h = data.hourly.precipitation.slice(0, 3).reduce((a, b) => a + b, 0).toFixed(1);
    }

    let nivel = 'NORMAL';
    let tituloAlerta = '';
    let descAlerta = '';

    if (chuva > 15 || c.weather_code >= 95 || vento > 50) {
      nivel = 'PERIGO';
      tituloAlerta = 'ALERTA SEVERO DE TEMPESTADE';
      descAlerta = 'Risco alto de alagamento, enxurrada e queda de galhos.';
    } else if (chuva > 8 || solo > 75) {
      nivel = 'PERIGO';
      tituloAlerta = 'RISCO DE ENCHENTE / DESLIZAMENTO';
      descAlerta = 'Volume elevado de água e solo saturado nas encostas.';
    } else if (chuva > 1 || c.weather_code >= 80) {
      nivel = 'ATENCAO';
      tituloAlerta = 'ALERTA MODERADO DE CHUVA';
      descAlerta = 'Chuva ativa na região. Monitorar pontos de escoamento.';
    } else if (c.temperature_2m > 34 && umid < 30) {
      nivel = 'PERIGO';
      tituloAlerta = 'ALERTA DE SECA E QUEIMADAS';
      descAlerta = 'Baixa umidade e calor extremo. Risco alto de foco de calor.';
    }

    const alertaAtivo = nivel !== 'NORMAL';
    let blocoBanner = '';
    let localExato = 'Operação Normal';

    if (alertaAtivo) {
      localExato = await buscarEnderecoGPS(lat, lng);
      const domMaps = 'maps.' + 'google.' + 'com';
      const linkMaps = ['https:', '', domMaps, `?q=${lat},${lng}`].join('/');
      const corBanner = nivel === 'PERIGO' ? '#ff0055' : '#ffb703';
      const corTexto = nivel === 'PERIGO' ? '#fff' : '#000';

      blocoBanner = `
        <div style="margin-top:8px; background:${corBanner}; color:${corTexto}; padding:8px; border-radius:6px; font-size:11px; line-height:1.35;">
          <div style="font-weight:bold; font-size:12px;">⚠️ ${tituloAlerta}</div>
          <div style="margin:2px 0;">${descAlerta}</div>
          <div style="margin-top:4px; padding-top:4px; border-top:1px solid rgba(0,0,0,0.2);">
            📍 <b>Ponto GPS:</b> ${localExato} • <a href="${linkMaps}" target="_blank" style="color:${corTexto}; font-weight:bold; text-decoration:underline;">Abrir Mapa</a>
          </div>
        </div>`;
    }

    const corGlobo = nivel === 'PERIGO' ? '#ff0055' : (nivel === 'ATENCAO' ? '#ffb703' : '#00f5d4');
    world.ringsData([{ lat, lng, cor: corGlobo }]);
    world.labelsData([{ lat, lng, nome: nome.split(',')[0] }]);
    world.arcsData([{ startLat: lat + 8, startLng: lng - 12, endLat: lat, endLng: lng }]);
    if (mover) {
      retomarOrbita();
      // Atualiza o Radar de Nuvens Windy no quadrante superior direito
      const hostWindy = 'embed.' + 'windy.' + 'com';
      const urlWindy = ['https:', '', hostWindy, 'embed2.html'].join('/') + `?lat=${lat}&lon=${lng}&zoom=9&overlay=rain&product=ecmwf&metricWind=km%2Fh&metricTemp=%C2%B0C`;
      const frame = document.getElementById('mapaWindy');
      if (frame) frame.src = urlWindy;
    }

    reg = {
      nome, chuva, chuva3h, solo, temp: c.temperature_2m, umid, vento,
      incidente: tituloAlerta || 'Normalidade Operacional',
      local: localExato,
      data: new Date().toLocaleString('pt-BR')
    };

    const card = document.getElementById('cardDados');
    card.className = nivel === 'PERIGO' ? 'card critico' : 'card';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div>
          <div style="font-size:13px; font-weight:bold; color:#fff;">📍 ${nome}</div>
          <div style="font-size:11px; color:#8ecae6;">${infoClima.texto} • Sensação ${sensacao}°C</div>
        </div>
        <div style="text-align:right;">
          <span style="font-size:22px;">${infoClima.icone}</span>
          <span style="font-size:19px; font-weight:bold; color:#fff;">${Math.round(c.temperature_2m)}°</span>
        </div>
      </div>
      <div class="grid">
        <div class="box">🌧️ Chuva: <b>${chuva} mm</b></div>
        <div class="box">💨 Vento: <b>${vento} km/h</b></div>
        <div class="box">⛰️ Solo: <b>${solo}%</b></div>
        <div class="box">💧 Umidade: <b>${umid}%</b></div>
      </div>
      <div style="margin-top:6px; font-size:11px; color:#8ecae6;">📡 Próximas 3h: <b>${chuva3h} mm</b> previstos</div>
      ${blocoBanner}`;
  } catch (err) {
    document.getElementById('cardDados').innerText = 'Falha satélite: ' + err.message;
  }
}

function gerarNF() {
  const agora = new Date();
  const protocolo = `RC-${agora.getFullYear()}${(agora.getMonth()+1).toString().padStart(2,'0')}-${Math.floor(1000 + Math.random() * 9000)}`;
  const mesRef = agora.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase();

  document.getElementById('printArea').innerHTML = `
    <div style="font-family: Arial, sans-serif; color: #1a1a1a; border: 2px solid #0f172a; padding: 25px; max-width: 800px; margin: auto;">
  
