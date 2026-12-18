import sys, json, base64, requests, os, concurrent.futures as cf
ACC="3d54ddc01bbcb05d65aebea809e1687e"; M="@cf/black-forest-labs/flux-2-klein-9b"
EST=(" Photorealistic documentary photograph, National Geographic style, natural light, high detail, sharp focus, "
     "realistic textures, subtle film grain. No text, no letters, no logos, no watermark. Anonymous people only.")
P={
 "A":"Vast empty Sahara desert in southern Egypt at golden hour, dark rocky hills and flat sand plains, heat haze on the horizon, no roads, no people, wide aerial view from a drone, warm orange light and long shadows.",
 "C":"Top-down close-up of an antique 1890s hand-drawn map of the Nile valley on yellowed paper, faded ink coastlines and rivers, illegible handwriting, brass compass and old fountain pen resting on it, warm desk lamp light, dusty colonial office.",
 "D":"Close-up of a hand in a 1890s white linen sleeve drawing a perfectly straight ink line across an old yellowed map with a long wooden ruler, fountain pen, five fingers, warm lamplight, shallow depth of field.",
 "E":"Nomadic camp in the eastern Sahara near red mountains, low brown tents, a few camels resting, two anonymous herders in white robes and turbans seen from far away, dusk light, dust in the air, wide shot.",
 "F":"Aerial drone photo of the Red Sea coast of north-east Africa, turquoise and deep blue water, coral reef edges, beige desert sand meeting the sea, dry mountains in the distance, bright sunlight, satellite-like clarity.",
 "G":"A dusty white 4x4 off-road vehicle driving across an empty rocky desert in Sudan, dust trail behind it, low angle wide shot, harsh midday sun, mountains on the horizon.",
 "H":"Close-up of a hand planting a plain homemade flag on a wooden pole into rocky desert ground, the flag is plain blue with a single gold star, wind blowing, five fingers on the hand, low angle against a clear blue sky.",
 "I":"A small child's golden paper crown resting alone on a flat rock in an endless empty desert, soft late-afternoon light, shallow depth of field, melancholic mood, wide horizon.",
}
def gen(k):
    out=f"/tmp/claude-0/s/034943046905/scratchpad/bir/fotos/{k}.jpg"
    if os.path.exists(out): return k,"ya"
    for i in range(3):
        r=requests.post(f"https://api.cloudflare.com/client/v4/accounts/{ACC}/ai/run/{M}",
          headers={"Authorization":"Bearer proxy-injected"},
          files={"prompt":(None,P[k]+EST),"width":(None,"1088"),"height":(None,"1920")},timeout=180)
        if r.headers.get("content-type","").startswith("image/"): open(out,"wb").write(r.content); return k,"ok"
        try:
            d=r.json(); img=d.get("result",{}).get("image")
            if img: open(out,"wb").write(base64.b64decode(img)); return k,"ok"
        except Exception: d=r.text[:300]
        err=str(d)[:300]
    return k,err
ks=sys.argv[1:] or list(P)
with cf.ThreadPoolExecutor(4) as ex:
    for k,s in ex.map(gen,ks): print(k,s)
