# /// script
# requires-python = ">=3.10"
# dependencies = ["requests"]
# ///

import base64, os, requests

key = os.environ["GOOGLE_API_KEY"]
model = "gemini-2.5-flash-image"
url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

prompt = ("Interior de una nave espacial de carga, tres personas: una mujer sentada ante una "
          "consola con un chip de datos, una mujer con el brazo vendado en una enfermería y un "
          "hombre de pie junto a una puerta mirando por una ventana, con un planeta rojizo alejándose.")

body = {
    "contents": [{"parts": [{"text": prompt}]}],
    "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
}
r = requests.post(url, headers={"x-goog-api-key": key, "Content-Type": "application/json"},
                  json=body, timeout=120)
r.raise_for_status()

n = 0
for part in r.json()["candidates"][0]["content"]["parts"]:
    if "inlineData" in part:
        n += 1
        with open(f"escena_{n}.png", "wb") as f:
            f.write(base64.b64decode(part["inlineData"]["data"]))
        print("Guardada escena_%d.png" % n)
    elif "text" in part:
        print(part["text"])
