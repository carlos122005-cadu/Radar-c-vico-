import json
import urllib.request

CIDADE = "Cordeiro, RJ"
LAT = -22.0286
LNG = -42.3611

SUPABASE_URL = (
    "https://gluyeyyfxgjdwdfzpubd"
    + ".supabase.co"
    + "/rest/v1/monitoramento_clima"
)
SUPABASE_KEY = "sb_publishable_y_zODupl0sO-NuCZKCdzWg_DLZzc5R1"

url_clima = (
    "https://api."
    + "open-meteo.com"
    + "/v1/forecast"
    + "?latitude="
    + str(LAT)
    + "&longitude="
    + str(LNG)
    + "&current=precipitation,soil_moisture_0_to_1cm"
)

req_clima = urllib.request.urlopen(url_clima, timeout=15)
dados_clima = json.loads(req_clima.read().decode("utf-8"))

chuva = dados_clima["current"].get("precipitation", 0)
solo_raw = dados_clima["current"].get("soil_moisture_0_to_1cm", 0.30)
solo = round(solo_raw * 100)
alerta = "CRITICO" if chuva > 15 else "NORMAL"

payload = json.dumps({
    "cidade": CIDADE,
    "latitude": LAT,
    "longitude": LNG,
    "chuva_mm": chuva,
    "umidade_solo": solo,
    "nivel_alerta": alerta,
}).encode("utf-8")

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
    
