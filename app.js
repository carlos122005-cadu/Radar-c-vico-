let world, segs = 180, timerInatividade, atual = { nome: 'Cordeiro, RJ', lat: -22.0286, lng: -42.3611 }, reg = {};
let pontosCidade = [], indicePatrulha = 0;
const cdn = ['https:', '', 'unpkg.com', 'three-globe', 'example', 'img', ''].join('/');

setInterval(() => {
  const d = new Date();
  const hLocal = document.getElementById('horaLocal');
  const hUtc = document.getElementById('horaUTC');
  if (hLocal) hLocal.innerText = d.toLocaleTimeString('pt-BR');
  if (hUtc) hUtc.innerText = `UTC ${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
  segs--;
  if (segs <= 0) { segs = 180; lerClima(atual.lat, atual.lng, atual.nome, false); }
  const tTxt = document.getElementById('timerTxt');
  if (tTxt && pontosCidade.length === 0) {
    tTxt.innerText = `Varredura: 0${Math.floor(segs / 60)}:${(segs % 60).toString().padStart(2, '0')}`;
  }
}, 1000);

function iniciarTudo() {
  if (typeof Globe === 'undefined') { setTimeout(iniciarTudo, 300); return; }
  const boxGlobo = document.getElementById('globo');
  world = Globe()(boxGlobo)
    .width(boxGlobo.clientWidth || window.innerWidth * 0.58)
    .height(boxGlobo.clientHeight || window.innerHeight)
    .globeImageUrl(cdn + 'earth-blue-marble.jpg')
    .backgroundImageUrl(cdn + 'night-sky.png')
    .ringColor(d => d.cor).ringMaxRadius(5).ringPropagationSpeed(2)
    .arcsData([]).arcColor(() => ['#00f5d4', '#ff0055']).arcDashLength(0.4).arcDashAnimateTime(1500)
    .labelsData([]).labelText(d => d.nome).labelSize(0.35).labelDotRadius(0.18).labelColor(() => '#fff');

  world.controls().autoRotate = true;
  world.controls().autoRotateSpeed = 0.5;
  world.pointOfView({ lat: atual.lat - 1.5, lng: atual.lng + 5, altitude: 0.55 }, 0);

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

  iniciarSaaS();
}
window.onload = iniciarTudo;

async function iniciarSaaS() {
  const params = new URLSearchParams(window.location.search);
  const slug = (params.get('prefeitura') || 'cordeiro').toLowerCase();
  const baseUrl = 'https://gluyeyyfxgjdwdfzpubd' + '.supabase.co/rest/v1';
  const key = 'sb_publishable_y_zODupl0sO-NuCZKCdzWg_DLZzc5R1';
  const headers = { 'apikey': key, 'Authorization': 'Bearer ' + key };

  try {
    const rPref = await fetch(`${baseUrl}/prefeituras?slug=eq.${slug}&select=*`, { headers });
    const listaPref = await rPref.json();

    if (listaPref && listaPref.length > 0) {
      const pref = listaPref[0];
      if (!pref.ativo) {
        document.getElementById('cardDados').innerHTML =
          '<div style="color:#ff0055;font-weight:bold;padding:10px;">LICENÇA SUSPENSA — Contate o suporte Radar Cívico X.</div>';
        return;
      }
      atual = { nome: pref.municipio, lat: pref.lat, lng: pref.lng };
      const topo = document.querySelector('.header-title, h1');
      if (topo) topo.innerText = pref.nome_oficial;
    }

    const rPontos = await fetch(`${baseUrl}/pontos_criticos?prefeitura_slug=eq.${slug}&select=*`, { headers });
    pontosCidade = await rPontos.json();

    if (pontosCidade && pontosCidade.length > 0) {
      world.ringsData(pontosCidade.map(p => ({ lat: p.lat, lng: p.lng, cor: '#00f5d4' })));
      world.labelsData(pontosCidade.map(p => ({ lat: p.lat, lng: p.lng, nome: p.nome_ponto })));

      setInterval(() => {
        if (!world.controls().autoRotate) return;
        const p = pontosCidade[indicePatrulha % pontosCidade.length];
        world.pointOfView({ lat: p.lat - 1.5, lng: p.lng, altitude: 0.55 }, 2000);
        const sub = document.getElementById('timerTxt');
        if (sub) sub.innerText = `PATRULHA: ${p.nome_ponto} (${p.categoria})`;
        indicePatrulha++;
      }, 6000);
    }
  } catch (e) {
    console.log('Modo padrao:', e);
  }

  lerClima(atual.lat, atual.lng, atual.nome, true);
}

function retomarOrbita() {
  clearTimeout(timerInatividade);
  world.controls().autoRotate = true;
  world.pointOfView({ lat: atual.lat, lng: atual.lng, altitude: 0.35 }, 1500);
}

async function pesquisar() {
  const q = document.getElementById('cidadeInput').value.trim();
  if (!q) return;
  document.getElementById('cardDados').innerText = `Localizando ${q}...`;
  try {
    const dom = 'nominatim.' + 'openstreetmap.' + 'org';
    const u = ['https:', '', dom, 'search'].join('/') + `?format=json&limit=1&q=${encodeURIComponent(q)}`;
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
  } catch (erro) {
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
  } catch (erro) {}
  return 'Setor Crítico';
}

function traduzirClima(code) {
  if (code >= 95) return { icone: '⛈️', texto: 'Tempestade com Raios' };
  if (code >= 80) return { icone: '🌦️', texto: 'Pancadas de Chuva' };
  if (code >= 61) return { icone: '🌧️', texto: 'Chuva Contínua' };
  if (code >= 51) return { icone: '🌦️', texto: 'Chuvisco / Garoa' };
  if (code >= 45) return { icone: '🌫️', texto: 'Neblina / Nevoeiro' };
  if (code >= 1) return { icone: '⛅', texto: 'Parcialmente Nublado' };
  return { icone: '☀️', texto: 'Céu Limpo' };
}

async function lerClima(lat, lng, nome, mover) {
  try {
    const domClima = 'api.' + 'open-meteo.' + 'com';
    const u = ['https:', '', domClima, 'v1', 'forecast'].join('/') +
      `?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation&timezone=auto`;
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
        <div style="margin-top:8px; background:${corBanner}; color:${corTexto}; padding:8px; border-radius:4px; font-size:11px; line-height:1.35;">
          <div style="font-weight:bold; font-size:12px;">⚠️ ${tituloAlerta}</div>
          <div style="margin:2px 0;">${descAlerta}</div>
          <div style="margin-top:4px; padding-top:4px; border-top:1px solid rgba(0,0,0,0.2);">
            📍 <b>Ponto GPS:</b> ${localExato} • <a href="${linkMaps}" target="_blank" style="color:${corTexto}; font-weight:bold; text-decoration:underline;">Abrir Mapa</a>
          </div>
        </div>`;
    }

    const corGlobo = nivel === 'PERIGO' ? '#ff0055' : (nivel === 'ATENCAO' ? '#ffb703' : '#00f5d4');
    if (pontosCidade.length === 0) {
      world.ringsData([{ lat, lng, cor: corGlobo }]);
      world.labelsData([{ lat, lng, nome: nome.split(',')[0] }]);
    }
    world.arcsData([{ startLat: lat + 8, startLng: lng - 12, endLat: lat, endLng: lng }]);
    if (mover) {
      retomarOrbita();
    }
    const hostWindy = 'embed.' + 'windy.' + 'com';
    const urlWindy = ['https:', '', hostWindy, 'embed2.html'].join('/') + `?lat=${lat}&lon=${lng}&zoom=9&overlay=rain&product=ecmwf&metricWind=km%2Fh&metricTemp=%C2%B0C`;
    const frame = document.getElementById('mapaWindy');
        
