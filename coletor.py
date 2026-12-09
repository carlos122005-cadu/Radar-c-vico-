import json
import urllib.request

# Coordenadas de Cordeiro, RJ
CIDADE = "Cordeiro, RJ"
LAT = -22.0286
LNG = -42.3611

# Dados do seu Supabase (os mesmos do seu index.html)
SUPABASE_URL = "https://supabase.co"
SUPABASE_KEY = "sb_publishable_y_zODupl0sO-NuCZKCdzWg_DLZzc5R1"

# 1. Busca o clima real na Open-Meteo
url_clima = (
    f"https://open-meteo.com{LAT}&longitude={LNG}"
    "&current=precipitation,soil_moisture_0_to_1cm"
)
req_clima = urllib.request.urlopen(url_clima, timeout=15)
dados_clima = json.loads(req_clima.read().decode("utf-8"))

chuva = dados_clima["current"].get("precipitation", 0)
solo_raw = dados_clima["current"].get("soil_moisture_0_to_1cm", 0.30)
solo = round(solo_raw * 100)
alerta = "CRITICO" if chuva > 15 else "NORMAL"

# 2. Monta o pacote exatamente igual ao seu site
payload = json.dumps({
    "cidade": CIDADE,
    "latitude": LAT,
    "longitude": LNG,
    "chuva_mm": chuva,
    "umidade_solo": solo,
    "nivel_alerta": alerta,
}).encode("utf-8")

# 3. Envia para o Supabase
req_supa = urllib.request.Request(
    SUPABASE_URL,
    data=payload,
    headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    },
    method="POST",
)

with urllib.request.urlopen(req_supa, timeout=15) as resp:
  print("Status Supabase:", resp.status)
  
